import { companyStatements, npcMarketTrades, populationDays, type Db } from '@nd/db';
import {
  buybackPrice,
  compareSales,
  dailyDemand,
  paybackDays,
  supplyPrice,
  unitMargin,
  weekProfit,
  withCut,
  WORTH_DAYS,
  WORTH_MIN_DAYS,
  type ActivityId,
  type ProductId,
} from '@nd/shared';
import { and, eq, gte, lte, sql } from 'drizzle-orm';
import { perksOf } from './career-skills.js';
import { companyConfig, marketToday, myCompanies, ownCompany, recipeOf } from './companies.js';
import { DomainError } from './errors.js';
import { recentInputCost } from './sales.js';
import { gameDate } from './time.js';

/** Painel "Vale a pena?" (doc 47, seção 3.2). Só leitura, só para o dono. */
export interface WorthView {
  /** Etapa a que se refere a conta por unidade; o lucro da semana é da empresa inteira. */
  activity: ActivityId;
  /** Um item por dia fechado da janela, do mais antigo ao de ontem; dia sem movimento vale zero. */
  days: { day: string; resultCents: number }[];
  resultCents: number;
  /** Imposto sobre o lucro que esse resultado gera. */
  ileCents: number;
  netCents: number;
  unit: {
    product: ProductId;
    /** Entra na venda, já sem o imposto. */
    inCents: number;
    input: ProductId | null;
    outCents: number;
    leftCents: number;
    /** O insumo ainda não foi comprado: vale o preço de hoje do Mercado Nacional. */
    guess: boolean;
    /** O insumo vem de outra etapa da empresa: vale o que renderia se fosse vendido. */
    own: boolean;
  };
  sales: {
    qty: number;
    /** Não há estoque: a conta é do próximo ciclo. */
    nextRun: boolean;
    nowQty: number;
    nowCents: number;
    citizensCents: number;
  };
  upgrade:
    | { state: 'max' }
    | {
        state: 'poucos_dias' | 'sem_lucro' | 'ok';
        name: string;
        costCents: number;
        /** Quantas vezes a produção de hoje. */
        times: number;
        missingDays: number;
        paybackDays: number | null;
        /** O Mercado comprou tudo o que queria em algum dia da janela: produzir mais pode não vender. */
        marketFull: boolean;
      };
}

export async function companyWorth(
  db: Db,
  userId: string,
  companyId: string,
  opts: { tz: string; now?: Date; activity?: ActivityId },
): Promise<WorthView> {
  await ownCompany(db, userId, companyId);
  const c = (await myCompanies(db, userId, opts)).find((x) => x.id === companyId);
  if (!c) throw new DomainError('COMPANY_NOT_FOUND', 'Empresa não encontrada', 404);
  const cfg = await companyConfig(db);
  const now = opts.now ?? new Date();
  const today = gameDate(now, opts.tz);

  // Janela: até sete dias fechados, sem contar os de antes de a empresa existir.
  const born = gameDate(new Date(c.createdAt), opts.tz);
  const back = (n: number) =>
    new Date(Date.parse(`${today}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
  const window = Array.from({ length: WORTH_DAYS }, (_, i) => back(WORTH_DAYS - i));
  const closed = await db
    .select({ day: companyStatements.day, resultCents: companyStatements.resultCents })
    .from(companyStatements)
    .where(
      and(
        eq(companyStatements.companyId, c.id),
        gte(companyStatements.day, window[0]!),
        lte(companyStatements.day, window.at(-1)!),
      ),
    );
  const byDay = new Map(closed.map((s) => [s.day, s.resultCents]));
  const days = window
    .filter((d) => d >= born || byDay.has(d))
    .map((day) => ({ day, resultCents: byDay.get(day) ?? 0 }));
  const profit = weekProfit(
    days.map((d) => d.resultCents),
    cfg.ileBps,
  );

  // Sem escolha, a última etapa pronta: é o que a empresa vende de mais valor.
  const ready = c.stages.filter((s) => s.status === 'pronta');
  const stage = ready.find((s) => s.activity === opts.activity) ?? ready.at(-1)!;
  const recipe = recipeOf(cfg, stage);
  const product = recipe.output.product;
  const market = (await marketToday(db, opts)).find((m) => m.product === product)!;
  const input = recipe.input?.product ?? null;
  const own = stage.fedBy !== null && input !== null;
  const bought = own ? null : await recentInputCost(db, c.id, recipe);
  const cut = (await perksOf(db, userId)).supplyPct;
  const supply = own
    ? buybackPrice(cfg.prices[input], cfg.buyMarginsBps[cfg.categories[input]]) * (1 - cfg.icBps / 10_000)
    : input
      ? Math.max(
          cfg.prices[input],
          withCut(supplyPrice(cfg.prices[input], cfg.supplyMarginsBps[cfg.categories[input]]), cut),
        )
      : null;
  // Produto que a população não consome só se vende a outros cidadãos.
  const price = market.demand > 0 ? market.priceCents : market.referenceCents;
  const stock = c.stock[product];
  const qty = stock || stage.nextOutputQty;
  const next = c.nextLevel;
  const missingDays = Math.max(0, WORTH_MIN_DAYS - closed.length);
  const payback = next
    ? paybackDays(next.costCents, profit.netCents / Math.max(1, days.length), c.multiplier, next.multiplier)
    : null;

  return {
    activity: stage.activity,
    days,
    ...profit,
    unit: {
      product,
      input,
      guess: !own && input !== null && bought === null,
      own,
      ...unitMargin({
        priceCents: price,
        icBps: cfg.icBps,
        inputPriceCents: bought ?? supply,
        inputPerUnit: recipe.input ? recipe.input.qty / recipe.output.qty : 0,
      }),
    },
    sales: {
      qty,
      nextRun: !stock,
      ...compareSales({
        qty,
        demandLeft: market.demandLeft,
        marketCents: market.priceCents,
        referenceCents: market.referenceCents,
        icBps: cfg.icBps,
      }),
    },
    upgrade: next
      ? {
          state: missingDays ? 'poucos_dias' : payback === null ? 'sem_lucro' : 'ok',
          name: next.name,
          costCents: next.costCents,
          times: next.multiplier / c.multiplier,
          missingDays,
          paybackDays: missingDays ? null : payback,
          marketFull: await marketFilled(db, product, window[0]!, today, cfg),
        }
      : { state: 'max' },
  };
}

/** Em algum dia da janela, hoje incluído, o Mercado Nacional comprou tudo o que queria do produto? */
async function marketFilled(
  db: Db,
  product: ProductId,
  from: string,
  to: string,
  cfg: Awaited<ReturnType<typeof companyConfig>>,
): Promise<boolean> {
  const rows = await db
    .select({
      sold: sql<number>`sum(${npcMarketTrades.qty})::int`,
      people: sql<number | null>`max(${populationDays.total})`,
    })
    .from(npcMarketTrades)
    .leftJoin(populationDays, eq(populationDays.day, npcMarketTrades.day))
    .where(
      and(
        eq(npcMarketTrades.product, product),
        eq(npcMarketTrades.side, 'venda'),
        gte(npcMarketTrades.day, from),
        lte(npcMarketTrades.day, to),
      ),
    )
    .groupBy(npcMarketTrades.day);
  return rows.some((r) => r.sold >= dailyDemand(r.people ?? cfg.population, cfg.demandPer1000[product]));
}
