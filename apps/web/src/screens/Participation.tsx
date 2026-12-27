import { SNPP_CATEGORIES } from '@nd/shared';
import { ArrowDown, ArrowUp, Check, Lock, Vote, Info } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { money, when } from '../format';
import { Button, Card, Field, Pill, ProgressBar, Spinner, useToast } from '../ui';
import { Art } from '../ui/Art';
import { useExplain } from '../ui/Hint';

type Choice = 'sim' | 'nao' | 'branco';
interface Proposal {
  id: string;
  title: string;
  summary: string;
  category: string;
  technologyId: string | null;
  technologyName: string | null;
  estCostCents: number;
  techAnalysis: string;
  legalAnalysis: string;
  budgetAnalysis: string;
  status: 'analise' | 'votacao' | 'aprovado' | 'rejeitado' | 'executado';
  result: { yes: number; no: number; blank: number; yesPct: number } | null;
  priority: { rank: number; points: number; sharePct: number } | null;
}
interface Cycle {
  id: string;
  title: string;
  status: 'rascunho' | 'etapa1' | 'etapa2' | 'encerrado' | 'cancelado';
  stage1EndsAt: string | null;
  stage2EndsAt: string | null;
  votedStage1: boolean;
  votedStage2: boolean;
  turnout1: number;
  turnout2: number;
  proposals: Proposal[];
  queue: { id: string; title: string; rank: number; status: string }[];
}

const STATUS: Record<Cycle['status'], { label: string; tone: 'ok' | 'gold' | 'info' | 'muted' | 'warn' }> = {
  rascunho: { label: 'Rascunho', tone: 'muted' },
  etapa1: { label: 'Etapa 1, aprovar', tone: 'gold' },
  etapa2: { label: 'Etapa 2, priorizar', tone: 'info' },
  encerrado: { label: 'Encerrado', tone: 'ok' },
  cancelado: { label: 'Cancelado', tone: 'muted' },
};
const PSTATUS: Record<Proposal['status'], string> = {
  analise: 'Em análise',
  votacao: 'Em votação',
  aprovado: 'Aprovada',
  rejeitado: 'Rejeitada',
  executado: 'Em execução',
};
const catLabel = (id: string) => SNPP_CATEGORIES.find((c) => c.id === id)?.label ?? id;

/** Participação popular (SNPP, doc 23): votar em duas etapas, ver resultados e a fila de execução. */
export function Participation({ isAdmin }: { isAdmin: boolean }) {
  const toast = useToast();
  const explain = useExplain();
  const [cycles, setCycles] = useState<Cycle[] | null>(null);
  const load = useCallback(() => {
    api<{ cycles: Cycle[] }>('/snpp').then((r) => setCycles(r.cycles));
  }, []);
  useEffect(load, [load]);
  if (!cycles) return <Spinner />;

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) toast(ok, 'ok');
      load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
    }
  };

  return (
    <>
      <Art id="congresso" bleed height={170} />
      <button
        className="row"
        style={{ background: 'none', border: 0, padding: 0, color: 'inherit', textAlign: 'left' }}
        onClick={() =>
          explain({
            icon: <Vote />,
            title: 'Como funciona o voto',
            text: 'O voto é secreto, não vale mais por riqueza nem por cargo e não dá recompensa. Não votar não tem penalidade. Defesa, direção estratégica, nomeações e sucessão são do Alto Comando e não vão a voto.',
          })
        }
      >
        <Lock size={20} color="var(--muted)" />
        <span className="grow">Uma pessoa, um voto secreto.</span>
        <Info size={18} color="var(--muted)" />
      </button>
      {cycles.length === 0 && (
        <div className="empty">
          Nenhuma votação aberta agora. Quando abrir uma, o menu Governo mostra um número e o Início avisa.
        </div>
      )}
      {cycles.map((c) => (
        <CycleCard key={c.id} cycle={c} isAdmin={isAdmin} act={act} />
      ))}
      {isAdmin && <NewCycle act={act} />}
    </>
  );
}

type Act = (fn: () => Promise<unknown>, ok?: string) => Promise<void>;

function CycleCard({ cycle: c, isAdmin, act }: { cycle: Cycle; isAdmin: boolean; act: Act }) {
  const st = STATUS[c.status];
  return (
    <Card
      title={
        <span className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {c.title} <Pill tone={st.tone}>{st.label}</Pill>
        </span>
      }
    >
      {c.status === 'etapa1' && c.stage1EndsAt && (
        <p className="sm">
          Prazo: {when(c.stage1EndsAt)}, {c.turnout1} voto(s) até agora (o resultado só sai no fim).
        </p>
      )}
      {c.status === 'etapa2' && c.stage2EndsAt && (
        <p className="sm">
          Prazo: {when(c.stage2EndsAt)}, {c.turnout2} voto(s) até agora.
        </p>
      )}
      {c.status === 'etapa1' && <Stage1 cycle={c} act={act} />}
      {c.status === 'etapa2' && <Stage2 cycle={c} act={act} />}
      {(c.status === 'encerrado' || c.status === 'rascunho' || c.status === 'cancelado') && (
        <ProposalList cycle={c} isAdmin={isAdmin} act={act} />
      )}
      {c.status === 'encerrado' && c.queue.length > 0 && (
        <>
          <div className="sec">Fila de execução (ordem de prioridade)</div>
          {c.queue.map((q) => (
            <div className="between" key={q.id} style={{ margin: '6px 0' }}>
              <span>
                {q.rank}ª, {q.title}
              </span>
              <Pill tone={q.status === 'executado' ? 'ok' : 'info'}>
                {q.status === 'executado' ? 'Em execução' : 'Aguardando'}
              </Pill>
            </div>
          ))}
          <p className="sm">
            Quando há pesquisa na proposta, o admin inicia a fila e as pesquisas entram no Ministério de
            Ciência e Tecnologia nessa ordem.
          </p>
        </>
      )}
      {isAdmin && <CycleAdmin cycle={c} act={act} />}
    </Card>
  );
}

function Analysis({ p }: { p: Proposal }) {
  return (
    <details style={{ margin: '6px 0' }}>
      <summary className="sm" style={{ cursor: 'pointer' }}>
        Análises técnica, jurídica e orçamentária
      </summary>
      <p className="sm">
        <b>Técnica:</b> {p.techAnalysis || '–'}
      </p>
      <p className="sm">
        <b>Jurídica:</b> {p.legalAnalysis || '–'}
      </p>
      <p className="sm">
        <b>Orçamentária:</b> {p.budgetAnalysis || '–'}
        {p.estCostCents > 0 ? ` (custo estimado ${money(p.estCostCents)})` : ''}
      </p>
    </details>
  );
}

function ProposalList({ cycle: c, isAdmin, act }: { cycle: Cycle; isAdmin: boolean; act: Act }) {
  return (
    <>
      {c.proposals.map((p) => (
        <div key={p.id} style={{ margin: '10px 0' }}>
          <div className="between">
            <div className="h">{p.title}</div>
            <Pill tone={p.status === 'rejeitado' ? 'muted' : p.status === 'analise' ? 'warn' : 'ok'}>
              {PSTATUS[p.status]}
            </Pill>
          </div>
          <div className="sm">
            {catLabel(p.category)}
            {p.technologyName ? `, pesquisa: ${p.technologyName}` : ''}
          </div>
          {p.summary && <p className="sm">{p.summary}</p>}
          {p.result && (
            <>
              <ProgressBar value={p.result.yesPct} max={100} />
              <div className="sm">
                {p.result.yesPct}% a favor, {p.result.yes} sim, {p.result.no} não, {p.result.blank} em branco
                {p.priority ? `, prioridade ${p.priority.rank}ª (${p.priority.sharePct}%)` : ''}
              </div>
            </>
          )}
          <Analysis p={p} />
          {isAdmin && c.status === 'rascunho' && <AnalysisEditor p={p} act={act} />}
        </div>
      ))}
    </>
  );
}

function Stage1({ cycle: c, act }: { cycle: Cycle; act: Act }) {
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  if (c.votedStage1)
    return (
      <p className="sm">
        <Check size={14} /> Seu voto desta etapa foi registrado. Ele é secreto: nem a administração sabe o que
        você escolheu.
      </p>
    );
  const opts: [Choice, string][] = [
    ['sim', 'Sim'],
    ['nao', 'Não'],
    ['branco', 'Branco'],
  ];
  return (
    <>
      {c.proposals.map((p) => (
        <div key={p.id} style={{ margin: '10px 0' }}>
          <div className="h">{p.title}</div>
          <div className="sm">
            {catLabel(p.category)}
            {p.technologyName ? `, pesquisa: ${p.technologyName}` : ''}
          </div>
          {p.summary && <p className="sm">{p.summary}</p>}
          <Analysis p={p} />
          <div className="row" style={{ gap: 6 }}>
            {opts.map(([v, label]) => (
              <button
                key={v}
                className={`chip grow ${(choices[p.id] ?? 'branco') === v ? 'on' : ''}`}
                aria-pressed={(choices[p.id] ?? 'branco') === v}
                onClick={() => setChoices({ ...choices, [p.id]: v })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ))}
      <p className="sm">Quem não escolhe fica em branco. Branco não conta para aprovar nem para rejeitar.</p>
      <Button
        block
        onClick={() =>
          act(
            () => api(`/snpp/cycles/${c.id}/vote1`, { method: 'POST', body: { choices } }),
            'Voto registrado',
          )
        }
      >
        <Vote size={16} /> Confirmar voto
      </Button>
    </>
  );
}

function Stage2({ cycle: c, act }: { cycle: Cycle; act: Act }) {
  const approved = c.proposals.filter((p) => p.status === 'aprovado');
  const [order, setOrder] = useState<string[]>(() => approved.map((p) => p.id));
  if (c.votedStage2)
    return (
      <p className="sm">
        <Check size={14} /> Sua ordem de prioridade foi registrada. O voto é secreto.
      </p>
    );
  const move = (i: number, d: number) => {
    const next = [...order];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j]!, next[i]!];
    setOrder(next);
  };
  const byId = new Map(approved.map((p) => [p.id, p]));
  return (
    <>
      <p className="sm">
        Foram aprovados {approved.length} projetos. Ordene do mais ao menos importante para o país. A fila de
        execução segue a ordem escolhida pela maioria.
      </p>
      {order.map((id, i) => {
        const p = byId.get(id)!;
        return (
          <div className="between" key={id} style={{ margin: '6px 0' }}>
            <span>
              <b>{i + 1}ª</b>, {p.title}
              <span className="sm"> ({p.result?.yesPct}% a favor)</span>
            </span>
            <span className="row" style={{ gap: 4 }}>
              <Button variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir">
                <ArrowUp size={16} />
              </Button>
              <Button
                variant="ghost"
                disabled={i === order.length - 1}
                onClick={() => move(i, 1)}
                aria-label="Descer"
              >
                <ArrowDown size={16} />
              </Button>
            </span>
          </div>
        );
      })}
      <Button
        block
        onClick={() =>
          act(() => api(`/snpp/cycles/${c.id}/vote2`, { method: 'POST', body: { order } }), 'Voto registrado')
        }
      >
        <Vote size={16} /> Confirmar ordem
      </Button>
    </>
  );
}

function AnalysisEditor({ p, act }: { p: Proposal; act: Act }) {
  const [a, setA] = useState({
    techAnalysis: p.techAnalysis,
    legalAnalysis: p.legalAnalysis,
    budgetAnalysis: p.budgetAnalysis,
  });
  const fields: [keyof typeof a, string][] = [
    ['techAnalysis', 'Análise técnica'],
    ['legalAnalysis', 'Análise jurídica'],
    ['budgetAnalysis', 'Análise orçamentária'],
  ];
  return (
    <div style={{ margin: '6px 0' }}>
      {fields.map(([k, label]) => (
        <Field key={k} label={label}>
          <textarea
            className="input"
            rows={2}
            maxLength={2000}
            value={a[k]}
            onChange={(e) => setA({ ...a, [k]: e.target.value })}
          />
        </Field>
      ))}
      <div className="row" style={{ gap: 6 }}>
        <Button
          variant="ghost"
          onClick={() =>
            act(
              () => api(`/admin/snpp/proposals/${p.id}/analysis`, { method: 'PATCH', body: a }),
              'Análise salva',
            )
          }
        >
          Salvar análise
        </Button>
        <Button
          variant="ghost"
          onClick={() =>
            act(() => api(`/admin/snpp/proposals/${p.id}`, { method: 'DELETE' }), 'Proposta removida')
          }
        >
          Remover
        </Button>
      </div>
    </div>
  );
}

interface CivilTech {
  id: string;
  name: string;
  regime: string;
  state: string;
}

function CycleAdmin({ cycle: c, act }: { cycle: Cycle; act: Act }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('pesquisa');
  const [techId, setTechId] = useState('');
  const [techs, setTechs] = useState<CivilTech[]>([]);
  useEffect(() => {
    if (c.status === 'rascunho')
      api<{ tree: CivilTech[] }>('/research').then((r) =>
        setTechs(
          r.tree.filter((t) => t.regime === 'civil' && (t.state === 'disponivel' || t.state === 'bloqueada')),
        ),
      );
  }, [c.status]);
  return (
    <div style={{ marginTop: 12 }}>
      <div className="sec">
        <Lock size={13} /> Administração do ciclo
      </div>
      {c.status === 'rascunho' && (
        <>
          <Field label="Título da proposta">
            <input
              className="input"
              value={title}
              maxLength={140}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field label="Categoria (matérias reservadas não aparecem para votação)">
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {SNPP_CATEGORIES.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                  {x.reserved ? ' (reservada)' : ''}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Pesquisa ligada (opcional, só civis)">
            <select className="input" value={techId} onChange={(e) => setTechId(e.target.value)}>
              <option value="">Nenhuma</option>
              {techs.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <Button
              variant="ghost"
              disabled={title.trim().length < 3}
              onClick={() =>
                act(
                  () =>
                    api(`/admin/snpp/cycles/${c.id}/proposals`, {
                      method: 'POST',
                      body: { title, category, technologyId: techId || null },
                    }),
                  'Proposta adicionada',
                ).then(() => setTitle(''))
              }
            >
              Adicionar proposta
            </Button>
            <Button
              onClick={() =>
                act(() => api(`/admin/snpp/cycles/${c.id}/open`, { method: 'POST' }), 'Votação aberta')
              }
            >
              Abrir votação
            </Button>
          </div>
        </>
      )}
      {(c.status === 'etapa1' || c.status === 'etapa2') && (
        <Button
          variant="ghost"
          onClick={() =>
            act(() => api(`/admin/snpp/cycles/${c.id}/close-stage`, { method: 'POST' }), 'Etapa encerrada')
          }
        >
          Encerrar etapa agora
        </Button>
      )}
      {c.status === 'encerrado' && c.queue.some((q) => q.status === 'aprovado') && (
        <Button
          onClick={() =>
            act(() => api(`/admin/snpp/cycles/${c.id}/execute`, { method: 'POST' }), 'Fila iniciada')
          }
        >
          Iniciar a fila de pesquisas
        </Button>
      )}
      {c.status !== 'encerrado' && c.status !== 'cancelado' && (
        <Button
          variant="ghost"
          onClick={() =>
            act(() => api(`/admin/snpp/cycles/${c.id}/cancel`, { method: 'POST' }), 'Ciclo cancelado')
          }
        >
          Cancelar ciclo
        </Button>
      )}
    </div>
  );
}

function NewCycle({ act }: { act: Act }) {
  const [title, setTitle] = useState('');
  return (
    <Card title="Novo ciclo de votação (admin)">
      <Field label="Título">
        <input className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Button
        block
        disabled={title.trim().length < 3}
        onClick={() =>
          act(() => api('/admin/snpp/cycles', { method: 'POST', body: { title } }), 'Ciclo criado').then(() =>
            setTitle(''),
          )
        }
      >
        Criar ciclo
      </Button>
    </Card>
  );
}
