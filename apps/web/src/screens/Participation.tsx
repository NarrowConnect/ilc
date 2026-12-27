import { SNPP_CATEGORIES, type EffectKind } from '@nd/shared';
import { ArrowDown, ArrowUp, Check, Info, Lock, Vote, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { money, whenAhead } from '../format';
import { refreshToday } from '../today';
import { Button, Card, Field, Pill, ProgressBar, Spinner, useToast } from '../ui';
import { Art } from '../ui/Art';
import { ConfirmButton, useExplain } from '../ui/Hint';
import { effectText, techAbout } from './research-text';

type Choice = 'sim' | 'nao' | 'branco';
export interface Proposal {
  id: string;
  title: string;
  summary: string;
  category: string;
  technologyId: string | null;
  technologyName: string | null;
  effects: { kind: EffectKind; target: string; value: number }[];
  estCostCents: number;
  techAnalysis: string;
  legalAnalysis: string;
  budgetAnalysis: string;
  status: 'analise' | 'votacao' | 'aprovado' | 'rejeitado' | 'executado';
  result: { yes: number; no: number; blank: number; yesPct: number } | null;
  priority: { rank: number; points: number; sharePct: number } | null;
}
export interface Cycle {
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
  etapa1: { label: '1ª etapa: aprovar', tone: 'gold' },
  etapa2: { label: '2ª etapa: pôr em ordem', tone: 'info' },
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
const pct = (n: number) => `${n.toLocaleString('pt-BR')}%`;
const catLabel = (id: string) => SNPP_CATEGORIES.find((c) => c.id === id)?.label ?? id;

/** Participação popular (SNPP, doc 23): votar em duas etapas, ver resultados e a fila de execução. */
export function Participation({ isAdmin }: { isAdmin: boolean }) {
  const toast = useToast();
  const explain = useExplain();
  const [data, setData] = useState<{ citizens: number; cycles: Cycle[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    api<{ citizens: number; cycles: Cycle[] }>('/snpp')
      .then(setData)
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);
  if (!data)
    return failed ? (
      <div className="empty">
        Não deu para carregar as votações.{' '}
        <Button variant="secondary" onClick={load}>
          Tentar de novo
        </Button>
      </div>
    ) : (
      <Spinner />
    );
  const open = data.cycles.filter((c) => c.status === 'etapa1' || c.status === 'etapa2');
  const drafts = data.cycles.filter((c) => c.status === 'rascunho');
  const past = data.cycles.filter((c) => c.status === 'encerrado' || c.status === 'cancelado');

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) toast(ok, 'ok');
      load();
      void refreshToday();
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
      {open.length === 0 && (
        <div className="empty">
          Nenhuma votação aberta agora. Quando abrir uma, o Início e o mapa mostram o botão Votar.
        </div>
      )}
      {[...open, ...drafts, ...past.slice(0, 1)].map((c) => (
        <CycleCard key={c.id} cycle={c} citizens={data.citizens} isAdmin={isAdmin} act={act} />
      ))}
      {past.length > 1 && (
        <details className="fold">
          <summary>
            <span className="grow">Votações anteriores</span> {past.length - 1}
          </summary>
          <div className="stack">
            {past.slice(1).map((c) => (
              <CycleCard key={c.id} cycle={c} citizens={data.citizens} isAdmin={isAdmin} act={act} />
            ))}
          </div>
        </details>
      )}
      {isAdmin && <NewCycle act={act} />}
    </>
  );
}

type Act = (fn: () => Promise<unknown>, ok?: string) => Promise<void>;

/** Quantos já votaram, sem dizer em quê. */
export function Turnout({ cycle: c, citizens }: { cycle: Cycle; citizens: number }) {
  const first = c.status === 'etapa1';
  const n = first ? c.turnout1 : c.turnout2;
  const ends = first ? c.stage1EndsAt : c.stage2EndsAt;
  return (
    <div>
      <ProgressBar
        value={Math.min(n, citizens)}
        max={Math.max(1, citizens)}
        label={`${n} de ${Math.max(n, citizens)} ${citizens === 1 ? 'cidadão votou' : 'cidadãos votaram'}`}
      />
      {ends ? <div className="sm">Termina {whenAhead(ends)}.</div> : null}
    </div>
  );
}

function CycleCard({
  cycle: c,
  citizens,
  isAdmin,
  act,
}: {
  cycle: Cycle;
  citizens: number;
  isAdmin: boolean;
  act: Act;
}) {
  const st = STATUS[c.status];
  return (
    <Card
      title={
        <span className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {c.title} <Pill tone={st.tone}>{st.label}</Pill>
        </span>
      }
    >
      {(c.status === 'etapa1' || c.status === 'etapa2') && <Turnout cycle={c} citizens={citizens} />}
      {c.status === 'etapa1' && <Stage1 cycle={c} act={act} />}
      {c.status === 'etapa2' && <Stage2 cycle={c} act={act} />}
      {(c.status === 'encerrado' || c.status === 'rascunho' || c.status === 'cancelado') && (
        <ProposalList cycle={c} isAdmin={isAdmin} act={act} />
      )}
      {c.status === 'encerrado' && c.queue.length > 0 && (
        <>
          <div className="sec">Ordem escolhida</div>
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
            As pesquisas começam nessa ordem, conforme a verba do Ministério de Ciência e Tecnologia.
          </p>
        </>
      )}
      {isAdmin && <CycleAdmin cycle={c} act={act} />}
    </Card>
  );
}

/** O que a proposta é e, sendo pesquisa, o que o país ganha com ela. */
function About({ p }: { p: Proposal }) {
  return (
    <>
      <div className="sm">
        {p.technologyId ? 'Pesquisa' : catLabel(p.category)}
        {p.technologyName && p.technologyName !== p.title ? `: ${p.technologyName}` : ''}
        {p.estCostCents > 0 ? `, custa ${money(p.estCostCents)}` : ''}
      </div>
      {p.summary && <p className="sm">{techAbout(p.summary)}</p>}
      {p.technologyId ? <div>{effectText(p.effects, p.technologyId)}</div> : null}
    </>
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
        <div key={p.id} style={{ margin: '20px 0' }}>
          <div className="between">
            <div className="h">{p.title}</div>
            <Pill tone={p.status === 'rejeitado' ? 'muted' : p.status === 'analise' ? 'warn' : 'ok'}>
              {PSTATUS[p.status]}
            </Pill>
          </div>
          <About p={p} />
          {p.result && (
            <>
              <div style={{ marginTop: 8 }}>
                <ProgressBar value={p.result.yesPct} max={100} />
              </div>
              <div className="sm">
                {pct(p.result.yesPct)} a favor, {p.result.yes} sim, {p.result.no} não, {p.result.blank} em
                branco
                {p.priority ? `, prioridade ${p.priority.rank}ª (${pct(p.priority.sharePct)})` : ''}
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
        <div key={p.id} style={{ margin: '20px 0' }}>
          <div className="h">{p.title}</div>
          <About p={p} />
          <Analysis p={p} />
          <div className="row" style={{ gap: 6 }}>
            {opts.map(([v, label]) => (
              <button
                key={v}
                className={`chip grow ${choices[p.id] === v ? 'on' : ''}`}
                aria-pressed={choices[p.id] === v}
                onClick={() => setChoices({ ...choices, [p.id]: v })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ))}
      <p className="sm">Proposta sem escolha fica em branco, que não conta para aprovar nem para rejeitar.</p>
      <Button
        block
        disabled={!Object.keys(choices).length}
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
          <div className="row" key={id} style={{ margin: '8px 0', gap: 8 }}>
            <span className="grow">
              <b>{i + 1}ª</b>, {p.title}
              <span className="sm"> ({pct(p.result?.yesPct ?? 0)} a favor)</span>
            </span>
            <span className="row" style={{ gap: 8, flex: 'none' }}>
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
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="sec">
        <Lock size={13} /> Administração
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
        <ConfirmButton
          variant="ghost"
          info={{
            icon: <Vote />,
            title: 'Encerrar etapa agora',
            text: 'Quem ainda não votou perde a vez nesta etapa. Os votos já dados são contados.',
            action: {
              label: 'Encerrar etapa',
              run: () =>
                act(
                  () => api(`/admin/snpp/cycles/${c.id}/close-stage`, { method: 'POST' }),
                  'Etapa encerrada',
                ),
            },
          }}
        >
          Encerrar etapa agora
        </ConfirmButton>
      )}
      {c.status === 'encerrado' && c.queue.some((q) => q.status === 'aprovado') && (
        <Button
          onClick={() =>
            act(() => api(`/admin/snpp/cycles/${c.id}/execute`, { method: 'POST' }), 'Fila iniciada')
          }
        >
          Começar na ordem escolhida
        </Button>
      )}
      {c.status !== 'encerrado' && c.status !== 'cancelado' && (
        <ConfirmButton
          variant="ghost"
          info={{
            icon: <X />,
            title: 'Cancelar votação',
            text: 'A votação acaba sem resultado e os votos já dados não contam.',
            action: {
              label: 'Cancelar de vez',
              danger: true,
              run: () =>
                act(() => api(`/admin/snpp/cycles/${c.id}/cancel`, { method: 'POST' }), 'Votação cancelada'),
            },
          }}
        >
          Cancelar votação
        </ConfirmButton>
      )}
    </div>
  );
}

function NewCycle({ act }: { act: Act }) {
  const [title, setTitle] = useState('');
  return (
    <Card title="Nova votação de outro assunto (admin)">
      <p className="sm">Para levar pesquisas a voto, use o botão da aba Ciência: ele monta tudo sozinho.</p>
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
