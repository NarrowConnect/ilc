import { BANNER, PRODUCTS, TOWN_MATERIALS, type TownMaterial, type TownWorkSpec } from '@nd/shared';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  Clock,
  Droplets,
  Factory,
  GraduationCap,
  Hammer,
  HeartPulse,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBasket,
  Siren,
  Smile,
  Users,
  Vote,
  Wheat,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { ago, money, when, whenAhead } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { play } from '../sound';
import { Button, Card, Field, LoadFail, Pill, ProgressBar, Spinner, Tabs, Toggle, useToast } from '../ui';
import { celebrate } from '../ui/celebrate';
import { ConfirmButton, useExplain } from '../ui/Hint';
import { siteKind } from '../world/models';
import { kindThumbs } from '../world/thumbs';
import { bestGift, giftNet, helpText, type Stock, type WorkNeeds } from './town-rules';
import './Town.css';

interface Attribute {
  id: string;
  name: string;
  value: number;
  band: 'alta' | 'normal' | 'baixa';
  pct: number;
  nearLow: boolean;
  change: number | null;
}
interface WorkCard {
  id: string;
  name: string;
  kind: string;
  days: number;
  /** Nulo na obra que abre algo novo; `brings` diz o quê. */
  attribute: string | null;
  brings: string | null;
  points: number;
}
interface Helper {
  name: string | null;
  mine: boolean;
  career: string | null;
  days: number;
  tabua: number;
  aco: number;
}
interface Work extends WorkCard {
  status: 'verba' | 'em_obra';
  needs: WorkNeeds;
  done: WorkNeeds;
  prices: Record<TownMaterial, number>;
  icBps: number;
  budgetCents: number;
  readyAt: string | null;
  stage: 1 | 2 | 3;
  full: boolean;
  helpers: Helper[];
  helpXp: number;
  minHelpQty: number;
  stocks: Stock[];
}
interface Overview {
  open: boolean;
  population: number;
  attributes: Attribute[];
  bands: {
    low: number;
    high: number;
    highPct: number;
    lowPct: number;
    maxBonusPct: number;
    maxPenaltyPct: number;
  };
  /** Ocorrências resolvidas hoje e os pontos de Segurança que valem. */
  calls: { solved: number; points: number; max: number };
  quizzes: { today: number; points: number; perPoint: number; max: number };
  bonusPct: number;
  phase: { level: number; name: string; next: { name: string; works: number } | null; done: number };
  poll: { id: string; endsAt: string; voted: boolean; options: WorkCard[] } | null;
  work: Work | null;
  today: 'obra' | 'projeto' | 'pronto' | 'sem_missao';
  finished: { id: string; name: string; kind: string | null; closedAt: string; helpers: Helper[] }[];
  admin: {
    grown: boolean;
    ministryCents: number;
    works: { id: string; name: string; kind: string; spec: TownWorkSpec | null; status: string | null }[];
  } | null;
}

type Tab = 'bairro' | 'obra' | 'prontas' | 'admin';
const tabFromHash = (): Tab | null => {
  const h = location.hash.slice(1);
  return h === 'votacao' || h === 'obra' ? 'obra' : h === 'prontas' ? 'prontas' : null;
};
const ICONS: Record<string, typeof Droplets> = {
  agua_esgoto: Droplets,
  saude: HeartPulse,
  comida: Wheat,
  educacao: GraduationCap,
  seguranca: ShieldCheck,
  felicidade: Smile,
};
const STAGES = { 1: 'Fundação', 2: 'Estrutura', 3: 'Acabamento' };
const pct = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`;
const num = (n: number) => n.toLocaleString('pt-BR');
const daysText = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`;

/** Nosso bairro (doc 53): como ele está, a obra em andamento ou a votação, e as obras prontas. */
export default function Town() {
  const { me } = useSession();
  const isAdmin = me?.user.roles.includes('admin') ?? false;
  const [data, setData] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>(() => tabFromHash() ?? 'bairro');
  useEffect(() => {
    const on = (e: PopStateEvent) => !e.isTrusted && setTab((t) => tabFromHash() ?? t);
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await api<Overview>('/town'));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  return (
    <>
      <TopBar title="Nosso bairro" subtitle={data ? `${num(data.population)} habitantes` : undefined} back />
      <main className="page">
        {failed && !data ? (
          <LoadFail retry={() => void load()} />
        ) : !data ? (
          <Spinner retry={() => void load()} />
        ) : !data.open && !isAdmin ? (
          <Card>
            <h2 className="title">As obras ainda não começaram</h2>
            <p className="muted" style={{ marginBottom: 0 }}>
              Logo os cidadãos vão escolher e construir juntos as obras do bairro.
            </p>
          </Card>
        ) : (
          <>
            <Tabs
              tabs={[
                { id: 'bairro', label: 'Bairro' },
                { id: 'obra', label: data.poll ? 'Votação' : 'Obra' },
                { id: 'prontas', label: `Prontas ${data.phase.done || ''}`.trim() },
                ...(isAdmin ? [{ id: 'admin' as const, label: 'Administrar' }] : []),
              ]}
              value={tab}
              onChange={setTab}
            />
            {tab === 'bairro' && <Attributes data={data} go={() => setTab('obra')} />}
            {tab === 'obra' &&
              (data.poll ? (
                <Poll key={data.poll.id} poll={data.poll} reload={load} />
              ) : data.work ? (
                <Site work={data.work} today={data.today} reload={load} />
              ) : (
                <Card>
                  <h2 className="title">Nenhuma obra agora</h2>
                  <p className="muted" style={{ marginBottom: 0 }}>
                    A próxima votação aparece aqui em poucos minutos, quando houver obra liberada.
                  </p>
                </Card>
              ))}
            {tab === 'prontas' && <Finished data={data} go={() => setTab('obra')} />}
            {tab === 'admin' && data.admin && <Admin data={data} admin={data.admin} reload={load} />}
          </>
        )}
      </main>
    </>
  );
}

// ───────────── Bairro ─────────────

function Attributes({ data, go }: { data: Overview; go: () => void }) {
  const explain = useExplain();
  const { bands: b, phase } = data;
  return (
    <>
      <section>
        <div className="between">
          <span className="sm">Produção das empresas</span>
          <Pill tone="muted">
            Nível {['I', 'II', 'III', 'IV'][phase.level - 1]}, {phase.name}
          </Pill>
        </div>
        <div className={`big ${data.bonusPct > 0 ? 'pos' : data.bonusPct < 0 ? 'neg' : ''}`}>
          {data.bonusPct ? pct(data.bonusPct) : 'Normal'}
        </div>
        <p className="sm" style={{ margin: '4px 0 0' }}>
          Em {b.high} ou mais, cada atributo soma {b.highPct}%. Abaixo de {b.low}, tira {b.lowPct}%.
        </p>
      </section>
      <section aria-label="Atributos do bairro">
        {data.attributes.map((a) => {
          const Icon = ICONS[a.id] ?? Smile;
          const text =
            a.band === 'alta'
              ? `Alta: ${pct(a.pct)} de produção`
              : a.band === 'baixa'
                ? `Baixa: ${pct(a.pct)} de produção`
                : a.nearLow
                  ? 'Perto de ficar baixa'
                  : 'Normal';
          return (
            <button
              key={a.id}
              className={`town-attr ${a.band}`}
              onClick={() =>
                explain({
                  icon: <Icon />,
                  title: a.name,
                  text: ABOUT[a.id],
                  rows: [
                    { icon: <Icon />, label: 'Agora', value: `${a.value} de 100` },
                    ...(a.change === null
                      ? []
                      : [
                          {
                            icon: a.change < 0 ? <ArrowDown /> : <ArrowUp />,
                            label: 'Desde ontem',
                            value: a.change ? `${a.change > 0 ? '+' : '−'}${Math.abs(a.change)}` : 'Igual',
                          },
                        ]),
                    { icon: <Factory />, label: 'Na produção', value: a.pct ? pct(a.pct) : 'Não muda' },
                    ...(a.id === 'educacao'
                      ? [
                          {
                            icon: <GraduationCap />,
                            label: 'Quizzes de hoje',
                            value: `${data.quizzes.today}, valem ${data.quizzes.points} de ${data.quizzes.max}`,
                          },
                        ]
                      : []),
                    ...(a.id === 'seguranca' && data.calls.max
                      ? [
                          {
                            icon: <Siren />,
                            label: 'Ocorrências de hoje',
                            value: `${data.calls.solved}, valem ${data.calls.points} de ${data.calls.max}`,
                          },
                        ]
                      : []),
                  ],
                  ...(a.id === 'seguranca' && data.calls.max
                    ? { action: { label: 'Ver ocorrências', run: () => navigate('/ocorrencias') } }
                    : {}),
                })
              }
            >
              <span className="top">
                <Icon size={24} />
                <span className="grow">
                  <span className="h">{a.name}</span>
                  <br />
                  <span className="sm">{text}</span>
                </span>
                {a.change ? (
                  <span className={a.change > 0 ? 'pos' : 'neg'} aria-label="Desde ontem">
                    {a.change > 0 ? '+' : '−'}
                    {Math.abs(a.change)}
                  </span>
                ) : null}
                <b>{a.value}</b>
              </span>
              <span className="town-bar" aria-hidden>
                <span style={{ width: `${a.value}%` }} />
                <i style={{ left: `${b.low}%` }} />
                <i style={{ left: `${b.high}%` }} />
              </span>
            </button>
          );
        })}
      </section>
      {phase.next ? (
        <ProgressBar
          value={phase.done}
          max={phase.next.works}
          label={`Obras para virar ${phase.next.name}`}
          right={`${phase.done} de ${phase.next.works}`}
        />
      ) : null}
      {data.poll || data.work ? (
        <Button block onClick={go}>
          {data.poll ? (data.poll.voted ? 'Ver a votação' : 'Escolher a próxima obra') : 'Ajudar na obra'}
        </Button>
      ) : null}
    </>
  );
}
const ABOUT: Record<string, string> = {
  agua_esgoto: 'A média entre quem tem água e quem tem esgoto. Cai quando chega gente e não há obra nova.',
  saude: 'Quantos habitantes têm atendimento. As pesquisas de saúde também somam aqui.',
  comida: 'Quantos habitantes encontram comida perto de casa.',
  educacao: 'Quantos habitantes têm vaga. Os quizzes que todos terminam no dia somam pontos até meia-noite.',
  seguranca: 'Quantos habitantes têm proteção por perto. Cada ocorrência resolvida soma até a meia-noite.',
  felicidade: 'Metade vem dos outros cinco atributos, metade do lazer.',
};

// ───────────── Votação ─────────────

function Poll({ poll, reload }: { poll: NonNullable<Overview['poll']>; reload: () => Promise<void> }) {
  const toast = useToast();
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pics = useMemo(() => kindThumbs(poll.options.map((o) => o.kind)), [poll]);
  const chosen = poll.options.find((o) => o.id === pick);
  const send = async () => {
    setBusy(true);
    try {
      await api(`/town/polls/${poll.id}/vote`, { body: { work: pick } });
      play('voto');
      toast('Voto registrado', 'ok');
      await reload();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível votar', 'danger');
      void reload();
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div>
        <h2 className="title">{poll.voted ? 'Seu voto está guardado' : 'Escolha a próxima obra'}</h2>
        <p className="sm row" style={{ margin: '6px 0 0', gap: 6 }}>
          <Clock size={16} /> Termina {whenAhead(poll.endsAt)}. O voto é secreto.
        </p>
      </div>
      <div className="stack" role="radiogroup" aria-label="Obras em votação">
        {poll.options.map((o) => (
          <button
            key={o.id}
            className="town-opt"
            role="radio"
            aria-checked={o.id === pick}
            disabled={poll.voted}
            onClick={() => setPick(o.id)}
          >
            {pics[o.kind] ? <img src={pics[o.kind]} alt="" /> : null}
            <span className="grow">
              <span className="h">{o.name}</span>
              <br />
              <span className="sm">
                {o.attribute ? `${o.attribute}: +${o.points} pontos` : o.brings}
                <br />
                {daysText(o.days)} ou mais
              </span>
            </span>
          </button>
        ))}
      </div>
      <p className="sm" style={{ margin: 0 }}>
        O resultado aparece no fim. A mais votada começa logo, e as outras voltam na próxima votação. Sem
        votos ou com empate, vence a primeira da lista.
      </p>
      {poll.voted ? null : (
        <ConfirmButton
          disabled={busy || !chosen}
          info={{
            icon: <Vote />,
            title: chosen ? `Votar em ${chosen.name}` : 'Escolha uma obra',
            text: 'Você vota uma vez, e o voto não pode ser trocado.',
            action: { label: 'Confirmar meu voto', run: send },
          }}
        >
          {chosen ? `Votar em ${chosen.name}` : 'Escolha uma obra'}
        </ConfirmButton>
      )}
    </>
  );
}

// ───────────── Obra ─────────────

function Site({
  work: w,
  today,
  reload,
}: {
  work: Work;
  today: Overview['today'];
  reload: () => Promise<void>;
}) {
  const toast = useToast();
  const { me } = useSession();
  const best = bestGift(w.stocks, w.needs, w.done, w.prices);
  const [choice, setChoice] = useState<{ company: string; product: TownMaterial } | null>(null);
  const [qty, setQty] = useState('');
  const [busy, setBusy] = useState(false);
  // A mesma chave até a entrega dar certo: tentar de novo não entrega duas vezes.
  const key = useRef<string>(crypto.randomUUID());
  const kind = w.status === 'em_obra' ? siteKind(w.kind, w.stage) : w.kind;
  const pic = useMemo(() => kindThumbs([kind])[kind], [kind]);

  const act = async (fn: () => Promise<string>) => {
    setBusy(true);
    try {
      toast(await fn(), 'ok');
      play('obra');
      await reload();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      void reload();
    } finally {
      setBusy(false);
    }
  };
  if (w.status === 'verba')
    return (
      <>
        <div className="town-pic">{pic ? <img src={pic} alt="" /> : null}</div>
        <div>
          <h2 className="title">{w.name}</h2>
          <p className="muted" style={{ margin: '6px 0 0' }}>
            Escolhida pelos cidadãos. A obra abre assim que o Ministério da Infraestrutura tiver a verba do
            material{w.budgetCents ? `, de ${money(w.budgetCents)}` : ''}.
          </p>
        </div>
      </>
    );

  const company = w.stocks.find((s) => s.id === choice?.company) ?? best?.company;
  const product = choice?.product ?? best?.product ?? 'tabua';
  const max = company ? Math.min(company[product], w.needs[product] - w.done[product]) : 0;
  const amount = qty === '' ? max : Math.floor(Number(qty));
  const valid = Number.isInteger(amount) && amount > 0 && amount <= max;
  const unit = (p: TownMaterial, n: number) =>
    p === 'aco' ? `${num(n)} kg de aço` : `${num(n)} ${n === 1 ? 'tábua' : 'tábuas'}`;
  const net = valid ? giftNet(w.prices[product], amount, w.icBps) : 0;

  const give = () =>
    act(async () => {
      const r = await api<{ netCents: number }>(`/town/works/${w.id}/material`, {
        body: { companyId: company!.id, product, qty: amount, key: key.current },
      });
      key.current = crypto.randomUUID();
      setQty('');
      setChoice(null);
      return `Entregue. A empresa recebeu ${money(r.netCents)}`;
    });
  const workDay = () =>
    act(async () => {
      await api(`/town/works/${w.id}/work`, { body: {} });
      return 'Seu dia de trabalho entrou na obra';
    });

  const want: TownMaterial = w.needs.tabua > w.done.tabua ? 'tabua' : 'aco';
  const rows: [string, number, number, string][] = [
    [PRODUCTS.tabua.name, w.done.tabua, w.needs.tabua, ''],
    [PRODUCTS.aco.name, w.done.aco, w.needs.aco, ' kg'],
    ['Dias de trabalho', w.done.work, w.needs.work, ''],
  ];
  const wait = w.readyAt && Date.parse(w.readyAt) > Date.now();
  return (
    <>
      <div className="town-pic">
        {pic ? <img src={pic} alt="" /> : null}
        <span className="pill-over">
          <Hammer size={16} /> Fase {w.stage} de 3: {STAGES[w.stage].toLowerCase()}
        </span>
      </div>
      <div>
        <h2 className="title">{w.name}</h2>
        <p className="sm" style={{ margin: '4px 0 0' }}>
          {w.attribute ? `${w.attribute}: +${w.points} pontos quando ficar pronta` : w.brings}
        </p>
      </div>
      <div className="stack" style={{ gap: 16 }}>
        {rows
          .filter(([, , need]) => need > 0)
          .map(([label, done, need, u]) => (
            <ProgressBar
              key={label}
              value={done}
              max={need}
              label={label}
              right={`${num(done)} de ${num(need)}${u}`}
            />
          ))}
        <div className="between">
          <span className="sm">Tempo mínimo</span>
          <span className="row" style={{ gap: 6 }}>
            {wait ? <Clock size={17} /> : <Check size={17} />}
            {wait ? whenAhead(w.readyAt!) : 'Cumprido'}
          </span>
        </div>
      </div>
      {w.full ? (
        <Card>
          <div className="h">Tudo entregue!</div>
          <div className="sm">
            {wait
              ? `O prédio fica pronto ${whenAhead(w.readyAt!)}.`
              : 'O prédio fica pronto em poucos minutos.'}
          </div>
        </Card>
      ) : null}

      {w.needs.tabua > w.done.tabua || w.needs.aco > w.done.aco ? (
        <section className="stack">
          <h3 className="sec">Entregar material</h3>
          {company ? (
            <>
              {w.stocks.length > 1 ? (
                <Field label="Empresa">
                  <select
                    className="input"
                    value={company.id}
                    onChange={(e) => {
                      setChoice({ company: e.target.value, product });
                      setQty('');
                    }}
                  >
                    {w.stocks.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
              <Tabs
                tabs={TOWN_MATERIALS.map((p) => ({ id: p, label: `${PRODUCTS[p].name} ${num(company[p])}` }))}
                value={product}
                onChange={(p) => {
                  setChoice({ company: company.id, product: p });
                  setQty('');
                }}
              />
              {max > 0 ? (
                <>
                  <Field label={`Quantidade, até ${num(max)}`}>
                    <input
                      className="input"
                      inputMode="numeric"
                      value={qty === '' ? String(max) : qty}
                      onChange={(e) => setQty(e.target.value.replace(/\D/g, '') || '0')}
                    />
                  </Field>
                  <ConfirmButton
                    disabled={busy || !valid}
                    info={{
                      icon: <PackageCheck />,
                      title: `Entregar ${unit(product, valid ? amount : 0)}`,
                      text: 'O governo paga pelo preço de compra do Mercado Nacional.',
                      rows: [
                        { icon: <Factory />, label: 'Sai de', value: company.name },
                        { icon: <PackageCheck />, label: 'A empresa recebe, já sem o IC', value: money(net) },
                      ],
                      action: { label: 'Entregar', run: give },
                    }}
                  >
                    {valid ? `Entregar por ${money(net)}` : 'Informe a quantidade'}
                  </ConfirmButton>
                </>
              ) : (
                <p className="sm" style={{ margin: 0 }}>
                  {w.needs[product] <= w.done[product]
                    ? 'A obra já recebeu tudo deste material.'
                    : `${company.name} não tem este material no depósito.`}
                </p>
              )}
            </>
          ) : (
            <p className="sm" style={{ margin: 0 }}>
              Nenhuma empresa sua tem tábua nem aço. A serraria faz tábua e a siderúrgica faz aço.
            </p>
          )}
          <Button block variant="secondary" onClick={() => navigate(`/recursos#${want}`)}>
            <ShoppingBasket size={20} /> Comprar recursos do dia
          </Button>
        </section>
      ) : null}

      {w.done.work < w.needs.work ? (
        <section className="stack">
          <h3 className="sec">Trabalhar na obra</h3>
          {today === 'pronto' ? (
            <ConfirmButton
              variant={best ? 'secondary' : 'primary'}
              disabled={busy}
              info={{
                icon: <Hammer />,
                title: 'Dar o dia de hoje à obra',
                text: 'Sua missão de hoje vale um dia de trabalho. Ele vai para esta obra ou para um projeto nacional, não para os dois.',
                action: { label: 'Trabalhar na obra', run: workDay },
              }}
            >
              Dar o meu dia de trabalho
            </ConfirmButton>
          ) : today === 'sem_missao' ? (
            <div className="list">
              <button className="it" onClick={() => navigate('/carreiras')}>
                <GraduationCap size={22} color="var(--muted)" />
                <span className="grow">Cumpra hoje uma missão da sua carreira para trabalhar aqui.</span>
                <ChevronRight size={18} color="var(--muted)" />
              </button>
            </div>
          ) : (
            <p className="row" style={{ margin: 0 }}>
              <Check size={20} color="var(--ok)" />
              {today === 'obra'
                ? 'Seu dia de hoje já está na obra. Volte amanhã.'
                : 'Seu dia de hoje foi para um projeto nacional.'}
            </p>
          )}
        </section>
      ) : null}

      <section>
        <h3 className="sec">Quem está ajudando</h3>
        <Helpers list={w.helpers} empty="Seja a primeira pessoa a ajudar." limit={5} />
        <p className="sm">
          Quem der um dia de trabalho ou {w.minHelpQty} unidades de material recebe {w.helpXp} XP de carreira
          no fim, e o nome entra na placa se {me ? 'você' : 'a pessoa'} deixar o nome aparecer no terreno.
        </p>
      </section>
    </>
  );
}

function Helpers({ list, empty, limit }: { list: Helper[]; empty: string; limit?: number }) {
  const [all, setAll] = useState(false);
  if (!list.length) return <p className="muted">{empty}</p>;
  const shown = all || !limit ? list : list.slice(0, limit);
  return (
    <div className="list">
      {shown.map((h, i) => (
        <div className="it" key={i}>
          <Users size={20} color="var(--muted)" />
          <div className="grow">
            <div className="h">
              {h.mine ? 'Você' : (h.name ?? 'Cidadão')}
              {h.career ? <span className="sm">, {h.career}</span> : null}
            </div>
            <div className="sm">{helpText(h)}</div>
          </div>
        </div>
      ))}
      {shown.length < list.length ? (
        <Button variant="ghost" onClick={() => setAll(true)}>
          Ver mais {list.length - shown.length}
        </Button>
      ) : null}
    </div>
  );
}

// ───────────── Prontas ─────────────

function Finished({ data, go }: { data: Overview; go: () => void }) {
  const pics = useMemo(
    () => kindThumbs(data.finished.flatMap((f) => (f.kind ? [f.kind] : []))),
    [data.finished],
  );
  // Obra nova desde a última visita: uma comemoração só.
  useEffect(() => {
    const last = data.finished[0];
    if (!last) return;
    try {
      if (localStorage.getItem('nd_bairro_obra') === last.id) return;
      localStorage.setItem('nd_bairro_obra', last.id);
    } catch {
      return;
    }
    if (last.helpers.some((h) => h.mine)) celebrate();
  }, [data.finished]);
  if (!data.finished.length)
    return (
      <Card>
        <h2 className="title">Nenhuma obra pronta ainda</h2>
        <p className="muted">Cada obra pronta fica aqui, com a placa de quem ajudou.</p>
        <Button block variant="secondary" onClick={go}>
          {data.poll ? 'Ver a votação' : 'Ver a obra'}
        </Button>
      </Card>
    );
  return (
    <>
      {data.finished.map((f) => (
        <section key={f.id}>
          <div className="row">
            {f.kind && pics[f.kind] ? <img className="town-mini" src={pics[f.kind]} alt="" /> : null}
            <div className="grow">
              <h2 className="town-name">{f.name}</h2>
              <div className="sm">Pronta {ago(f.closedAt)}</div>
            </div>
          </div>
          <Helpers list={f.helpers} empty="Sem registro de ajuda." limit={5} />
        </section>
      ))}
      <Button block variant="secondary" onClick={() => navigate('/mundo')}>
        <MapPin size={18} /> Ver no mapa
      </Button>
    </>
  );
}

// ───────────── Administrar ─────────────

const STATUS: Record<string, string> = {
  verba: 'Esperando verba',
  em_obra: 'Em obra',
  concluida: 'Pronta',
};

function Admin({
  data,
  admin,
  reload,
}: {
  data: Overview;
  admin: NonNullable<Overview['admin']>;
  reload: () => Promise<void>;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const save = async (path: string, init: { method?: string; body: unknown }, ok: string) => {
    setBusy(true);
    try {
      await api(path, init);
      toast(ok, 'ok');
      await reload();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível salvar', 'danger');
    } finally {
      setBusy(false);
    }
  };
  const setting = (key: string, value: unknown, ok: string) =>
    save(`/admin/settings/${key}`, { method: 'PATCH', body: { value } }, ok);
  const release = (id: string, open: boolean) =>
    setting(
      'town.works',
      Object.fromEntries(
        admin.works.flatMap((w) => (w.spec ? [[w.id, w.id === id ? { ...w.spec, open } : w.spec]] : [])),
      ),
      open ? 'Obra liberada para votação' : 'Obra fora das próximas votações',
    );
  return (
    <>
      <ConfirmButton
        variant={data.open ? 'secondary' : 'primary'}
        disabled={busy}
        info={{
          icon: <Hammer />,
          title: data.open ? 'Pausar o bairro' : 'Abrir o bairro',
          text: data.open
            ? 'Para a votação, as entregas e o efeito na produção. Nada do que já foi feito se perde.'
            : 'A primeira votação abre em até 5 minutos, e os atributos passam a valer na produção de todas as empresas.',
          blocked: !data.open && !admin.grown ? 'Troque o mapa em Mundo, Construir, antes de abrir.' : null,
          action: {
            label: data.open ? 'Pausar' : 'Abrir',
            danger: data.open,
            run: () =>
              setting('town.open', data.open ? 0 : 1, data.open ? 'Bairro pausado' : 'Bairro aberto'),
          },
        }}
      >
        {data.open ? 'Pausar o bairro' : 'Abrir o bairro'}
      </ConfirmButton>
      <div className="between">
        <span className="sm">Verba da Infraestrutura</span>
        <b>{money(admin.ministryCents)}</b>
      </div>
      <Banners />
      {data.work ? (
        <ConfirmButton
          variant="danger"
          disabled={busy}
          info={{
            icon: <X />,
            title: `Cancelar ${data.work.name}`,
            text: 'O prédio sai do mapa e a verba que sobrou volta ao ministério. O material entregue já foi pago e não volta.',
            action: {
              label: 'Cancelar a obra',
              danger: true,
              run: () => save(`/admin/town/works/${data.work!.id}/cancel`, { body: {} }, 'Obra cancelada'),
            },
          }}
        >
          Cancelar {data.work.name}
        </ConfirmButton>
      ) : null}
      <section>
        <h3 className="sec">Obras liberadas</h3>
        <div className="list">
          {admin.works.map((w) => (
            <div className="it" key={w.id}>
              <div className="grow">
                <div className="h">{w.name}</div>
                <div className="sm">
                  {w.spec
                    ? `${num(w.spec.tabua)} tábuas, ${num(w.spec.aco)} kg de aço, ${daysText(w.spec.days)}`
                    : 'Sem valores'}
                </div>
              </div>
              {w.status ? (
                <Pill tone={w.status === 'concluida' ? 'ok' : 'muted'}>{STATUS[w.status]}</Pill>
              ) : (
                <Toggle
                  label={`Liberar ${w.name}`}
                  checked={!!w.spec?.open}
                  onChange={(v) => void release(w.id, v)}
                />
              )}
            </div>
          ))}
        </div>
        <p className="sm">
          Os valores valem para 20 jogadores ativos na semana e crescem com o bairro. Para mudar os números,
          use Perfil, Configuração.
        </p>
      </section>
    </>
  );
}

interface BannerRow {
  id: string;
  text: string;
  endsAt: string;
}
const HOURS = [
  { value: 6, label: '6 horas' },
  { value: 24, label: '1 dia' },
  { value: 72, label: '3 dias' },
  { value: 168, label: '7 dias' },
];

/** Recados que os aviões levam numa faixa sobre o Mundo (doc 53, etapa 4). */
function Banners() {
  const toast = useToast();
  const [items, setItems] = useState<BannerRow[] | null>(null);
  const [text, setText] = useState('');
  const [hours, setHours] = useState(24);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      setItems((await api<{ items: BannerRow[] }>('/admin/town/banners')).items);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);
  const run = async (path: string, body: unknown, ok: string) => {
    try {
      await api(path, { body });
      toast(ok, 'ok');
      await load();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível salvar', 'danger');
      return false;
    }
  };
  const clean = text.trim();
  return (
    <section>
      <h3 className="sec">Recados nos aviões</h3>
      <p className="sm" style={{ margin: '0 0 8px' }}>
        O avião passa com a faixa sobre o Mundo, para todos os jogadores.
      </p>
      {failed ? <LoadFail retry={load} /> : null}
      {items?.length ? (
        <div className="list">
          {items.map((b) => (
            <div className="it" key={b.id}>
              <div className="grow">
                <div className="h">{b.text}</div>
                <div className="sm">No ar até {when(b.endsAt)}</div>
              </div>
              <Button
                variant="secondary"
                onClick={() => run(`/admin/town/banners/${b.id}/end`, {}, 'Recado fora do ar')}
              >
                Tirar
              </Button>
            </div>
          ))}
        </div>
      ) : null}
      {items && items.length < BANNER.maxOpen ? (
        <>
          <Field label="Recado novo">
            <input
              className="input"
              value={text}
              maxLength={BANNER.maxText}
              placeholder="Copa hoje às 20h"
              onChange={(e) => setText(e.target.value)}
            />
            <span className="sm">
              {clean.length} de {BANNER.maxText} letras
            </span>
          </Field>
          <Field label="Tempo no ar">
            <select className="input" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
              {HOURS.map((h) => (
                <option key={h.value} value={h.value}>
                  {h.label}
                </option>
              ))}
            </select>
          </Field>
          <Button
            block
            disabled={clean.length < BANNER.minText}
            onClick={async () => {
              if (await run('/admin/town/banners', { text: clean, hours }, 'Recado no ar')) setText('');
            }}
          >
            Colocar no ar
          </Button>
        </>
      ) : null}
    </section>
  );
}
