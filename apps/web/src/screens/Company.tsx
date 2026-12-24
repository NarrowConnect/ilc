import {
  ACCELERATOR_LABEL,
  COMPANY_ACTIVITIES,
  formatDuration,
  PRODUCT_IDS,
  PRODUCTS,
  type AcceleratorKind,
  type ActivityId,
  type CompanyLevel,
  type ProductId,
  type Recipe,
  buyTotal,
  sellTotal,
  taxOn,
  withCut,
} from '@nd/shared';
import {
  ArrowDownToLine,
  AlertTriangle,
  ArrowUpFromLine,
  Clock,
  Coins,
  Factory,
  Flame,
  Gauge,
  Gift,
  Hammer,
  Layers,
  Package,
  Pickaxe,
  Play,
  Receipt,
  Store,
  TreePine,
  TrendingUp,
  UserMinus,
  UserPlus,
  Users,
  Wheat,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { dayText, money, unitPrice } from '../format';
import { Button, Card, Field, Pill, ProgressBar, Spinner, Tabs, useToast } from '../ui';
import { Thumb, type ArtId } from '../ui/Art';
import { Act, ConfirmButton, Stat, useExplain } from '../ui/Hint';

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
  level: number;
  producing: boolean;
  recovering: boolean;
  mine: boolean;
}

interface RunView {
  id: string;
  status: 'em_producao' | 'concluida';
  inputProduct: ProductId | null;
  inputQty: number;
  outputProduct: ProductId;
  outputQty: number;
  bonusPct: number;
  baseSeconds: number;
  reducedSeconds: number;
  parcelsUsed: number;
  parcelsRoom: number;
  startedAt: string;
  finishAt: string;
}
interface CompanyView {
  id: string;
  cne: string;
  cnp: string;
  name: string;
  activity: ActivityId;
  level: number;
  levelName: string;
  nextLevel: CompanyLevel | null;
  balanceCents: number;
  stock: Record<ProductId, number>;
  recipe: Recipe;
  multiplier: number;
  bonusNowPct: number;
  activeToday: boolean;
  current: RunView | null;
  recent: RunView[];
  objectId: string | null;
  today: StatementView;
  taxReserveCents: number;
  taxPeriod: { start: string; end: string };
  taxPeriods: { start: string; end: string; profitCents: number; dueCents: number; paidCents: number }[];
  payrollMarginPct: number;
  statements: StatementView[];
  staff: StaffView[];
  staffCap: number;
  staffWageCents: number;
  staffBonusEachPct: number;
  committedCents: number;
  orders: OrderView[];
  status: 'ativa' | 'recuperacao';
  insolventDays: number;
  recoveryUntil: string | null;
  events: { day: string; kind: 'recuperacao' | 'recuperada' | 'encerrada'; detail: string }[];
}
interface OrderView {
  id: string;
  side: 'venda' | 'compra';
  product: ProductId;
  qty: number;
  qtyLeft: number;
  limitPriceCents: number;
}
interface BookData {
  product: ProductId;
  category: 'strategic' | 'essential' | 'common';
  referenceCents: number;
  bandPct: number;
  minCents: number;
  maxCents: number;
  asks: { priceCents: number; qty: number }[];
  bids: { priceCents: number; qty: number }[];
}
interface StaffView {
  id: string;
  title: string;
  dailyWageCents: number;
  status: 'ativo' | 'suspenso';
  hiredDay: string;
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
}
interface CompaniesData {
  companies: CompanyView[];
  market: MarketProduct[];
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
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, 'ok');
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

const ACTIVITY_ART: Partial<Record<ActivityId, ArtId>> = {
  fazenda: 'mundo',
  madeireira: 'mundo',
  padaria: 'cidade',
};

const ICON: Record<ActivityId, ReactNode> = {
  fazenda: <Wheat size={20} />,
  moinho: <Factory size={20} />,
  padaria: <Store size={20} />,
  madeireira: <TreePine size={20} />,
  serraria: <Hammer size={20} />,
  mineradora: <Pickaxe size={20} />,
  siderurgica: <Flame size={20} />,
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

export function CompanyPanel({ map, onChanged }: { map: MapCompany; onChanged: () => void }) {
  const explain = useExplain();
  const { data, error, load } = useCompanies();
  const [tab, setTab] = useState<Tab>('producao');
  const company = data?.companies.find((c) => c.id === map.companyId) ?? null;

  // O mapa mostra "produzindo"; se o servidor disser outra coisa, o mapa recarrega.
  const producing = !!company?.current;
  useEffect(() => {
    if (company && producing !== map.producing) onChanged();
  }, [company?.id, producing]);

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
          <Thumb id={ACTIVITY_ART[company.activity] ?? 'fabrica'} size={72} />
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
              label="Bônus de produção"
              value={`+${company.bonusNowPct}%`}
              tone="ok"
              text="O próximo ciclo rende isto a mais: soma a sua atividade do dia, a equipe, as pesquisas e as suas habilidades."
            />
          ) : null}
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
      {tab === 'mercado' ? <Market c={company} data={data} onDone={refresh} /> : null}
      {tab === 'equipe' ? <Team c={company} onDone={refresh} /> : null}
      {tab === 'dinheiro' ? <Money c={company} onDone={refresh} /> : null}
      {tab === 'contas' ? <Accounts c={company} data={data} /> : null}
    </>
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
        <div className="figures">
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

function Production({ c, data, onDone }: { c: CompanyView; data: CompaniesData; onDone: () => void }) {
  const { busy, run } = useAction(onDone);
  const cur = c.current;
  const now = useNow(!!cur);
  const left = cur ? Math.max(0, (new Date(cur.finishAt).getTime() - now) / 1000) : 0;
  const [kind, setKind] = useState<AcceleratorKind>(() =>
    (data.accelerators.producao ?? 0) > 0 ? 'producao' : 'universal',
  );
  const [units, setUnits] = useState(1);

  // Terminou com a tela aberta: recarrega para o servidor concluir.
  useEffect(() => {
    if (cur && left <= 0) {
      const t = setTimeout(onDone, 1500);
      return () => clearTimeout(t);
    }
  }, [cur, left, onDone]);

  const r = c.recipe;
  const needed = r.input ? Math.ceil(r.input.qty * c.multiplier) : 0;
  const has = r.input ? c.stock[r.input.product] : 0;
  const missing = r.input ? Math.max(0, needed - has) : 0;
  const balance = data.accelerators[kind] ?? 0;
  const maxUnits = cur ? Math.min(cur.parcelsRoom, balance) : 0;

  return (
    <>
      {cur ? (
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
          <div className="sm" style={{ marginTop: 8 }}>
            Ciclo de {formatDuration(cur.baseSeconds)}
            {cur.bonusPct ? `, bônus de atividade +${cur.bonusPct}%` : ''}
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
        <Card title="Novo ciclo">
          <div className="stats" style={{ marginBottom: 12 }}>
            {r.input ? (
              <Stat
                icon={<ArrowDownToLine />}
                label={`Usa ${PRODUCTS[r.input.product].name.toLowerCase()}`}
                value={`${has.toLocaleString('pt-BR')}/${needed.toLocaleString('pt-BR')} ${PRODUCTS[r.input.product].unit}`}
                tone={missing ? 'danger' : 'ok'}
                text="O que há no estoque e o que o ciclo consome. Compre o que falta na aba Mercado."
              />
            ) : null}
            <Stat
              icon={<Package />}
              label={`Produz ${PRODUCTS[r.output.product].name.toLowerCase()}`}
              value={`${Math.floor(r.output.qty * c.multiplier).toLocaleString('pt-BR')} ${PRODUCTS[r.output.product].unit}`}
              text="Antes do bônus. O resultado vai para o estoque quando o ciclo termina."
            />
            <Stat
              icon={<Clock />}
              label="Tempo do ciclo"
              value={formatDuration(r.seconds)}
              text="Tempo real, já com as pesquisas da nação e as suas habilidades."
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
          <ConfirmButton
            disabled={busy}
            info={{
              icon: <Play />,
              title: 'Iniciar produção',
              text: recipeText(r, c.multiplier),
              rows: c.bonusNowPct
                ? [{ icon: <TrendingUp />, label: 'Bônus', value: `+${c.bonusNowPct}%` }]
                : [],
              blocked: missing
                ? `Faltam ${qtyLabel(r.input!.product, missing)}. Compre na aba Mercado.`
                : null,
              action: {
                label: 'Iniciar',
                run: () => run(() => api(`/companies/${c.id}/runs`, { body: {} }), 'Produção iniciada'),
              },
            }}
          >
            {missing ? 'Falta insumo' : 'Iniciar produção'}
          </ConfirmButton>
        </Card>
      )}
      <StockList stock={c.stock} />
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

function Market({ c, data, onDone }: { c: CompanyView; data: CompaniesData; onDone: () => void }) {
  const { busy, run } = useAction(onDone);
  const [qty, setQty] = useState<Record<string, string>>({});
  const r = c.recipe;
  // Mostra o que a empresa produz e o insumo que ela usa.
  const relevant = data.market.filter(
    (m) => m.product === r.output.product || m.product === r.input?.product || c.stock[m.product] > 0,
  );
  const trade = (m: MarketProduct, side: 'venda' | 'compra') => {
    const key = `${m.product}:${side}`;
    const n = Number(qty[key]);
    if (!Number.isInteger(n) || n <= 0) return;
    return run(
      () => api(`/companies/${c.id}/market`, { body: { side, product: m.product, qty: n } }),
      side === 'venda' ? 'Venda feita' : 'Compra feita',
    ).then((ok) => {
      if (ok) setQty((q) => ({ ...q, [key]: '' }));
      return ok;
    });
  };
  return (
    <>
      <div className="stats">
        <Stat
          icon={<Users />}
          label="População virtual"
          value={data.config.population.toLocaleString('pt-BR')}
          text="É ela quem compra no Mercado Nacional: a preço de referência, até a demanda do dia. Também vende insumo, com margem."
        />
        <Stat
          icon={<Receipt />}
          label="Imposto na venda (IC)"
          value={pct(data.config.icBps)}
          text="Fica retido em cada venda e vai para o Tesouro."
        />
      </div>
      {relevant.map((m) => {
        const sellKey = `${m.product}:venda`;
        const buyKey = `${m.product}:compra`;
        const isInput = m.product === r.input?.product;
        return (
          <Card key={m.product} title={PRODUCTS[m.product].name}>
            <div className="stats">
              <Stat
                icon={<Package />}
                label="No estoque"
                value={`${c.stock[m.product].toLocaleString('pt-BR')} ${PRODUCTS[m.product].unit}`}
              />
              <Stat
                icon={<Coins />}
                label={`O Mercado paga por ${PRODUCTS[m.product].unit}`}
                value={unitPrice(m.priceCents)}
                text={`A referência entre jogadores é ${unitPrice(m.referenceCents)}. O Mercado Nacional compra abaixo dela e vende acima: negociar com outros cidadãos rende mais.`}
              />
              <Stat
                icon={<Store />}
                label="Ainda compra hoje"
                value={m.demandLeft.toLocaleString('pt-BR')}
                tone={m.demandLeft > 0 ? undefined : 'danger'}
                text="Quando a demanda do dia acaba, o Mercado volta a comprar amanhã."
              />
            </div>
            {c.stock[m.product] > 0 ? (
              <div className="row" style={{ gap: 8, marginTop: 10 }}>
                <input
                  className="input"
                  inputMode="numeric"
                  aria-label={`Quantidade de ${PRODUCTS[m.product].name} para vender`}
                  placeholder="Quantidade"
                  style={{ flex: 1, minWidth: 0 }}
                  value={qty[sellKey] ?? ''}
                  onChange={(e) => setQty((q) => ({ ...q, [sellKey]: e.target.value.replace(/\D/g, '') }))}
                />
                <Button
                  variant="secondary"
                  disabled={busy || m.demandLeft <= 0}
                  onClick={() =>
                    setQty((q) => ({ ...q, [sellKey]: String(Math.min(c.stock[m.product], m.demandLeft)) }))
                  }
                >
                  Tudo
                </Button>
                <Act
                  disabled={busy || !Number(qty[sellKey])}
                  className="btn btn-primary"
                  info={{
                    icon: <ArrowUpFromLine />,
                    title: `Vender ${qtyLabel(m.product, Number(qty[sellKey] ?? 0))}`,
                    rows: [
                      { icon: <Coins />, label: 'Venda', value: money(gross(Number(qty[sellKey] ?? 0), m)) },
                      {
                        icon: <Receipt />,
                        label: `IC (${pct(data.config.icBps)})`,
                        value: `− ${money(taxOn(gross(Number(qty[sellKey] ?? 0), m), data.config.icBps))}`,
                      },
                      {
                        icon: <Store />,
                        label: 'Entra no caixa',
                        value: money(
                          gross(Number(qty[sellKey] ?? 0), m) -
                            taxOn(gross(Number(qty[sellKey] ?? 0), m), data.config.icBps),
                        ),
                      },
                    ],
                    action: { label: 'Vender', run: () => trade(m, 'venda') },
                  }}
                >
                  Vender
                </Act>
              </div>
            ) : null}
            {isInput && m.supply > 0 ? (
              <>
                <div className="sm" style={{ marginTop: 12 }}>
                  Comprar insumo: {unitPrice(m.supplyPriceCents)} / {PRODUCTS[m.product].unit}, ainda vende
                  hoje {m.supplyLeft.toLocaleString('pt-BR')}
                </div>
                <div className="row" style={{ gap: 8, marginTop: 6 }}>
                  <input
                    className="input"
                    inputMode="numeric"
                    aria-label={`Quantidade de ${PRODUCTS[m.product].name} para comprar`}
                    placeholder="Quantidade"
                    style={{ flex: 1, minWidth: 0 }}
                    value={qty[buyKey] ?? ''}
                    onChange={(e) => setQty((q) => ({ ...q, [buyKey]: e.target.value.replace(/\D/g, '') }))}
                  />
                  <Act
                    disabled={busy || !Number(qty[buyKey])}
                    className="btn btn-primary"
                    info={{
                      icon: <ArrowDownToLine />,
                      title: `Comprar ${qtyLabel(m.product, Number(qty[buyKey] ?? 0))}`,
                      text: 'Vai direto para o estoque da empresa.',
                      rows: [
                        {
                          icon: <Coins />,
                          label: 'Sai do caixa',
                          value: money(supplyTotal(Number(qty[buyKey] ?? 0), m, data.config.supplyCutPct)),
                        },
                      ],
                      action: { label: 'Comprar', run: () => trade(m, 'compra') },
                    }}
                  >
                    Comprar
                  </Act>
                </div>
              </>
            ) : null}
          </Card>
        );
      })}
      <OrderBook c={c} icBps={data.config.icBps} onDone={onDone} />
    </>
  );
}

/** Livro de ofertas do Mercado entre jogadores (F5-4): preço limite, casamento automático e IC retido do vendedor. */
function OrderBook({ c, icBps, onDone }: { c: CompanyView; icBps: number; onDone: () => void }) {
  const { busy, run } = useAction(onDone);
  const [product, setProduct] = useState<ProductId>(c.recipe.output.product);
  const [book, setBook] = useState<BookData | null>(null);
  const [side, setSide] = useState<'venda' | 'compra'>('venda');
  const [qty, setQty] = useState('');
  const [price, setPrice] = useState('');
  const loadBook = () => {
    api<BookData>(`/market/book/${product}`)
      .then(setBook)
      .catch(() => setBook(null));
  };
  useEffect(loadBook, [product, c.orders.length, c.stock[product]]);
  const n = Number(qty);
  const cents = Math.round(Number(price.replace(',', '.')) * 100);
  const filled = Number.isInteger(n) && n > 0 && Number.isFinite(cents) && cents > 0;
  const inBand = !book || (cents >= book.minCents && cents <= book.maxCents);
  const valid = filled && inBand;
  const category = { strategic: 'Estratégico', essential: 'Essencial', common: 'Comum' } as const;
  return (
    <Card title="Mercado entre jogadores">
      <p className="sm">
        Ordens com preço limite. Quem já estava no livro define o preço; a venda retém o IC ({pct(icBps)}) e
        trava o estoque até executar ou cancelar.
      </p>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        {PRODUCT_IDS.map((p) => (
          <button
            key={p}
            className={`chip ${p === product ? 'on' : ''}`}
            aria-pressed={p === product}
            onClick={() => setProduct(p)}
          >
            {PRODUCTS[p].name}
          </button>
        ))}
      </div>
      {book ? (
        <>
          <div className="sm">
            {category[book.category]}, referência {unitPrice(book.referenceCents)}/{PRODUCTS[product].unit}.
            Aceita de {money(book.minCents)} a {money(book.maxCents)} (±{book.bandPct}%).
          </div>
          <div className="row" style={{ gap: 12, margin: '8px 0' }}>
            <div className="grow">
              <div className="sm">Vendem</div>
              {book.asks.length ? (
                book.asks.map((l) => (
                  <div key={l.priceCents} className="num sm">
                    {l.qty} a {money(l.priceCents)}
                  </div>
                ))
              ) : (
                <div className="sm">—</div>
              )}
            </div>
            <div className="grow">
              <div className="sm">Compram</div>
              {book.bids.length ? (
                book.bids.map((l) => (
                  <div key={l.priceCents} className="num sm">
                    {l.qty} a {money(l.priceCents)}
                  </div>
                ))
              ) : (
                <div className="sm">—</div>
              )}
            </div>
          </div>
        </>
      ) : null}
      <div className="row" style={{ gap: 6 }}>
        <button className="chip grow" aria-pressed={side === 'venda'} onClick={() => setSide('venda')}>
          Vender
        </button>
        <button className="chip grow" aria-pressed={side === 'compra'} onClick={() => setSide('compra')}>
          Comprar
        </button>
      </div>
      <div className="row" style={{ gap: 8, marginTop: 8, alignItems: 'flex-end' }}>
        <Field label="Quantidade">
          <input className="input" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
        </Field>
        <Field label="Preço limite (Đ)">
          <input
            className="input"
            inputMode="decimal"
            placeholder="0,20"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </Field>
      </div>
      <ConfirmButton
        disabled={busy}
        info={{
          icon: side === 'venda' ? <ArrowUpFromLine /> : <ArrowDownToLine />,
          title: `Ordem de ${side}`,
          text:
            side === 'venda'
              ? 'O estoque fica travado até a ordem executar ou ser cancelada.'
              : 'O dinheiro fica reservado no caixa até a ordem executar ou ser cancelada.',
          rows: valid
            ? [
                { icon: <Package />, label: 'Quantidade', value: qtyLabel(product, n) },
                { icon: <Coins />, label: 'Preço limite', value: money(cents) },
                { icon: <Coins />, label: 'Total', value: money(n * cents) },
              ]
            : [],
          blocked: valid
            ? null
            : filled && book
              ? `O preço precisa ficar entre ${money(book.minCents)} e ${money(book.maxCents)}.`
              : 'Preencha a quantidade e o preço limite.',
          action: {
            label: 'Enviar ordem',
            run: () =>
              run(
                async () => {
                  await api(`/companies/${c.id}/orders`, {
                    body: { side, product, qty: n, limitPriceCents: cents },
                  });
                  setQty('');
                },
                side === 'venda' ? 'Ordem de venda enviada' : 'Ordem de compra enviada',
              ),
          },
        }}
      >
        Enviar ordem de {side}
      </ConfirmButton>
      {c.orders.length ? (
        <div className="list" style={{ padding: 0, marginTop: 10 }}>
          <div className="sm">Minhas ordens abertas</div>
          {c.orders.map((o) => (
            <div className="it" key={o.id}>
              <div className="grow sm">
                {o.side === 'venda' ? 'Venda' : 'Compra'}, {o.qtyLeft}/{o.qty} {PRODUCTS[o.product].name} a{' '}
                {money(o.limitPriceCents)}
              </div>
              <Act
                className="act quiet"
                disabled={busy}
                info={{
                  icon: <X />,
                  title: 'Cancelar ordem',
                  text: 'O que ainda não foi negociado volta para a empresa.',
                  action: {
                    label: 'Cancelar ordem',
                    danger: true,
                    run: () => run(() => api(`/orders/${o.id}`, { method: 'DELETE' }), 'Ordem cancelada'),
                  },
                }}
              />
            </div>
          ))}
        </div>
      ) : null}
    </Card>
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
  const active = c.staff.filter((x) => x.status === 'ativo');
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
          text={`A equipe recebe até ${c.payrollMarginPct}% do que sobra das vendas depois do IC e dos insumos, limitado ao salário de referência. Sem margem, não há folha: contratar nunca dá prejuízo.`}
        />
        <Stat
          icon={<TrendingUp />}
          label="Bônus de produção"
          value={`+${active.length * c.staffBonusEachPct}%`}
          text={`Cada funcionário ativo soma ${c.staffBonusEachPct}% ao ciclo.`}
        />
      </div>
      <Card title="Funcionários" className="list">
        {c.staff.length ? (
          c.staff.map((x) => (
            <div className="it" key={x.id}>
              <Users size={22} color="var(--muted)" />
              <div className="grow">
                <div style={{ fontSize: 14 }}>{x.title}</div>
                <div className="sm">
                  Referência de {money(x.dailyWageCents)}/dia{x.status === 'ativo' ? '' : ', suspenso'}
                </div>
              </div>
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
                  text: 'A folha diminui e a empresa perde o bônus deste funcionário.',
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
          text: `O salário sai só do que sobrar das vendas: até ${c.payrollMarginPct}% da margem para a equipe toda. Você pode dispensar quando quiser.`,
          rows: [
            { icon: <Coins />, label: 'Salário máximo por dia', value: money(c.staffWageCents) },
            { icon: <TrendingUp />, label: 'Produção', value: `+${c.staffBonusEachPct}%` },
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
    </>
  );
}

/** Custo do insumo com o desconto do economista (a mesma conta do servidor). */
const supplyTotal = (qty: number, m: MarketProduct, cutPct: number) =>
  Math.min(
    buyTotal(m.supplyPriceCents, qty),
    Math.max(buyTotal(m.referenceCents, qty), withCut(buyTotal(m.supplyPriceCents, qty), cutPct)),
  );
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
