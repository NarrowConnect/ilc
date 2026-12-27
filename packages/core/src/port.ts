import {
  auditLog,
  companies,
  companyStages,
  exportLoads,
  importedItems,
  ledgerEntries,
  plots,
  pushOutbox,
  townWorks,
  tradeShips,
  trainPlans,
  trainTrips,
  worldObjects,
  type Db,
} from '@nd/db';
import {
  buybackPrice,
  COMPANY_ACTIVITIES,
  countryById,
  flightRulesSchema,
  flightsPerDay,
  importById,
  importPricesSchema,
  IMPORTS,
  lastTrain,
  makerOf,
  furnitureById,
  type OrnamentId,
  type FurnitureId,
  FURNITURE,
  furnitureCostsSchema,
  madeBy,
  MAKES,
  nextFlight,
  nextShip,
  nextStage,
  nextTrain,
  PRODUCT_IDS,
  PRODUCTS,
  sellTotal,
  shipBerths,
  shipQty,
  shipRulesSchema,
  shipShare,
  shipUnitMilli,
  taxOn,
  townWork,
  trainQty,
  trainRulesSchema,
  workLevel,
  type ActivityId,
  type FlightRules,
  type ImportId,
  type ProductId,
  type ShipRules,
  type TrainResult,
  type TrainRules,
} from '@nd/shared';
import { and, asc, desc, eq, inArray, isNotNull, lte, ne, sql } from 'drizzle-orm';
import { companyConfig, lockCompany, moveStock, ownCompany, stagesOf, stockOf } from './companies.js';
import { DomainError } from './errors.js';
import { balanceOf, citizenAccountId, systemAccountId, transfer, type Tx } from './ledger.js';
import { getSettings } from './settings.js';
import { growthState } from './world.js';
import { gameDate } from './time.js';

/**
 * Porto, trem e aeroporto (doc 53, etapas 6 e 7).
 * - Navios compram com o fundo de comércio, aberto uma vez pela Reserva e reposto pelos enfeites de fora.
 * - A carga inteira cabe no fundo e no limite do dia antes de o navio encostar, então embarque nunca fica sem pagar.
 * - O avião usa o mesmo fundo e o mesmo limite do dia: um pedido é de uma empresa só, inteiro.
 * - O trem usa o mesmo embarque manual e nunca leva o que está guardado para a próxima etapa.
 * - Ordem das travas: empresa, navio.
 */

type Conn = Db | Tx;
type ShipRow = typeof tradeShips.$inferSelect;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Navios anunciados atrás do que está no cais. */
const AHEAD = 2;
const FUND_KEY = 'trade:fund:open';
/** Quanto antes da partida a pessoa é avisada. */
const LAST_CALL = 2 * HOUR;

interface PortConfig {
  open: boolean;
  fundCents: number;
  limitCents: number;
  ship: ShipRules;
  flight: FlightRules;
  train: TrainRules;
  imports: Record<ImportId, number>;
}
async function portConfig(db: Conn): Promise<PortConfig> {
  const s = await getSettings(db, [
    'trade.open',
    'trade.fund_cents',
    'trade.daily_limit_cents',
    'trade.ship',
    'trade.flight',
    'trade.train',
    'trade.imports',
  ]);
  return {
    open: s['trade.open'] === 1,
    fundCents: s['trade.fund_cents'] as number,
    limitCents: s['trade.daily_limit_cents'] as number,
    ship: shipRulesSchema.parse(s['trade.ship']),
    flight: flightRulesSchema.parse(s['trade.flight']),
    train: trainRulesSchema.parse(s['trade.train']),
    imports: importPricesSchema.parse(s['trade.imports']) as Record<ImportId, number>,
  };
}

/** Nível de cada prédio pronto; 0 antes de ele existir. */
async function buildings(db: Conn) {
  const rows = await db
    .select({ work: townWorks.work })
    .from(townWorks)
    .where(eq(townWorks.status, 'concluida'));
  const done = new Set(rows.map((r) => r.work));
  return {
    port: workLevel('porto', done),
    station: workLevel('estacao', done),
    airport: workLevel('aeroporto', done),
  };
}

const waitingOf = (db: Conn, via: ShipRow['via']) =>
  db
    .select()
    .from(tradeShips)
    .where(and(eq(tradeShips.via, via), eq(tradeShips.status, 'cais')))
    .orderBy(asc(tradeShips.seq));
const docked = (db: Conn) => waitingOf(db, 'navio');
/** Pedidos do aeroporto à espera de uma empresa. */
const flightsOpen = (db: Conn) => waitingOf(db, 'aviao');

/** Pago por unidade para fora hoje, em milésimos de centavo. */
async function unitMilliOf(db: Conn, product: ProductId, rules: { premiumPct: number }) {
  const c = await companyConfig(db);
  return shipUnitMilli(buybackPrice(c.prices[product], c.buyMarginsBps[c.categories[product]]), rules);
}

/** Valor que o dia ainda permite abrir, e o que sobra no fundo depois das cargas prometidas. */
async function room(db: Conn, cfg: PortConfig, day: string) {
  // Quem já partiu gasta só o que pagou: pedido que venceu sem carga devolve o lugar dele no dia.
  const spent = sql`case when ${tradeShips.status} = 'partiu' then ${tradeShips.paidCents} else ${tradeShips.totalCents} end`;
  const [d] = await db
    .select({
      used: sql<number>`coalesce(sum(${spent}), 0)::bigint`,
      air: sql<number>`coalesce(sum(${spent}) filter (where ${tradeShips.via} = 'aviao'), 0)::bigint`,
    })
    .from(tradeShips)
    .where(eq(tradeShips.dockedDay, day));
  const [p] = await db
    .select({
      promised: sql<number>`coalesce(sum(${tradeShips.totalCents} - ${tradeShips.paidCents}), 0)::bigint`,
    })
    .from(tradeShips)
    .where(eq(tradeShips.status, 'cais'));
  const fund = await balanceOf(db, await systemAccountId(db, 'trade_fund'));
  const dayCents = Math.max(0, cfg.limitCents - Number(d?.used ?? 0));
  return {
    fundCents: fund,
    dayCents,
    /** Parte do dia que ainda é dos aviões. */
    airCents: Math.max(
      0,
      Math.min(dayCents, (cfg.limitCents * cfg.flight.dayPct) / 100 - Number(d?.air ?? 0)),
    ),
    freeCents: Math.max(0, fund - Number(p?.promised ?? 0)),
  };
}

// ───────────── Job ─────────────

/** Produtos que alguma empresa aberta sabe fazer, na ordem do catálogo. */
async function madeHere(tx: Conn): Promise<ProductId[]> {
  const rows = await tx
    .selectDistinct({ activity: companyStages.activity, special: companyStages.special })
    .from(companyStages)
    .innerJoin(companies, eq(companies.id, companyStages.companyId))
    .where(and(eq(companyStages.status, 'pronta'), ne(companies.status, 'encerrada')));
  const made = new Set(rows.map(madeBy));
  return PRODUCT_IDS.filter((p) => made.has(p));
}

/** Abre o fundo, uma vez só. Sem saldo na Reserva, fica para a próxima passada. */
async function openFund(tx: Tx, cfg: PortConfig): Promise<boolean> {
  const [done] = await tx
    .select({ id: ledgerEntries.id })
    .from(ledgerEntries)
    .where(eq(ledgerEntries.idempotencyKey, FUND_KEY));
  if (done) return true;
  const reserve = await systemAccountId(tx, 'bcd_reserve');
  if (cfg.fundCents <= 0 || (await balanceOf(tx, reserve)) < cfg.fundCents) return false;
  await transfer(tx, {
    from: reserve,
    to: await systemAccountId(tx, 'trade_fund'),
    amountCents: cfg.fundCents,
    reason: 'bcd_allocation',
    description: 'Abertura do fundo de comércio exterior',
    idempotencyKey: FUND_KEY,
    refType: 'trade_fund',
  });
  await tx.insert(auditLog).values({
    actorKind: 'system',
    action: 'trade.fund_opened',
    entity: 'trade',
    entityId: 'fund',
    newData: { amountCents: cfg.fundCents },
  });
  return true;
}

/**
 * `trade.tick`: solta o navio cheio ou vencido, anuncia os próximos e encosta o primeiro da fila quando
 * cabe no limite do dia e no fundo. Depois abre os pedidos do aeroporto. Pode repetir à vontade.
 */
export async function portTick(db: Db, opts: { tz: string; now?: Date }) {
  const now = opts.now ?? new Date();
  const day = gameDate(now, opts.tz);
  const out = { left: 0, docked: 0, flights: 0 };
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('trade-port'))`);
    // Porto fechado no meio do caminho: quem já venceu vai embora do mesmo jeito.
    const gone = await tx
      .update(tradeShips)
      .set({ status: 'partiu', leftAt: now })
      .where(
        and(
          eq(tradeShips.status, 'cais'),
          sql`(${tradeShips.loaded} >= ${tradeShips.qty} or ${tradeShips.leavesAt} <= ${now.toISOString()}::timestamptz)`,
        ),
      )
      .returning({ id: tradeShips.id });
    out.left = gone.length;

    const cfg = await portConfig(tx);
    const up = await buildings(tx);
    if (!cfg.open || !(up.port || up.airport) || !(await openFund(tx, cfg))) return out;
    const products = await madeHere(tx);
    if (up.port) out.docked = await dockShips(tx, cfg, up.port, products, day, now);
    if (up.airport) out.flights = await openFlight(tx, cfg, up.airport, products, opts.tz, now);
    return out;
  });
}

const lastOf = async (tx: Tx, via: ShipRow['via']) =>
  (
    await tx.select().from(tradeShips).where(eq(tradeShips.via, via)).orderBy(desc(tradeShips.seq)).limit(1)
  )[0];

/** Anuncia os próximos navios e encosta os que cabem: um por nível do porto. */
async function dockShips(
  tx: Tx,
  cfg: PortConfig,
  level: number,
  products: ProductId[],
  day: string,
  now: Date,
): Promise<number> {
  const free = shipBerths(level) - (await docked(tx)).length;
  let queue = await tx
    .select()
    .from(tradeShips)
    .where(and(eq(tradeShips.via, 'navio'), eq(tradeShips.status, 'previsto')))
    .orderBy(asc(tradeShips.seq));
  const top = await lastOf(tx, 'navio');
  let [seq, last] = [top?.seq ?? 0, top?.product ?? null];
  while (products.length && queue.length < Math.max(0, free) + AHEAD) {
    const s = nextShip(++seq, products, last, cfg.ship);
    last = s.product;
    const [row] = await tx
      .insert(tradeShips)
      .values({ seq, ...s, createdAt: now })
      .returning();
    queue.push(row!);
  }
  let came = 0;
  for (let i = 0; i < free && queue.length; i++) {
    const r = await room(tx, cfg, day);
    const cents = Math.min(cfg.ship.loadCents, r.dayCents, r.freeCents);
    if (cents < (cfg.ship.loadCents * cfg.ship.minLoadPct) / 100) break;
    const ship = queue[0]!;
    const priceMilli = await unitMilliOf(tx, ship.product, cfg.ship);
    const qty = shipQty(cents, priceMilli);
    if (qty <= 0) break;
    await tx
      .update(tradeShips)
      .set({
        status: 'cais',
        qty,
        priceMilli,
        totalCents: sellTotal(priceMilli / 1000, qty),
        dockedDay: day,
        dockedAt: now,
        leavesAt: new Date(now.getTime() + ship.days * DAY),
      })
      .where(eq(tradeShips.id, ship.id));
    queue = queue.slice(1);
    came++;
  }
  return came;
}

/** Abre no máximo um pedido por passada, dentro do horário e do intervalo, para o dia não acabar cedo. */
async function openFlight(
  tx: Tx,
  cfg: PortConfig,
  level: number,
  products: ProductId[],
  tz: string,
  now: Date,
): Promise<number> {
  const f = cfg.flight;
  const { hour } = clock(now, tz);
  if (!products.length || hour < f.fromHour || hour >= f.toHour) return 0;
  if ((await flightsOpen(tx)).length >= f.open) return 0;
  const top = await lastOf(tx, 'aviao');
  if (top && now.getTime() - top.createdAt.getTime() < f.gapMinutes * 60_000) return 0;
  const day = gameDate(now, tz);
  const seq = (top?.seq ?? 0) + 1;
  const next = nextFlight(seq, products, top?.product ?? null, level, f);
  const r = await room(tx, cfg, day);
  const cents = Math.min(next.cents, r.airCents, r.freeCents);
  if (cents < f.minCents) return 0;
  const priceMilli = await unitMilliOf(tx, next.product, f);
  const qty = shipQty(cents, priceMilli);
  if (qty <= 0) return 0;
  await tx.insert(tradeShips).values({
    via: 'aviao',
    seq,
    country: next.country,
    product: next.product,
    days: 0,
    status: 'cais',
    qty,
    priceMilli,
    totalCents: sellTotal(priceMilli / 1000, qty),
    dockedDay: day,
    dockedAt: now,
    leavesAt: new Date(now.getTime() + next.hours * HOUR),
    createdAt: now,
  });
  return 1;
}

// ───────────── Embarcar ─────────────

/** Quanto a pessoa ainda pode pôr neste navio. */
async function leftFor(db: Conn, ship: ShipRow, userId: string, rules: ShipRules) {
  const [m] = await db
    .select({ n: sql<number>`coalesce(sum(${exportLoads.qty}), 0)::int` })
    .from(exportLoads)
    .where(and(eq(exportLoads.shipId, ship.id), eq(exportLoads.userId, userId)));
  const mine = Number(m?.n ?? 0);
  return { mine, left: Math.max(0, Math.min(shipShare(ship.qty, rules) - mine, ship.qty - ship.loaded)) };
}

/** Embarca e paga na hora, com IC. Quem chama já travou a empresa e o navio, e já conferiu os limites. */
async function putOnBoard(
  tx: Tx,
  i: {
    company: { id: string; accountId: string; ownerUserId: string };
    ship: ShipRow;
    qty: number;
    via: 'mao' | 'trem' | 'aviao';
    key: string;
    day: string;
    now: Date;
  },
) {
  const { company: c, ship, qty } = i;
  const total = sellTotal(ship.priceMilli / 1000, qty);
  if (total <= 0) throw new DomainError('BAD_QTY', 'Embarque uma quantidade maior', 400);
  const tax = taxOn(total, (await companyConfig(tx)).icBps);
  const [load] = await tx
    .insert(exportLoads)
    .values({
      shipId: ship.id,
      userId: c.ownerUserId,
      companyId: c.id,
      product: ship.product,
      qty,
      totalCents: total,
      taxCents: tax,
      via: i.via,
      day: i.day,
      idempotencyKey: i.key,
      createdAt: i.now,
    })
    .returning({ id: exportLoads.id });
  const ref = { refType: 'trade_ship', refId: ship.id };
  await moveStock(tx, {
    companyId: c.id,
    product: ship.product,
    qty: -qty,
    reason: 'exportacao',
    key: `export:${load!.id}`,
    ...ref,
  });
  const label = `${qty} × ${PRODUCTS[ship.product].name.toLowerCase()} para o ${ship.via === 'aviao' ? 'avião' : 'navio'} ${countryById(ship.country)?.of ?? 'de fora'}`;
  await transfer(tx, {
    from: await systemAccountId(tx, 'trade_fund'),
    to: c.accountId,
    amountCents: total,
    reason: 'export_sale',
    description: `Exportação: ${label}`,
    idempotencyKey: `export:${load!.id}`,
    ...ref,
  });
  if (tax > 0)
    await transfer(tx, {
      from: c.accountId,
      to: await systemAccountId(tx, 'treasury'),
      amountCents: tax,
      reason: 'tax',
      description: `IC da exportação: ${label}`,
      idempotencyKey: `export:${load!.id}:ic`,
      ...ref,
      meta: { tax: 'IC', baseCents: total },
    });
  await tx
    .update(tradeShips)
    .set({ loaded: ship.loaded + qty, paidCents: ship.paidCents + total })
    .where(eq(tradeShips.id, ship.id));
  return { qty, totalCents: total, netCents: total - tax };
}

/** Guardado para a etapa seguinte. Sem ela pronta, nada está guardado de verdade. */
const keptFor = (ready: { activity: ActivityId; reservedQty: number }[], a: ActivityId) =>
  ready.some((s) => s.activity === nextStage(a)) ? ready.find((s) => s.activity === a)!.reservedQty : 0;

const lockShip = async (tx: Tx, id: string) =>
  (await tx.select().from(tradeShips).where(eq(tradeShips.id, id)).for('update'))[0];

/** A empresa carrega o navio. O preço é o do navio; o cliente só diz a quantidade. */
export async function loadShip(
  db: Db,
  userId: string,
  shipId: string,
  input: { companyId: string; qty: number; key: string },
  opts: { tz: string; now?: Date },
) {
  if (!Number.isInteger(input.qty) || input.qty <= 0)
    throw new DomainError('BAD_QTY', 'Quantidade inválida', 400);
  const now = opts.now ?? new Date();
  const key = `${userId}:${input.key}`;
  return db.transaction(async (tx) => {
    const c = await ownCompany(tx, userId, input.companyId);
    await lockCompany(tx, c.id);
    const [again] = await tx.select().from(exportLoads).where(eq(exportLoads.idempotencyKey, key));
    if (again)
      return { qty: again.qty, totalCents: again.totalCents, netCents: again.totalCents - again.taxCents };
    const cfg = await portConfig(tx);
    if (!cfg.open) throw new DomainError('PORT_CLOSED', 'O porto está fechado agora', 409);
    const ship = await lockShip(tx, shipId);
    if (!ship || ship.via !== 'navio') throw new DomainError('SHIP_NOT_FOUND', 'Navio não encontrado', 404);
    if (ship.status !== 'cais' || !ship.leavesAt || now >= ship.leavesAt)
      throw new DomainError('SHIP_LEFT', 'Este navio não está mais no cais', 409);
    if (ship.loaded >= ship.qty) throw new DomainError('SHIP_FULL', 'O navio já está cheio', 409);
    const { left } = await leftFor(tx, ship, userId, cfg.ship);
    if (left <= 0)
      throw new DomainError(
        'SHIP_SHARE',
        'Você já embarcou a sua parte neste navio. O resto é dos outros.',
        409,
      );
    if (input.qty > left)
      throw new DomainError('SHIP_LIMIT', `Agora cabem só ${left} da sua parte neste navio.`, 409);
    return putOnBoard(tx, {
      company: c,
      ship,
      qty: input.qty,
      via: 'mao',
      key,
      day: gameDate(now, opts.tz),
      now,
    });
  });
}

// ───────────── Aeroporto ─────────────

/** Envios de avião que a pessoa já fez hoje, com qualquer empresa. */
const flightsSent = (db: Conn, userId: string, day: string) =>
  db.$count(
    exportLoads,
    and(eq(exportLoads.userId, userId), eq(exportLoads.day, day), eq(exportLoads.via, 'aviao')),
  );

/** Uma empresa manda o pedido inteiro e o avião parte. O cliente só escolhe o pedido e a empresa. */
export async function sendFlight(
  db: Db,
  userId: string,
  flightId: string,
  input: { companyId: string; key: string },
  opts: { tz: string; now?: Date },
) {
  const now = opts.now ?? new Date();
  const day = gameDate(now, opts.tz);
  const key = `${userId}:${input.key}`;
  return db.transaction(async (tx) => {
    const c = await ownCompany(tx, userId, input.companyId);
    await lockCompany(tx, c.id);
    // Duas empresas da mesma pessoa ao mesmo tempo contam no mesmo limite do dia.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`trade-air:${userId}`}))`);
    const [again] = await tx.select().from(exportLoads).where(eq(exportLoads.idempotencyKey, key));
    if (again)
      return { qty: again.qty, totalCents: again.totalCents, netCents: again.totalCents - again.taxCents };
    const cfg = await portConfig(tx);
    const { airport } = await buildings(tx);
    if (!cfg.open || !airport) throw new DomainError('PORT_CLOSED', 'O aeroporto está fechado agora', 409);
    const f = await lockShip(tx, flightId);
    if (!f || f.via !== 'aviao') throw new DomainError('FLIGHT_NOT_FOUND', 'Pedido não encontrado', 404);
    if (f.loaded > 0) throw new DomainError('FLIGHT_TAKEN', 'Outra empresa já mandou este pedido', 409);
    if (f.status !== 'cais' || !f.leavesAt || now >= f.leavesAt)
      throw new DomainError('FLIGHT_LEFT', 'O prazo deste pedido acabou', 409);
    const max = flightsPerDay(airport, cfg.flight);
    if ((await flightsSent(tx, userId, day)) >= max)
      throw new DomainError(
        'FLIGHT_DAY',
        max === 1 ? 'Você já mandou o seu pedido de hoje' : `Você já mandou os seus ${max} pedidos de hoje`,
        409,
      );
    const sent = await putOnBoard(tx, { company: c, ship: f, qty: f.qty, via: 'aviao', key, day, now });
    await tx.update(tradeShips).set({ status: 'partiu', leftAt: now }).where(eq(tradeShips.id, f.id));
    return sent;
  });
}

// ───────────── Trem ─────────────

const clock = (now: Date, tz: string) => {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(now);
  const of = (t: string) => Number(p.find((x) => x.type === t)!.value);
  return { hour: of('hour'), minute: of('minute') };
};

/** Marca as viagens da empresa. Lista vazia desmarca todas. */
export async function setTrain(
  db: Db,
  userId: string,
  input: { companyId: string; hours: number[]; keepQty: number },
  now = new Date(),
) {
  const cfg = await portConfig(db);
  if (!(await buildings(db)).station)
    throw new DomainError('NO_STATION', 'O trem começa quando a Estação ficar pronta', 409);
  const hours = [...new Set(input.hours)].sort((a, b) => a - b);
  if (hours.some((h) => !cfg.train.hours.includes(h)))
    throw new DomainError('BAD_HOUR', 'O trem não sai nessa hora', 400);
  await db.transaction(async (tx) => {
    const c = await ownCompany(tx, userId, input.companyId);
    await lockCompany(tx, c.id);
    const value = { hours, keepQty: input.keepQty, updatedAt: now };
    await tx
      .insert(trainPlans)
      .values({ companyId: c.id, ...value })
      .onConflictDoUpdate({ target: trainPlans.companyId, set: value });
  });
  return { hours, keepQty: input.keepQty };
}

/** `trade.tick`, segunda parte: faz a última viagem do dia que ainda não foi feita. Uma linha por empresa. */
export async function trainTick(db: Db, opts: { tz: string; now?: Date }): Promise<number> {
  const now = opts.now ?? new Date();
  const cfg = await portConfig(db);
  const up = await buildings(db);
  if (!cfg.open || !up.port || !up.station) return 0;
  const { hour, minute } = clock(now, opts.tz);
  const trip = lastTrain(hour, cfg.train);
  if (trip === null) return 0;
  const day = gameDate(now, opts.tz);
  // Quem marcou depois da saída só embarca na próxima.
  const leftAt = new Date(now.getTime() - (hour - trip) * HOUR - minute * 60_000);
  const plans = await db
    .select({ companyId: trainPlans.companyId, keepQty: trainPlans.keepQty })
    .from(trainPlans)
    .innerJoin(companies, eq(companies.id, trainPlans.companyId))
    .where(
      and(
        ne(companies.status, 'encerrada'),
        lte(trainPlans.updatedAt, leftAt),
        sql`${trainPlans.hours} @> ${JSON.stringify([trip])}::jsonb`,
        sql`not exists (select 1 from ${trainTrips} t where t.company_id = ${trainPlans.companyId}
          and t.day = ${day}::date and t.hour = ${trip})`,
      ),
    )
    // Quem carrega primeiro muda a cada viagem.
    .orderBy(sql`md5(${trainPlans.companyId}::text || ${`${day}:${trip}`}::text)`);
  let done = 0;
  for (const p of plans)
    done += await db.transaction(async (tx) => {
      await lockCompany(tx, p.companyId);
      if (
        await tx.$count(
          trainTrips,
          and(eq(trainTrips.companyId, p.companyId), eq(trainTrips.day, day), eq(trainTrips.hour, trip)),
        )
      )
        return 0;
      const [c] = await tx.select().from(companies).where(eq(companies.id, p.companyId));
      if (!c || c.status === 'encerrada') return 0;
      const stages = (await stagesOf(tx, c.id)).filter((s) => s.status === 'pronta');
      const stock = await stockOf(tx, c.id);
      let result: TrainResult = 'sem_navio';
      let sent: { ship: ShipRow; qty: number; netCents: number } | null = null;
      for (const { id } of await docked(tx)) {
        const ship = (await lockShip(tx, id))!;
        const maker = stages.find((s) => s.activity === makerOf(ship.product));
        if (!maker || ship.status !== 'cais' || !ship.leavesAt || now >= ship.leavesAt) continue;
        const { left } = await leftFor(tx, ship, c.ownerUserId, cfg.ship);
        if (left <= 0) {
          result = 'cheio';
          continue;
        }
        const qty = trainQty({
          stock: stock[ship.product],
          reserved: keptFor(stages, maker.activity),
          keep: p.keepQty,
          left,
          max: cfg.train.maxQty,
        });
        if (qty <= 0) {
          result = 'sem_estoque';
          continue;
        }
        const r = await putOnBoard(tx, {
          company: c,
          ship,
          qty,
          via: 'trem',
          key: `trem:${c.id}:${day}:${trip}`,
          day,
          now,
        });
        result = 'levou';
        sent = { ship, qty, netCents: r.netCents };
        break;
      }
      await tx.insert(trainTrips).values({
        companyId: c.id,
        day,
        hour: trip,
        result,
        shipId: sent?.ship.id ?? null,
        product: sent?.ship.product ?? null,
        qty: sent?.qty ?? 0,
        netCents: sent?.netCents ?? 0,
        createdAt: now,
      });
      return 1;
    });
  return done;
}

// ───────────── Enfeites de fora ─────────────

/** Compra um enfeite com a carteira. O dinheiro repõe o fundo que paga as exportações. */
export async function buyImport(db: Db, userId: string, item: ImportId, now = new Date()) {
  const def = importById(item);
  if (!def) throw new DomainError('IMPORT_NOT_FOUND', 'Enfeite não encontrado', 404);
  return db.transaction(async (tx) => {
    const cfg = await portConfig(tx);
    if (!cfg.open || !(await buildings(tx)).port)
      throw new DomainError('PORT_CLOSED', 'Os enfeites chegam quando o porto estiver aberto', 409);
    const from = await citizenAccountId(tx, userId);
    if (!from) throw new DomainError('ACCOUNT_NOT_FOUND', 'Conta inexistente', 404);
    const [row] = await tx
      .insert(importedItems)
      .values({ userId, item, priceCents: cfg.imports[item], createdAt: now })
      .onConflictDoNothing()
      .returning({ id: importedItems.id });
    if (!row) throw new DomainError('IMPORT_OWNED', 'Você já tem este enfeite', 409);
    await transfer(tx, {
      from,
      to: await systemAccountId(tx, 'trade_fund'),
      amountCents: cfg.imports[item],
      reason: 'import_purchase',
      description: `Enfeite de fora: ${def.name}`,
      idempotencyKey: `import:${row.id}`,
      refType: 'import',
      refId: row.id,
    });
    return { id: row.id };
  });
}

/** Monta um enfeite com os móveis do depósito de uma empresa da pessoa (doc 53, etapa 8). */
export async function makeFurniture(
  db: Db,
  userId: string,
  item: FurnitureId,
  companyId: string,
  now = new Date(),
) {
  const def = furnitureById(item);
  if (!def) throw new DomainError('IMPORT_NOT_FOUND', 'Enfeite não encontrado', 404);
  const cost = (await furnitureCosts(db))[item];
  return db.transaction(async (tx) => {
    const c = await ownCompany(tx, userId, companyId);
    await lockCompany(tx, c.id);
    const [row] = await tx
      .insert(importedItems)
      .values({ userId, item, priceCents: 0, createdAt: now })
      .onConflictDoNothing()
      .returning({ id: importedItems.id });
    if (!row) throw new DomainError('IMPORT_OWNED', 'Você já tem este enfeite', 409);
    await moveStock(tx, {
      companyId: c.id,
      product: 'moveis',
      qty: -cost,
      reason: 'movel',
      key: `furniture:${row.id}`,
      refType: 'import',
      refId: row.id,
    });
    return { id: row.id };
  });
}
/** Terrenos da pessoa que já estão no mapa. */
const plotsOf = (db: Db, userId: string) =>
  db
    .select({ id: plots.id, cnp: plots.cnp, purpose: plots.purpose, company: companies.name })
    .from(plots)
    .leftJoin(companies, and(eq(companies.plotId, plots.id), ne(companies.status, 'encerrada')))
    .where(and(eq(plots.ownerUserId, userId), isNotNull(plots.worldObjectId)))
    .orderBy(asc(plots.createdAt));
const furnitureCosts = async (db: Db) =>
  furnitureCostsSchema.parse((await getSettings(db, ['cnp.furniture']))['cnp.furniture']);

/** Enfeites que a pessoa tem ou pode montar, e onde pode pôr. Não depende do porto. */
export async function ornamentsOverview(db: Db, userId: string) {
  const costs = await furnitureCosts(db);
  const mine = await db.select().from(importedItems).where(eq(importedItems.userId, userId));
  const own = await db
    .select({ id: companies.id, name: companies.name })
    .from(companies)
    .where(and(eq(companies.ownerUserId, userId), ne(companies.status, 'encerrada')))
    .orderBy(asc(companies.createdAt));
  return {
    furniture: FURNITURE.map((f) => ({ id: f.id, qty: costs[f.id] })),
    /** O baú: móveis montados e enfeites de fora. */
    mine: mine.map((m) => ({ id: m.item as OrnamentId, plotId: m.plotId })),
    companies: await Promise.all(own.map(async (c) => ({ ...c, moveis: (await stockOf(db, c.id)).moveis }))),
    plots: await plotsOf(db, userId),
  };
}

/** Põe o enfeite num terreno da pessoa, ou guarda (`plotId` nulo). O que estava no terreno volta para o baú. */
export async function placeImport(db: Db, userId: string, item: OrnamentId, plotId: string | null) {
  return db.transaction(async (tx) => {
    const mine = await tx
      .select()
      .from(importedItems)
      .where(eq(importedItems.userId, userId))
      .orderBy(asc(importedItems.id))
      .for('update');
    const own = mine.find((m) => m.item === item);
    if (!own) throw new DomainError('IMPORT_NOT_OWNED', 'Você ainda não tem este enfeite', 404);
    if (plotId) {
      const [p] = await tx.select().from(plots).where(eq(plots.id, plotId));
      if (!p || p.ownerUserId !== userId || !p.worldObjectId)
        throw new DomainError('PLOT_NOT_FOUND', 'Escolha um terreno seu que já esteja no mapa', 404);
      await tx.update(importedItems).set({ plotId: null }).where(eq(importedItems.plotId, plotId));
    }
    await tx.update(importedItems).set({ plotId }).where(eq(importedItems.id, own.id));
    return { ok: true };
  });
}

/** Partes do jogo que a administração já abriu, para as novidades só anunciarem o que se pode usar. */
export async function openAreas(db: Db): Promise<('mapa' | 'bairro' | 'comercio')[]> {
  const s = await getSettings(db, ['town.open', 'trade.open']);
  const out: ('mapa' | 'bairro' | 'comercio')[] = [];
  if ((await growthState(db)).grownAt) out.push('mapa');
  if (s['town.open'] === 1) out.push('bairro');
  if (s['trade.open'] === 1 && (await buildings(db)).port) out.push('comercio');
  return out;
}

// ───────────── Telas ─────────────

/** O que o mapa desenha: navios no cais, estação e enfeites dos terrenos. */
export async function mapPort(db: Db) {
  const cfg = await portConfig(db);
  const up = await buildings(db);
  const ships = cfg.open && up.port ? await docked(db) : [];
  const ornaments = await db
    .select({ objectId: worldObjects.id, item: importedItems.item })
    .from(importedItems)
    .innerJoin(plots, eq(plots.id, importedItems.plotId))
    .innerJoin(worldObjects, eq(worldObjects.id, plots.worldObjectId));
  return {
    open: cfg.open && !!up.port,
    level: up.port,
    airLevel: up.airport,
    train: cfg.open && !!up.port && !!up.station,
    ships: ships.map((s) => ({
      id: s.id,
      country: s.country,
      fill: s.qty ? Math.round((s.loaded / s.qty) * 4) / 4 : 0,
    })),
    /** Pedidos do aeroporto à espera: cada um é um avião parado no pátio. */
    flights:
      cfg.open && up.airport ? (await flightsOpen(db)).map((f) => ({ id: f.id, country: f.country })) : [],
    ornaments,
  };
}

/** As empresas da pessoa, com o que têm no depósito, o que está guardado e as viagens de trem. */
async function firmsOf(db: Db, userId: string) {
  const own = await db
    .select()
    .from(companies)
    .where(and(eq(companies.ownerUserId, userId), ne(companies.status, 'encerrada')))
    .orderBy(asc(companies.createdAt));
  const firms = [];
  for (const o of own) {
    const stages = (await stagesOf(db, o.id)).filter((s) => s.status === 'pronta');
    const [plan] = await db.select().from(trainPlans).where(eq(trainPlans.companyId, o.id));
    const trips = await db
      .select()
      .from(trainTrips)
      .where(eq(trainTrips.companyId, o.id))
      .orderBy(desc(trainTrips.day), desc(trainTrips.hour))
      .limit(6);
    firms.push({
      id: o.id,
      name: o.name,
      stock: await stockOf(db, o.id),
      makes: stages.map(madeBy),
      /** Guardado para a próxima etapa, por produto. */
      reserved: Object.fromEntries(
        stages.map((s) => [MAKES[s.activity], keptFor(stages, s.activity)]),
      ) as Partial<Record<ProductId, number>>,
      stages: stages.map((s) => COMPANY_ACTIVITIES[s.activity].name),
      train: plan ? { hours: plan.hours, keepQty: plan.keepQty } : { hours: [] as number[], keepQty: 0 },
      trips: trips.map((t) => ({
        day: t.day,
        hour: t.hour,
        result: t.result,
        product: t.product,
        qty: t.qty,
        netCents: t.netCents,
      })),
    });
  }
  return firms;
}

export async function portOverview(db: Db, userId: string, opts: { tz: string; now?: Date }) {
  const now = opts.now ?? new Date();
  const day = gameDate(now, opts.tz);
  const cfg = await portConfig(db);
  const c = await companyConfig(db);
  const market = (p: ProductId) => buybackPrice(c.prices[p], c.buyMarginsBps[c.categories[p]]);
  const r = await room(db, cfg, day);
  const rows = await db
    .select()
    .from(tradeShips)
    .where(and(eq(tradeShips.via, 'navio'), inArray(tradeShips.status, ['cais', 'previsto'])))
    .orderBy(asc(tradeShips.seq));
  const ships = [];
  for (const s of rows.filter((x) => x.status === 'cais' && x.leavesAt! > now)) {
    const l = await leftFor(db, s, userId, cfg.ship);
    ships.push({
      id: s.id,
      country: s.country,
      product: s.product,
      qty: s.qty,
      loaded: s.loaded,
      unitCents: s.priceMilli / 1000,
      marketUnitCents: market(s.product),
      leavesAt: s.leavesAt!.toISOString(),
      mine: l.mine,
      left: l.left,
      share: shipShare(s.qty, cfg.ship),
    });
  }
  const firms = await firmsOf(db, userId);
  const lands = await plotsOf(db, userId);
  const mine = await db.select().from(importedItems).where(eq(importedItems.userId, userId));
  const works = await worksOf(db);
  const level = (await buildings(db)).port;
  const { hour } = clock(now, opts.tz);
  const enough = (cfg.ship.loadCents * cfg.ship.minLoadPct) / 100;
  return {
    open: cfg.open,
    /** Situação das duas obras: nulo antes de o bairro escolher. */
    port: works.statusOf('porto'),
    station: works.statusOf('estacao'),
    level,
    berths: shipBerths(level),
    upgrade: works.nextLevel('porto', level),
    ships,
    next: rows
      .filter((x) => x.status === 'previsto')
      .map((s) => ({
        id: s.id,
        country: s.country,
        product: s.product,
        days: s.days,
        unitCents: shipUnitMilli(market(s.product), cfg.ship) / 1000,
      })),
    /** Por que não há navio novo agora. */
    waiting:
      ships.length >= shipBerths(level) || !rows.length
        ? null
        : r.freeCents < enough
          ? ('fundo' as const)
          : r.dayCents < enough
            ? ('dia' as const)
            : ('chegando' as const),
    limitCents: cfg.limitCents,
    dayLeftCents: r.dayCents,
    fundCents: r.fundCents,
    premiumPct: cfg.ship.premiumPct,
    icBps: c.icBps,
    companies: firms,
    train: { hours: cfg.train.hours, maxQty: cfg.train.maxQty, next: nextTrain(hour, cfg.train), day },
    imports: IMPORTS.map((i) => {
      const got = mine.find((m) => m.item === i.id);
      return { id: i.id, priceCents: cfg.imports[i.id], owned: !!got, plotId: got?.plotId ?? null };
    }),
    plots: lands,
    walletCents: await walletOf(db, userId),
  };
}

/** Situação das obras de transporte. */
async function worksOf(db: Db) {
  const rows = await db
    .select({ work: townWorks.work, status: townWorks.status })
    .from(townWorks)
    .where(ne(townWorks.status, 'cancelada'));
  const statusOf = (w: string) => rows.find((x) => x.work === w)?.status ?? null;
  /** O próximo nível, a pesquisa que o libera e em que pé está. Nulo no nível III e antes do prédio. */
  const nextLevel = (base: 'porto' | 'aeroporto', level: number) => {
    const def = level ? townWork(`${base}_${level + 1}`) : undefined;
    return def ? { name: def.name, brings: def.brings!, tech: def.tech!, status: statusOf(def.id) } : null;
  };
  return { statusOf, nextLevel };
}

export async function airportOverview(db: Db, userId: string, opts: { tz: string; now?: Date }) {
  const now = opts.now ?? new Date();
  const day = gameDate(now, opts.tz);
  const cfg = await portConfig(db);
  const c = await companyConfig(db);
  const market = (p: ProductId) => buybackPrice(c.prices[p], c.buyMarginsBps[c.categories[p]]);
  const level = (await buildings(db)).airport;
  const works = await worksOf(db);
  const r = await room(db, cfg, day);
  const { hour } = clock(now, opts.tz);
  const f = cfg.flight;
  const flights = cfg.open && level ? (await flightsOpen(db)).filter((x) => x.leavesAt! > now) : [];
  return {
    open: cfg.open,
    airport: works.statusOf('aeroporto'),
    level,
    upgrade: works.nextLevel('aeroporto', level),
    flights: flights.map((x) => ({
      id: x.id,
      country: x.country,
      product: x.product,
      qty: x.qty,
      unitCents: x.priceMilli / 1000,
      marketUnitCents: market(x.product),
      leavesAt: x.leavesAt!.toISOString(),
    })),
    sentToday: await flightsSent(db, userId, day),
    perDay: flightsPerDay(level, f),
    /** Por que não há pedido novo agora. */
    waiting:
      flights.length || !level || !cfg.open
        ? null
        : hour < f.fromHour || hour >= f.toHour
          ? ('noite' as const)
          : r.freeCents < f.minCents
            ? ('fundo' as const)
            : r.airCents < f.minCents
              ? ('dia' as const)
              : ('chegando' as const),
    fromHour: f.fromHour,
    toHour: f.toHour,
    premiumPct: f.premiumPct,
    limitCents: cfg.limitCents,
    icBps: c.icBps,
    companies: await firmsOf(db, userId),
  };
}

async function walletOf(db: Db, userId: string) {
  const id = await citizenAccountId(db, userId);
  return id ? balanceOf(db, id) : 0;
}

/** Quem tem no depósito, fora do que está guardado, o que o navio ou o avião compra, e ainda pode mandar. */
async function whoCanLoad(
  db: Db,
  ship: ShipRow,
  limit: number,
  day: string,
  only?: string,
): Promise<string[]> {
  const maker = makerOf(ship.product);
  const next = maker && nextStage(maker);
  const kept = next
    ? sql`coalesce((select g.reserved_qty from company_stages g where g.company_id = c.id and g.activity = ${maker}
        and g.status = 'pronta' and exists (select 1 from company_stages n
          where n.company_id = c.id and n.activity = ${next} and n.status = 'pronta')), 0)`
    : sql`0`;
  // Navio: qualquer sobra serve, até a parte da pessoa. Avião: o pedido inteiro, até os envios do dia.
  const air = ship.via === 'aviao';
  const r = await db.execute<{ user_id: string }>(sql`
    select distinct c.owner_user_id as user_id
    from companies c
    where c.status <> 'encerrada' ${only ? sql`and c.owner_user_id = ${only}` : sql``}
      and coalesce((select sum(s.qty) from stock_entries s
        where s.company_id = c.id and s.product = ${ship.product}), 0) >= ${kept} + ${air ? ship.qty : 1}
      and ${
        air
          ? sql`(select count(*) from export_loads l
              where l.user_id = c.owner_user_id and l.via = 'aviao' and l.day = ${day}::date)`
          : sql`coalesce((select sum(l.qty) from export_loads l
              where l.ship_id = ${ship.id} and l.user_id = c.owner_user_id), 0)`
      } < ${limit}`);
  return r.rows.map((x) => x.user_id);
}

/** Navio ou avião que compra o que a pessoa tem agora, para "Para você hoje". O de prazo mais curto primeiro. */
export async function portTodo(db: Db, userId: string, tz: string, now = new Date()) {
  const cfg = await portConfig(db);
  if (!cfg.open) return null;
  const day = gameDate(now, tz);
  const perDay = flightsPerDay((await buildings(db)).airport, cfg.flight);
  for (const s of [...(await flightsOpen(db)), ...(await docked(db))]) {
    if (!s.leavesAt || s.leavesAt <= now || s.loaded >= s.qty) continue;
    const limit = s.via === 'aviao' ? perDay : shipShare(s.qty, cfg.ship);
    if ((await whoCanLoad(db, s, limit, day, userId)).length)
      return {
        id: s.id,
        via: s.via,
        country: countryById(s.country)?.of ?? 'de fora',
        product: PRODUCTS[s.product].name.toLowerCase(),
        leavesAt: s.leavesAt,
      };
  }
  return null;
}

/** Avisos no celular: navio ou avião que compra o que a pessoa tem, última chamada e trem que voltou vazio. */
export async function portNews(db: Db, since: Date, now: Date) {
  const out: { userId: string; key: string; title: string; body: string; route: string; at: Date }[] = [];
  const cfg = await portConfig(db);
  if (!cfg.open) return out;
  const recent = (d: Date) => d >= since && d <= now;
  const perDay = flightsPerDay((await buildings(db)).airport, cfg.flight);
  for (const f of await flightsOpen(db)) {
    if (!f.leavesAt || !f.dockedAt || f.leavesAt <= now || !recent(f.dockedAt)) continue;
    for (const userId of await whoCanLoad(db, f, perDay, f.dockedDay!))
      out.push({
        userId,
        key: `voo:${f.id}`,
        title: `Avião ${countryById(f.country)?.of ?? 'de fora'} com pressa`,
        body: `Ele compra ${PRODUCTS[f.product].name.toLowerCase()} e paga bem. Você tem o pedido inteiro no depósito.`,
        route: '/aeroporto',
        at: f.dockedAt,
      });
  }
  for (const s of await docked(db)) {
    if (!s.leavesAt || !s.dockedAt || s.leavesAt <= now || s.loaded >= s.qty) continue;
    const call = new Date(Math.max(s.leavesAt.getTime() - LAST_CALL, s.dockedAt.getTime()));
    const arrived = recent(s.dockedAt);
    if (!arrived && !recent(call)) continue;
    const country = countryById(s.country)?.of ?? 'de fora';
    const product = PRODUCTS[s.product].name.toLowerCase();
    for (const userId of await whoCanLoad(db, s, shipShare(s.qty, cfg.ship), s.dockedDay!))
      out.push(
        arrived
          ? {
              userId,
              key: `navio:${s.id}:chegou`,
              title: `Navio ${country} no cais`,
              body: `Ele compra ${product}, e você tem no depósito.`,
              route: '/porto',
              at: s.dockedAt,
            }
          : {
              userId,
              key: `navio:${s.id}:saindo`,
              title: 'O navio já vai sair',
              body: `Ainda dá tempo de embarcar ${product} no navio ${country}.`,
              route: '/porto',
              at: call,
            },
      );
  }
  const missed = await db
    .select({ trip: trainTrips, userId: companies.ownerUserId, name: companies.name })
    .from(trainTrips)
    .innerJoin(companies, eq(companies.id, trainTrips.companyId))
    .where(
      and(
        eq(trainTrips.result, 'sem_estoque'),
        sql`${trainTrips.createdAt} > ${since.toISOString()}::timestamptz`,
      ),
    );
  for (const { trip: t, userId, name } of missed)
    if (recent(t.createdAt))
      out.push({
        userId,
        // Um por dia: quem está sem estoque não precisa ouvir três vezes.
        key: `trem:${t.companyId}:${t.day}`,
        title: 'O trem saiu sem a sua carga',
        body: `${name}: não havia produto livre no depósito.`,
        route: '/porto#trem',
        at: t.createdAt,
      });
  return out;
}

/** Aviso de navio ou avião que já foi embora não sai mais. */
export async function dropGoneShipPush(db: Db, now: Date) {
  await db
    .update(pushOutbox)
    .set({ status: 'descartado' })
    .where(
      and(
        eq(pushOutbox.topic, 'transporte'),
        eq(pushOutbox.status, 'pendente'),
        sql`(${pushOutbox.key} like 'navio:%' or ${pushOutbox.key} like 'voo:%')`,
        sql`not exists (select 1 from ${tradeShips} where split_part(${pushOutbox.key}, ':', 2) = ${tradeShips.id}::text
          and ${tradeShips.status} = 'cais' and ${tradeShips.leavesAt} > ${now.toISOString()}::timestamptz)`,
      ),
    );
}
