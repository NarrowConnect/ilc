import { companies, marketOrders, marketTrades, type Db } from '@nd/db';
import {
  PRODUCT_IDS,
  priceBandError,
  referencePrice,
  taxOn,
  type ProductCategory,
  type ProductId,
} from '@nd/shared';
import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, ne, sql } from 'drizzle-orm';
import {
  committedBuys,
  companyConfig,
  lockCompany,
  moveStock,
  ownCompany,
  stockOf,
  taxReserve,
} from './companies.js';
import { DomainError } from './errors.js';
import { balanceOf, systemAccountId, transfer, type Tx } from './ledger.js';
import { gameDate } from './time.js';

/**
 * Mercado entre jogadores (SMG) — doc 16, F5-4. Ordens com preço limite casam por melhor preço e
 * depois por antiguidade; o preço da negociação é o da ordem que já estava no livro. Venda trava o
 * estoque (movimento `reserva`); compra compromete o caixa. O IC é retido do vendedor.
 */

type Opts = { tz: string; now?: Date };
const money = (c: number) => `Đ ${(c / 100).toFixed(2).replace('.', ',')}`;

async function lockProduct(tx: Tx, product: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'market:' + product}))`);
}

/** Preço de referência: média ponderada das últimas negociações; sem negócio, a semente do Mercado Nacional. */
export async function productReference(
  db: Db | Tx,
  product: ProductId,
  cfg: { prices: Record<ProductId, number>; refWindowTrades: number },
): Promise<number> {
  const rows = await db
    .select({ qty: marketTrades.qty, totalCents: marketTrades.totalCents })
    .from(marketTrades)
    .where(eq(marketTrades.product, product))
    .orderBy(desc(marketTrades.createdAt))
    .limit(cfg.refWindowTrades);
  return referencePrice(
    rows.map((r) => ({ qty: r.qty, totalCents: Number(r.totalCents) })),
    cfg.prices[product],
  );
}

export interface OrderInput {
  companyId: string;
  side: 'venda' | 'compra';
  product: ProductId;
  qty: number;
  limitPriceCents: number;
}

export interface OrderView {
  id: string;
  companyId: string;
  side: 'venda' | 'compra';
  product: ProductId;
  qty: number;
  qtyLeft: number;
  limitPriceCents: number;
  status: 'aberta' | 'executada' | 'cancelada';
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
  createdAt: o.createdAt.toISOString(),
});

export async function placeOrder(
  db: Db,
  userId: string,
  input: OrderInput,
  opts: Opts,
): Promise<{ order: OrderView; filledQty: number }> {
  const { side, product, qty, limitPriceCents } = input;
  if (!PRODUCT_IDS.includes(product)) throw new DomainError('BAD_PRODUCT', 'Produto inválido', 400);
  if (!Number.isInteger(qty) || qty <= 0) throw new DomainError('BAD_QTY', 'Quantidade inválida', 400);
  if (!Number.isInteger(limitPriceCents) || limitPriceCents <= 0)
    throw new DomainError('BAD_PRICE', 'Preço inválido', 400);
  const cfg = await companyConfig(db);
  const today = gameDate(opts.now ?? new Date(), opts.tz);
  return db.transaction(async (tx) => {
    await lockProduct(tx, product);
    const c = await ownCompany(tx, userId, input.companyId);
    await lockCompany(tx, c.id);

    const category: ProductCategory = cfg.categories[product];
    const band = priceBandError(
      category,
      limitPriceCents,
      await productReference(tx, product, cfg),
      cfg.bandPct,
    );
    if (band) throw new DomainError('PRICE_BAND', band, 422);

    const [open] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(marketOrders)
      .where(and(eq(marketOrders.companyId, c.id), eq(marketOrders.status, 'aberta')));
    if ((open?.n ?? 0) >= cfg.maxOpenOrders)
      throw new DomainError(
        'TOO_MANY_ORDERS',
        `Limite de ${cfg.maxOpenOrders} ordens abertas por empresa. Cancele alguma.`,
        409,
      );

    if (side === 'venda') {
      const stock = await stockOf(tx, c.id);
      if (stock[product] < qty)
        throw new DomainError('STOCK_INSUFFICIENT', 'Estoque insuficiente para esta ordem.', 422);
    } else {
      const free =
        (await balanceOf(tx, c.accountId)) -
        (await taxReserve(tx, c.id, cfg.ileBps, today)) -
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
      .values({ companyId: c.id, side, product, qty, qtyLeft: qty, limitPriceCents })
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
    const resting = await tx
      .select({ o: marketOrders, owner: companies.ownerUserId })
      .from(marketOrders)
      .innerJoin(companies, eq(companies.id, marketOrders.companyId))
      .where(
        and(
          eq(marketOrders.product, product),
          eq(marketOrders.side, buy ? 'venda' : 'compra'),
          eq(marketOrders.status, 'aberta'),
          ne(companies.ownerUserId, userId),
          buy
            ? sql`${marketOrders.limitPriceCents} <= ${limitPriceCents}`
            : sql`${marketOrders.limitPriceCents} >= ${limitPriceCents}`,
        ),
      )
      .orderBy(
        buy ? asc(marketOrders.limitPriceCents) : desc(marketOrders.limitPriceCents),
        asc(marketOrders.createdAt),
      )
      .for('update', { of: marketOrders });
    let left = qty;
    for (const { o } of resting) {
      if (left <= 0) break;
      const take = Math.min(left, o.qtyLeft);
      const price = o.limitPriceCents;
      const buyer = buy ? order : o;
      const seller = buy ? o : order;
      await executeTrade(tx, {
        product,
        qty: take,
        price,
        buyOrder: buyer,
        sellOrder: seller,
        icBps: cfg.icBps,
        day: today,
      });
      left -= take;
      await tx
        .update(marketOrders)
        .set({ qtyLeft: o.qtyLeft - take, status: o.qtyLeft - take === 0 ? 'executada' : 'aberta' })
        .where(eq(marketOrders.id, o.id));
    }
    const [fresh] = await tx
      .update(marketOrders)
      .set({ qtyLeft: left, status: left === 0 ? 'executada' : 'aberta' })
      .where(eq(marketOrders.id, order.id))
      .returning();
    return { order: view(fresh!), filledQty: qty - left };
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
    if (o.side === 'venda' && o.qtyLeft > 0)
      await moveStock(tx, {
        companyId: c.id,
        product: o.product as ProductId,
        qty: o.qtyLeft,
        reason: 'reserva',
        key: `order:${o.id}:release`,
        refType: 'market_order',
        refId: o.id,
      });
    const [fresh] = await tx
      .update(marketOrders)
      .set({ status: 'cancelada' })
      .where(eq(marketOrders.id, o.id))
      .returning();
    return view(fresh!);
  });
}

export interface BookLevel {
  priceCents: number;
  qty: number;
}
export interface BookView {
  product: ProductId;
  category: ProductCategory;
  referenceCents: number;
  bandPct: number;
  /** Ofertas de venda, da mais barata para a mais cara. */
  asks: BookLevel[];
  /** Ofertas de compra, da mais cara para a mais barata. */
  bids: BookLevel[];
  last: { priceCents: number; qty: number; at: string }[];
}

export async function marketBook(db: Db, product: ProductId): Promise<BookView> {
  const cfg = await companyConfig(db);
  const levels = async (side: 'venda' | 'compra') => {
    const rows = await db
      .select({
        price: marketOrders.limitPriceCents,
        qty: sql<number>`sum(${marketOrders.qtyLeft})::int`,
      })
      .from(marketOrders)
      .where(
        and(
          eq(marketOrders.product, product),
          eq(marketOrders.side, side),
          eq(marketOrders.status, 'aberta'),
        ),
      )
      .groupBy(marketOrders.limitPriceCents)
      .orderBy(side === 'venda' ? asc(marketOrders.limitPriceCents) : desc(marketOrders.limitPriceCents))
      .limit(10);
    return rows.map((r) => ({ priceCents: r.price, qty: r.qty }));
  };
  const last = await db
    .select()
    .from(marketTrades)
    .where(eq(marketTrades.product, product))
    .orderBy(desc(marketTrades.createdAt))
    .limit(5);
  return {
    product,
    category: cfg.categories[product],
    referenceCents: await productReference(db, product, cfg),
    bandPct: cfg.bandPct,
    asks: await levels('venda'),
    bids: await levels('compra'),
    last: last.map((t) => ({ priceCents: t.unitPriceCents, qty: t.qty, at: t.createdAt.toISOString() })),
  };
}

export async function myOrders(db: Db | Tx, companyId: string): Promise<OrderView[]> {
  const rows = await db
    .select()
    .from(marketOrders)
    .where(and(eq(marketOrders.companyId, companyId), eq(marketOrders.status, 'aberta')))
    .orderBy(desc(marketOrders.createdAt));
  return rows.map(view);
}
