import {
  RESEARCH_AREAS,
  techProp,
  type EffectKind,
  type AcceleratorKind,
  type ResearchArea,
} from '@nd/shared';
import { FlaskConical, Lock, MapPin, X, Zap } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { money, when } from '../format';
import { navigate } from '../router';
import { Thumb } from '../ui/Art';
import { effectText, techAbout } from './research-text';
import { Act, useExplain } from '../ui/Hint';
import { Button, Card, Field, Pill, ProgressBar, Spinner, useToast } from '../ui';

interface Effect {
  kind: EffectKind;
  target: string;
  value: number;
}
interface Project {
  id: string;
  status: 'fila' | 'ativo' | 'suspenso';
  ppProgress: number;
  ppGoal: number;
  passiveShare: number;
  slotName: string | null;
  finishNotBefore: string | null;
  parcelsRoom: number;
  position: number | null;
}
interface Tech {
  id: string;
  area: ResearchArea;
  name: string;
  description: string;
  tier: number;
  ppGoal: number;
  costCents: number;
  regime: 'civil' | 'rotina' | 'militar' | 'estrategica';
  prereqs: string[];
  effects: Effect[];
  state: 'desbloqueada' | 'ativa' | 'fila' | 'suspensa' | 'disponivel' | 'bloqueada';
  project: Project | null;
}
interface Overview {
  slots: number;
  slotsUsed: number;
  ppPerHour: number;
  healthIndex: number;
  unlockedCount: number;
  slotList: { name: string; ppPerHour: number; technologyId: string | null }[];
  tree: Tech[];
  accelerators: Record<AcceleratorKind, number>;
}

const STATE: Record<Tech['state'], { label: string; tone: 'ok' | 'gold' | 'info' | 'muted' | 'warn' }> = {
  desbloqueada: { label: 'Desbloqueada', tone: 'ok' },
  ativa: { label: 'Em pesquisa', tone: 'gold' },
  fila: { label: 'Na fila', tone: 'info' },
  suspensa: { label: 'Suspensa', tone: 'warn' },
  disponivel: { label: 'Disponível', tone: 'warn' },
  bloqueada: { label: 'Bloqueada', tone: 'muted' },
};

const onMap = (text: string) => text[0]!.toLowerCase() + text.slice(1);

/** Pesquisa e Desenvolvimento: árvore, projetos e aceleradores. Doc 20. */
export function Research({ isAdmin }: { isAdmin: boolean }) {
  const toast = useToast();
  const explain = useExplain();
  const [data, setData] = useState<Overview | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    api<Overview>('/research').then(setData);
  }, []);
  useEffect(load, [load]);
  if (!data) return <Spinner />;

  const names = new Map(data.tree.map((t) => [t.id, t.name]));
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, 'ok');
      load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
    } finally {
      setBusy(false);
    }
  };
  const areas = [...new Set(data.tree.map((t) => t.area))];
  const accKind: AcceleratorKind = (data.accelerators.pesquisa ?? 0) > 0 ? 'pesquisa' : 'universal';

  return (
    <>
      <div className="between">
        <h2 className="title">
          {areas.length
            ? `${data.unlockedCount} ${data.unlockedCount === 1 ? 'tecnologia dominada' : 'tecnologias dominadas'}`
            : 'Pesquisa nacional'}
        </h2>
        <Thumb id="ciencia" size={64} />
      </div>
      <div className="figures">
        {(
          [
            [`${data.slotsUsed}/${data.slots}`, 'Vagas', 'Quantas pesquisas o país toca ao mesmo tempo.'],
            [
              data.ppPerHour.toLocaleString('pt-BR'),
              'Pontos/h',
              'Pontos de pesquisa que as vagas ocupadas somam por hora. Cada vaga produz só para a pesquisa dela.',
            ],
            [
              data.healthIndex,
              'Saúde',
              'Índice de saúde do país, de 0 a 100. Sobe com as tecnologias de saúde.',
            ],
            [
              (data.accelerators.pesquisa ?? 0) + (data.accelerators.universal ?? 0),
              'Aceleradores',
              `Você tem ${data.accelerators.pesquisa ?? 0} de pesquisa e ${data.accelerators.universal ?? 0} universais para usar aqui.`,
            ],
          ] as const
        ).map(([v, label, text]) => (
          <button key={label} onClick={() => explain({ icon: <FlaskConical />, title: label, text })}>
            <b>{v}</b>
            <span>{label}</span>
          </button>
        ))}
      </div>
      <Card title="Vagas de pesquisa" className="list">
        {data.slotList.map((s, i) => (
          <div className="it" key={i}>
            <div className="grow">
              <div style={{ fontSize: 14 }}>{s.name}</div>
              <div className="sm">
                {s.technologyId ? (names.get(s.technologyId) ?? s.technologyId) : 'Livre'}
              </div>
            </div>
            <span className="num sm">{s.ppPerHour.toLocaleString('pt-BR')} PP/h</span>
          </div>
        ))}
      </Card>
      <Analysis tree={data.tree} isAdmin={isAdmin} onDone={load} />
      {areas.map((area) => (
        <section key={area}>
          <h2 style={{ fontSize: 18 }}>{RESEARCH_AREAS[area]}</h2>
          <div className="list">
            {data.tree
              .filter((t) => t.area === area)
              .map((t) => (
                <div className="it" key={t.id} style={{ alignItems: 'flex-start' }}>
                  {t.state === 'bloqueada' ? (
                    <Lock size={22} color="var(--muted)" />
                  ) : (
                    <FlaskConical size={22} color="var(--muted)" />
                  )}
                  <div className="grow">
                    <div className="h">
                      {t.name} <Pill tone={STATE[t.state].tone}>{STATE[t.state].label}</Pill>
                    </div>
                    <div className="sm">{techAbout(t.description)}</div>
                    <div className="sm">{effectText(t.effects, t.id)}</div>
                    {techProp(t.id) ? (
                      <div className="sm">No bairro: {onMap(techProp(t.id)!.text)}</div>
                    ) : null}
                    {techProp(t.id) && t.state === 'desbloqueada' ? (
                      <Button
                        variant="secondary"
                        style={{ marginTop: 8 }}
                        onClick={() => navigate(`/mundo#pesquisa/${t.id}`)}
                      >
                        <MapPin size={16} /> Ver no mapa
                      </Button>
                    ) : null}
                    {t.prereqs.length > 0 && t.state === 'bloqueada' ? (
                      <div className="sm">Exige: {t.prereqs.map((p) => names.get(p) ?? p).join(', ')}</div>
                    ) : null}
                    <div className="sm">
                      Precisa de {t.ppGoal} pontos e {money(t.costCents)}
                    </div>
                    {t.project ? (
                      <>
                        <ProgressBar
                          value={t.project.ppProgress}
                          max={t.project.ppGoal}
                          label={
                            t.project.status === 'fila'
                              ? `Fila nº ${t.project.position}`
                              : (t.project.slotName ?? 'Progresso guardado')
                          }
                          right={`${t.project.ppProgress}/${t.project.ppGoal} PP`}
                        />
                        {t.project.status === 'ativo' && t.project.finishNotBefore ? (
                          <div className="sm">Não conclui antes de {when(t.project.finishNotBefore)}</div>
                        ) : null}
                        {t.project.status === 'ativo' &&
                        t.regime !== 'militar' &&
                        t.regime !== 'estrategica' &&
                        t.project.parcelsRoom > 0 ? (
                          <Button
                            disabled={busy || (data.accelerators[accKind] ?? 0) < 1}
                            onClick={() =>
                              run(
                                () =>
                                  api(`/research/projects/${t.project!.id}/accelerate`, {
                                    method: 'POST',
                                    body: { kind: accKind, units: 1 },
                                  }),
                                'Acelerador aplicado',
                              )
                            }
                          >
                            <Zap size={14} /> Acelerar
                          </Button>
                        ) : null}
                      </>
                    ) : null}
                    {isAdmin && t.state === 'disponivel' ? (
                      <Button
                        disabled={busy}
                        onClick={() =>
                          run(
                            () => api('/admin/research/projects', { method: 'POST', body: { techId: t.id } }),
                            'Pesquisa iniciada',
                          )
                        }
                      >
                        Iniciar pesquisa
                      </Button>
                    ) : null}
                    {isAdmin && t.project ? (
                      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                        {t.project.status === 'ativo' ? (
                          <Button
                            variant="secondary"
                            disabled={busy}
                            onClick={() =>
                              run(
                                () =>
                                  api(`/admin/research/projects/${t.project!.id}/suspend`, {
                                    method: 'POST',
                                  }),
                                'Pesquisa suspensa: o progresso ficou guardado',
                              )
                            }
                          >
                            Suspender
                          </Button>
                        ) : t.project.status === 'suspenso' ? (
                          <Button
                            disabled={busy}
                            onClick={() =>
                              run(
                                () =>
                                  api(`/admin/research/projects/${t.project!.id}/resume`, {
                                    method: 'POST',
                                  }),
                                'Pesquisa retomada',
                              )
                            }
                          >
                            Retomar
                          </Button>
                        ) : null}
                        <Act
                          className="btn btn-ghost"
                          disabled={busy}
                          info={{
                            icon: <X />,
                            title: `Cancelar ${t.name}`,
                            text: 'Os pontos de todos que contribuíram se perdem e os aceleradores não voltam. Volta ao ministério só a parte do custo que ainda não foi consumida. Para parar por um tempo, prefira suspender.',
                            action: {
                              label: 'Cancelar de vez',
                              danger: true,
                              run: () =>
                                run(
                                  () =>
                                    api(`/admin/research/projects/${t.project!.id}`, { method: 'DELETE' }),
                                  'Projeto cancelado',
                                ),
                            },
                          }}
                        >
                          Cancelar
                        </Act>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
          </div>
        </section>
      ))}
      {isAdmin && <Facilities onChange={load} count={data.slotList.length} />}
    </>
  );
}

interface Facility {
  id: string;
  kind: 'universidade' | 'laboratorio';
  name: string;
  active: boolean;
}

function Facilities({ onChange, count }: { onChange: () => void; count: number }) {
  const toast = useToast();
  const [items, setItems] = useState<Facility[]>([]);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Facility['kind']>('universidade');
  const refresh = useCallback(() => {
    api<{ items: Facility[] }>('/admin/research/facilities').then((r) => setItems(r.items));
  }, []);
  useEffect(refresh, [refresh, count]);
  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      refresh();
      onChange();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
    }
  };
  return (
    <Card title="Instalações de pesquisa (admin)">
      <p className="sm">Cada instalação ativa soma vagas e PP por hora (Configuração).</p>
      {items.map((f) => (
        <div className="between" key={f.id} style={{ margin: '6px 0' }}>
          <span>
            {f.name}, {f.kind}
          </span>
          <Button
            variant="ghost"
            onClick={() =>
              act(() =>
                api(`/admin/research/facilities/${f.id}`, { method: 'PATCH', body: { active: !f.active } }),
              )
            }
          >
            {f.active ? 'Desativar' : 'Ativar'}
          </Button>
        </div>
      ))}
      <Field label="Nome">
        <input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Tipo">
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value as Facility['kind'])}>
          <option value="universidade">Universidade</option>
          <option value="laboratorio">Laboratório</option>
        </select>
      </Field>
      <Button
        block
        disabled={name.trim().length < 3}
        onClick={() =>
          act(() => api('/admin/research/facilities', { method: 'POST', body: { kind, name } })).then(() =>
            setName(''),
          )
        }
      >
        Criar instalação
      </Button>
    </Card>
  );
}

interface Round {
  sequence: number[];
  options: number[];
}
interface Played {
  score: number;
  ppGranted: number;
  practice: boolean;
  reward: { grantedCents: number };
}

/** Análise de Dados (F6-7): PP ativo. O servidor decide PP e Đ pela nota. */
function Analysis({ tree, isAdmin, onDone }: { tree: Tech[]; isAdmin: boolean; onDone: () => void }) {
  const toast = useToast();
  const active = tree.filter((t) => t.project?.status === 'ativo');
  const [pid, setPid] = useState('');
  const [today, setToday] = useState<{ remainingPp: number; dailyCap: number } | null>(null);
  const [game, setGame] = useState<{ id: string; rounds: Round[] } | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [result, setResult] = useState<Played | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(() => {
    api<{ remainingPp: number; dailyCap: number }>('/research/active').then(setToday);
  }, []);
  useEffect(refresh, [refresh]);
  const projectId = pid || active[0]?.project?.id || '';

  const start = async () => {
    setBusy(true);
    setResult(null);
    try {
      const s = await api<{ sessionId: string; public: { rounds: Round[] } }>(
        '/activities/pesquisa.analise/sessions',
        { method: 'POST' },
      );
      setGame({ id: s.sessionId, rounds: s.public.rounds });
      setAnswers([]);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível começar', 'danger');
    } finally {
      setBusy(false);
    }
  };
  const answer = async (i: number) => {
    if (!game) return;
    const next = [...answers, i];
    setAnswers(next);
    if (next.length < game.rounds.length) return;
    setBusy(true);
    try {
      const r = await api<Played>(`/research/sessions/${game.id}/finish`, {
        method: 'POST',
        body: { submission: { answers: next }, projectId },
      });
      setResult(r);
      setGame(null);
      refresh();
      onDone();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      setGame(null);
    } finally {
      setBusy(false);
    }
  };

  const round = game ? game.rounds[answers.length] : null;
  return (
    <Card title="Contribuir: Análise de Dados">
      {active.length === 0 ? (
        <p className="sm">
          Nenhuma pesquisa em andamento no país: não há dados para analisar.{' '}
          {isAdmin
            ? 'Inicie uma na lista abaixo e a análise abre para todos.'
            : 'A análise abre quando o governo iniciar uma.'}
        </p>
      ) : game && round ? (
        <>
          <ProgressBar
            value={answers.length}
            max={game.rounds.length}
            label={`Rodada ${answers.length + 1}`}
          />
          <p className="sm">Qual é o próximo termo?</p>
          <div className="num" style={{ fontSize: 22, margin: '8px 0', overflowWrap: 'anywhere' }}>
            {round.sequence.join(', ')}, ?
          </div>
          <div className="grid2">
            {round.options.map((o, i) => (
              <Button key={i} variant="ghost" disabled={busy} onClick={() => answer(i)}>
                {o}
              </Button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="sm">
            Cinco sequências. Acertar leva PP ao projeto escolhido e rende Đ pelo trabalho. Hoje ainda cabem{' '}
            {today?.remainingPp ?? '–'} de {today?.dailyCap ?? '–'} PP.
          </p>
          {result ? (
            <p className="sm">
              Nota {result.score}.{' '}
              {result.practice
                ? 'Partida de treino: sem PP e sem Đ.'
                : `+${result.ppGranted} PP ao projeto e ${money(result.reward.grantedCents)} para você.`}
            </p>
          ) : null}
          <Field label="Projeto">
            <select className="input" value={projectId} onChange={(e) => setPid(e.target.value)}>
              {active.map((t) => (
                <option key={t.project!.id} value={t.project!.id}>
                  {t.name} ({t.project!.ppProgress}/{t.project!.ppGoal} PP)
                </option>
              ))}
            </select>
          </Field>
          <Button block disabled={busy || !projectId} onClick={start}>
            Começar análise
          </Button>
        </>
      )}
    </Card>
  );
}
