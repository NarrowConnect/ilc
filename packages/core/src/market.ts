import { accountBalances, companies, marketOrders, marketReferences, marketTrades, type Db } from '@nd/db';
import {
  PRODUCT_IDS,
  priceBand,
  priceBandError,
  referencePrice,
  taxOn,
  type ProductCategory,
  type ProductId,
} from '@nd/shared';
import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, gt, gte, inArray, isNull, lt, lte, ne, or, sql } from 'drizzle-orm';
import {
  baseReferences,
  closeOrder,
  committedBuys,
  companyConfig,
  lockCompany,
  lockProduct,
  moveStock,
  ownCompany,
  stockOf,
  taxReserve,
} from './companies.js';
import { DomainError } from './errors.js';
import { balanceOf, systemAccountId, transfer, type Tx } from './ledger.js';
import { getSettings } from './settings.js';
import { gameDate } from './time.js';

/**
 * Mercado entre jogadores (SMG) — doc 16, F5-4. Ordens com preço limite casam por melhor preço e
 * depois por antiguidade; o preço da negociação é o da ordem que já estava no livro. Venda trava o
 * estoque (movimento `reserva`); compra compromete o caixa. O IC é retido do vendedor.
 */

type Opts = { tz: string; now?: Date };
const money = (c: number) => `Đ ${(c / 100).toFixed(2).replace('.', ',')}`;

/** Quantas negociações recentes olhar para achar as que valem, depois do limite por par de empresas. */
const REF_SCAN = 10;

/**
 * Atualiza a referência do dia (doc 40, etapa 2): média ponderada das últimas negociações válidas entre
 * jogadores, com no máximo ±5% por dia real. Com poucas negociações, a anterior continua valendo.
 * As operações do Mercado Nacional não entram. Negociações repetidas entre as mesmas duas empresas no
 * mesmo dia contam só até `market.ref_pair_trades`, para ninguém combinar o preço sozinho.
 */
export async function updateMarketReferences(db: Db, opts: Opts): Promise<number> {
  const today = gameDate(opts.now ?? new Date(), opts.tz);
  const s = await getSettings(db, [
    'market.reference_prices',
    'market.prices_since',
    'market.ref_window_trades',
    'market.ref_max_step_pct',
    'market.ref_pair_trades',
  ]);
  const window = s['market.ref_window_trades'] as number;
  const perPair = s['market.ref_pair_trades'] as number;
  const since = s['market.prices_since'] as string;
  const previous = await baseReferences(db, s['market.reference_prices'] as Record<ProductId, number>, since);
  let changed = 0;
  for (const product of PRODUCT_IDS) {
    const [done] = await db
      .select({ day: marketReferences.day })
      .from(marketReferences)
      .where(and(eq(marketReferences.product, product), eq(marketReferences.day, today)));
    if (done) continue;
    const rows = await db
      .select()
      .from(marketTrades)
      .where(
        and(
          eq(marketTrades.product, product),
          lt(marketTrades.day, today),
          gte(marketTrades.createdAt, new Date(since)),
        ),
      )
      .orderBy(desc(marketTrades.createdAt), desc(marketTrades.id))
      .limit(window * REF_SCAN);
    const seen = new Map<string, number>();
    const valid = rows
      .filter((r) => {
        const pair = `${[r.buyerCompanyId, r.sellerCompanyId].sort().join(':')}:${r.day}`;
        const n = (seen.get(pair) ?? 0) + 1;
        seen.set(pair, n);
        return n <= perPair;
      })
      .slice(0, window)
      .map((r) => ({ qty: r.qty, totalCents: Number(r.totalCents) }));
    const next = referencePrice(valid, previous[product], {
      minTrades: window,
      maxStepPct: s['market.ref_max_step_pct'] as number,
    });
    if (next === previous[product]) continue;
    const res = await db
      .insert(marketReferences)
      .values({ day: today, product, priceMilli: Math.round(next * 1000), trades: valid.length })
      .onConflictDoNothing();
    changed += res.rowCount ?? 0;
  }
  return changed;
}

export interface OrderInput {
  companyId: string;
  side: 'venda' | 'compra';
  product: ProductId;
  qty: number;
  limitPriceCents: number;
  /** Prazo em dias; nulo ou ausente: até negociar tudo ou a pessoa cancelar. */
  validDays?: number | null;
}

export interface OrderView {
  id: string;
  companyId: string;
  side: 'venda' | 'compra';
  product: ProductId;
  qty: number;
  qtyLeft: number;
  limitPriceCents: number;
  status: 'aberta' | 'executada' | 'cancelada' | 'expirada';
  expiresAt: string | null;
  createdAt: string;
}

const view = (o: typeof marketOrders.$inferSelect): OrderView => ({
  id: o.id,
  companyId: o.companyId,
  side: o.side,
  product: o.product as ProductId,
  qty: o.qty,
  qtyLeft: o.qtyLeft,
  limitPriceCents: o.limitPriceCents,
  status: o.status,
  expiresAt: o.expiresAt?.toISOString() ?? null,
  createdAt: o.createdAt.toISOString(),
});

/** Vencida não negocia nem aparece, mesmo antes de o job devolver o que ela guardava. */
const inTime = (now: Date) => or(isNull(marketOrders.expiresAt), gt(marketOrders.expiresAt, now));

/** Ordens lidas por vez no casamento: a maioria das negociações usa uma ou duas. */
const MATCH_BATCH = 20;

/** Caixa de quem deixou a compra na fila, com as duas contas travadas na mesma ordem de `transfer`. */
async function buyerCash(tx: Tx, buyerAccount: string, sellerAccount: string): Promise<number> {
  const rows = await tx
    .select({ id: accountBalances.accountId, cents: accountBalances.balanceCents })
    .from(accountBalances)
    .where(inArray(accountBalances.accountId, [buyerAccount, sellerAccount]))
    .orderBy(asc(accountBalances.accountId))
    .for('update');
  return rows.find((x) => x.id === buyerAccount)?.cents ?? 0;
}

export async function placeOrder(
  db: Db,
  userId: string,
  input: OrderInput,
  opts: Opts,
): Promise<{
  order: OrderView;
  filledQty: number;
  /** Valor do que foi negociado na hora, e o IC dele (retido do vendedor). */
  totalCents: number;
  taxCents: number;
}> {
  const { side, product, qty, limitPriceCents } = input;
  if (!PRODUCT_IDS.includes(product)) throw new DomainError('BAD_PRODUCT', 'Produto inválido', 400);
  if (!Number.isInteger(qty) || qty <= 0) throw new DomainError('BAD_QTY', 'Quantidade inválida', 400);
  if (!Number.isInteger(limitPriceCents) || limitPriceCents <= 0)
    throw new DomainError('BAD_PRICE', 'Preço inválido', 400);
  const cfg = await companyConfig(db);
  const now = opts.now ?? new Date();
  const today = gameDate(now, opts.tz);
  const validDays = input.validDays ?? null;
  if (validDays !== null && !cfg.orderValidDays.includes(validDays))
    throw new DomainError('BAD_VALIDITY', 'Escolha um dos prazos da lista.', 400);
  const expiresAt = validDays === null ? null : new Date(now.getTime() + validDays * 86_400_000);
  return db.transaction(async (tx) => {
    await lockProduct(tx, product);
    const c = await ownCompany(tx, userId, input.companyId);
    // O limite de ordens é por jogador: pedidos ao mesmo tempo contam um depois do outro.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'orders:' + userId}))`);
    await lockCompany(tx, c.id);

    const category: ProductCategory = cfg.categories[product];
    const band = priceBandError(category, limitPriceCents, cfg.prices[product], cfg.bandsPct[category]);
    if (band) throw new DomainError('PRICE_BAND', band, 422);

    const [open] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(marketOrders)
      .innerJoin(companies, eq(companies.id, marketOrders.companyId))
      .where(and(eq(companies.ownerUserId, userId), eq(marketOrders.status, 'aberta')));
    if ((open?.n ?? 0) >= cfg.maxOpenOrders)
      throw new DomainError(
        'TOO_MANY_ORDERS',
        `Limite de ${cfg.maxOpenOrders} ordens abertas por jogador. Cancele alguma.`,
        409,
      );

    if (side === 'venda') {
      const stock = await stockOf(tx, c.id);
      if (stock[product] < qty)
        throw new DomainError('STOCK_INSUFFICIENT', 'Estoque insuficiente para esta ordem.', 422);
    } else {
      const free =
        (await balanceOf(tx, c.accountId)) -
        (await taxReserve(tx, c.id, cfg, today)) -
        (await committedBuys(tx, c.id));
      if (qty * limitPriceCents > free)
        throw new DomainError(
          'INSUFFICIENT_FUNDS',
          `Caixa livre insuficiente para esta ordem (${money(qty * limitPriceCents)} no pior caso; livre: ${money(Math.max(0, free))}).`,
          422,
        );
    }

    const [row] = await tx
      .insert(marketOrders)
      .values({ companyId: c.id, side, product, qty, qtyLeft: qty, limitPriceCents, expiresAt })
      .returning();
    const order = row!;
    if (side === 'venda')
      await moveStock(tx, {
        companyId: c.id,
        product,
        qty: -qty,
        reason: 'reserva',
        key: `order:${order.id}:lock`,
        refType: 'market_order',
        refId: order.id,
      });

    // Casa com o outro lado: melhor preço, depois a mais antiga. Nunca com o próprio dono.
    const buy = side === 'compra';
    let left = qty;
    let totalCents = 0;
    let taxCents = 0;
    while (left > 0) {
      // Quem casa por inteiro, ou é fechada por falta de caixa, sai da busca: cada volta traz ordens novas.
      const resting = await tx
        .select({ o: marketOrders, account: companies.accountId })
        .from(marketOrders)
        .innerJoin(companies, eq(companies.id, marketOrders.companyId))
        .where(
          and(
            eq(marketOrders.product, product),
            eq(marketOrders.side, buy ? 'venda' : 'compra'),
            eq(marketOrders.status, 'aberta'),
            ne(companies.status, 'encerrada'),
            ne(companies.ownerUserId, userId),
            inTime(now),
            buy
              ? sql`${marketOrders.limitPriceCents} <= ${limitPriceCents}`
              : sql`${marketOrders.limitPriceCents} >= ${limitPriceCents}`,
          ),
        )
        .orderBy(
          buy ? asc(marketOrders.limitPriceCents) : desc(marketOrders.limitPriceCents),
          asc(marketOrders.createdAt),
        )
        .limit(MATCH_BATCH)
        .for('update', { of: marketOrders });
      for (const { o, account } of resting) {
        if (left <= 0) break;
        const price = o.limitPriceCents;
        const wanted = Math.min(left, o.qtyLeft);
        // Salário e imposto podem ter gastado o caixa de quem deixou a compra na fila. A ordem leva o
        // que ainda consegue pagar e sai: sem isso, ela impediria todo mundo de vender.
        const take = buy
          ? wanted
          : Math.min(wanted, Math.floor((await buyerCash(tx, account, c.accountId)) / price));
        if (take > 0) {
          const t = await executeTrade(tx, {
            product,
            qty: take,
            price,
            buyOrder: buy ? order : o,
            sellOrder: buy ? o : order,
            icBps: cfg.icBps,
            day: today,
          });
          left -= take;
          totalCents += t.total;
          taxCents += t.tax;
          const [rest] = await tx
            .update(marketOrders)
            .set({ qtyLeft: o.qtyLeft - take, status: o.qtyLeft === take ? 'executada' : 'aberta' })
            .where(eq(marketOrders.id, o.id))
            .returning();
          if (take < wanted) await closeOrder(tx, rest!);
        } else await closeOrder(tx, o);
      }
      if (resting.length < MATCH_BATCH) break;
    }
    const [fresh] = await tx
      .update(marketOrders)
      .set({ qtyLeft: left, status: left === 0 ? 'executada' : 'aberta' })
      .where(eq(marketOrders.id, order.id))
      .returning();
    return { order: view(fresh!), filledQty: qty - left, totalCents, taxCents };
  });
}

async function executeTrade(
  tx: Tx,
  t: {
    product: ProductId;
    qty: number;
    price: number;
    buyOrder: typeof marketOrders.$inferSelect;
    sellOrder: typeof marketOrders.$inferSelect;
    icBps: number;
    day: string;
  },
) {
  const id = randomUUID();
  const total = t.qty * t.price;
  const tax = taxOn(total, t.icBps);
  const [buyer] = await tx.select().from(companies).where(eq(companies.id, t.buyOrder.companyId));
  const [seller] = await tx.select().from(companies).where(eq(companies.id, t.sellOrder.companyId));
  if (!buyer || !seller) throw new DomainError('COMPANY_NOT_FOUND', 'Empresa não encontrada', 404);
  const paid = await transfer(tx, {
    from: buyer.accountId,
    to: seller.accountId,
    amountCents: total,
    reason: 'market_sale',
    description: `${t.qty} un. de ${t.product} no Mercado: ${buyer.name} → ${seller.name}`,
    idempotencyKey: `smg:${id}:pay`,
    refType: 'market_trade',
    refId: id,
  });
  if (tax > 0)
    await transfer(tx, {
      from: seller.accountId,
      to: await systemAccountId(tx, 'treasury'),
      amountCents: tax,
      reason: 'tax',
      description: `IC sobre venda no Mercado: ${seller.name}`,
      idempotencyKey: `smg:${id}:ic`,
      refType: 'market_trade',
      refId: id,
      meta: { tax: 'IC', bps: t.icBps },
    });
  await moveStock(tx, {
    companyId: buyer.id,
    product: t.product,
    qty: t.qty,
    reason: 'compra',
    key: `smg:${id}:stock`,
    refType: 'market_trade',
    refId: id,
  });
  await tx.insert(marketTrades).values({
    id,
    day: t.day,
    product: t.product,
    qty: t.qty,
    unitPriceCents: t.price,
    totalCents: total,
    taxCents: tax,
    buyerCompanyId: buyer.id,
    sellerCompanyId: seller.id,
    buyOrderId: t.buyOrder.id,
    sellOrderId: t.sellOrder.id,
    ledgerEntryId: paid.entryId,
  });
  return { total, tax };
}

/**
 * Cancela as ordens abertas cujo preço ficou fora da faixa aceita hoje e devolve o que elas guardavam.
 * Usada quando a tabela de preços muda: uma venda pelo preço antigo seria prejuízo certo para quem a deixou.
 */
export async function cancelOrdersOutOfBand(tx: Tx): Promise<string[]> {
  const cfg = await companyConfig(tx);
  const closed: string[] = [];
  for (const product of PRODUCT_IDS) {
    await lockProduct(tx, product);
    const band = priceBand(cfg.prices[product], cfg.bandsPct[cfg.categories[product]]);
    const open = await tx
      .select()
      .from(marketOrders)
      .where(and(eq(marketOrders.product, product), eq(marketOrders.status, 'aberta')))
      .for('update');
    for (const o of open)
      if (o.limitPriceCents < band.min || o.limitPriceCents > band.max) {
        await closeOrder(tx, o);
        closed.push(o.id);
      }
  }
  return closed;
}

/**
 * Encerra os anúncios vencidos e devolve o que eles guardavam (doc 14, seção 15). Um por transação, com as
 * travas de sempre (produto, depois empresa); repetir ou rodar em paralelo não devolve em dobro.
 */
export async function expireOrders(db: Db, now = new Date()): Promise<number> {
  const due = await db
    .select({ id: marketOrders.id, product: marketOrders.product, companyId: marketOrders.companyId })
    .from(marketOrders)
    .where(and(eq(marketOrders.status, 'aberta'), lte(marketOrders.expiresAt, now)))
    .orderBy(asc(marketOrders.expiresAt))
    .limit(500);
  let closed = 0;
  for (const d of due)
    closed += await db.transaction(async (tx) => {
      await lockProduct(tx, d.product);
      await lockCompany(tx, d.companyId);
      const [o] = await tx.select().from(marketOrders).where(eq(marketOrders.id, d.id)).for('update');
      if (!o || o.status !== 'aberta') return 0;
      await closeOrder(tx, o, 'expirada');
      return 1;
    });
  return closed;
}

export async function cancelOrder(db: Db, userId: string, orderId: string): Promise<OrderView> {
  return db.transaction(async (tx) => {
    const [o0] = await tx.select().from(marketOrders).where(eq(marketOrders.id, orderId));
    if (!o0) throw new DomainError('ORDER_NOT_FOUND', 'Ordem não encontrada', 404);
    await lockProduct(tx, o0.product);
    const c = await ownCompany(tx, userId, o0.companyId).catch(() => {
      throw new DomainError('ORDER_NOT_FOUND', 'Ordem não encontrada', 404);
    });
    await lockCompany(tx, c.id);
    const [o] = await tx.select().from(marketOrders).where(eq(marketOrders.id, orderId)).for('update');
    if (!o || o.status !== 'aberta')
      throw new DomainError('ORDER_CLOSED', 'Esta ordem já foi executada ou cancelada.', 409);
    return view(await closeOrder(tx, o));
  });
}

export interface Offer {
  priceCents: number;
  qty: number;
}
export interface BookLevel extends Offer {
  /** Parte desta quantidade que é da própria pessoa: não casa com as ordens dela. */
  mine: number;
}
export interface BookView {
  product: ProductId;
  category: ProductCategory;
  referenceCents: number;
  bandPct: number;
  /** Menor e maior preço aceitos numa ordem, em centavos. */
  minCents: number;
  maxCents: number;
  /** Ofertas de venda, da mais barata para a mais cara. */
  asks: BookLevel[];
  /** Ofertas de compra, da mais cara para a mais barata. */
  bids: BookLevel[];
  last: { priceCents: number; qty: number; at: string }[];
}

export async function marketBook(db: Db, product: ProductId, userId?: string): Promise<BookView> {
  const cfg = await companyConfig(db);
  const levels = async (side: 'venda' | 'compra') => {
    const rows = await db
      .select({
        price: marketOrders.limitPriceCents,
        qty: sql<number>`sum(${marketOrders.qtyLeft})::int`,
        mine: userId
          ? sql<number>`coalesce(sum(${marketOrders.qtyLeft}) filter (where ${companies.ownerUserId} = ${userId}), 0)::int`
          : sql<number>`0`,
      })
      .from(marketOrders)
      .innerJoin(companies, eq(companies.id, marketOrders.companyId))
      .where(
        and(
          eq(marketOrders.product, product),
          eq(marketOrders.side, side),
          eq(marketOrders.status, 'aberta'),
          ne(companies.status, 'encerrada'),
          inTime(new Date()),
        ),
      )
      .groupBy(marketOrders.limitPriceCents)
      .orderBy(side === 'venda' ? asc(marketOrders.limitPriceCents) : desc(marketOrders.limitPriceCents))
      .limit(10);
    return rows.map((r) => ({ priceCents: r.price, qty: r.qty, mine: r.mine }));
  };
  const last = await db
    .select()
    .from(marketTrades)
    .where(eq(marketTrades.product, product))
    .orderBy(desc(marketTrades.createdAt))
    .limit(5);
  const bandPct = cfg.bandsPct[cfg.categories[product]];
  const band = priceBand(cfg.prices[product], bandPct);
  return {
    product,
    category: cfg.categories[product],
    referenceCents: cfg.prices[product],
    bandPct,
    minCents: band.min,
    maxCents: band.max,
    asks: await levels('venda'),
    bids: await levels('compra'),
    last: last.map((t) => ({ priceCents: t.unitPriceCents, qty: t.qty, at: t.createdAt.toISOString() })),
  };
}

export type BestOffers = Partial<Record<ProductId, { ask?: Offer; bid?: Offer }>>;

/** Melhor venda e melhor compra de cada produto, sem contar as da própria pessoa. */
export async function bestOffers(db: Db, userId: string): Promise<BestOffers> {
  const rows = await db.execute<{
    product: ProductId;
    side: 'venda' | 'compra';
    price: number;
    qty: number;
  }>(sql`
    select distinct on (o.product, o.side) o.product, o.side, o.limit_price_cents as price, sum(o.qty_left)::int as qty
    from market_orders o join companies c on c.id = o.company_id
    where o.status = 'aberta' and c.status <> 'encerrada' and c.owner_user_id <> ${userId}
      and (o.expires_at is null or o.expires_at > now())
    group by o.product, o.side, o.limit_price_cents
    order by o.product, o.side,
      case when o.side = 'venda' then o.limit_price_cents else -o.limit_price_cents end`);
  const best: BestOffers = {};
  for (const r of rows.rows)
    best[r.product] = {
      ...best[r.product],
      [r.side === 'venda' ? 'ask' : 'bid']: { priceCents: r.price, qty: r.qty },
    };
  return best;
}

export async function myOrders(db: Db | Tx, companyId: string): Promise<OrderView[]> {
  const rows = await db
    .select()
    .from(marketOrders)
    .where(and(eq(marketOrders.companyId, companyId), eq(marketOrders.status, 'aberta')))
    .orderBy(desc(marketOrders.createdAt));
  return rows.map(view);
}

/** Anúncios vencidos nos últimos dias, para a pessoa saber por que o produto ou o dinheiro voltou. */
export async function expiredOrders(db: Db, companyId: string, now = new Date()): Promise<OrderView[]> {
  const rows = await db
    .select()
    .from(marketOrders)
    .where(
      and(
        eq(marketOrders.companyId, companyId),
        eq(marketOrders.status, 'expirada'),
        gt(marketOrders.expiresAt, new Date(now.getTime() - 3 * 86_400_000)),
      ),
    )
    .orderBy(desc(marketOrders.expiresAt))
    .limit(3);
  return rows.map(view);
}
