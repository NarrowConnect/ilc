import {
  RESEARCH_AREAS,
  techProp,
  type EffectKind,
  type AcceleratorKind,
  type ResearchArea,
} from '@nd/shared';
import {
  Check,
  ChevronRight,
  Coins,
  Cpu,
  Factory,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  Lock,
  MapPin,
  PlugZap,
  Shield,
  Sprout,
  Square,
  SquareCheckBig,
  Telescope,
  TrainFront,
  Vote,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { money, when } from '../format';
import { navigate } from '../router';
import { refreshToday } from '../today';
import { Thumb } from '../ui/Art';
import { effectText, techAbout } from './research-text';
import { Act, ConfirmButton, useExplain } from '../ui/Hint';
import { Button, Card, Field, Pill, ProgressBar, Sheet, Spinner, useToast } from '../ui';
import { Turnout, type Cycle } from './Participation';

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
  unlockedCount: number;
  slotList: { name: string; ppPerHour: number; technologyId: string | null }[];
  tree: Tech[];
  accelerators: Record<AcceleratorKind, number>;
}

const STATE: Record<Tech['state'], { label: string; tone: 'ok' | 'gold' | 'info' | 'muted' | 'warn' }> = {
  desbloqueada: { label: 'Pronta', tone: 'ok' },
  ativa: { label: 'Em pesquisa', tone: 'gold' },
  fila: { label: 'Na fila', tone: 'info' },
  suspensa: { label: 'Suspensa', tone: 'warn' },
  disponivel: { label: 'Pode começar', tone: 'info' },
  bloqueada: { label: 'Bloqueada', tone: 'muted' },
};
const AREA_ICON: Record<ResearchArea, LucideIcon> = {
  defesa: Shield,
  industria: Factory,
  infraestrutura: TrainFront,
  saude: HeartPulse,
  educacao: GraduationCap,
  agricultura: Sprout,
  energia: PlugZap,
  computacao: Cpu,
  ciencia: Telescope,
};
type Filter = 'proximas' | 'bloqueadas' | 'prontas';
const FILTERS: { id: Filter; label: string; states: Tech['state'][] }[] = [
  { id: 'proximas', label: 'Próximas', states: ['disponivel', 'fila', 'suspensa'] },
  { id: 'bloqueadas', label: 'Bloqueadas', states: ['bloqueada'] },
  { id: 'prontas', label: 'Prontas', states: ['desbloqueada'] },
];
type Run = (fn: () => Promise<unknown>, ok: string) => Promise<boolean>;

const onMap = (text: string) => text[0]!.toLowerCase() + text.slice(1);

/** Pesquisa do país (doc 20): a votação e o que está em andamento primeiro; o resto a um toque. */
export function Research({ isAdmin }: { isAdmin: boolean }) {
  const toast = useToast();
  const explain = useExplain();
  const [data, setData] = useState<Overview | null>(null);
  const [snpp, setSnpp] = useState<{ citizens: number; cycles: Cycle[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Filter | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const load = useCallback(() => {
    setFailed(false);
    api<Overview>('/research')
      .then(setData)
      .catch(() => setFailed(true));
    // Sem a votação, a tela de pesquisa continua útil.
    api<{ citizens: number; cycles: Cycle[] }>('/snpp')
      .then(setSnpp)
      .catch(() => undefined);
  }, []);
  useEffect(load, [load]);
  if (!data)
    return failed ? (
      <div className="empty">
        Não deu para carregar as pesquisas.{' '}
        <Button variant="secondary" onClick={load}>
          Tentar de novo
        </Button>
      </div>
    ) : (
      <Spinner />
    );

  const run: Run = async (fn, ok) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, 'ok');
      load();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      return false;
    } finally {
      setBusy(false);
    }
  };
  const names = new Map(data.tree.map((t) => [t.id, t.name]));
  const cycle = snpp?.cycles.find(
    (c) => (c.status === 'etapa1' || c.status === 'etapa2') && c.proposals.some((p) => p.technologyId),
  );
  // Resultado que ainda espera a verba: a escolha dos cidadãos não some da tela.
  const last = snpp?.cycles.find((c) => c.status === 'encerrado' && c.proposals.some((p) => p.technologyId));
  const chosen = cycle
    ? []
    : (last?.queue ?? []).filter(
        (q) =>
          q.status === 'aprovado' &&
          data.tree.find((t) => t.id === last!.proposals.find((p) => p.id === q.id)?.technologyId)?.state ===
            'disponivel',
      );
  // Na 2ª etapa, só as aprovadas continuam na disputa.
  const voting = new Set(
    cycle?.proposals
      .filter((p) => cycle.status === 'etapa1' || p.status === 'aprovado')
      .map((p) => p.technologyId),
  );
  const of = (f: Filter) => {
    const states = FILTERS.find((x) => x.id === f)!.states;
    return data.tree.filter((t) => states.includes(t.state));
  };
  const filter = picked ?? FILTERS.find((f) => of(f.id).length)?.id ?? 'proximas';
  const shown = of(filter);
  const active = data.tree.filter((t) => t.state === 'ativa');
  const free = data.slots - data.slotsUsed;
  const tech = data.tree.find((t) => t.id === openId);
  const accelerators = (data.accelerators.pesquisa ?? 0) + (data.accelerators.universal ?? 0);

  const row = (t: Tech) => {
    const Icon = t.state === 'bloqueada' ? Lock : AREA_ICON[t.area];
    const missing = t.prereqs.filter((p) => data.tree.find((x) => x.id === p)?.state !== 'desbloqueada');
    return (
      <button className="it" key={t.id} onClick={() => setOpenId(t.id)}>
        <Icon size={22} color="var(--muted)" />
        <span className="grow">
          <span className="h">{t.name}</span>
          <span className="sm" style={{ display: 'block' }}>
            {t.state === 'bloqueada' && missing.length
              ? `Falta: ${missing.map((p) => names.get(p) ?? p).join(', ')}`
              : effectText(t.effects, t.id)}
          </span>
        </span>
        {voting.has(t.id) ? (
          <Pill tone="gold">Em votação</Pill>
        ) : t.state === 'fila' || t.state === 'suspensa' ? (
          <Pill tone={STATE[t.state].tone}>{STATE[t.state].label}</Pill>
        ) : (
          <ChevronRight size={18} color="var(--muted)" />
        )}
      </button>
    );
  };

  return (
    <>
      <div className="between">
        <h2 className="title">Pesquisa do país</h2>
        <Thumb id="ciencia" size={64} />
      </div>
      <div className="figures">
        {(
          [
            [
              `${data.unlockedCount}/${data.tree.length}`,
              'Prontas',
              'Quantas pesquisas o país já terminou. Pesquisa pronta vale para todos.',
              undefined,
            ],
            [
              free,
              free === 1 ? 'Vaga livre' : 'Vagas livres',
              'Cada vaga toca uma pesquisa por vez e soma pontos sozinha, mesmo sem ninguém ajudar.',
              data.slotList.map((s) => ({
                icon: <FlaskConical />,
                label: s.technologyId ? (names.get(s.technologyId) ?? s.technologyId) : 'Livre',
                value: `${s.ppPerHour.toLocaleString('pt-BR')} pontos/h`,
              })),
            ],
            [
              accelerators,
              'Aceleradores',
              `Você tem ${data.accelerators.pesquisa ?? 0} de pesquisa e ${data.accelerators.universal ?? 0} universais. Eles encurtam o tempo de uma pesquisa em andamento.`,
              undefined,
            ],
          ] as const
        ).map(([v, label, text, rows]) => (
          <button
            key={label}
            onClick={() => explain({ icon: <FlaskConical />, title: label, text, rows: rows && [...rows] })}
          >
            <b>{v}</b>
            <span>{label}</span>
          </button>
        ))}
      </div>

      <VoteBlock
        cycle={cycle}
        chosen={chosen}
        citizens={snpp?.citizens ?? 0}
        tree={data.tree}
        isAdmin={isAdmin}
        run={run}
      />

      <h2 className="sec">Em andamento</h2>
      {active.length ? (
        <div className="stack">
          {active.map((t) => (
            <button className="plain" key={t.id} onClick={() => setOpenId(t.id)}>
              <span className="between">
                <span className="h">{t.name}</span>
                <ChevronRight size={18} color="var(--muted)" />
              </span>
              <span className="sm">{effectText(t.effects, t.id)}</span>
              <ProgressBar
                value={t.project!.ppProgress}
                max={t.project!.ppGoal}
                right={`${t.project!.ppProgress} de ${t.project!.ppGoal} pontos`}
              />
            </button>
          ))}
          <Analysis tree={data.tree} main={!cycle && !isAdmin} onDone={load} />
        </div>
      ) : (
        <div className="empty">
          Nenhuma agora. Quando uma começar, você ajuda daqui e ganha Đ pelo trabalho.
        </div>
      )}

      <h2 className="sec">Todas as pesquisas</h2>
      <div className="chips">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            className={filter === f.id ? 'on' : ''}
            aria-pressed={filter === f.id}
            onClick={() => setPicked(f.id)}
          >
            {f.label} {of(f.id).length}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="empty">
          {filter === 'prontas'
            ? 'A primeira pesquisa pronta aparece aqui.'
            : filter === 'bloqueadas'
              ? 'Nenhuma bloqueada: o caminho está aberto.'
              : 'Nenhuma pode começar agora. Termine as que estão em andamento para abrir outras.'}
        </div>
      ) : filter === 'proximas' ? (
        <div className="list">{shown.map(row)}</div>
      ) : (
        <div>
          {[...new Set(shown.map((t) => t.area))].map((area) => {
            const Icon = AREA_ICON[area];
            const items = shown.filter((t) => t.area === area);
            return (
              <details className="fold" key={`${filter}:${area}`}>
                <summary>
                  <Icon size={22} color="var(--muted)" />
                  <span className="grow">{RESEARCH_AREAS[area]}</span>
                  {items.length}
                </summary>
                <div className="list">{items.map(row)}</div>
              </details>
            );
          })}
        </div>
      )}
      {isAdmin && (
        <details className="fold">
          <summary>
            <span className="grow">Administrar vagas de pesquisa</span>
          </summary>
          <Facilities onChange={load} count={data.slotList.length} />
        </details>
      )}
      <Sheet open={!!tech} onClose={() => setOpenId(null)} title={tech?.name} tall>
        {tech ? (
          <TechDetail
            t={tech}
            names={names}
            voting={voting.has(tech.id)}
            accelerators={data.accelerators}
            isAdmin={isAdmin}
            busy={busy}
            run={run}
          />
        ) : null}
      </Sheet>
    </>
  );
}

/** Tudo de uma pesquisa: o que muda, o que pede e o que dá para fazer com ela. */
function TechDetail({
  t,
  names,
  voting,
  accelerators,
  isAdmin,
  busy,
  run,
}: {
  t: Tech;
  names: Map<string, string>;
  voting: boolean;
  accelerators: Overview['accelerators'];
  isAdmin: boolean;
  busy: boolean;
  run: Run;
}) {
  const prop = techProp(t.id);
  const p = t.project;
  const kind: AcceleratorKind = (accelerators.pesquisa ?? 0) > 0 ? 'pesquisa' : 'universal';
  const post = (path: string) => () => api(path, { method: 'POST' });
  return (
    <div className="stack">
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <Pill tone={STATE[t.state].tone}>{STATE[t.state].label}</Pill>
        {voting ? <Pill tone="gold">Em votação</Pill> : null}
        <span className="sm">{RESEARCH_AREAS[t.area]}</span>
      </div>
      <p style={{ margin: 0 }}>{techAbout(t.description)}</p>
      <div>
        <div className="h">O que muda</div>
        <div>{effectText(t.effects, t.id)}</div>
        {prop ? <div className="sm">No bairro: {onMap(prop.text)}</div> : null}
      </div>
      {t.state !== 'desbloqueada' ? (
        <div>
          <div className="h">O que pede</div>
          <div>
            {t.ppGoal} pontos e {money(t.costCents)} do ministério
          </div>
          {t.prereqs.length ? (
            <div className="sm">Antes dela: {t.prereqs.map((x) => names.get(x) ?? x).join(', ')}</div>
          ) : null}
        </div>
      ) : null}
      {p ? (
        <div>
          <ProgressBar
            value={p.ppProgress}
            max={p.ppGoal}
            label={p.status === 'fila' ? `${p.position}ª na fila` : (p.slotName ?? 'Progresso guardado')}
            right={`${p.ppProgress} de ${p.ppGoal} pontos`}
          />
          {p.status === 'ativo' && p.finishNotBefore ? (
            <div className="sm">Não termina antes de {when(p.finishNotBefore)}</div>
          ) : null}
        </div>
      ) : null}
      {voting ? (
        <Button block onClick={() => navigate('/governo#votacao')}>
          <Vote size={16} /> Ir para a votação
        </Button>
      ) : null}
      {prop && t.state === 'desbloqueada' ? (
        <Button block variant="secondary" onClick={() => navigate(`/mundo#pesquisa/${t.id}`)}>
          <MapPin size={16} /> Ver no mapa
        </Button>
      ) : null}
      {p?.status === 'ativo' && t.regime !== 'militar' && t.regime !== 'estrategica' && p.parcelsRoom > 0 ? (
        <Button
          block
          disabled={busy || (accelerators[kind] ?? 0) < 1}
          onClick={() =>
            run(
              () =>
                api(`/research/projects/${p.id}/accelerate`, { method: 'POST', body: { kind, units: 1 } }),
              'Acelerador aplicado',
            )
          }
        >
          <Zap size={16} />{' '}
          {(accelerators[kind] ?? 0) < 1 ? 'Sem acelerador para usar' : 'Usar um acelerador'}
        </Button>
      ) : null}
      {isAdmin && t.state === 'disponivel' ? (
        <ConfirmButton
          variant="secondary"
          disabled={busy}
          info={{
            icon: <FlaskConical />,
            title: `Começar ${t.name}`,
            text: voting
              ? 'Ela está em votação. Começar agora passa por cima da escolha dos cidadãos.'
              : 'Começa sem votação. Para os cidadãos escolherem, use Levar pesquisas a voto.',
            rows: [{ icon: <Coins />, label: 'Sai do ministério', value: money(t.costCents) }],
            action: {
              label: 'Começar',
              run: () =>
                run(
                  () => api('/admin/research/projects', { method: 'POST', body: { techId: t.id } }),
                  'Pesquisa iniciada',
                ),
            },
          }}
        >
          Começar sem votação
        </ConfirmButton>
      ) : null}
      {isAdmin && p ? (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {p.status === 'ativo' ? (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                run(
                  post(`/admin/research/projects/${p.id}/suspend`),
                  'Pesquisa suspensa: o progresso ficou guardado',
                )
              }
            >
              Suspender
            </Button>
          ) : p.status === 'suspenso' ? (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => run(post(`/admin/research/projects/${p.id}/resume`), 'Pesquisa retomada')}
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
                    () => api(`/admin/research/projects/${p.id}`, { method: 'DELETE' }),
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
  );
}

const MAX_VOTE = 5;

/** A escolha da próxima pesquisa: para todos votarem e, na administração, para abrir a votação. */
function VoteBlock({
  cycle,
  chosen,
  citizens,
  tree,
  isAdmin,
  run,
}: {
  cycle: Cycle | undefined;
  /** Aprovadas na última votação que ainda não começaram, na ordem escolhida. */
  chosen: Cycle['queue'];
  citizens: number;
  tree: Tech[];
  isAdmin: boolean;
  run: Run;
}) {
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  if (cycle) {
    const voted = cycle.status === 'etapa1' ? cycle.votedStage1 : cycle.votedStage2;
    const options = cycle.proposals.filter((p) => cycle.status === 'etapa1' || p.status === 'aprovado');
    return (
      <Card title={cycle.title}>
        <p style={{ margin: 0 }}>{options.map((p) => p.title).join(', ')}</p>
        <Turnout cycle={cycle} citizens={citizens} />
        <Button
          block
          style={{ marginTop: 8 }}
          variant={voted ? 'secondary' : 'primary'}
          onClick={() => navigate('/governo#votacao')}
        >
          {voted ? <Check size={16} /> : <Vote size={16} />}{' '}
          {voted ? 'Você já votou. Ver a votação' : 'Votar'}
        </Button>
      </Card>
    );
  }
  if (chosen.length)
    return (
      <Card title={`Os cidadãos escolheram: ${chosen[0]!.title}`}>
        <p className="sm" style={{ marginTop: 0 }}>
          {chosen.length > 1
            ? `Depois: ${chosen
                .slice(1)
                .map((q) => q.title)
                .join(', ')}. `
            : ''}
          Começa quando o ministério liberar a verba.
        </p>
        <Button
          block
          variant={isAdmin ? 'primary' : 'secondary'}
          onClick={() => navigate('/governo#votacao')}
        >
          {isAdmin ? 'Ver e começar' : 'Ver o resultado'}
        </Button>
      </Card>
    );
  if (!isAdmin) return null;
  const options = tree.filter((t) => t.state === 'disponivel' && t.regime === 'civil');
  const toggle = (id: string) =>
    setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(0, MAX_VOTE)));
  return (
    <>
      <Button block onClick={() => setOpen(true)}>
        <Vote size={16} /> Levar pesquisas a voto
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Levar pesquisas a voto" tall>
        <p className="sm" style={{ marginTop: 0 }}>
          Marque de 2 a {MAX_VOTE}. Todos recebem o aviso e a votação aparece no Início e no mapa.
        </p>
        {options.length < 2 ? (
          <div className="empty">
            São precisas duas pesquisas civis que já possam começar. Agora há {options.length}.
          </div>
        ) : (
          <div className="list talk">
            {options.map((t) => {
              const on = ids.includes(t.id);
              return (
                <button
                  className="it"
                  key={t.id}
                  role="checkbox"
                  aria-checked={on}
                  disabled={!on && ids.length >= MAX_VOTE}
                  onClick={() => toggle(t.id)}
                >
                  {on ? <SquareCheckBig size={22} /> : <Square size={22} color="var(--muted)" />}
                  <span className="grow">
                    <span className="h">{t.name}</span>
                    <span className="sm" style={{ display: 'block' }}>
                      {effectText(t.effects, t.id)}. Custa {money(t.costCents)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <div className="sheet-foot">
          <Button
            block
            disabled={ids.length < 2}
            onClick={async () => {
              const ok = await run(
                () => api('/admin/snpp/research-vote', { method: 'POST', body: { techIds: ids } }),
                'Votação aberta para todos',
              );
              if (ok) {
                setOpen(false);
                setIds([]);
                void refreshToday();
              }
            }}
          >
            {ids.length < 2 ? 'Escolha ao menos duas' : `Abrir votação com ${ids.length}`}
          </Button>
        </div>
      </Sheet>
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
    <Card title="Instalações de pesquisa">
      <p className="sm">Cada instalação ativa soma vagas e pontos por hora (Configuração).</p>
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
function Analysis({ tree, main, onDone }: { tree: Tech[]; main: boolean; onDone: () => void }) {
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
    <Card title="Ajude: Análise de Dados">
      {game && round ? (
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
            Complete cinco sequências. Cada acerto soma pontos à pesquisa e rende Đ a você. Hoje você ainda
            pode somar {today?.remainingPp ?? '–'} de {today?.dailyCap ?? '–'} pontos.
          </p>
          {result ? (
            <p className="sm">
              Nota {result.score}.{' '}
              {result.practice
                ? 'Partida de treino: sem pontos e sem Đ.'
                : `+${result.ppGranted} pontos para a pesquisa e ${money(result.reward.grantedCents)} para você.`}
            </p>
          ) : null}
          {active.length > 1 ? (
            <Field label="Pesquisa">
              <select className="input" value={projectId} onChange={(e) => setPid(e.target.value)}>
                {active.map((t) => (
                  <option key={t.project!.id} value={t.project!.id}>
                    {t.name} ({t.project!.ppProgress}/{t.project!.ppGoal} pontos)
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <Button
            block
            variant={main ? 'primary' : 'secondary'}
            disabled={busy || !projectId}
            onClick={start}
          >
            Começar análise
          </Button>
        </>
      )}
    </Card>
  );
}
