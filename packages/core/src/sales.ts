import type { Db } from '@nd/db';
import { buybackPrice, milestoneCrossed, previousStage, type ProductId, type Recipe } from '@nd/shared';
import { sql } from 'drizzle-orm';
import { companyConfig, ownCompany, stagesOf } from './companies.js';

/** Uma venda explicada (doc 14, seção 12). Só leitura: nada aqui muda dinheiro nem estoque. */
export interface SaleView {
  id: string;
  at: string;
  product: ProductId;
  qty: number;
  /** `obra`: material entregue a uma obra do bairro, pago pelo governo. `navio`: carga embarcada no porto. */
  buyer: 'mercado' | 'cidadao' | 'obra' | 'navio' | 'aviao';
  /** Preço por unidade em centavos, com fração. */
  unitCents: number;
  grossCents: number;
  taxCents: number;
  netCents: number;
  /** Primeira venda da empresa. */
  first: boolean;
  /** Entrou mais dinheiro que em todas as anteriores. */
  record: boolean;
  /** Marco de vendas alcançado por esta venda. */
  milestoneCents: number | null;
  /** Referência entre jogadores, só enquanto é a mesma que valeu nesta venda. */
  referenceCents: number | null;
  /** Estimativa do que custou o insumo desta quantidade, pelas compras recentes da empresa. */
  inputCents: number | null;
}
export interface SalesView {
  count: number;
  netCents: number;
  sales: SaleView[];
}

const SHOWN = 20;
/** Compras recentes que entram no custo estimado do insumo. */
const RECENT_BUYS = 10;

/** Preço médio por unidade de insumo nas compras recentes; null sem insumo ou sem compra. */
export async function recentInputCost(db: Db, companyId: string, recipe: Recipe): Promise<number | null> {
  if (!recipe.input) return null;
  const [b] = (
    await db.execute<{ total: string | null; qty: string | null }>(sql`
      select sum(total_cents) as total, sum(qty) as qty from (
        select total_cents, qty from (
          select total_cents, qty, created_at from npc_market_trades
          where company_id = ${companyId} and side = 'compra' and product = ${recipe.input.product}
          union all
          select total_cents, qty, created_at from market_trades
          where buyer_company_id = ${companyId} and product = ${recipe.input.product}
        ) x order by created_at desc limit ${RECENT_BUYS}
      ) y`)
  ).rows;
  return Number(b?.qty ?? 0) > 0 ? Number(b!.total) / Number(b!.qty) : null;
}

/** Últimas vendas da empresa, ao Mercado Nacional e a outros cidadãos, da mais nova para a mais antiga. */
export async function companySales(db: Db, userId: string, companyId: string): Promise<SalesView> {
  const c = await ownCompany(db, userId, companyId);
  const cfg = await companyConfig(db);
  const rows = await db.execute<{
    id: string;
    at: string;
    product: ProductId;
    qty: number;
    buyer: SaleView['buyer'];
    unit_milli: string;
    gross: string;
    tax: string;
    n: string;
    best: string | null;
    sum_net: string;
    all_n: string;
    all_net: string;
  }>(sql`
    with s as (
      select 'n' || id as id, created_at, product, qty, 'mercado' as buyer,
        coalesce(unit_price_milli, unit_price_cents::bigint * 1000) as unit_milli,
        total_cents as gross, tax_cents as tax
      from npc_market_trades where company_id = ${c.id} and side = 'venda'
      union all
      select id::text, created_at, product, qty, 'cidadao', unit_price_cents::bigint * 1000, total_cents, tax_cents
      from market_trades where seller_company_id = ${c.id}
      union all
      select 'o' || id::text, created_at, product, qty, buyer, total_cents * 1000 / qty, total_cents, tax_cents
      from outside_sales where company_id = ${c.id}
    )
    select id, to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as at, product, qty, buyer,
      unit_milli, gross, tax,
      row_number() over w as n,
      sum(gross - tax) over w as sum_net,
      max(gross - tax) over (order by created_at, id rows between unbounded preceding and 1 preceding) as best,
      count(*) over () as all_n,
      sum(gross - tax) over () as all_net
    from s
    window w as (order by created_at, id rows between unbounded preceding and current row)
    order by created_at desc, s.id desc
    limit ${SHOWN}`);

  // Custo do insumo de cada produto da casa. O que vem de outra etapa da empresa não foi comprado: sem custo.
  const ready = (await stagesOf(db, c.id)).filter((s) => s.status === 'pronta');
  const costs = new Map<ProductId, number>();
  for (const { activity } of ready) {
    const feeder = previousStage(activity);
    if (feeder && ready.some((s) => s.activity === feeder)) continue;
    // A especial usa o mesmo insumo da comum.
    const unit = await recentInputCost(db, c.id, cfg.recipes[activity]);
    for (const recipe of [cfg.recipes[activity], cfg.specials[activity]])
      if (unit !== null && recipe?.input)
        costs.set(recipe.output.product, (unit * recipe.input.qty) / recipe.output.qty);
  }

  const sales = rows.rows.map((r): SaleView => {
    const net = Number(r.gross) - Number(r.tax);
    const unit = Number(r.unit_milli) / 1000;
    const reference = cfg.prices[r.product];
    const same =
      r.buyer === 'mercado' &&
      Math.abs(buybackPrice(reference, cfg.buyMarginsBps[cfg.categories[r.product]]) - unit) < 0.002;
    const n = Number(r.n);
    return {
      id: r.id,
      at: r.at,
      product: r.product,
      qty: Number(r.qty),
      buyer: r.buyer,
      unitCents: unit,
      grossCents: Number(r.gross),
      taxCents: Number(r.tax),
      netCents: net,
      first: n === 1,
      record: n > 1 && net > Number(r.best ?? 0),
      milestoneCents: milestoneCrossed(Number(r.sum_net) - net, Number(r.sum_net)),
      referenceCents: same ? reference : null,
      inputCents: costs.has(r.product) ? Math.round(costs.get(r.product)! * Number(r.qty)) : null,
    };
  });
  return {
    count: Number(rows.rows[0]?.all_n ?? 0),
    netCents: Number(rows.rows[0]?.all_net ?? 0),
    sales,
  };
}
