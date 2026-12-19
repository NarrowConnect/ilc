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
  taxOn,
} from '@nd/shared';
import {
  ArrowDownToLine,
  AlertTriangle,
  ArrowUpFromLine,
  Factory,
  Flame,
  Gauge,
  Hammer,
  Package,
  Pickaxe,
  Receipt,
  Store,
  TreePine,
  TrendingUp,
  UserPlus,
  Users,
  Wheat,
} from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { money } from '../format';
import { Button, Card, Field, Pill, ProgressBar, Spinner, Tabs, useToast } from '../ui';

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
  current: RunView | null;
  recent: RunView[];
  objectId: string | null;
  today: StatementView;
  taxReserveCents: number;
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
/** Demonstrativo de um dia (doc 15). `closed: false` é o dia de hoje, com ILE estimado. */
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
      <Card>
        <div className="row">
          <div className="ico g">
            <Store size={20} />
          </div>
          <div className="grow">
            <div className="h" style={{ fontSize: 16 }}>
              Abrir empresa no {lotLabel}
            </div>
            <div className="sm">
              Você compra o lote do Estado e põe o capital inicial na conta da empresa. Ela produz em ciclos
              de tempo real e vende ao Mercado Nacional.
            </div>
          </div>
        </div>
      </Card>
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
                  <div className="ico g">{ICON[a]}</div>
                  <div className="grow">
                    <div className="h" style={{ fontSize: 15 }}>
                      {COMPANY_ACTIVITIES[a].name}{' '}
                      <span className="sm">· {COMPANY_ACTIVITIES[a].sector}</span>
                    </div>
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
              <div className="grow h" style={{ fontSize: 15 }}>
                Total que sai da sua carteira
              </div>
              <span className="num">{money(cfg.lotPriceCents + capital)}</span>
            </div>
          </Card>
          <Button
            block
            disabled={busy || name.trim().length < 3}
            onClick={() =>
              void run(
                () => api('/companies', { body: { name: name.trim(), activity, objectId } }),
                'Empresa aberta',
              ).then((ok) => (ok ? undefined : load()))
            }
          >
            {name.trim().length < 3 ? 'Dê um nome à empresa' : busy ? 'Abrindo…' : 'Abrir empresa'}
          </Button>
        </>
      )}
    </>
  );
}

// ───────────────────────────── Empresa ─────────────────────────────

type Tab = 'producao' | 'mercado' | 'equipe' | 'dinheiro' | 'contas';

export function CompanyPanel({ map, onChanged }: { map: MapCompany; onChanged: () => void }) {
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
      <Card>
        <div className="row">
          <div className="ico g">{ICON[company.activity]}</div>
          <div className="grow">
            <div className="h" style={{ fontSize: 16 }}>
              {company.levelName}
            </div>
            <div className="sm">
              {COMPANY_ACTIVITIES[company.activity].name} · {company.cne} · nível {company.level}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="sm">Caixa</div>
            <div className="num h" style={{ fontSize: 16 }}>
              {money(company.balanceCents)}
            </div>
          </div>
        </div>
      </Card>
      {company.status === 'recuperacao' ? (
        <Card>
          <div className="row">
            <div className="ico g">
              <AlertTriangle size={20} />
            </div>
            <div className="grow">
              <div className="h" style={{ fontSize: 15 }}>
                Em recuperação
              </div>
              <div className="sm">
                Prazo até {company.recoveryUntil ? dayLabel(company.recoveryUntil) : '—'}. Aporte dinheiro e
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
    <Card title="Estoque">
      {items.length ? (
        <div className="list" style={{ padding: 0 }}>
          {items.map((p) => (
            <div key={p} className="it">
              <Package size={16} color="var(--muted)" />
              <div className="grow">{PRODUCTS[p].name}</div>
              <span className="num">
                {stock[p].toLocaleString('pt-BR')} {PRODUCTS[p].unit}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="sm">Vazio. O que a empresa produz ou compra aparece aqui.</div>
      )}
    </Card>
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
            {cur.bonusPct ? ` · bônus de atividade +${cur.bonusPct}%` : ''}
            {cur.reducedSeconds ? ` · aceleradores tiraram ${formatDuration(cur.reducedSeconds)}` : ''}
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
          <div className="sm">{recipeText(r, c.multiplier)}</div>
          <div className="sm" style={{ marginTop: 6 }}>
            {c.bonusNowPct
              ? `Você esteve ativo hoje: este ciclo rende +${c.bonusNowPct}%.`
              : `Jogue um mini jogo hoje e o ciclo rende +${data.config.activeBonusPct}%.`}
          </div>
          {missing ? (
            <div className="mg-error" style={{ marginTop: 8 }}>
              Faltam {qtyLabel(r.input!.product, missing)}. Compre na aba Mercado.
            </div>
          ) : null}
          <Button
            block
            disabled={busy || missing > 0}
            onClick={() => void run(() => api(`/companies/${c.id}/runs`, { body: {} }), 'Produção iniciada')}
            style={{ marginTop: 10 }}
          >
            Iniciar produção
          </Button>
        </Card>
      )}
      <StockList stock={c.stock} />
      <Card title="Nível da empresa">
        <div className="sm">
          {c.levelName}: produz {c.multiplier}× a receita base.
        </div>
        {c.nextLevel ? (
          <>
            <div className="sm" style={{ marginTop: 6 }}>
              Próximo: <b>{c.nextLevel.name}</b>, produz {c.nextLevel.multiplier}×. Custa{' '}
              {money(c.nextLevel.costCents)} do caixa da empresa.
            </div>
            <Button
              block
              variant="secondary"
              disabled={busy || freeCash(c) < c.nextLevel.costCents}
              style={{ marginTop: 10 }}
              onClick={() => {
                if (confirm(`Subir para ${c.nextLevel!.name} por ${money(c.nextLevel!.costCents)}?`))
                  void run(() => api(`/companies/${c.id}/upgrade`, { body: {} }), 'A empresa subiu de nível');
              }}
            >
              <TrendingUp size={16} />{' '}
              {freeCash(c) < c.nextLevel.costCents
                ? 'Caixa insuficiente para subir'
                : `Subir para ${c.nextLevel.name}`}
            </Button>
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
    void run(
      () => api(`/companies/${c.id}/market`, { body: { side, product: m.product, qty: n } }),
      side === 'venda' ? 'Venda feita' : 'Compra feita',
    ).then((ok) => ok && setQty((q) => ({ ...q, [key]: '' })));
  };
  return (
    <>
      <p className="sm">
        O Mercado Nacional representa a população virtual ({data.config.population.toLocaleString('pt-BR')}{' '}
        habitantes). Ele compra a preço de referência até a demanda do dia e vende insumo com margem.
      </p>
      {relevant.map((m) => {
        const sellKey = `${m.product}:venda`;
        const buyKey = `${m.product}:compra`;
        const isInput = m.product === r.input?.product;
        return (
          <Card key={m.product} title={PRODUCTS[m.product].name}>
            <div className="list" style={{ padding: 0 }}>
              <div className="it">
                <div className="grow sm">No estoque</div>
                <span className="num">
                  {c.stock[m.product].toLocaleString('pt-BR')} {PRODUCTS[m.product].unit}
                </span>
              </div>
              <div className="it">
                <div className="grow sm">O Mercado paga</div>
                <span className="num">
                  {money(m.priceCents)} / {PRODUCTS[m.product].unit}
                </span>
              </div>
              <div className="it">
                <div className="grow sm">Ainda compra hoje</div>
                <span className="num">{m.demandLeft.toLocaleString('pt-BR')}</span>
              </div>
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
                <Button disabled={busy || !Number(qty[sellKey])} onClick={() => trade(m, 'venda')}>
                  Vender
                </Button>
              </div>
            ) : null}
            {Number(qty[sellKey]) > 0 ? (
              <div className="sm" style={{ marginTop: 6 }}>
                Recebe{' '}
                {money(
                  gross(Number(qty[sellKey]), m) - taxOn(gross(Number(qty[sellKey]), m), data.config.icBps),
                )}{' '}
                no caixa · IC {pct(data.config.icBps)} retido:{' '}
                {money(taxOn(gross(Number(qty[sellKey]), m), data.config.icBps))}.
              </div>
            ) : null}
            {isInput && m.supply > 0 ? (
              <>
                <div className="sm" style={{ marginTop: 12 }}>
                  Comprar insumo: {money(m.supplyPriceCents)} / {PRODUCTS[m.product].unit} · ainda vende hoje{' '}
                  {m.supplyLeft.toLocaleString('pt-BR')}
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
                  <Button disabled={busy || !Number(qty[buyKey])} onClick={() => trade(m, 'compra')}>
                    Comprar
                  </Button>
                </div>
                {Number(qty[buyKey]) > 0 ? (
                  <div className="sm" style={{ marginTop: 6 }}>
                    Sai {money(Number(qty[buyKey]) * m.supplyPriceCents)} do caixa.
                  </div>
                ) : null}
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
  const valid = Number.isInteger(n) && n > 0 && Number.isFinite(cents) && cents > 0;
  const category = { strategic: 'Estratégico', essential: 'Essencial', common: 'Comum' } as const;
  return (
    <Card title="Mercado entre jogadores">
      <p className="sm">
        Ordens com preço limite. Quem já estava no livro define o preço; a venda retém o IC ({pct(icBps)}) e
        trava o estoque até executar ou cancelar.
      </p>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        {PRODUCT_IDS.map((p) => (
          <Button key={p} variant={p === product ? 'primary' : 'secondary'} onClick={() => setProduct(p)}>
            {PRODUCTS[p].name}
          </Button>
        ))}
      </div>
      {book ? (
        <>
          <div className="sm">
            {category[book.category]} · referência {money(book.referenceCents)}/{PRODUCTS[product].unit}
            {book.category !== 'common' ? ` · faixa ±${book.bandPct}%` : ' · preço livre'}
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
        <Button variant={side === 'venda' ? 'primary' : 'secondary'} onClick={() => setSide('venda')}>
          Vender
        </Button>
        <Button variant={side === 'compra' ? 'primary' : 'secondary'} onClick={() => setSide('compra')}>
          Comprar
        </Button>
      </div>
      <div className="row" style={{ gap: 8, marginTop: 8 }}>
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
      <Button
        block
        disabled={busy || !valid}
        onClick={() =>
          void run(
            async () => {
              const r = await api<{ filledQty: number }>(`/companies/${c.id}/orders`, {
                body: { side, product, qty: n, limitPriceCents: cents },
              });
              setQty('');
              return r;
            },
            side === 'venda' ? 'Ordem de venda enviada' : 'Ordem de compra enviada',
          )
        }
      >
        Enviar ordem de {side === 'venda' ? 'venda' : 'compra'}
      </Button>
      {c.orders.length ? (
        <div className="list" style={{ padding: 0, marginTop: 10 }}>
          <div className="sm">Minhas ordens abertas</div>
          {c.orders.map((o) => (
            <div className="it" key={o.id}>
              <div className="grow sm">
                {o.side === 'venda' ? 'Venda' : 'Compra'} · {o.qtyLeft}/{o.qty} {PRODUCTS[o.product].name} a{' '}
                {money(o.limitPriceCents)}
              </div>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  void run(() => api(`/orders/${o.id}`, { method: 'DELETE' }), 'Ordem cancelada')
                }
              >
                Cancelar
              </Button>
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
        <div className="it">
          <div className="grow sm">Caixa da empresa</div>
          <span className="num h">{money(c.balanceCents)}</span>
        </div>
        {c.taxReserveCents > 0 ? (
          <>
            <div className="it">
              <div className="grow sm">Reservado para o ILE</div>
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
        lucro quando quiser. O ILE estimado do dia fica reservado até o fechamento (veja em Contas).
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

/** Equipe: funcionários da população virtual. O salário sai do caixa da empresa na virada do dia (doc 16, F5-1). */
function Team({ c, onDone }: { c: CompanyView; onDone: () => void }) {
  const { busy, run } = useAction(onDone);
  const active = c.staff.filter((x) => x.status === 'ativo');
  const payroll = active.reduce((a, x) => a + x.dailyWageCents, 0);
  const full = c.staff.length >= c.staffCap;
  return (
    <>
      <Card className="list">
        <div className="it">
          <div className="grow sm">Vagas</div>
          <span className="num h">
            {c.staff.length} / {c.staffCap}
          </span>
        </div>
        <div className="it">
          <div className="grow sm">Folha por dia</div>
          <span className="num">{money(payroll)}</span>
        </div>
        <div className="it">
          <div className="grow sm">Bônus de produção</div>
          <span className="num">+{active.length * c.staffBonusEachPct}%</span>
        </div>
      </Card>
      <p className="sm">
        Cada funcionário ativo soma {c.staffBonusEachPct}% ao ciclo e recebe {money(c.staffWageCents)} por
        dia, pagos do caixa da empresa na virada do dia. Sem caixa, o funcionário fica suspenso e não rende
        bônus.
      </p>
      <Card title="Funcionários" className="list">
        {c.staff.length ? (
          c.staff.map((x) => (
            <div className="it" key={x.id}>
              <div className="ico g">
                <Users size={16} />
              </div>
              <div className="grow">
                <div style={{ fontSize: 14 }}>{x.title}</div>
                <div className="sm">
                  {money(x.dailyWageCents)}/dia · {x.status === 'ativo' ? 'ativo' : 'suspenso (sem caixa)'}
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
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => void run(() => api(`/staff/${x.id}/fire`, { body: {} }), 'Dispensado')}
              >
                Dispensar
              </Button>
            </div>
          ))
        ) : (
          <div className="sm">Ninguém contratado ainda.</div>
        )}
      </Card>
      <Button
        block
        disabled={busy || full}
        onClick={() => void run(() => api(`/companies/${c.id}/staff`, { body: {} }), 'Contratado')}
      >
        <UserPlus size={16} /> {full ? 'Sem vagas neste nível' : `Contratar (${money(c.staffWageCents)}/dia)`}
      </Button>
    </>
  );
}

const gross = (qty: number, m: MarketProduct) => qty * m.priceCents;
const pct = (bps: number) => `${(bps / 100).toLocaleString('pt-BR')}%`;
/** Caixa livre: o saldo menos o ILE reservado dos dias ainda não fechados. */
const freeCash = (c: CompanyView) => Math.max(0, c.balanceCents - c.taxReserveCents - c.committedCents);
const dayLabel = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  });

/** Contas: o demonstrativo de hoje (estimado) e os dias já fechados, com o ILE pago (doc 15). */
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
        Toda venda retém o IC ({pct(data.config.icBps)}). No fim do dia a empresa fecha as contas: se houve
        lucro (já descontados os salários), paga o ILE ({pct(data.config.ileBps)} do resultado) ao Tesouro.
        Prejuízo não paga ILE.
      </p>
      <Card title="Hoje (parcial)" className="list">
        {row('Vendas', t.revenueCents)}
        {row(`IC retido (${pct(data.config.icBps)})`, t.salesTaxCents, { minus: true })}
        {row('Insumos comprados', t.inputsCents, { minus: true })}
        {row('Salários', t.salariesCents, { minus: true })}
        {row('Resultado', t.resultCents, { strong: true })}
        {row(`ILE estimado (${pct(t.ileBps)})`, t.ileDueCents, { minus: true })}
        <div className="sm" style={{ marginTop: 6 }}>
          Fecha depois da meia-noite. O ILE estimado fica reservado no caixa até lá.
        </div>
      </Card>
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
                      : 'Encerrada'}{' '}
                  · {dayLabel(e.day)}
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
                <div className="ico g">
                  <Receipt size={16} />
                </div>
                <div className="grow">
                  <div style={{ fontSize: 14 }}>{dayLabel(s.day)}</div>
                  <div className="sm">
                    Vendas {money(s.revenueCents)} · IC {money(s.salesTaxCents)} · insumos{' '}
                    {money(s.inputsCents)} · salários {money(s.salariesCents)}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="num">{money(s.resultCents)}</div>
                  <div className="sm">
                    ILE {money(s.ilePaidCents)}
                    {s.ilePaidCents < s.ileDueCents ? ` de ${money(s.ileDueCents)}` : ''}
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
