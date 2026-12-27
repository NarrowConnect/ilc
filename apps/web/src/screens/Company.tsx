import {
  ACCELERATOR_LABEL,
  COMPANY_ACTIVITIES,
  formatDuration,
  PRODUCTS,
  type AcceleratorKind,
  type ActivityId,
  type CompanyLevel,
  type Expansion,
  type ProductId,
  type Recipe,
  type StaffRules,
  autoText,
  crewEffects,
  madeBy,
  MAKES,
  makerOf,
  nextStage,
  sellTotal,
  taxOn,
} from '@nd/shared';
import {
  Building2,
  ArrowDownToLine,
  AlertTriangle,
  Armchair,
  Cog,
  ArrowUpFromLine,
  ChevronRight,
  Clock,
  Coins,
  Factory,
  Flame,
  FlaskConical,
  Gauge,
  Gift,
  GraduationCap,
  Hammer,
  Layers,
  Medal,
  Package,
  Pickaxe,
  Play,
  Receipt,
  Scale,
  Store,
  TreePine,
  TrendingUp,
  UserMinus,
  UserPlus,
  Users,
  Wheat,
  Zap,
  ShoppingBasket,
} from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { dayText, money, unitPrice } from '../format';
import { Button, Card, Field, Pill, ProgressBar, Sheet, Spinner, Tabs, useToast } from '../ui';
import { navigate } from '../router';
import { Thumb } from '../ui/Art';
import { Act, ConfirmButton, Stat, useExplain } from '../ui/Hint';
import { buzz, play } from '../sound';
import { Count } from '../ui/Finale';
import { StaffRow, StaffSheet, TeamProgress, useDaysGained, type StaffMember } from './Staff';
import { awayRuns } from './staff-rules';
import './Town.css';
import { nationSells, supplyTotal } from './market-price';
import { SalesCard, SaleSheet, useSales, type SaleContext } from './Sales';
import { mergeSales, type Sale } from './sales-rules';
import { GoalsSheet, useGoals } from './Goals';
import { Trade, type Offers, type OrderView, type TradeStart } from './Trade';
import { WorthSheet } from './Worth';
import {
  FirmPicture,
  GrowEntry,
  GrowSheet,
  KeepChoice,
  RecipeChoice,
  StageLine,
  StageWork,
  type StageInfo,
} from './Stages';
import { per } from './port-parts';
import { MachinesCard, type MachinesInfo } from './Machines';
import { freeToSell, lacking, ofStage, theStage } from './stage-rules';

/**
 * Empresas (CNE) — doc 14. Abrir empresa num lote livre e administrar a empresa:
 * produção em ciclos de tempo real, Mercado Nacional (população virtual) e dinheiro.
 * O servidor decide preço, cota, prazo e quantidade; a tela só mostra e pede.
 */

export interface MapCompany {
  objectId: string;
  companyId: string;
  name: string;
  cne: string;
  activity: ActivityId;
  activityName: string;
  stages: ActivityId[];
  building: ActivityId | null;
  level: number;
  producing: boolean;
  recovering: boolean;
  mine: boolean;
}

interface RunView {
  id: string;
  activity: ActivityId;
  status: 'em_producao' | 'concluida';
  inputProduct: ProductId | null;
  inputQty: number;
  outputProduct: ProductId;
  outputQty: number;
  bonusPct: number;
  auto: boolean;
  baseSeconds: number;
  reducedSeconds: number;
  parcelsUsed: number;
  parcelsRoom: number;
  startedAt: string;
  finishAt: string;
}
/** Uma etapa da empresa, com os números do próximo ciclo dela (doc 53, etapa 5). */
interface StageView extends StageInfo {
  recipe: Recipe;
  bonusNowPct: number;
  bonusParts: BonusParts;
  nextOutputQty: number;
  current: RunView | null;
  auto: { today: number; done: number; waiting: boolean };
  /** Faz a receita especial; `other` é a que ela não faz agora, quando há duas (doc 53, etapa 8). */
  special: boolean;
  other: Recipe | null;
}
interface BonusParts {
  active: number;
  team: number;
  research: number;
  skills: number;
  town: number;
}
/** De onde vem o bônus, inclusive o que ainda não soma: a pessoa vê onde dá para ganhar mais. */
const bonusRows = (p: BonusParts) =>
  (
    [
      [<Flame />, 'Sua atividade de hoje', p.active],
      [<Users />, 'Equipe', p.team],
      [<FlaskConical />, 'Pesquisas', p.research],
      [<GraduationCap />, 'Suas habilidades', p.skills],
      [<Building2 />, 'Índices da cidade', p.town],
    ] as const
  ).map(([icon, label, n]) => ({
    icon,
    label,
    value: n
      ? `${n < 0 ? '−' : '+'}${Math.abs(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
      : '0%',
  }));
const signed = (n: number) => `${n < 0 ? '−' : '+'}${Math.abs(n)}%`;

interface CompanyView {
  id: string;
  cne: string;
  cnp: string;
  name: string;
  activity: ActivityId;
  stages: StageView[];
  expansion: { open: boolean; options: ({ activity: ActivityId } & Expansion)[] };
  machines: MachinesInfo;
  level: number;
  levelName: string;
  nextLevel: CompanyLevel | null;
  balanceCents: number;
  stock: Record<ProductId, number>;
  multiplier: number;
  /** Bônus da etapa em que a empresa abriu. */
  bonusNowPct: number;
  activeToday: boolean;
  recent: RunView[];
  objectId: string | null;
  today: StatementView;
  taxReserveCents: number;
  taxPeriod: { start: string; end: string };
  taxPeriods: { start: string; end: string; profitCents: number; dueCents: number; paidCents: number }[];
  payrollMarginPct: number;
  statements: StatementView[];
  staff: StaffMember[];
  staffRules: StaffRules;
  auto: { today: number; done: number; waiting: boolean };
  staffCap: number;
  staffWageCents: number;
  staffBonusEachPct: number;
  committedCents: number;
  orders: OrderView[];
  expired: OrderView[];
  status: 'ativa' | 'recuperacao';
  insolventDays: number;
  recoveryUntil: string | null;
  events: { day: string; kind: 'recuperacao' | 'recuperada' | 'encerrada' | 'ampliada'; detail: string }[];
}
/** Demonstrativo de um dia (doc 15). `closed: false` é o dia de hoje, com o ILE só provisionado. */
interface StatementView {
  day: string;
  revenueCents: number;
  salesTaxCents: number;
  inputsCents: number;
  salariesCents: number;
  resultCents: number;
  ileBps: number;
  ileDueCents: number;
  ilePaidCents: number;
  closed: boolean;
}
interface MarketProduct {
  product: ProductId;
  referenceCents: number;
  priceCents: number;
  supplyPriceCents: number;
  demand: number;
  demandLeft: number;
  supply: number;
  supplyLeft: number;
  quota: number;
}
interface CompaniesData {
  companies: CompanyView[];
  market: MarketProduct[];
  offers: Offers;
  accelerators: Partial<Record<AcceleratorKind, number>>;
  config: {
    lotPriceCents: number;
    supplyCutPct: number;
    maxPerCitizen: number;
    levels: CompanyLevel[];
    recipes: Record<ActivityId, Recipe>;
    activeBonusPct: number;
    population: number;
    icBps: number;
    ileBps: number;
    orderValidDays: number[];
  };
}

const FOR_RUN: AcceleratorKind[] = ['producao', 'universal'];
const qtyLabel = (p: ProductId, q: number) =>
  `${q.toLocaleString('pt-BR')} ${PRODUCTS[p].unit} de ${PRODUCTS[p].name.toLowerCase()}`;

/** Frase da receita: "100 kg de trigo → 80 kg de farinha em 6 h". */
export function recipeText(r: Recipe, mult = 1) {
  const out = qtyLabel(r.output.product, Math.floor(r.output.qty * mult));
  const inp = r.input ? `${qtyLabel(r.input.product, Math.ceil(r.input.qty * mult))} → ` : '';
  return `${inp}${out} a cada ${formatDuration(r.seconds)}`;
}

function useCompanies() {
  const [data, setData] = useState<CompaniesData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    api<CompaniesData>('/companies')
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  return { data, error, load };
}

/** Hora que anda a cada segundo, para o relógio do ciclo. */
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

function useAction(onOk: () => void) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast(ok, 'ok');
      onOk();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

const ICON: Record<ActivityId, ReactNode> = {
  fazenda: <Wheat size={20} />,
  moinho: <Factory size={20} />,
  padaria: <Store size={20} />,
  madeireira: <TreePine size={20} />,
  serraria: <Hammer size={20} />,
  mineradora: <Pickaxe size={20} />,
  siderurgica: <Flame size={20} />,
  marcenaria: <Armchair size={20} />,
  fabrica_maquinas: <Cog size={20} />,
};

// ───────────────────────────── Abrir empresa ─────────────────────────────

export function OpenCompany({
  objectId,
  lotLabel,
  onDone,
}: {
  objectId: string;
  lotLabel: string;
  onDone: () => void;
}) {
  const { data, error, load } = useCompanies();
  const [name, setName] = useState('');
  const [activity, setActivity] = useState<ActivityId>('fazenda');
  const { busy, run } = useAction(onDone);
  if (error) return <Card>{error}</Card>;
  if (!data) return <Spinner />;
  const cfg = data.config;
  const capital = cfg.levels[0]?.costCents ?? 0;
  const atLimit = data.companies.length >= cfg.maxPerCitizen;

  return (
    <>
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <div>
          <h2 className="title">Abrir empresa no {lotLabel}</h2>
          <p className="muted" style={{ margin: '6px 0 0' }}>
            Você compra o lote do Estado. A empresa produz em tempo real e vende ao Mercado Nacional.
          </p>
        </div>
        <Thumb id="fabrica" size={72} />
      </div>
      {atLimit ? (
        <Card>
          <div className="sm">
            Você já tem {data.companies.length === 1 ? 'uma empresa' : `${data.companies.length} empresas`}.
            Por enquanto cada cidadão pode ter {cfg.maxPerCitizen}.
          </div>
        </Card>
      ) : (
        <>
          <div className="sec">Atividade</div>
          <div className="stack">
            {(Object.keys(COMPANY_ACTIVITIES) as ActivityId[]).map((a) => (
              <button
                key={a}
                className={`card choice ${activity === a ? 'on' : ''}`}
                aria-pressed={activity === a}
                onClick={() => setActivity(a)}
                style={{ textAlign: 'left', width: '100%' }}
              >
                <div className="row">
                  {ICON[a]}
                  <div className="grow">
                    <div className="h">{COMPANY_ACTIVITIES[a].name}</div>
                    <div className="sm">{recipeText(cfg.recipes[a])}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
          <Field label="Nome da empresa">
            <input
              className="input"
              value={name}
              maxLength={40}
              placeholder="Ex.: Fazenda Boa Safra"
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Card className="list">
            <div className="it">
              <div className="grow sm">Lote (vai para o Tesouro)</div>
              <span className="num">{money(cfg.lotPriceCents)}</span>
            </div>
            <div className="it">
              <div className="grow sm">Capital inicial (fica na conta da empresa)</div>
              <span className="num">{money(capital)}</span>
            </div>
            <div className="it">
              <div className="grow h">Total que sai da sua carteira</div>
              <span className="num">{money(cfg.lotPriceCents + capital)}</span>
            </div>
          </Card>
          <ConfirmButton
            disabled={busy}
            info={{
              icon: <Store />,
              title: name.trim() ? `Abrir ${name.trim()}` : 'Abrir empresa',
              text: 'O lote vai para o seu nome e o capital inicial fica no caixa da empresa.',
              rows: [
                { icon: ICON[activity], label: 'Atividade', value: COMPANY_ACTIVITIES[activity].name },
                { icon: <Coins />, label: 'Sai da carteira', value: money(cfg.lotPriceCents + capital) },
              ],
              blocked: name.trim().length < 3 ? 'Dê um nome à empresa, com pelo menos 3 letras.' : null,
              action: {
                label: 'Abrir empresa',
                run: async () => {
                  const ok = await run(
                    () => api('/companies', { body: { name: name.trim(), activity, objectId } }),
                    'Empresa aberta',
                  );
                  if (!ok) load();
                  return ok;
                },
              },
            }}
          >
            {name.trim().length < 3 ? 'Dê um nome à empresa' : 'Abrir empresa'}
          </ConfirmButton>
        </>
      )}
    </>
  );
}

// ───────────────────────────── Empresa ─────────────────────────────

type Tab = 'producao' | 'mercado' | 'equipe' | 'dinheiro' | 'contas';
export type CompanyTab = Tab;

export function CompanyPanel({
  map,
  start = 'producao',
  onChanged,
}: {
  map: MapCompany;
  /** Aba em que abre, quando um aviso leva direto a ela. */
  start?: Tab;
  onChanged: () => void;
}) {
  const explain = useExplain();
  const { data, error, load } = useCompanies();
  const [tab, setTab] = useState<Tab>(start);
  const company = data?.companies.find((c) => c.id === map.companyId) ?? null;
  const goals = useGoals(map.mine, data);
  const [open, setOpen] = useState<'worth' | 'goals' | null>(null);

  // O mapa mostra "produzindo"; se o servidor disser outra coisa, o mapa recarrega.
  const done = company ? ready(company).length : 0;
  const producing = !!company?.stages.some((s) => s.current);
  useEffect(() => {
    if (company && (producing !== map.producing || done !== map.stages.length)) onChanged();
  }, [company?.id, producing, done]);

  if (!map.mine) return <PublicCompany map={map} />;
  if (error) return <Card>{error}</Card>;
  if (!data) return <Spinner />;
  if (!company) return <PublicCompany map={map} />;
  const refresh = () => {
    load();
    onChanged();
  };
  return (
    <>
      <div>
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <button
            className="plain"
            onClick={() =>
              explain({
                icon: <Coins />,
                title: 'Caixa da empresa',
                text: 'Dinheiro da empresa, separado da sua carteira. Aporte ou retire na aba Dinheiro.',
              })
            }
          >
            <span className="sm">Caixa da empresa</span>
            <b className="big">{money(company.balanceCents)}</b>
            <span className="sm">{company.levelName}</span>
          </button>
          <FirmPicture stages={ready(company).map((s) => s.activity)} />
        </div>
        <div className="stats" style={{ marginTop: 12 }}>
          <Stat
            icon={<Layers />}
            label="Nível"
            value={company.level}
            text={`Neste nível a empresa produz ${company.multiplier}× a receita base.`}
          />
          <Stat
            icon={<Users />}
            label="Equipe"
            value={`${company.staff.length}/${company.staffCap}`}
            text="Funcionários e vagas. Cada um ativo aumenta a produção e recebe salário por dia."
          />
          {company.bonusNowPct ? (
            <Stat
              icon={<TrendingUp />}
              label={company.bonusNowPct > 0 ? 'Bônus de produção' : 'Perda de produção'}
              value={signed(company.bonusNowPct)}
              tone={company.bonusNowPct > 0 ? 'ok' : 'danger'}
              text="Quanto o próximo ciclo muda. A atividade soma no dia em que você joga alguma partida."
              rows={bonusRows(company.stages.find((s) => s.activity === company.activity)!.bonusParts)}
            />
          ) : null}
        </div>
        <div className="firm-links">
          <button onClick={() => setOpen('worth')}>
            <Scale />
            <span>
              <b>Vale a pena?</b>
              <small>Lucro e preço</small>
            </span>
          </button>
          <button className={goals.fresh.length ? 'new' : ''} onClick={() => setOpen('goals')}>
            <Medal />
            <span>
              <b>Metas</b>
              <small>
                {goals.fresh.length
                  ? 'Nova medalha'
                  : goals.items
                    ? `${goals.items.filter((m) => m.earned).length} de ${goals.items.length}`
                    : 'Medalhas'}
              </small>
            </span>
          </button>
        </div>
      </div>
      {company.status === 'recuperacao' ? (
        <Card>
          <div className="row">
            <AlertTriangle size={24} color="var(--warn)" />
            <div className="grow">
              <div className="h">Em recuperação</div>
              <div className="sm">
                Prazo até {company.recoveryUntil ? dayLabel(company.recoveryUntil) : '–'}. Aporte dinheiro e
                reative a equipe (aba Equipe) para sair; senão a empresa é encerrada, o estoque é vendido com
                deságio, o caixa volta para você e o lote volta ao Estado. Não há multa nem perda de pontos.
              </div>
            </div>
          </div>
        </Card>
      ) : company.insolventDays > 0 ? (
        <Card>
          <div className="sm">
            Atenção: há {company.insolventDays} dia(s) seguido(s) com funcionário suspenso por falta de caixa.
          </div>
        </Card>
      ) : null}
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'producao', label: 'Produção' },
          { id: 'mercado', label: 'Mercado' },
          { id: 'equipe', label: 'Equipe' },
          { id: 'dinheiro', label: 'Dinheiro' },
          { id: 'contas', label: 'Contas' },
        ]}
      />
      {tab === 'producao' ? <Production c={company} data={data} onDone={refresh} /> : null}
      {tab === 'mercado' ? <Market c={company} data={data} onDone={refresh} goTo={setTab} /> : null}
      {tab === 'equipe' ? <Team c={company} onDone={refresh} /> : null}
      {tab === 'dinheiro' ? <Money c={company} onDone={refresh} /> : null}
      {tab === 'contas' ? <Accounts c={company} data={data} /> : null}
      <WorthSheet
        open={open === 'worth'}
        companyId={company.id}
        stages={ready(company).map((s) => s.activity)}
        payrollPct={
          company.staff.some((x) => x.status === 'ativo')
            ? share(
                company.staff.filter((x) => x.status === 'ativo').length,
                company.payrollMarginPct,
                company.staffCap,
              )
            : null
        }
        onMarket={() => {
          setOpen(null);
          setTab('mercado');
        }}
        onClose={() => setOpen(null)}
      />
      <GoalsSheet open={open === 'goals'} goals={goals} onClose={() => setOpen(null)} />
    </>
  );
}

/** Troca o nome que aparece no mapa. De graça, e quantas vezes o dono quiser. */
export function RenameSheet({
  open,
  company,
  onClose,
  onDone,
}: {
  open: boolean;
  company: MapCompany;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState(company.name);
  useEffect(() => {
    if (open) setName(company.name);
  }, [open]);
  const clean = name.trim();
  const save = async () => {
    try {
      await api(`/companies/${company.companyId}`, { method: 'PATCH', body: { name: clean } });
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível trocar o nome', 'danger');
      throw e;
    }
    toast('Nome trocado');
    onDone();
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Nome da empresa">
      <div className="stack">
        <Field label="Todos veem este nome no mapa">
          <input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Button block disabled={clean.length < 3 || clean === company.name} onClick={save}>
          Salvar o nome
        </Button>
      </div>
    </Sheet>
  );
}

function PublicCompany({ map }: { map: MapCompany }) {
  return (
    <Card className="list">
      <div className="it">
        <div className="grow sm">Atividade</div>
        <span>{map.activityName}</span>
      </div>
      <div className="it">
        <div className="grow sm">Registro</div>
        <span className="num">{map.cne}</span>
      </div>
      <div className="it">
        <div className="grow sm">Nível</div>
        <span className="num">{map.level}</span>
      </div>
      <div className="it">
        <div className="grow sm">Agora</div>
        <Pill tone={map.recovering ? 'warn' : map.producing ? 'ok' : 'muted'}>
          {map.recovering ? 'Em recuperação' : map.producing ? 'Produzindo' : 'Parada'}
        </Pill>
      </div>
    </Card>
  );
}

function StockList({ stock }: { stock: Record<ProductId, number> }) {
  const items = (Object.keys(PRODUCTS) as ProductId[]).filter((p) => stock[p] > 0);
  return (
    <section>
      <h2 style={{ fontSize: 18, marginBottom: 12 }}>Estoque</h2>
      {items.length ? (
        <div className="figures stock-list">
          {items.map((p) => (
            <div key={p}>
              <b>{stock[p].toLocaleString('pt-BR')}</b>
              <span>
                {PRODUCTS[p].name} ({PRODUCTS[p].unit})
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="sm">Vazio. O que a empresa produz ou compra aparece aqui.</div>
      )}
    </section>
  );
}

/** O que a equipe produziu sozinha desde a última visita. Aparece uma vez e fica até sair da aba. */
function TeamAway({ c }: { c: CompanyView }) {
  const key = `nd.auto.seen.${c.id}`;
  const [away] = useState(() => {
    try {
      const last = localStorage.getItem(key);
      return last ? awayRuns(c.recent, Number(last)) : null;
    } catch {
      return null;
    }
  });
  const newest = Math.max(
    1,
    ...c.recent.filter((r) => r.status === 'concluida').map((r) => Date.parse(r.finishAt)),
  );
  useEffect(() => {
    try {
      localStorage.setItem(key, String(newest));
    } catch {
      /* sem armazenamento: o aviso só não aparece */
    }
  }, [key, newest]);
  const show = !!away?.runs;
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => {
      play('moeda');
      buzz(14);
    }, 350);
    return () => clearTimeout(t);
  }, [show]);
  if (!away?.runs) return null;
  // Com mais de uma etapa, somar trigo com pão não diz nada: conta os ciclos.
  const only = c.stages.length === 1 ? PRODUCTS[MAKES[c.activity]].unit : null;
  return (
    <div className="team-away">
      <Zap />
      <span>
        <b>
          <Count
            to={only ? away.qty : away.runs}
            show={(n) =>
              only ? `+${n.toLocaleString('pt-BR')} ${only}` : `+${n} ${n === 1 ? 'ciclo' : 'ciclos'}`
            }
          />
        </b>
        <span className="sm">
          Sua equipe começou {away.more ? 'pelo menos ' : ''}
          {away.runs === 1 ? '1 ciclo sozinha' : `${away.runs} ciclos sozinha`} desde a sua última visita.
        </span>
      </span>
    </div>
  );
}

const ready = (c: CompanyView) => c.stages.filter((s) => s.status === 'pronta');

function Production({ c, data, onDone }: { c: CompanyView; data: CompaniesData; onDone: () => void }) {
  const { busy, run } = useAction(onDone);
  // Abre na etapa que pede a pessoa: parada e com insumo; senão, a última pronta.
  const [picked, setPicked] = useState<ActivityId | null>(null);
  const [first] = useState(
    () =>
      ready(c).find((s) => !s.current && !lacking(s.recipe.input ? c.stock[s.recipe.input.product] : 0, s))
        ?.activity ?? ready(c).at(-1)!.activity,
  );
  const s = c.stages.find((x) => x.activity === (picked ?? first)) ?? ready(c)[0]!;
  const [growing, setGrowing] = useState(false);
  const cur = s.current;
  const now = useNow(c.stages.some((x) => x.current || x.status === 'em_obra'));
  // Outra etapa terminou com a tela aberta: recarrega também.
  const ends = Math.min(
    ...c.stages.flatMap((x) =>
      x.status === 'em_obra' ? [Date.parse(x.readyAt)] : x.current ? [Date.parse(x.current.finishAt)] : [],
    ),
  );
  const over = ends <= now;
  const left = cur ? Math.max(0, (new Date(cur.finishAt).getTime() - now) / 1000) : 0;
  const [kind, setKind] = useState<AcceleratorKind>(() =>
    (data.accelerators.producao ?? 0) > 0 ? 'producao' : 'universal',
  );
  const [units, setUnits] = useState(1);

  // Terminou com a tela aberta: recarrega para o servidor concluir.
  useEffect(() => {
    if (over) {
      const t = setTimeout(onDone, 1500);
      return () => clearTimeout(t);
    }
  }, [over, ends, onDone]);

  const r = s.recipe;
  const needed = s.nextInputQty;
  const has = r.input ? c.stock[r.input.product] : 0;
  const missing = r.input ? Math.max(0, needed - has) : 0;
  const balance = data.accelerators[kind] ?? 0;
  const maxUnits = cur ? Math.min(cur.parcelsRoom, balance) : 0;

  return (
    <>
      <TeamAway c={c} />
      {c.stages.length > 1 ? (
        <StageLine stages={c.stages} chosen={s.activity} now={now} onChoose={setPicked} />
      ) : null}
      {s.status === 'em_obra' ? (
        <StageWork s={s} now={now} />
      ) : cur ? (
        <Card title={`Produzindo ${qtyLabel(cur.outputProduct, cur.outputQty)}`}>
          <ProgressBar
            value={Math.max(0, cur.baseSeconds - left)}
            max={cur.baseSeconds}
            label={left > 0 ? `Faltam ${formatDuration(left)}` : 'Concluindo…'}
            right={new Date(cur.finishAt).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            })}
          />
          {cur.auto ? (
            <p className="auto-run">
              <Zap size={18} /> Sua equipe começou este ciclo
            </p>
          ) : null}
          <div className="sm" style={{ marginTop: 8 }}>
            Ciclo de {formatDuration(cur.baseSeconds)}
            {cur.bonusPct
              ? `, ${cur.bonusPct > 0 ? 'bônus de +' : 'perda de −'}${Math.abs(cur.bonusPct)}%`
              : ''}
            {cur.reducedSeconds ? `, aceleradores tiraram ${formatDuration(cur.reducedSeconds)}` : ''}
          </div>
          {cur.parcelsRoom > 0 && left > 0 ? (
            <div className="stack" style={{ marginTop: 12 }}>
              <div className="row">
                <Gauge size={16} color="var(--gold)" />
                <span className="sm">
                  Cada parcela tira 1/15 do ciclo. Este ciclo aceita mais {cur.parcelsRoom}.
                </span>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <select
                  className="input"
                  aria-label="Tipo de acelerador"
                  value={kind}
                  style={{ flex: 1, minWidth: 0 }}
                  onChange={(e) => setKind(e.target.value as AcceleratorKind)}
                >
                  {FOR_RUN.map((k) => (
                    <option key={k} value={k}>
                      {ACCELERATOR_LABEL[k]} ({data.accelerators[k] ?? 0})
                    </option>
                  ))}
                </select>
                <select
                  className="input"
                  aria-label="Parcelas"
                  value={Math.min(units, Math.max(1, maxUnits))}
                  disabled={maxUnits === 0}
                  style={{ width: 140, flex: 'none' }}
                  onChange={(e) => setUnits(Number(e.target.value))}
                >
                  {Array.from({ length: Math.max(1, maxUnits) }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n} parcela{n > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                block
                variant="secondary"
                disabled={busy || maxUnits === 0}
                onClick={() =>
                  void run(
                    () =>
                      api(`/runs/${cur.id}/accelerate`, {
                        body: { kind, units: Math.min(units, maxUnits) },
                      }),
                    'Produção acelerada',
                  )
                }
              >
                {maxUnits === 0
                  ? 'Sem parcelas deste tipo'
                  : `Usar e tirar ${formatDuration(Math.floor((cur.baseSeconds * Math.min(units, maxUnits)) / 15))}`}
              </Button>
            </div>
          ) : null}
        </Card>
      ) : (
        <Card
          title={c.stages.length > 1 ? `Novo ciclo: ${COMPANY_ACTIVITIES[s.activity].name}` : 'Novo ciclo'}
        >
          <div className="stats" style={{ marginBottom: 12 }}>
            {r.input ? (
              <Stat
                icon={<ArrowDownToLine />}
                label={`Usa ${PRODUCTS[r.input.product].name.toLowerCase()}`}
                value={`${has.toLocaleString('pt-BR')}/${needed.toLocaleString('pt-BR')} ${PRODUCTS[r.input.product].unit}`}
                tone={missing ? 'danger' : 'ok'}
                text={`O que há no estoque e o que o ciclo consome. ${s.fedBy ? `Vem ${ofStage(s.fedBy)}; se faltar, dá para comprar na aba Mercado.` : 'Compre o que falta na aba Mercado.'}`}
              />
            ) : null}
            <Stat
              icon={<Package />}
              label={`Produz ${PRODUCTS[r.output.product].name.toLowerCase()}`}
              value={`${s.nextOutputQty.toLocaleString('pt-BR')} ${PRODUCTS[r.output.product].unit}`}
              text="Já com a equipe e os outros bônus. Vai para o estoque quando o ciclo termina."
            />
            <Stat
              icon={<Clock />}
              label="Tempo do ciclo"
              value={formatDuration(r.seconds)}
              text="Tempo real, já com a equipe, as pesquisas da nação e as suas habilidades."
            />
            {c.activeToday ? null : (
              <Stat
                icon={<Gift />}
                label="Bônus de atividade"
                value={`+${data.config.activeBonusPct}%`}
                text="Jogue um mini jogo hoje e o ciclo rende isto a mais."
              />
            )}
          </div>
          {s.auto.waiting && missing ? (
            <p className="sm" style={{ marginBottom: 12 }}>
              A equipe quer começar sozinha e espera o insumo. Compre na aba Mercado.
            </p>
          ) : null}
          <ConfirmButton
            disabled={busy}
            info={{
              icon: <Play />,
              title: 'Iniciar produção',
              text: `${r.input ? `${qtyLabel(r.input.product, needed)} → ` : ''}${qtyLabel(r.output.product, s.nextOutputQty)} em ${formatDuration(r.seconds)}`,
              rows: s.bonusNowPct
                ? [
                    ...bonusRows(s.bonusParts).filter((r) => r.value !== '0%'),
                    { icon: <TrendingUp />, label: 'Bônus incluído', value: signed(s.bonusNowPct) },
                  ]
                : [],
              blocked: missing
                ? `Faltam ${qtyLabel(r.input!.product, missing)}. ${s.fedBy ? `Produza mais n${theStage(s.fedBy)} ou compre` : 'Compre'} na aba Mercado.`
                : null,
              action: {
                label: 'Iniciar',
                run: () =>
                  run(
                    () => api(`/companies/${c.id}/runs`, { body: { activity: s.activity } }),
                    'Produção iniciada',
                  ),
              },
            }}
          >
            {missing ? 'Falta insumo' : 'Iniciar produção'}
          </ConfirmButton>
        </Card>
      )}
      {s.status === 'pronta' && s.other ? (
        <RecipeChoice
          companyId={c.id}
          s={{ ...s, other: s.other }}
          market={data.market}
          busy={busy}
          run={run}
        />
      ) : null}
      <KeepChoice companyId={c.id} s={s} busy={busy} run={run} />
      <StockList stock={c.stock} />
      {c.stock.moveis > 0 ? (
        <button className="town-opt" onClick={() => navigate('/enfeites')}>
          <Armchair />
          <span className="grow">
            <span className="h">Enfeitar o terreno</span>
            <span className="sm" style={{ display: 'block' }}>
              Monte um banco, uma mesa ou um balanço com os móveis do estoque
            </span>
          </span>
          <ChevronRight size={18} color="var(--muted)" />
        </button>
      ) : null}
      <MachinesCard companyId={c.id} m={c.machines} have={c.stock.maquinas} now={now} busy={busy} run={run} />
      <GrowEntry expansion={c.expansion} onOpen={() => setGrowing(true)} />
      <GrowSheet
        open={growing}
        company={c}
        freeCents={freeCash(c)}
        recipes={data.config.recipes}
        market={data.market}
        icBps={data.config.icBps}
        busy={busy}
        run={run}
        onClose={() => setGrowing(false)}
      />
      <Card title="Nível da empresa">
        {c.nextLevel ? (
          <>
            <div className="stats" style={{ marginBottom: 12 }}>
              <Stat
                icon={<Package />}
                label="Produção por ciclo"
                value={`${c.multiplier}× para ${c.nextLevel.multiplier}×`}
                text={`Hoje e no nível seguinte (${c.nextLevel.name}), sobre a receita base.`}
              />
              <Stat
                icon={<Coins />}
                label="Preço"
                value={money(c.nextLevel.costCents)}
                tone={freeCash(c) < c.nextLevel.costCents ? 'danger' : undefined}
                text="Sai do caixa livre da empresa."
              />
            </div>
            <ConfirmButton
              variant="secondary"
              disabled={busy}
              info={{
                icon: <TrendingUp />,
                title: `Subir para ${c.nextLevel.name}`,
                text: 'A empresa produz mais em cada ciclo e ganha novas vagas. Os insumos por ciclo também aumentam.',
                rows: [
                  {
                    icon: <Package />,
                    label: 'Produção por ciclo',
                    value: `${c.multiplier}× para ${c.nextLevel.multiplier}×`,
                  },
                  { icon: <Coins />, label: 'Sai do caixa', value: money(c.nextLevel.costCents) },
                  { icon: <Coins />, label: 'Caixa livre', value: money(freeCash(c)) },
                ],
                blocked:
                  freeCash(c) < c.nextLevel.costCents
                    ? `Faltam ${money(c.nextLevel.costCents - freeCash(c))} no caixa livre.`
                    : null,
                action: {
                  label: 'Subir de nível',
                  run: () =>
                    run(() => api(`/companies/${c.id}/upgrade`, { body: {} }), 'A empresa subiu de nível'),
                },
              }}
            >
              {freeCash(c) < c.nextLevel.costCents ? 'Caixa insuficiente' : `Subir para ${c.nextLevel.name}`}
            </ConfirmButton>
          </>
        ) : (
          <div className="sm" style={{ marginTop: 6 }}>
            Nível máximo.
          </div>
        )}
      </Card>
    </>
  );
}

function Market({
  c,
  data,
  onDone,
  goTo,
}: {
  c: CompanyView;
  data: CompaniesData;
  onDone: () => void;
  goTo: (t: Tab) => void;
}) {
  const { busy, run } = useAction(onDone);
  const toast = useToast();
  const sales = useSales(c.id);
  const [receipt, setReceipt] = useState<{ sale: Sale; fresh: boolean } | null>(null);
  const [freeBefore, setFreeBefore] = useState(0);
  const [selling, setSelling] = useState(false);
  const [trade, setTrade] = useState<TradeStart | null>(null);
  const [qty, setQty] = useState<Record<string, string>>({});
  const stages = ready(c);
  const last = stages.at(-1)!;
  const final = madeBy(last);
  /** Etapa que faz o produto e etapa que o usa como insumo. */
  const maker = (p: ProductId) => stages.find((s) => s.activity === makerOf(p));
  const user = (p: ProductId) => stages.find((s) => s.recipe.input?.product === p);
  // O insumo que a empresa compra de fora: o da primeira etapa.
  const bought = stages[0]!;
  const input = bought.recipe.input?.product ?? null;
  const lacksOf = (p: ProductId) => lacking(c.stock[p], user(p));
  // O produto final vem primeiro; depois o insumo e o que mais houver no estoque. O que só passa de uma
  // etapa para a outra aparece quando sobra, quando falta ou quando parte dele é para vender.
  const rank = (p: ProductId) => (p === final ? 0 : p === input ? 1 : 2);
  const relevant = data.market
    .filter(({ product: p }) => {
      const m = maker(p);
      return p === final || p === input || c.stock[p] > 0 || lacksOf(p) > 0 || (m && m.keepPct < 100);
    })
    .sort((a, b) => rank(a.product) - rank(b.product));

  /** Mostra o recibo do que acabou de ser vendido. Sem recibo, ao menos diz quanto entrou. */
  const showSale = async (buyer: Sale['buyer'], known: Set<string>, fallback: string) => {
    const d = await sales.load();
    const fresh = (d?.sales ?? []).filter((x) => x.buyer === buyer && !known.has(x.id));
    const sale = mergeSales(buyer === 'mercado' ? fresh.slice(0, 1) : fresh);
    if (sale) setReceipt({ sale, fresh: true });
    else toast(fallback, 'ok');
  };
  const known = () => new Set((sales.data?.sales ?? []).map((x) => x.id));

  const sell = async (m: MarketProduct, n: number) => {
    if (!Number.isInteger(n) || n <= 0) return;
    const before = known();
    setSelling(true);
    setFreeBefore(freeCash(c));
    try {
      const t = await api<{ netCents: number }>(`/companies/${c.id}/market`, {
        body: { side: 'venda', product: m.product, qty: n },
      });
      // Sem quantidade digitada, o campo volta a sugerir tudo o que dá para vender.
      setQty(({ [`${m.product}:venda`]: _, ...rest }) => rest);
      onDone();
      await showSale('mercado', before, `Venda feita: +${money(t.netCents)}`);
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível vender', 'danger');
      return false;
    } finally {
      setSelling(false);
    }
  };
  const buy = (m: MarketProduct, n: number) =>
    run(
      () => api(`/companies/${c.id}/market`, { body: { side: 'compra', product: m.product, qty: n } }),
      'Compra feita',
    ).then((ok) => {
      if (ok) setQty((q) => ({ ...q, [`${m.product}:compra`]: '' }));
      return ok;
    });

  const lacks = input ? lacksOf(input) : 0;
  const staff = c.staff.filter((x) => x.status === 'ativo').length;
  const ctx: SaleContext = {
    icPct: pct(data.config.icBps),
    ilePct: pct(data.config.ileBps),
    demandLeft: data.market.find((m) => m.product === receipt?.sale.product)?.demandLeft ?? 0,
    staff,
    payrollPct: share(staff, c.payrollMarginPct, c.staffCap),
    goal: c.nextLevel
      ? {
          name: c.nextLevel.name,
          costCents: c.nextLevel.costCents,
          freeCents: freeCash(c),
          beforeCents: freeBefore,
        }
      : null,
    next: stages.every((s) => s.current)
      ? null
      : lacks
        ? {
            label: `Comprar ${PRODUCTS[input!].name.toLowerCase()} para o próximo ciclo`,
            run: () => {
              setQty((q) => ({ ...q, [`${input}:compra`]: String(lacks) }));
              document.getElementById(`comprar-${input}`)?.scrollIntoView({ block: 'center' });
            },
          }
        : { label: 'Produzir de novo', run: () => goTo('producao') },
  };
  const working = busy || selling;

  return (
    <>
      {relevant.map((m) => {
        const p = PRODUCTS[m.product];
        const name = p.name.toLowerCase();
        const made = maker(m.product);
        const own = !!made;
        const uses = user(m.product);
        const isInput = !!uses;
        const need = lacksOf(m.product);
        const stock = c.stock[m.product];
        const kept = stock - freeToSell(stock, made);
        const most = Math.min(stock, m.demandLeft);
        const typed = qty[`${m.product}:venda`];
        // O produto da empresa já vem com tudo que não está guardado; o insumo, só se a pessoa quiser.
        const hint = own ? Math.min(most, stock - kept) : 0;
        const n = Number(typed ?? hint);
        const total = gross(n, m);
        const net = total - taxOn(total, data.config.icBps);
        const buyN = Number(qty[`${m.product}:compra`] ?? 0);
        const bid = data.offers[m.product]?.bid;
        const ask = data.offers[m.product]?.ask;
        const nation = nationSells(m, data.config.supplyCutPct);
        const go = (side: 'venda' | 'compra') =>
          setTrade((t) => ({ product: m.product, side, key: (t?.key ?? 0) + 1 }));
        const set = (v: number | string) => setQty((q) => ({ ...q, [`${m.product}:venda`]: String(v) }));
        return (
          <Card key={m.product} title={own ? `Vender ${name}` : p.name}>
            {stock > 0 ? (
              <>
                <p className="sm" style={{ margin: 0 }}>
                  Você tem{' '}
                  <b className="sale-num">
                    {stock.toLocaleString('pt-BR')} {per(m.product)}
                  </b>
                  . O país paga <b className="sale-num">{unitPrice(m.priceCents)}</b> por {p.unit} e hoje
                  ainda compra {m.demandLeft.toLocaleString('pt-BR')} {per(m.product)}.
                </p>
                {kept > 0 ? (
                  <p className="sm" style={{ margin: '6px 0 0' }}>
                    Guardado para {theStage(nextStage(made!.activity)!)}: {kept.toLocaleString('pt-BR')}{' '}
                    {per(m.product)}. Mude na aba Produção.
                  </p>
                ) : null}
                {isInput && !own ? (
                  <p className="sm" style={{ margin: '6px 0 0' }}>
                    Este é o seu insumo. Comprar de volta custa {unitPrice(m.supplyPriceCents)}: venda só se
                    sobrar.
                  </p>
                ) : null}
                <div className="row" style={{ gap: 8, marginTop: 12 }}>
                  <input
                    className="input"
                    inputMode="numeric"
                    aria-label={`Quantidade de ${p.name} para vender`}
                    placeholder="Quantidade"
                    style={{ flex: 1, minWidth: 0 }}
                    value={typed ?? (hint ? String(hint) : '')}
                    onChange={(e) => set(e.target.value.replace(/\D/g, ''))}
                  />
                  <button
                    className="chip"
                    disabled={working || most < 2}
                    onClick={() => set(Math.floor(most / 2))}
                  >
                    Metade
                  </button>
                  <button className="chip" disabled={working || most <= 0} onClick={() => set(most)}>
                    Tudo
                  </button>
                </div>
                <div style={{ marginTop: 10 }}>
                  <ConfirmButton
                    variant={own ? 'primary' : 'secondary'}
                    disabled={working || (n <= 0 && m.demandLeft > 0)}
                    info={{
                      icon: <ArrowUpFromLine />,
                      title: `Vender ${qtyLabel(m.product, n)}`,
                      rows: [
                        { icon: <Coins />, label: 'O país paga', value: money(total) },
                        {
                          icon: <Receipt />,
                          label: `Imposto da venda (${pct(data.config.icBps)})`,
                          value: `− ${money(total - net)}`,
                        },
                        { icon: <Store />, label: 'Entra no caixa', value: money(net) },
                      ],
                      blocked:
                        m.demandLeft <= 0
                          ? 'O país já comprou tudo o que precisava deste produto hoje. Ele volta a comprar amanhã. Até lá, anuncie para outros cidadãos logo abaixo.'
                          : n > stock
                            ? `Você tem só ${qtyLabel(m.product, stock)}.`
                            : n > m.demandLeft
                              ? `Hoje o país ainda compra só ${qtyLabel(m.product, m.demandLeft)}.`
                              : null,
                      action: { label: 'Vender', run: () => sell(m, n) },
                    }}
                  >
                    {m.demandLeft <= 0
                      ? 'O país volta a comprar amanhã'
                      : n > 0
                        ? `Vender e receber ${money(net).replace(' ', '\u00a0')}`
                        : 'Escolha a quantidade'}
                  </ConfirmButton>
                </div>
                {bid && (bid.priceCents > m.priceCents || m.demandLeft <= 0) ? (
                  <BetterOffer onClick={() => go('venda')}>
                    Um cidadão paga <b>{unitPrice(bid.priceCents).replace(' ', '\u00a0')}</b> por {p.unit},
                    até {bid.qty.toLocaleString('pt-BR')} {p.unit}
                  </BetterOffer>
                ) : null}
              </>
            ) : own ? (
              <p className="sm" style={{ margin: 0 }}>
                {made!.current
                  ? `Quando a produção terminar, venda aqui. O país paga ${unitPrice(m.priceCents)} por ${p.unit.replace('.', '')}.`
                  : `Nada para vender ainda. Inicie uma produção: o país paga ${unitPrice(m.priceCents)} por ${p.unit.replace('.', '')}.`}
              </p>
            ) : null}
            {isInput && (!own || need > 0) && (m.supply > 0 || m.quota > 0) ? (
              <div id={`comprar-${m.product}`} style={stock > 0 ? { marginTop: 18 } : undefined}>
                <p className="sm" style={{ margin: 0 }}>
                  Comprar para produzir: {unitPrice(m.supplyPriceCents)} por {p.unit}. O Mercado ainda vende{' '}
                  {m.supplyLeft.toLocaleString('pt-BR')} {p.unit} hoje.
                </p>
                <div className="row" style={{ gap: 8, marginTop: 10 }}>
                  <input
                    className="input"
                    inputMode="numeric"
                    aria-label={`Quantidade de ${p.name} para comprar`}
                    placeholder="Quantidade"
                    style={{ flex: 1, minWidth: 0 }}
                    value={qty[`${m.product}:compra`] ?? ''}
                    onChange={(e) =>
                      setQty((q) => ({ ...q, [`${m.product}:compra`]: e.target.value.replace(/\D/g, '') }))
                    }
                  />
                  <button
                    className="chip"
                    disabled={working}
                    onClick={() =>
                      setQty((q) => ({ ...q, [`${m.product}:compra`]: String(need || uses!.nextInputQty) }))
                    }
                  >
                    Um ciclo
                  </button>
                </div>
                <div style={{ marginTop: 10 }}>
                  <ConfirmButton
                    variant="secondary"
                    disabled={working || buyN <= 0}
                    info={{
                      icon: <ArrowDownToLine />,
                      title: `Comprar ${qtyLabel(m.product, buyN)}`,
                      text: 'Vai direto para o estoque da empresa.',
                      rows: [
                        {
                          icon: <Coins />,
                          label: 'Sai do caixa',
                          value: money(supplyTotal(buyN, m, data.config.supplyCutPct)),
                        },
                      ],
                      action: { label: 'Comprar', run: () => buy(m, buyN) },
                    }}
                  >
                    {buyN > 0
                      ? `Comprar por ${money(supplyTotal(buyN, m, data.config.supplyCutPct))}`
                      : 'Escolha a quantidade'}
                  </ConfirmButton>
                </div>
              </div>
            ) : null}
            {isInput && (!own || need > 0) && ask && (ask.priceCents < nation || m.supplyLeft <= 0) ? (
              <BetterOffer onClick={() => go('compra')}>
                Um cidadão vende por <b>{unitPrice(ask.priceCents).replace(' ', '\u00a0')}</b> cada {p.unit},
                até {ask.qty.toLocaleString('pt-BR')} {p.unit}
              </BetterOffer>
            ) : null}
          </Card>
        );
      })}
      <button className="town-opt" onClick={() => navigate('/recursos')}>
        <ShoppingBasket size={24} color="var(--muted)" />
        <span className="grow">
          <span className="h">Recursos do dia</span>
          <span className="sm" style={{ display: 'block' }}>
            Compre um pouco de tábua, aço e outros recursos, todo dia
          </span>
        </span>
        <ChevronRight size={18} color="var(--muted)" />
      </button>
      <SalesCard
        data={sales.data}
        failed={sales.failed}
        retry={() => void sales.load()}
        away={sales.away}
        onOpen={(sale) => setReceipt({ sale, fresh: false })}
        onAway={() => {
          const sale = mergeSales(sales.away);
          setFreeBefore(freeCash(c) - (sale?.netCents ?? 0));
          if (sale) setReceipt({ sale, fresh: true });
          sales.clearAway();
        }}
      />
      <Trade
        companyId={c.id}
        output={final}
        input={input}
        need={lacks || bought.nextInputQty}
        stock={c.stock}
        freeCents={freeCash(c)}
        orders={c.orders}
        expired={c.expired}
        validDays={data.config.orderValidDays}
        country={(p) => {
          const m = data.market.find((x) => x.product === p);
          return {
            paysCents: m && m.demandLeft > 0 ? m.priceCents : null,
            sellsCents: m && m.supplyLeft > 0 ? nationSells(m, data.config.supplyCutPct) : null,
          };
        }}
        icBps={data.config.icBps}
        start={trade}
        onDone={onDone}
        onSold={(filled) => {
          setFreeBefore(freeCash(c));
          return showSale('cidadao', known(), `${filled.toLocaleString('pt-BR')} vendidos a outro cidadão`);
        }}
      />
      <SaleSheet
        sale={receipt?.sale ?? null}
        fresh={receipt?.fresh ?? false}
        ctx={ctx}
        onClose={() => setReceipt(null)}
      />
    </>
  );
}

/** Atalho para a oferta de um cidadão que ganha do Mercado Nacional. */
function BetterOffer({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button className="trade-better" onClick={onClick}>
      <Users size={20} />
      <span>{children}</span>
      <ChevronRight size={18} />
    </button>
  );
}

function Money({ c, onDone }: { c: CompanyView; onDone: () => void }) {
  const { busy, run } = useAction(onDone);
  const [text, setText] = useState('');
  const cents = Math.round(Number(text.replace(/\./g, '').replace(',', '.')) * 100);
  const valid = Number.isFinite(cents) && cents > 0;
  const go = (direction: 'aportar' | 'retirar') =>
    void run(
      () => api(`/companies/${c.id}/money`, { body: { direction, amountCents: cents } }),
      direction === 'aportar' ? 'Aporte feito' : 'Retirada feita',
    ).then((ok) => ok && setText(''));
  const free = freeCash(c);
  return (
    <>
      <Card className="list">
        {c.taxReserveCents > 0 ? (
          <>
            <div className="it">
              <div className="grow sm">Reservado para o ILE do período</div>
              <span className="num sm">− {money(c.taxReserveCents)}</span>
            </div>
            <div className="it">
              <div className="grow sm">Disponível para retirar</div>
              <span className="num">{money(free)}</span>
            </div>
          </>
        ) : null}
      </Card>
      <p className="sm">
        O caixa da empresa é separado da sua carteira. Aporte para comprar insumo ou subir de nível; retire o
        lucro quando quiser. O ILE do período fica reservado até o fechamento, em {dayText(c.taxPeriod.end)}{' '}
        (veja em Contas).
      </p>
      <Field label="Valor (Đ)">
        <input
          className="input"
          inputMode="decimal"
          placeholder="Ex.: 50"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </Field>
      <div className="row" style={{ gap: 8 }}>
        <Button block variant="secondary" disabled={busy || !valid} onClick={() => go('aportar')}>
          <ArrowDownToLine size={16} /> Aportar
        </Button>
        <Button block disabled={busy || !valid || cents > free} onClick={() => go('retirar')}>
          <ArrowUpFromLine size={16} /> Retirar
        </Button>
      </div>
    </>
  );
}

/** Equipe: funcionários da população virtual. A folha sai da margem das vendas (doc 40, etapa 1). */
function Team({ c, onDone }: { c: CompanyView; onDone: () => void }) {
  const { busy, run } = useAction(onDone);
  const [open, setOpen] = useState<string | null>(null);
  const gained = useDaysGained(c.staff);
  const crew = crewEffects(
    c.staff.filter((x) => x.status === 'ativo').map((x) => x.skills),
    c.staffCap,
    c.staffBonusEachPct * c.staffCap,
    c.staffRules,
  );
  const full = c.staff.length >= c.staffCap;
  return (
    <>
      <div className="stats">
        <Stat
          icon={<Users />}
          label="Vagas"
          value={`${c.staff.length}/${c.staffCap}`}
          text="O nível da empresa define quantas vagas ela tem."
        />
        <Stat
          icon={<Coins />}
          label="Folha de hoje"
          value={money(c.today.salariesCents)}
          text={`A equipe completa recebe ${c.payrollMarginPct}% do lucro do dia; cada um, ${share(1, c.payrollMarginPct, c.staffCap)}%. Sem lucro, não há salário: contratar nunca dá prejuízo.`}
        />
        <Stat
          icon={<TrendingUp />}
          label="Bônus de produção"
          value={`+${num1(crew.productionPct)}%`}
          text={`Cada funcionário ativo soma ${num1(c.staffBonusEachPct)}% ao ciclo, mais a habilidade Produção de quem a tem. O insumo sobe na mesma medida.`}
        />
        {crew.speedPct ? (
          <Stat
            icon={<Gauge />}
            label="Rapidez"
            value={`−${num1(crew.speedPct)}%`}
            text="O ciclo termina antes, pela habilidade Rapidez da equipe."
          />
        ) : null}
        {crew.autoPicks ? (
          <Stat
            icon={<Zap />}
            label="Automático hoje"
            value={`${c.auto.done}/${c.auto.today}`}
            tone={c.auto.waiting ? 'danger' : undefined}
            text={`A equipe começa sozinha ${autoText(crew.autoPicks, c.staffCap, c.staffRules.autoPerDay)}, se houver insumo no depósito.${c.auto.waiting ? ' Agora falta insumo.' : ''}`}
          />
        ) : null}
      </div>
      <Card title="Funcionários" className="list">
        <TeamProgress staff={c.staff} slots={c.staffCap} rules={c.staffRules} />
        {c.staff.length ? (
          c.staff.map((x) => (
            <div className="it" key={x.id}>
              <StaffRow x={x} rules={c.staffRules} gained={gained[x.id]} onOpen={() => setOpen(x.id)} />
              {x.status === 'suspenso' ? (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void run(() => api(`/staff/${x.id}/reactivate`, { body: {} }), 'Reativado')}
                >
                  Reativar
                </Button>
              ) : null}
              <Act
                className="act quiet"
                disabled={busy}
                info={{
                  icon: <UserMinus />,
                  title: `Dispensar ${x.title.toLowerCase()}`,
                  text: x.skills.length
                    ? `A empresa perde a produção deste funcionário, o nível ${x.levelName} e as habilidades dele. Os treinos pagos não voltam.`
                    : 'A folha diminui e a empresa perde a produção deste funcionário.',
                  action: {
                    label: 'Dispensar',
                    danger: true,
                    run: () => run(() => api(`/staff/${x.id}/fire`, { body: {} }), 'Dispensado'),
                  },
                }}
              />
            </div>
          ))
        ) : (
          <div className="sm">Ninguém contratado ainda.</div>
        )}
      </Card>
      <ConfirmButton
        disabled={busy}
        info={{
          icon: <UserPlus />,
          title: 'Contratar funcionário',
          text: 'O salário é uma parte do lucro do dia. Dia sem lucro, sem salário. Você pode dispensar quando quiser.',
          rows: [
            { icon: <TrendingUp />, label: 'Produz a mais', value: `+${num1(c.staffBonusEachPct)}%` },
            {
              icon: <Coins />,
              label: 'Recebe do lucro',
              value: `${share(1, c.payrollMarginPct, c.staffCap)}%`,
            },
            { icon: <Coins />, label: 'Salário máximo por dia', value: money(c.staffWageCents) },
          ],
          blocked: full ? 'Não há vagas neste nível. Suba a empresa de nível para contratar mais.' : null,
          action: {
            label: 'Contratar',
            run: () => run(() => api(`/companies/${c.id}/staff`, { body: {} }), 'Contratado'),
          },
        }}
      >
        {full ? 'Sem vagas' : 'Contratar'}
      </ConfirmButton>
      <StaffSheet
        x={c.staff.find((x) => x.id === open) ?? null}
        crew={c.staff}
        slots={c.staffCap}
        teamPct={c.staffBonusEachPct * c.staffCap}
        rules={c.staffRules}
        freeCents={freeCash(c)}
        busy={busy}
        run={run}
        onOpen={setOpen}
        onClose={() => setOpen(null)}
      />
    </>
  );
}

/** Número com no máximo uma casa: 7,5 ou 30. */
const num1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
/** Parte do lucro que vai para `n` funcionários, em %. */
const share = (n: number, pct: number, slots: number) => num1(slots ? (pct * n) / slots : 0);
const gross = (qty: number, m: MarketProduct) => sellTotal(m.priceCents, qty);
const pct = (bps: number) => `${(bps / 100).toLocaleString('pt-BR')}%`;
/** Caixa livre: o saldo menos o ILE reservado do período aberto. */
const freeCash = (c: CompanyView) => Math.max(0, c.balanceCents - c.taxReserveCents - c.committedCents);
const dayLabel = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  });

/** Contas: o demonstrativo de hoje (estimado) e os dias já fechados e o ILE de cada período (docs 15 e 40). */
function Accounts({ c, data }: { c: CompanyView; data: CompaniesData }) {
  const row = (label: string, v: number, opts: { minus?: boolean; strong?: boolean } = {}) => (
    <div className="it">
      <div className={`grow sm ${opts.strong ? 'h' : ''}`}>{label}</div>
      <span className={`num ${opts.strong ? '' : 'sm'}`}>
        {opts.minus && v > 0 ? '− ' : ''}
        {money(v)}
      </span>
    </div>
  );
  const t = c.today;
  return (
    <>
      <p className="sm">
        Toda venda retém o IC ({pct(data.config.icBps)}). O ILE ({pct(data.config.ileBps)} do lucro) é cobrado
        uma vez por período fiscal. O atual vai de {dayText(c.taxPeriod.start)} a {dayText(c.taxPeriod.end)}.
        Período sem lucro não paga ILE.
      </p>
      <Card title="Hoje (parcial)" className="list">
        {row('Vendas', t.revenueCents)}
        {row(`IC retido (${pct(data.config.icBps)})`, t.salesTaxCents, { minus: true })}
        {row('Insumos comprados', t.inputsCents, { minus: true })}
        {row('Salários', t.salariesCents, { minus: true })}
        {row('Resultado', t.resultCents, { strong: true })}
        {row(`Provisão do ILE (${pct(t.ileBps)})`, t.ileDueCents, { minus: true })}
        <div className="sm" style={{ marginTop: 6 }}>
          O dia fecha depois da meia-noite. Reservado para o ILE do período: {money(c.taxReserveCents)}.
        </div>
      </Card>
      {c.taxPeriods.length ? (
        <Card title="ILE por período" className="list">
          {c.taxPeriods.map((p) => (
            <div className="it" key={p.start}>
              <div className="grow sm">
                {dayText(p.start)} a {dayText(p.end)}, lucro {money(p.profitCents)}
              </div>
              <span className="num sm">
                {money(p.paidCents)}
                {p.paidCents < p.dueCents ? ` de ${money(p.dueCents)}` : ''}
              </span>
            </div>
          ))}
        </Card>
      ) : null}
      {c.events.length ? (
        <Card title="Histórico da empresa" className="list">
          {c.events.map((e, i) => (
            <div className="it" key={i}>
              <div className="grow">
                <div style={{ fontSize: 14 }}>
                  {e.kind === 'recuperacao'
                    ? 'Entrou em recuperação'
                    : e.kind === 'recuperada'
                      ? 'Recuperada'
                      : e.kind === 'ampliada'
                        ? 'Ampliada'
                        : 'Encerrada'}
                  , {dayLabel(e.day)}
                </div>
                <div className="sm">{e.detail}</div>
              </div>
            </div>
          ))}
        </Card>
      ) : null}
      <Card title="Dias fechados">
        {c.statements.length ? (
          <div className="list" style={{ padding: 0 }}>
            {c.statements.map((s) => (
              <div className="it" key={s.day}>
                <Receipt size={22} color="var(--muted)" />
                <div className="grow">
                  <div style={{ fontSize: 14 }}>{dayLabel(s.day)}</div>
                  <div className="sm">
                    Vendas {money(s.revenueCents)}, IC {money(s.salesTaxCents)}, insumos{' '}
                    {money(s.inputsCents)}, salários {money(s.salariesCents)}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="num">{money(s.resultCents)}</div>
                  <div className="sm">
                    {s.ilePaidCents > 0 ? `ILE ${money(s.ilePaidCents)}` : `Provisão ${money(s.ileDueCents)}`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="sm">
            Nenhum dia fechado ainda. O primeiro demonstrativo sai no dia seguinte à primeira venda.
          </div>
        )}
      </Card>
    </>
  );
}
