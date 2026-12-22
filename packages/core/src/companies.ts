import {
  auditLog,
  companies,
  companyEvents,
  companyStaff,
  companyStatements,
  marketOrders,
  marketTrades,
  npcMarketTrades,
  plots,
  populationDays,
  productionRuns,
  rewardGrants,
  stockEntries,
  worldObjects,
  type Db,
} from '@nd/db';
import {
  ACTIVITY_IDS,
  COMPANY_ACTIVITIES,
  categoriesSchema,
  companyLevelsSchema,
  companyNameSchema,
  dailyDemand,
  dayIle,
  dayResult,
  eventPrice,
  laborPool,
  maxStaff,
  npcSupply,
  staffBonus,
  staffByLevelSchema,
  taxOn,
  wagesSchema,
  type DayFigures,
  parcelsRoom,
  PRODUCT_IDS,
  perProductSchema,
  recipesSchema,
  reductionSeconds,
  runInput,
  runOutput,
  supplyPrice,
  withCut,
  WORLD_SIZE,
  type AcceleratorKind,
  type ActivityId,
  type CompanyLevel,
  type PerProduct,
  type ProductCategory,
  type ProductId,
  type Recipe,
} from '@nd/shared';
import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, isNull, lte, ne, sql } from 'drizzle-orm';
import { useAccelerator } from './accelerators.js';
import { activeEventEffects } from './econ-events.js';
import { DomainError } from './errors.js';
import { perksOf } from './career-skills.js';
import { techEffect } from './research.js';
import { balanceOf, citizenAccountId, openAccount, systemAccountId, transfer, type Tx } from './ledger.js';
import { getSettings } from './settings.js';
import { gameDate } from './time.js';
import { lockWorld } from './world.js';

/**
 * Empresas (CNE), produção em ciclos de tempo real e Mercado Nacional — doc 14.
 * Todo número vem de `settings`. O dinheiro da empresa fica numa conta `business` própria;
 * o estoque é um inventário só de inserção (`stock_entries`), como o ledger.
 */

type Conn = Db | Tx;

export interface CompanyConfig {
  lotPriceCents: number;
  maxPerCitizen: number;
  levels: CompanyLevel[];
  recipes: Record<ActivityId, Recipe>;
  activeBonusPct: number;
  population: number;
  activeSharePct: number;
  prices: PerProduct;
  demandPer1000: PerProduct;
  supplyPerDay: PerProduct;
  supplyDecayPer1000: number;
  supplyFloorPct: number;
  supplyMarginBps: number;
  /** IC sobre cada venda (doc 15). */
  icBps: number;
  /** ILE sobre o lucro do dia (doc 15). */
  ileBps: number;
  graceDays: number;
  recoveryDays: number;
  liquidationDiscountPct: number;
  categories: Record<ProductId, ProductCategory>;
  bandPct: number;
  maxOpenOrders: number;
  refWindowTrades: number;
  maxStaffByLevel: number[];
  staffBonusPct: number;
  wages: Record<ActivityId, number>;
  maxParcels: number;
  parcelDivisor: number;
}

function parsed<T>(
  schema: { safeParse: (v: unknown) => { success: boolean; data?: T } },
  v: unknown,
  key: string,
): T {
  const r = schema.safeParse(v);
  if (!r.success) throw new DomainError('BAD_SETTING', `Parâmetro ${key} inválido`, 500);
  return r.data as T;
}

/** População de hoje: a do último dia gravado pelo job `pop.daily`; sem registro, a base `pop.size`. */
async function latestPopulation(db: Conn, fallback: number): Promise<number> {
  const [r] = await db
    .select({ total: populationDays.total })
    .from(populationDays)
    .orderBy(desc(populationDays.day))
    .limit(1);
  return r?.total ?? fallback;
}

/** Funcionários NPC empregados agora (ativos) em todas as empresas. */
export async function employedNow(db: Conn): Promise<number> {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(companyStaff)
    .where(eq(companyStaff.status, 'ativo'));
  return r?.n ?? 0;
}

export async function companyConfig(db: Conn): Promise<CompanyConfig> {
  const s = await getSettings(db, [
    'cne.lot_price',
    'cne.max_per_citizen',
    'cne.levels',
    'cne.activities',
    'cne.active_bonus_pct',
    'pop.size',
    'pop.active_share_pct',
    'market.reference_prices',
    'market.npc_demand_per_1000',
    'market.npc_supply_per_day',
    'market.supply_margin_bps',
    'market.npc_supply_decay_per_1000',
    'market.npc_supply_floor_pct',
    'tax.ic_bps',
    'tax.ile_bps',
    'bankruptcy.grace_days',
    'bankruptcy.recovery_days',
    'bankruptcy.liquidation_discount_pct',
    'market.product_categories',
    'market.price_band_pct',
    'market.max_open_orders',
    'market.ref_window_trades',
    'cne.max_staff_by_level',
    'cne.staff_bonus_pct',
    'jobs.reference_wages',
    'accelerators.max_parcels_per_project',
    'accelerators.parcel_divisor',
  ]);
  // Eventos econômicos ativos (SNEE) mexem no preço de referência do Mercado Nacional.
  const effects = await activeEventEffects(db);
  const basePrices = parsed(
    perProductSchema,
    s['market.reference_prices'],
    'market.reference_prices',
  ) as PerProduct;
  const prices = Object.fromEntries(
    PRODUCT_IDS.map((p) => [p, eventPrice(basePrices[p], effects[p] ?? 0)]),
  ) as PerProduct;
  return {
    lotPriceCents: s['cne.lot_price'] as number,
    maxPerCitizen: s['cne.max_per_citizen'] as number,
    levels: parsed(companyLevelsSchema, s['cne.levels'], 'cne.levels'),
    recipes: parsed(recipesSchema, s['cne.activities'], 'cne.activities') as Record<ActivityId, Recipe>,
    activeBonusPct: s['cne.active_bonus_pct'] as number,
    population: await latestPopulation(db, s['pop.size'] as number),
    activeSharePct: s['pop.active_share_pct'] as number,
    prices,
    demandPer1000: parsed(
      perProductSchema,
      s['market.npc_demand_per_1000'],
      'market.npc_demand_per_1000',
    ) as PerProduct,
    supplyPerDay: parsed(
      perProductSchema,
      s['market.npc_supply_per_day'],
      'market.npc_supply_per_day',
    ) as PerProduct,
    supplyMarginBps: Math.round(
      ((s['market.supply_margin_bps'] as number) *
        (100 - Math.min(100, await techEffect(db, 'market_supply_cost_pct')))) /
        100,
    ),
    supplyDecayPer1000: s['market.npc_supply_decay_per_1000'] as number,
    supplyFloorPct: s['market.npc_supply_floor_pct'] as number,
    icBps: s['tax.ic_bps'] as number,
    ileBps: s['tax.ile_bps'] as number,
    graceDays: s['bankruptcy.grace_days'] as number,
    recoveryDays: s['bankruptcy.recovery_days'] as number,
    liquidationDiscountPct: s['bankruptcy.liquidation_discount_pct'] as number,
    categories: parsed(
      categoriesSchema,
      s['market.product_categories'],
      'market.product_categories',
    ) as Record<ProductId, ProductCategory>,
    bandPct: s['market.price_band_pct'] as number,
    maxOpenOrders: s['market.max_open_orders'] as number,
    refWindowTrades: s['market.ref_window_trades'] as number,
    maxStaffByLevel: parsed(staffByLevelSchema, s['cne.max_staff_by_level'], 'cne.max_staff_by_level'),
    staffBonusPct: s['cne.staff_bonus_pct'] as number,
    wages: parsed(wagesSchema, s['jobs.reference_wages'], 'jobs.reference_wages') as Record<
      ActivityId,
      number
    >,
    maxParcels: s['accelerators.max_parcels_per_project'] as number,
    parcelDivisor: s['accelerators.parcel_divisor'] as number,
  };
}

// ───────────── estoque ─────────────

export async function lockCompany(tx: Tx, companyId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'company:' + companyId}))`);
}

export async function stockOf(db: Conn, companyId: string): Promise<PerProduct> {
  const rows = await db
    .select({ product: stockEntries.product, qty: sql<number>`coalesce(sum(${stockEntries.qty}), 0)::int` })
    .from(stockEntries)
    .where(eq(stockEntries.companyId, companyId))
    .groupBy(stockEntries.product);
  const out = Object.fromEntries(PRODUCT_IDS.map((p) => [p, 0])) as PerProduct;
  for (const r of rows) out[r.product as ProductId] = r.qty;
  return out;
}

export async function moveStock(
  tx: Tx,
  input: {
    companyId: string;
    product: ProductId;
    qty: number;
    reason: 'producao' | 'insumo' | 'venda' | 'compra' | 'reserva' | 'obra';
    key: string;
    refType?: string;
    refId?: string;
  },
) {
  if (input.qty < 0) {
    const stock = await stockOf(tx, input.companyId);
    if (stock[input.product] < -input.qty)
      throw new DomainError('STOCK_INSUFFICIENT', 'Estoque insuficiente para esta operação.', 422);
  }
  await tx.insert(stockEntries).values({
    companyId: input.companyId,
    product: input.product,
    qty: input.qty,
    reason: input.reason,
    idempotencyKey: input.key,
    refType: input.refType,
    refId: input.refId,
  });
}

// ───────────── abrir ─────────────

export interface OpenCompanyInput {
  name: string;
  activity: ActivityId;
  /** Lote livre escolhido no mapa; sem ele, o mais perto do centro. */
  objectId?: string | null;
}

/** Abre a empresa: compra o lote (Tesouro), põe o capital do nível I na conta da empresa e gera o CNE. */
export async function openCompany(
  db: Db,
  userId: string,
  input: OpenCompanyInput,
): Promise<{ id: string; cne: string }> {
  const name = companyNameSchema.safeParse(input.name);
  if (!name.success) throw new DomainError('BAD_NAME', name.error.issues[0]!.message, 400);
  if (!ACTIVITY_IDS.includes(input.activity))
    throw new DomainError('BAD_ACTIVITY', 'Atividade inválida', 400);
  const cfg = await companyConfig(db);
  const level1 = cfg.levels[0]!;
  const lotPrice = withCut(cfg.lotPriceCents, (await perksOf(db, userId)).lotPct);
  return db.transaction(async (tx) => {
    await lockWorld(tx);
    const citizen = await citizenAccountId(tx, userId);
    if (!citizen) throw new DomainError('NOT_CITIZEN', 'Conclua a cidadania antes de abrir empresa.', 403);
    const [owned] = (await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(companies)
      .where(and(eq(companies.ownerUserId, userId), ne(companies.status, 'encerrada')))) as [{ n: number }];
    if (owned.n >= cfg.maxPerCitizen)
      throw new DomainError(
        'COMPANY_LIMIT',
        cfg.maxPerCitizen === 1
          ? 'Cada cidadão pode ter uma empresa por enquanto.'
          : `Cada cidadão pode ter até ${cfg.maxPerCitizen} empresas.`,
        409,
      );

    const free = await tx
      .select({ id: worldObjects.id, x: worldObjects.x, y: worldObjects.y })
      .from(worldObjects)
      .leftJoin(plots, eq(plots.worldObjectId, worldObjects.id))
      .where(and(eq(worldObjects.kind, 'lote'), isNull(plots.id)));
    let lot = input.objectId ? free.find((o) => o.id === input.objectId) : undefined;
    if (input.objectId && !lot)
      throw new DomainError('LOT_TAKEN', 'Este lote não está livre. Escolha outro.', 409);
    if (!lot) {
      const c = (WORLD_SIZE - 1) / 2;
      const d = (o: { x: number; y: number }) => (o.x - c) ** 2 + (o.y - c) ** 2;
      lot = [...free].sort((a, b) => d(a) - d(b) || a.y - b.y || a.x - b.x)[0];
    }
    if (!lot) throw new DomainError('NO_FREE_LOTS', 'Não há lotes livres no mapa agora.', 409);

    const cnpNo = (await tx.execute<{ n: string }>(sql`select nextval('plot_no_seq') as n`)).rows[0]!.n;
    const cneNo = (await tx.execute<{ n: string }>(sql`select nextval('company_no_seq') as n`)).rows[0]!.n;
    const cnp = `CNP-${String(cnpNo).padStart(6, '0')}`;
    const cne = `CNE-${String(cneNo).padStart(6, '0')}`;
    const [plot] = await tx
      .insert(plots)
      .values({
        cnp,
        ownerUserId: userId,
        status: 'construido',
        purpose: 'empresa',
        worldObjectId: lot.id,
        placedAt: new Date(),
      })
      .returning({ id: plots.id });
    const accountId = await openAccount(tx, {
      kind: 'business',
      name: `${name.data} (${cne})`,
      ownerUserId: userId,
    });
    const [co] = await tx
      .insert(companies)
      .values({
        cne,
        ownerUserId: userId,
        name: name.data,
        activity: input.activity,
        accountId,
        plotId: plot!.id,
      })
      .returning({ id: companies.id });

    // Sem saldo para o lote ou o capital, `transfer` lança INSUFFICIENT_FUNDS e nada é criado.
    if (lotPrice > 0)
      await transfer(tx, {
        from: citizen,
        to: await systemAccountId(tx, 'treasury'),
        amountCents: lotPrice,
        reason: 'lot_purchase',
        description: `Lote para a empresa ${name.data} (${cnp})`,
        idempotencyKey: `cne:lot:${co!.id}`,
        refType: 'company',
        refId: co!.id,
      });
    if (level1.costCents > 0)
      await transfer(tx, {
        from: citizen,
        to: accountId,
        amountCents: level1.costCents,
        reason: 'company_capital',
        description: `Capital inicial: ${name.data} (${cne})`,
        idempotencyKey: `cne:capital:${co!.id}`,
        refType: 'company',
        refId: co!.id,
      });
    await tx.insert(auditLog).values({
      actorId: userId,
      actorKind: 'user',
      action: 'company.opened',
      entity: 'company',
      entityId: co!.id,
      newData: { cne, cnp, name: name.data, activity: input.activity, objectId: lot.id, x: lot.x, y: lot.y },
    });
    return { id: co!.id, cne };
  });
}

export async function ownCompany(tx: Conn, userId: string, companyId: string) {
  const [c] = await tx.select().from(companies).where(eq(companies.id, companyId));
  if (!c || c.ownerUserId !== userId || c.status === 'encerrada')
    throw new DomainError('COMPANY_NOT_FOUND', 'Empresa não encontrada', 404);
  return c;
}

/** Empresa em recuperação produz e vende, mas não contrata, não sobe de nível nem retira (F5-2). */
function notInRecovery(c: { status: string }) {
  if (c.status === 'recuperacao')
    throw new DomainError(
      'IN_RECOVERY',
      'A empresa está em recuperação: regularize a folha (aporte e reative a equipe) para voltar a contratar, subir de nível ou retirar dinheiro.',
      409,
    );
}

// ───────────── produção ─────────────

type RunRow = typeof productionRuns.$inferSelect;

export interface RunView {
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

function runView(r: RunRow, maxParcels: number): RunView {
  return {
    id: r.id,
    status: r.status,
    inputProduct: r.inputProduct as ProductId | null,
    inputQty: r.inputQty,
    outputProduct: r.outputProduct as ProductId,
    outputQty: r.outputQty,
    bonusPct: r.bonusPct,
    baseSeconds: r.baseSeconds,
    reducedSeconds: r.reducedSeconds,
    parcelsUsed: r.parcelsUsed,
    parcelsRoom: parcelsRoom(r.parcelsUsed, maxParcels),
    startedAt: r.startedAt.toISOString(),
    finishAt: r.finishAt.toISOString(),
  };
}

async function completeRun(tx: Tx, r: RunRow, now: Date) {
  await moveStock(tx, {
    companyId: r.companyId,
    product: r.outputProduct as ProductId,
    qty: r.outputQty,
    reason: 'producao',
    key: `run:${r.id}:output`,
    refType: 'production_run',
    refId: r.id,
  });
  await tx
    .update(productionRuns)
    .set({ status: 'concluida', completedAt: now })
    .where(eq(productionRuns.id, r.id));
}

/** Conclui os ciclos vencidos (job do worker a cada minuto; as telas também chamam). */
export async function completeDueRuns(db: Db, now = new Date(), companyId?: string): Promise<number> {
  return db.transaction(async (tx) => {
    const due = await tx
      .select()
      .from(productionRuns)
      .where(
        and(
          eq(productionRuns.status, 'em_producao'),
          lte(productionRuns.finishAt, now),
          companyId ? eq(productionRuns.companyId, companyId) : undefined,
        ),
      )
      .for('update', { skipLocked: true });
    for (const r of due) await completeRun(tx, r, now);
    return due.length;
  });
}

/** O dono concluiu alguma atividade hoje? (base do bônus do turno ativo) */
async function activeToday(db: Conn, userId: string, day: string): Promise<boolean> {
  const [row] = await db
    .select({ id: rewardGrants.id })
    .from(rewardGrants)
    .where(and(eq(rewardGrants.userId, userId), eq(rewardGrants.day, day)))
    .limit(1);
  return !!row;
}

/** Inicia um ciclo de produção: gasta o insumo agora e marca o fim em tempo real. */
export async function startRun(
  db: Db,
  userId: string,
  companyId: string,
  opts: { tz: string; now?: Date },
): Promise<RunView> {
  const now = opts.now ?? new Date();
  const cfg = await companyConfig(db);
  return db.transaction(async (tx) => {
    const c = await ownCompany(tx, userId, companyId);
    await lockCompany(tx, c.id);
    const [open] = await tx
      .select({ id: productionRuns.id })
      .from(productionRuns)
      .where(and(eq(productionRuns.companyId, c.id), eq(productionRuns.status, 'em_producao')));
    if (open) throw new DomainError('RUN_IN_PROGRESS', 'Já há um ciclo de produção em andamento.', 409);
    const recipe = cfg.recipes[c.activity];
    const mult = cfg.levels.find((l) => l.level === c.level)?.multiplier ?? 1;
    // Tecnologias desbloqueadas (doc 20): o ciclo guarda o efeito vigente no início.
    const techBonus = await techEffect(tx, 'production_multiplier_pct', c.activity);
    const perks = await perksOf(tx, userId);
    const timeCut = Math.min(
      90,
      (await techEffect(tx, 'run_time_reduction_pct', c.activity)) + perks.runTimePct,
    );
    const seconds = Math.max(1, Math.floor((recipe.seconds * (100 - timeCut)) / 100));
    const bonus =
      ((await activeToday(tx, userId, gameDate(now, opts.tz))) ? cfg.activeBonusPct : 0) +
      staffBonus(await activeStaffCount(tx, c.id), cfg.staffBonusPct) +
      techBonus +
      perks.runBonusPct;
    const inputQty = recipe.input ? runInput(recipe.input.qty, mult) : 0;
    const [row] = await tx
      .insert(productionRuns)
      .values({
        companyId: c.id,
        inputProduct: recipe.input?.product ?? null,
        inputQty,
        outputProduct: recipe.output.product,
        outputQty: runOutput(recipe.output.qty, mult, bonus),
        bonusPct: bonus,
        baseSeconds: seconds,
        startedAt: now,
        finishAt: new Date(now.getTime() + seconds * 1000),
      })
      .returning();
    if (recipe.input)
      await moveStock(tx, {
        companyId: c.id,
        product: recipe.input.product,
        qty: -inputQty,
        reason: 'insumo',
        key: `run:${row!.id}:input`,
        refType: 'production_run',
        refId: row!.id,
      });
    return runView(row!, cfg.maxParcels);
  });
}

/** Aceleradores de produção ou universais num ciclo (mesma regra das obras). */
export async function accelerateRun(
  db: Db,
  userId: string,
  runId: string,
  kind: AcceleratorKind,
  units: number,
  now = new Date(),
): Promise<RunView> {
  const cfg = await companyConfig(db);
  return db.transaction(async (tx) => {
    const [r] = await tx.select().from(productionRuns).where(eq(productionRuns.id, runId)).for('update');
    if (!r) throw new DomainError('RUN_NOT_FOUND', 'Ciclo não encontrado', 404);
    const c = await ownCompany(tx, userId, r.companyId).catch(() => {
      throw new DomainError('RUN_NOT_FOUND', 'Ciclo não encontrado', 404);
    });
    if (r.status !== 'em_producao' || r.finishAt <= now)
      throw new DomainError('RUN_DONE', 'Este ciclo já terminou.', 409);
    const room = parcelsRoom(r.parcelsUsed, cfg.maxParcels);
    if (units > room)
      throw new DomainError(
        'ACCELERATOR_PROJECT_CAP',
        room
          ? `Este ciclo aceita só mais ${room} parcela(s).`
          : 'Este ciclo já recebeu o máximo de aceleradores.',
        422,
      );
    await useAccelerator(tx, {
      userId,
      kind,
      area: 'producao',
      units,
      description: `Produção: ${c.name}`,
      idempotencyKey: `acc:use:run:${r.id}:${r.parcelsUsed}`,
      refType: 'production_run',
      refId: r.id,
    });
    const parcels = r.parcelsUsed + units;
    const reduced = Math.min(r.baseSeconds - 1, reductionSeconds(r.baseSeconds, parcels, cfg.parcelDivisor));
    const finishAt = new Date(r.startedAt.getTime() + (r.baseSeconds - reduced) * 1000);
    const [row] = await tx
      .update(productionRuns)
      .set({ parcelsUsed: parcels, reducedSeconds: reduced, finishAt })
      .where(eq(productionRuns.id, r.id))
      .returning();
    if (finishAt <= now) {
      await lockCompany(tx, c.id);
      await completeRun(tx, row!, now);
    }
    const [fresh] = await tx.select().from(productionRuns).where(eq(productionRuns.id, r.id));
    return runView(fresh!, cfg.maxParcels);
  });
}

/** Sobe a empresa de nível: o custo sai da conta da empresa para o Tesouro. */
export async function upgradeCompany(
  db: Db,
  userId: string,
  companyId: string,
  opts: { tz: string; now?: Date },
): Promise<{ level: number }> {
  const cfg = await companyConfig(db);
  return db.transaction(async (tx) => {
    const c = await ownCompany(tx, userId, companyId);
    await lockCompany(tx, c.id);
    notInRecovery(c);
    const [fresh] = await tx.select().from(companies).where(eq(companies.id, c.id)).for('update');
    const level = cfg.levels.find((l) => l.level === fresh!.level + 1);
    if (!level) throw new DomainError('MAX_LEVEL', 'A empresa já está no nível máximo.', 409);
    const next = { ...level, costCents: withCut(level.costCents, (await perksOf(tx, userId)).upgradePct) };
    await ensureFreeCash(tx, c, next.costCents, cfg.ileBps, gameDate(opts.now ?? new Date(), opts.tz));
    if (next.costCents > 0)
      await transfer(tx, {
        from: c.accountId,
        to: await systemAccountId(tx, 'treasury'),
        amountCents: next.costCents,
        reason: 'company_upgrade',
        description: `${c.name}: ${next.name}`,
        idempotencyKey: `cne:upgrade:${c.id}:${next.level}`,
        refType: 'company',
        refId: c.id,
      });
    await tx.update(companies).set({ level: next.level }).where(eq(companies.id, c.id));
    await tx.insert(auditLog).values({
      actorId: userId,
      actorKind: 'user',
      action: 'company.upgraded',
      entity: 'company',
      entityId: c.id,
      oldData: { level: fresh!.level },
      newData: { level: next.level, costCents: next.costCents },
    });
    return { level: next.level };
  });
}

// ───────────── Mercado Nacional ─────────────

export interface MarketProductView {
  product: ProductId;
  priceCents: number;
  supplyPriceCents: number;
  demand: number;
  demandLeft: number;
  supply: number;
  /** Oferta base, antes do recuo causado pela produção dos jogadores. */
  supplyBase: number;
  supplyLeft: number;
}

/** Produção dos jogadores nos 7 dias de jogo antes de hoje, por produto (base do recuo da oferta NPC). */
export async function playerProduction7d(
  db: Conn,
  day: string,
  tz: string,
): Promise<Record<ProductId, number>> {
  const rows = await db.execute<{ product: ProductId; qty: string }>(sql`
    select output_product as product, sum(output_qty)::bigint as qty from production_runs
    where status = 'concluida'
      and (completed_at at time zone ${tz})::date < ${day}::date
      and (completed_at at time zone ${tz})::date >= ${day}::date - 7
    group by output_product`);
  const out = Object.fromEntries(PRODUCT_IDS.map((p) => [p, 0])) as Record<ProductId, number>;
  for (const r of rows.rows) out[r.product] = Number(r.qty);
  return out;
}

/** Oferta efetiva de hoje do Mercado Nacional por produto (já com o recuo). */
export async function npcSupplyToday(
  db: Conn,
  cfg: CompanyConfig,
  day: string,
  tz: string,
): Promise<PerProduct> {
  const made = await playerProduction7d(db, day, tz);
  return Object.fromEntries(
    PRODUCT_IDS.map((p) => [
      p,
      npcSupply(cfg.supplyPerDay[p], made[p], cfg.supplyDecayPer1000, cfg.supplyFloorPct),
    ]),
  ) as PerProduct;
}

async function tradedToday(
  db: Conn,
  day: string,
  product: ProductId,
  side: 'venda' | 'compra',
): Promise<number> {
  const [r] = await db
    .select({ q: sql<number>`coalesce(sum(${npcMarketTrades.qty}), 0)::int` })
    .from(npcMarketTrades)
    .where(
      and(eq(npcMarketTrades.day, day), eq(npcMarketTrades.product, product), eq(npcMarketTrades.side, side)),
    );
  return r?.q ?? 0;
}

/** Preços e quanto o Mercado Nacional ainda compra e vende hoje, por produto. */
export async function marketToday(db: Conn, opts: { tz: string; now?: Date }): Promise<MarketProductView[]> {
  const cfg = await companyConfig(db);
  const day = gameDate(opts.now ?? new Date(), opts.tz);
  const supplyToday = await npcSupplyToday(db, cfg, day, opts.tz);
  return Promise.all(
    PRODUCT_IDS.map(async (p) => {
      const demand = dailyDemand(cfg.population, cfg.demandPer1000[p]);
      const supply = supplyToday[p];
      return {
        product: p,
        priceCents: cfg.prices[p],
        supplyPriceCents: supplyPrice(cfg.prices[p], cfg.supplyMarginBps),
        demand,
        demandLeft: Math.max(0, demand - (await tradedToday(db, day, p, 'venda'))),
        supply,
        supplyBase: cfg.supplyPerDay[p],
        supplyLeft: Math.max(0, supply - (await tradedToday(db, day, p, 'compra'))),
      };
    }),
  );
}

export interface TradeInput {
  companyId: string;
  product: ProductId;
  qty: number;
  side: 'venda' | 'compra';
}

/**
 * Vende ao (ou compra do) Mercado Nacional. A cota do dia é nacional, por produto e lado,
 * sob trava própria. O Tesouro paga as vendas e recebe as compras: nenhum Đ nasce aqui.
 */
export async function tradeWithMarket(
  db: Db,
  userId: string,
  input: TradeInput,
  opts: { tz: string; now?: Date },
): Promise<{ qty: number; totalCents: number; taxCents: number; netCents: number }> {
  if (!PRODUCT_IDS.includes(input.product)) throw new DomainError('BAD_PRODUCT', 'Produto inválido', 400);
  if (!Number.isInteger(input.qty) || input.qty <= 0)
    throw new DomainError('BAD_QTY', 'Quantidade inválida', 400);
  const now = opts.now ?? new Date();
  const day = gameDate(now, opts.tz);
  const cfg = await companyConfig(db);
  return db.transaction(async (tx) => {
    const c = await ownCompany(tx, userId, input.companyId);
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`npc_market:${input.product}:${input.side}`}))`,
    );
    await lockCompany(tx, c.id);
    const sell = input.side === 'venda';
    const cap = sell
      ? dailyDemand(cfg.population, cfg.demandPer1000[input.product])
      : (await npcSupplyToday(tx, cfg, day, opts.tz))[input.product];
    const left = Math.max(0, cap - (await tradedToday(tx, day, input.product, input.side)));
    if (left <= 0)
      throw new DomainError(
        sell ? 'MARKET_NO_DEMAND' : 'MARKET_NO_SUPPLY',
        sell
          ? 'O Mercado Nacional já comprou tudo o que precisava deste produto hoje.'
          : 'O Mercado Nacional não tem mais este produto para vender hoje.',
        409,
      );
    if (input.qty > left)
      throw new DomainError(
        'MARKET_QUOTA',
        sell
          ? `Hoje o Mercado Nacional ainda compra só ${left}.`
          : `Hoje o Mercado Nacional ainda vende só ${left}.`,
        409,
      );
    const unit = sell
      ? cfg.prices[input.product]
      : supplyPrice(cfg.prices[input.product], cfg.supplyMarginBps);
    // Desconto do economista: sobre o total, e nunca abaixo do preço a que o Mercado compra de volta.
    const total = sell
      ? unit * input.qty
      : Math.min(
          unit * input.qty,
          Math.max(
            cfg.prices[input.product] * input.qty,
            withCut(unit * input.qty, (await perksOf(tx, userId)).supplyPct),
          ),
        );
    if (total <= 0) throw new DomainError('MARKET_NO_PRICE', 'Este produto está sem preço no Mercado.', 409);
    const key = randomUUID();
    const label = `${input.qty} × ${input.product}`;
    if (sell)
      await moveStock(tx, {
        companyId: c.id,
        product: input.product,
        qty: -input.qty,
        reason: 'venda',
        key: `npc:${key}`,
      });
    const treasury = await systemAccountId(tx, 'treasury');
    const t = await transfer(tx, {
      from: sell ? treasury : c.accountId,
      to: sell ? c.accountId : treasury,
      amountCents: total,
      reason: sell ? 'market_sale' : 'market_purchase',
      description: `${sell ? 'Venda ao' : 'Compra do'} Mercado Nacional: ${label}`,
      idempotencyKey: `npc:${key}`,
      refType: 'company',
      refId: c.id,
    });
    // IC: retido na venda e devolvido ao Tesouro como tributo (transferência, não retirada de moeda).
    const tax = sell ? taxOn(total, cfg.icBps) : 0;
    if (tax > 0)
      await transfer(tx, {
        from: c.accountId,
        to: treasury,
        amountCents: tax,
        reason: 'tax',
        description: `IC da venda: ${label}`,
        idempotencyKey: `npc:${key}:ic`,
        refType: 'company',
        refId: c.id,
        meta: { tax: 'IC', bps: cfg.icBps, baseCents: total },
      });
    if (!sell)
      await moveStock(tx, {
        companyId: c.id,
        product: input.product,
        qty: input.qty,
        reason: 'compra',
        key: `npc:${key}`,
      });
    await tx.insert(npcMarketTrades).values({
      day,
      companyId: c.id,
      product: input.product,
      side: input.side,
      qty: input.qty,
      unitPriceCents: unit,
      totalCents: total,
      taxCents: tax,
      ledgerEntryId: t.entryId,
    });
    return { qty: input.qty, totalCents: total, taxCents: tax, netCents: total - tax };
  });
}

/** Aporte (carteira → empresa) ou retirada (empresa → carteira). */
export async function moveCompanyMoney(
  db: Db,
  userId: string,
  companyId: string,
  direction: 'aportar' | 'retirar',
  amountCents: number,
  opts: { tz: string; now?: Date },
): Promise<void> {
  if (!Number.isInteger(amountCents) || amountCents <= 0)
    throw new DomainError('BAD_AMOUNT', 'Valor inválido', 400);
  await db.transaction(async (tx) => {
    const c = await ownCompany(tx, userId, companyId);
    await lockCompany(tx, c.id);
    if (direction === 'retirar') notInRecovery(c);
    if (direction === 'retirar')
      await ensureFreeCash(
        tx,
        c,
        amountCents,
        (await companyConfig(tx)).ileBps,
        gameDate(opts.now ?? new Date(), opts.tz),
      );
    const citizen = await citizenAccountId(tx, userId);
    if (!citizen) throw new DomainError('NO_ACCOUNT', 'Conta cidadã não encontrada', 404);
    const deposit = direction === 'aportar';
    const key = randomUUID();
    await transfer(tx, {
      from: deposit ? citizen : c.accountId,
      to: deposit ? c.accountId : citizen,
      amountCents,
      reason: deposit ? 'company_capital' : 'company_withdrawal',
      description: deposit ? `Aporte em ${c.name}` : `Retirada de ${c.name}`,
      idempotencyKey: `cne:move:${key}`,
      refType: 'company',
      refId: c.id,
    });
    await tx.insert(auditLog).values({
      actorId: userId,
      actorKind: 'user',
      action: deposit ? 'company.deposit' : 'company.withdrawal',
      entity: 'company',
      entityId: c.id,
      newData: { amountCents },
    });
  });
}

// ───────────── funcionários NPC (doc 16, F5-1) ─────────────

type StaffRow = typeof companyStaff.$inferSelect;

export interface StaffView {
  id: string;
  title: string;
  dailyWageCents: number;
  status: 'ativo' | 'suspenso';
  hiredDay: string;
}

/** Funcionários que contam para a folha de um dia: contratados até o dia e ainda não encerrados. */
async function payrollFor(db: Conn, companyId: string, day: string): Promise<StaffRow[]> {
  return db
    .select()
    .from(companyStaff)
    .where(
      and(
        eq(companyStaff.companyId, companyId),
        sql`${companyStaff.hiredDay} <= ${day}::date`,
        sql`(${companyStaff.endedDay} is null or ${day}::date < ${companyStaff.endedDay})`,
      ),
    )
    .orderBy(asc(companyStaff.createdAt));
}

async function activeStaffCount(db: Conn, companyId: string): Promise<number> {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(companyStaff)
    .where(and(eq(companyStaff.companyId, companyId), eq(companyStaff.status, 'ativo')));
  return r?.n ?? 0;
}

async function staffViews(db: Conn, companyId: string): Promise<StaffView[]> {
  const rows = await db
    .select()
    .from(companyStaff)
    .where(and(eq(companyStaff.companyId, companyId), sql`${companyStaff.status} <> 'dispensado'`))
    .orderBy(asc(companyStaff.createdAt));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    dailyWageCents: r.dailyWageCents,
    status: r.status as 'ativo' | 'suspenso',
    hiredDay: r.hiredDay,
  }));
}

/** A folha de um dia (funcionários ativos) precisa caber no caixa livre, depois de reservar o ILE. */
async function ensurePayrollCash(
  tx: Tx,
  c: { id: string; accountId: string },
  extraWageCents: number,
  ileBps: number,
  today: string,
) {
  const [r] = await tx
    .select({ total: sql<number>`coalesce(sum(${companyStaff.dailyWageCents}), 0)::bigint` })
    .from(companyStaff)
    .where(and(eq(companyStaff.companyId, c.id), eq(companyStaff.status, 'ativo')));
  const need = Number(r?.total ?? 0) + extraWageCents;
  const free =
    (await balanceOf(tx, c.accountId)) -
    (await taxReserve(tx, c.id, ileBps, today)) -
    (await committedBuys(tx, c.id));
  if (need > free)
    throw new DomainError(
      'NO_PAYROLL_CASH',
      'O caixa não cobre a folha de um dia. Aporte dinheiro na empresa antes de contratar.',
      409,
    );
}

/** Contrata um funcionário da população virtual, com o salário de referência da atividade. */
export async function hireStaff(
  db: Db,
  userId: string,
  companyId: string,
  opts: { tz: string; now?: Date },
): Promise<StaffView> {
  const cfg = await companyConfig(db);
  const today = gameDate(opts.now ?? new Date(), opts.tz);
  return db.transaction(async (tx) => {
    const c = await ownCompany(tx, userId, companyId);
    await lockCompany(tx, c.id);
    notInRecovery(c);
    const [count] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(companyStaff)
      .where(and(eq(companyStaff.companyId, c.id), sql`${companyStaff.status} <> 'dispensado'`));
    const n = count?.n ?? 0;
    const cap = maxStaff(cfg.maxStaffByLevel, c.level);
    if (n >= cap)
      throw new DomainError(
        'STAFF_FULL',
        `Sem vagas: o nível ${c.level} permite ${cap} funcionário(s).`,
        409,
      );
    if ((await employedNow(tx)) >= laborPool(cfg.population, cfg.activeSharePct))
      throw new DomainError(
        'NO_LABOR',
        'Não há mão de obra livre na população agora. Tente de novo quando ela crescer.',
        409,
      );
    const wage = cfg.wages[c.activity];
    await ensurePayrollCash(tx, c, wage, cfg.ileBps, today);
    const [row] = await tx
      .insert(companyStaff)
      .values({
        companyId: c.id,
        title: COMPANY_ACTIVITIES[c.activity].jobTitle,
        dailyWageCents: wage,
        hiredDay: today,
      })
      .returning();
    await tx.insert(auditLog).values({
      actorId: userId,
      actorKind: 'user',
      action: 'company.hire',
      entity: 'company',
      entityId: c.id,
      newData: { staffId: row!.id, dailyWageCents: wage },
    });
    return {
      id: row!.id,
      title: row!.title,
      dailyWageCents: row!.dailyWageCents,
      status: 'ativo',
      hiredDay: row!.hiredDay,
    };
  });
}

async function ownStaff(tx: Tx, userId: string, staffId: string) {
  const [r] = await tx.select().from(companyStaff).where(eq(companyStaff.id, staffId));
  if (!r || r.status === 'dispensado')
    throw new DomainError('STAFF_NOT_FOUND', 'Funcionário não encontrado', 404);
  const c = await ownCompany(tx, userId, r.companyId);
  return { staff: r, company: c };
}

/** Dispensa: o dia da saída já não é pago e o funcionário deixa de somar bônus. */
export async function fireStaff(
  db: Db,
  userId: string,
  staffId: string,
  opts: { tz: string; now?: Date },
): Promise<void> {
  const today = gameDate(opts.now ?? new Date(), opts.tz);
  await db.transaction(async (tx) => {
    const { staff, company } = await ownStaff(tx, userId, staffId);
    await lockCompany(tx, company.id);
    await tx
      .update(companyStaff)
      .set({ status: 'dispensado', endedDay: staff.endedDay ?? today })
      .where(eq(companyStaff.id, staff.id));
    await tx.insert(auditLog).values({
      actorId: userId,
      actorKind: 'user',
      action: 'company.fire',
      entity: 'company',
      entityId: company.id,
      oldData: { staffId: staff.id, status: staff.status },
    });
  });
}

/** Reativa quem ficou suspenso por falta de caixa: volta a ser pago a partir de hoje. */
export async function reactivateStaff(
  db: Db,
  userId: string,
  staffId: string,
  opts: { tz: string; now?: Date },
): Promise<void> {
  const cfg = await companyConfig(db);
  const today = gameDate(opts.now ?? new Date(), opts.tz);
  await db.transaction(async (tx) => {
    const { staff, company } = await ownStaff(tx, userId, staffId);
    await lockCompany(tx, company.id);
    if (staff.status !== 'suspenso')
      throw new DomainError('STAFF_NOT_SUSPENDED', 'Este funcionário não está suspenso.', 409);
    await ensurePayrollCash(tx, company, staff.dailyWageCents, cfg.ileBps, today);
    await tx
      .update(companyStaff)
      .set({ status: 'ativo', hiredDay: today, endedDay: null })
      .where(eq(companyStaff.id, staff.id));
  });
}

// ───────────── falência e recuperação (doc 16, F5-2) ─────────────

async function addEvent(
  tx: Tx,
  companyId: string,
  day: string,
  kind: 'recuperacao' | 'recuperada' | 'encerrada',
  detail: string,
) {
  await tx.insert(companyEvents).values({ companyId, day, kind, detail });
}

/**
 * Chamada ao fechar cada dia: empresa com funcionário suspenso por falta de caixa soma um dia de
 * insolvência; passado `grace_days` entra em recuperação; sair da insolvência a recupera; vencido o
 * prazo sem sair, é encerrada. Nada disso gera sanção cívica.
 */
async function advanceSolvency(tx: Tx, companyId: string, day: string, cfg: CompanyConfig) {
  const [c] = await tx.select().from(companies).where(eq(companies.id, companyId));
  if (!c || c.status === 'encerrada') return;
  const [susp] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(companyStaff)
    .where(and(eq(companyStaff.companyId, c.id), eq(companyStaff.status, 'suspenso')));
  const insolvent = (susp?.n ?? 0) > 0;
  const days = insolvent ? c.insolventDays + 1 : 0;
  if (c.status === 'ativa') {
    if (insolvent && days >= cfg.graceDays) {
      const until = (
        await tx.execute<{ d: string }>(sql`select (${day}::date + ${cfg.recoveryDays}::int)::text as d`)
      ).rows[0]!.d;
      await tx
        .update(companies)
        .set({ status: 'recuperacao', insolventDays: days, recoveryUntil: until })
        .where(eq(companies.id, c.id));
      await addEvent(
        tx,
        c.id,
        day,
        'recuperacao',
        `Caixa sem cobrir a folha por ${days} dias seguidos. Prazo de recuperação até ${until}.`,
      );
    } else await tx.update(companies).set({ insolventDays: days }).where(eq(companies.id, c.id));
    return;
  }
  // recuperacao
  if (!insolvent) {
    await tx
      .update(companies)
      .set({ status: 'ativa', insolventDays: 0, recoveryUntil: null })
      .where(eq(companies.id, c.id));
    await addEvent(tx, c.id, day, 'recuperada', 'Folha regularizada: a empresa voltou ao normal.');
  } else if (c.recoveryUntil && day >= c.recoveryUntil) await liquidateCompany(tx, c, day, cfg);
  else await tx.update(companies).set({ insolventDays: days }).where(eq(companies.id, c.id));
}

/** Encerra a empresa: conclui o ciclo, dispensa a equipe, vende o estoque com deságio, devolve o caixa e o lote. */
async function liquidateCompany(tx: Tx, c: typeof companies.$inferSelect, day: string, cfg: CompanyConfig) {
  await lockWorld(tx);
  const now = new Date();
  const runs = await tx
    .select()
    .from(productionRuns)
    .where(and(eq(productionRuns.companyId, c.id), eq(productionRuns.status, 'em_producao')))
    .for('update');
  for (const r of runs) await completeRun(tx, r, now);
  await tx
    .update(companyStaff)
    .set({ status: 'dispensado', endedDay: day })
    .where(and(eq(companyStaff.companyId, c.id), sql`${companyStaff.status} <> 'dispensado'`));

  const treasury = await systemAccountId(tx, 'treasury');
  const stock = await stockOf(tx, c.id);
  let proceeds = 0;
  for (const product of PRODUCT_IDS) {
    const qty = stock[product];
    if (qty <= 0) continue;
    proceeds += Math.floor((cfg.prices[product] * qty * (100 - cfg.liquidationDiscountPct)) / 100);
    await moveStock(tx, {
      companyId: c.id,
      product,
      qty: -qty,
      reason: 'venda',
      key: `liq:${c.id}:${product}`,
      refType: 'company',
      refId: c.id,
    });
  }
  if (proceeds > 0)
    await transfer(tx, {
      from: treasury,
      to: c.accountId,
      amountCents: proceeds,
      reason: 'market_sale',
      description: `Liquidação do estoque: ${c.name}`,
      idempotencyKey: `liq:${c.id}:stock`,
      refType: 'company',
      refId: c.id,
      meta: { discountPct: cfg.liquidationDiscountPct },
    });
  const cash = await balanceOf(tx, c.accountId);
  const owner = await citizenAccountId(tx, c.ownerUserId);
  if (cash > 0 && owner)
    await transfer(tx, {
      from: c.accountId,
      to: owner,
      amountCents: cash,
      reason: 'company_withdrawal',
      description: `Caixa devolvido no encerramento de ${c.name}`,
      idempotencyKey: `liq:${c.id}:cash`,
      refType: 'company',
      refId: c.id,
    });
  // O lote volta ao Estado: fica livre no mapa para outro cidadão. O terreno antigo fica só como histórico.
  await tx.update(plots).set({ worldObjectId: null, status: 'livre' }).where(eq(plots.id, c.plotId));
  await tx.update(companies).set({ status: 'encerrada', recoveryUntil: null }).where(eq(companies.id, c.id));
  await addEvent(
    tx,
    c.id,
    day,
    'encerrada',
    `Prazo de recuperação vencido. Estoque vendido com ${cfg.liquidationDiscountPct}% de deságio (Đ ${(proceeds / 100).toFixed(2).replace('.', ',')}), caixa devolvido ao dono e lote devolvido ao Estado.`,
  );
}

export interface CompanyEventView {
  day: string;
  kind: 'recuperacao' | 'recuperada' | 'encerrada';
  detail: string;
}

async function eventViews(db: Conn, companyId: string): Promise<CompanyEventView[]> {
  const rows = await db
    .select()
    .from(companyEvents)
    .where(eq(companyEvents.companyId, companyId))
    .orderBy(desc(companyEvents.id))
    .limit(10);
  return rows.map((r) => ({ day: r.day, kind: r.kind, detail: r.detail }));
}

// ───────────── tributos (doc 15) ─────────────

export interface StatementView {
  day: string;
  revenueCents: number;
  salesTaxCents: number;
  inputsCents: number;
  salariesCents: number;
  resultCents: number;
  ileBps: number;
  ileDueCents: number;
  ilePaidCents: number;
  /** false enquanto o dia não fecha (valores do ILE são estimativa). */
  closed: boolean;
}

/** Movimento de um dia da empresa, a partir das operações com o Mercado (só inserção). */
export async function dayFigures(db: Conn, companyId: string, day: string): Promise<DayFigures> {
  const [r] = await db
    .select({
      revenue: sql<number>`coalesce(sum(${npcMarketTrades.totalCents}) filter (where ${npcMarketTrades.side} = 'venda'), 0)::bigint`,
      tax: sql<number>`coalesce(sum(${npcMarketTrades.taxCents}), 0)::bigint`,
      inputs: sql<number>`coalesce(sum(${npcMarketTrades.totalCents}) filter (where ${npcMarketTrades.side} = 'compra'), 0)::bigint`,
    })
    .from(npcMarketTrades)
    .where(and(eq(npcMarketTrades.companyId, companyId), eq(npcMarketTrades.day, day)));
  const [m] = await db
    .select({
      revenue: sql<number>`coalesce(sum(${marketTrades.totalCents}) filter (where ${marketTrades.sellerCompanyId} = ${companyId}), 0)::bigint`,
      tax: sql<number>`coalesce(sum(${marketTrades.taxCents}) filter (where ${marketTrades.sellerCompanyId} = ${companyId}), 0)::bigint`,
      inputs: sql<number>`coalesce(sum(${marketTrades.totalCents}) filter (where ${marketTrades.buyerCompanyId} = ${companyId}), 0)::bigint`,
    })
    .from(marketTrades)
    .where(
      and(
        eq(marketTrades.day, day),
        sql`(${marketTrades.sellerCompanyId} = ${companyId} or ${marketTrades.buyerCompanyId} = ${companyId})`,
      ),
    );
  const payroll = await payrollFor(db, companyId, day);
  return {
    revenueCents: Number(r?.revenue ?? 0) + Number(m?.revenue ?? 0),
    salesTaxCents: Number(r?.tax ?? 0) + Number(m?.tax ?? 0),
    inputsCents: Number(r?.inputs ?? 0) + Number(m?.inputs ?? 0),
    salariesCents: payroll.reduce((a, w) => a + w.dailyWageCents, 0),
  };
}

function openDayView(day: string, f: DayFigures, ileBps: number): StatementView {
  const due = dayIle(f, ileBps);
  return { day, ...f, resultCents: dayResult(f), ileBps, ileDueCents: due, ilePaidCents: 0, closed: false };
}

/** Dias com movimento ou folha que ainda não têm demonstrativo (inclui hoje). */
async function openDays(db: Conn, companyId: string, today: string): Promise<string[]> {
  const rows = await db.execute<{ day: string }>(sql`
    select day from (
      select t.day::text as day from npc_market_trades t where t.company_id = ${companyId}
      union
      select t.day::text as day from market_trades t where t.buyer_company_id = ${companyId} or t.seller_company_id = ${companyId}
      union
      select d::date::text as day from company_staff s,
        generate_series(s.hired_day, least(coalesce(s.ended_day - 1, ${today}::date), ${today}::date), interval '1 day') d
      where s.company_id = ${companyId}
    ) x
    where not exists (select 1 from company_statements st where st.company_id = ${companyId} and st.day::text = x.day)
    order by day`);
  return rows.rows.map((r) => r.day);
}

/** ILE estimado de todos os dias ainda não fechados: essa parte do caixa fica reservada. */
export async function taxReserve(
  db: Conn,
  companyId: string,
  ileBps: number,
  today: string,
): Promise<number> {
  let total = 0;
  for (const day of await openDays(db, companyId, today))
    total += dayIle(await dayFigures(db, companyId, day), ileBps);
  return total;
}

/** Caixa comprometido em ordens de compra abertas no Mercado entre jogadores (F5-4). */
export async function committedBuys(db: Conn, companyId: string): Promise<number> {
  const [r] = await db
    .select({
      total: sql<number>`coalesce(sum(${marketOrders.qtyLeft}::bigint * ${marketOrders.limitPriceCents}), 0)::bigint`,
    })
    .from(marketOrders)
    .where(
      and(
        eq(marketOrders.companyId, companyId),
        eq(marketOrders.side, 'compra'),
        eq(marketOrders.status, 'aberta'),
      ),
    );
  return Number(r?.total ?? 0);
}

/** Recusa saída de caixa (retirada, nível) que deixaria o ILE devido sem cobertura. */
async function ensureFreeCash(
  tx: Tx,
  c: { id: string; accountId: string },
  amountCents: number,
  ileBps: number,
  today: string,
) {
  const reserve = (await taxReserve(tx, c.id, ileBps, today)) + (await committedBuys(tx, c.id));
  if (reserve <= 0) return;
  const free = (await balanceOf(tx, c.accountId)) - reserve;
  if (amountCents > free)
    throw new DomainError(
      'TAX_RESERVE',
      `Đ ${(reserve / 100).toFixed(2).replace('.', ',')} do caixa estão reservados (ILE do dia e ordens de compra abertas). Disponível agora: Đ ${(Math.max(0, free) / 100).toFixed(2).replace('.', ',')}.`,
      409,
    );
}

/**
 * Fechamento diário (job `cne.close_days`): para cada empresa e dia passado com movimento e sem
 * demonstrativo, calcula o resultado, cobra o ILE do caixa para o Tesouro e grava o demonstrativo.
 * Idempotente: o índice único (empresa, dia) e a chave do ledger impedem cobrança dupla.
 */
export async function closeCompanyDays(db: Db, opts: { tz: string; now?: Date }): Promise<number> {
  const today = gameDate(opts.now ?? new Date(), opts.tz);
  const cfg = await companyConfig(db);
  const pending = await db.execute<{ company_id: string; day: string }>(sql`
    select company_id, day from (
      select t.company_id, t.day::text as day from npc_market_trades t where t.day < ${today}::date
      union
      select t.buyer_company_id as company_id, t.day::text as day from market_trades t where t.day < ${today}::date
      union
      select t.seller_company_id as company_id, t.day::text as day from market_trades t where t.day < ${today}::date
      union
      select s.company_id, d::date::text as day from company_staff s,
        generate_series(s.hired_day, least(coalesce(s.ended_day - 1, ${today}::date - 1), ${today}::date - 1), interval '1 day') d
      union
      select s.company_id, d::date::text as day from company_staff s,
        generate_series(s.ended_day, ${today}::date - 1, interval '1 day') d
      where s.status = 'suspenso'
    ) x
    where not exists (select 1 from company_statements st where st.company_id = x.company_id and st.day::text = x.day)
    order by day
    limit 500`);
  let closed = 0;
  for (const p of pending.rows) {
    const done = await db.transaction(async (tx) => {
      await lockCompany(tx, p.company_id);
      const [exists] = await tx
        .select({ id: companyStatements.id })
        .from(companyStatements)
        .where(and(eq(companyStatements.companyId, p.company_id), eq(companyStatements.day, p.day)));
      if (exists) return false;
      const [c] = await tx.select().from(companies).where(eq(companies.id, p.company_id));
      if (!c || c.status === 'encerrada') return false;
      const projected = await dayFigures(tx, c.id, p.day);
      // Folha: paga na ordem de contratação enquanto o caixa cobrir; quem não couber fica suspenso.
      let salaries = 0;
      const crew = await payrollFor(tx, c.id, p.day);
      let cash = await balanceOf(tx, c.accountId);
      const paidIds: string[] = [];
      for (const w of crew) {
        if (w.status === 'suspenso') continue;
        if (w.dailyWageCents <= cash) {
          cash -= w.dailyWageCents;
          salaries += w.dailyWageCents;
          paidIds.push(w.id);
        } else {
          await tx
            .update(companyStaff)
            .set({ status: 'suspenso', endedDay: p.day })
            .where(eq(companyStaff.id, w.id));
        }
      }
      if (salaries > 0) {
        await transfer(tx, {
          from: c.accountId,
          to: await systemAccountId(tx, 'treasury'),
          amountCents: salaries,
          reason: 'salary',
          description: `Folha de ${p.day}: ${c.name}`,
          idempotencyKey: `payroll:${c.id}:${p.day}`,
          refType: 'company',
          refId: c.id,
          meta: { day: p.day, staff: paidIds.length },
        });
      }
      const f: DayFigures = { ...projected, salariesCents: salaries };
      const { ileBps } = cfg;
      const due = dayIle(f, ileBps);
      // O caixa nunca fica negativo: se faltar, cobra o que houver (a reserva evita isso na prática).
      const paid = Math.min(due, await balanceOf(tx, c.accountId));
      let entryId: number | null = null;
      if (paid > 0) {
        const t = await transfer(tx, {
          from: c.accountId,
          to: await systemAccountId(tx, 'treasury'),
          amountCents: paid,
          reason: 'tax',
          description: `ILE de ${p.day}: ${c.name}`,
          idempotencyKey: `ile:${c.id}:${p.day}`,
          refType: 'company',
          refId: c.id,
          meta: { tax: 'ILE', bps: ileBps, baseCents: dayResult(f), day: p.day },
        });
        entryId = t.entryId;
      }
      await tx.insert(companyStatements).values({
        companyId: c.id,
        day: p.day,
        ...f,
        resultCents: dayResult(f),
        ileBps,
        ileDueCents: due,
        ilePaidCents: paid,
        ledgerEntryId: entryId,
      });
      await advanceSolvency(tx, c.id, p.day, cfg);
      return true;
    });
    if (done) closed++;
  }
  return closed;
}

export async function companyStatementViews(
  db: Conn,
  companyId: string,
  limit: number,
): Promise<StatementView[]> {
  const rows = await db
    .select()
    .from(companyStatements)
    .where(eq(companyStatements.companyId, companyId))
    .orderBy(desc(companyStatements.day))
    .limit(limit);
  return rows.map((r) => ({
    day: r.day,
    revenueCents: r.revenueCents,
    salesTaxCents: r.salesTaxCents,
    inputsCents: r.inputsCents,
    salariesCents: r.salariesCents,
    resultCents: r.resultCents,
    ileBps: r.ileBps,
    ileDueCents: r.ileDueCents,
    ilePaidCents: r.ilePaidCents,
    closed: true,
  }));
}

// ───────────── leitura ─────────────

export interface CompanyView {
  id: string;
  cne: string;
  cnp: string;
  name: string;
  activity: ActivityId;
  level: number;
  levelName: string;
  nextLevel: CompanyLevel | null;
  balanceCents: number;
  stock: PerProduct;
  recipe: Recipe;
  multiplier: number;
  /** Bônus que um ciclo iniciado agora teria (0 se o dono ainda não esteve ativo hoje). */
  bonusNowPct: number;
  /** Jogou algum mini jogo hoje (vale o bônus de atividade). */
  activeToday: boolean;
  current: RunView | null;
  recent: RunView[];
  objectId: string | null;
  createdAt: string;
  /** Movimento de hoje e o ILE estimado (o demonstrativo fecha amanhã). */
  today: StatementView;
  /** Parte do caixa guardada para o ILE dos dias ainda não fechados. */
  taxReserveCents: number;
  /** Últimos demonstrativos fechados. */
  statements: StatementView[];
  /** Equipe (F5-1): funcionários, vagas, salário de referência e bônus por funcionário ativo. */
  staff: StaffView[];
  staffCap: number;
  staffWageCents: number;
  staffBonusEachPct: number;
  /** Caixa comprometido em ordens de compra abertas. */
  committedCents: number;
  /** `recuperacao`: insolvente; veja `recoveryUntil` e o histórico em `events`. */
  status: 'ativa' | 'recuperacao';
  insolventDays: number;
  recoveryUntil: string | null;
  events: CompanyEventView[];
}

export async function myCompanies(
  db: Db,
  userId: string,
  opts: { tz: string; now?: Date },
): Promise<CompanyView[]> {
  const now = opts.now ?? new Date();
  const cfg = await companyConfig(db);
  const rows = await db
    .select({ c: companies, cnp: plots.cnp, objectId: plots.worldObjectId })
    .from(companies)
    .innerJoin(plots, eq(plots.id, companies.plotId))
    .where(and(eq(companies.ownerUserId, userId), ne(companies.status, 'encerrada')))
    .orderBy(asc(companies.createdAt));
  const today = gameDate(now, opts.tz);
  const active = await activeToday(db, userId, today);
  const perks = await perksOf(db, userId);
  const nextOf = (level: number): CompanyLevel | null => {
    const l = cfg.levels.find((x) => x.level === level + 1);
    return l ? { ...l, costCents: withCut(l.costCents, perks.upgradePct) } : null;
  };
  const out: CompanyView[] = [];
  for (const { c, cnp, objectId } of rows) {
    await completeDueRuns(db, now, c.id);
    const runs = await db
      .select()
      .from(productionRuns)
      .where(eq(productionRuns.companyId, c.id))
      .orderBy(desc(productionRuns.startedAt))
      .limit(6);
    const lvl = cfg.levels.find((l) => l.level === c.level);
    out.push({
      id: c.id,
      cne: c.cne,
      cnp,
      name: c.name,
      activity: c.activity,
      level: c.level,
      levelName: lvl?.name ?? `Nível ${c.level}`,
      nextLevel: nextOf(c.level),
      balanceCents: await balanceOf(db, c.accountId),
      stock: await stockOf(db, c.id),
      // Tempo já com pesquisas e habilidades: é o que o próximo ciclo vai durar.
      recipe: {
        ...cfg.recipes[c.activity],
        seconds: Math.max(
          1,
          Math.floor(
            (cfg.recipes[c.activity].seconds *
              (100 -
                Math.min(
                  90,
                  (await techEffect(db, 'run_time_reduction_pct', c.activity)) + perks.runTimePct,
                ))) /
              100,
          ),
        ),
      },
      activeToday: active,
      multiplier: lvl?.multiplier ?? 1,
      bonusNowPct:
        (active ? cfg.activeBonusPct : 0) +
        staffBonus(await activeStaffCount(db, c.id), cfg.staffBonusPct) +
        (await techEffect(db, 'production_multiplier_pct', c.activity)) +
        perks.runBonusPct,
      current: runs.find((r) => r.status === 'em_producao')
        ? runView(
            runs.find((r) => r.status === 'em_producao')!,
            cfg.maxParcels,
          )
        : null,
      recent: runs.filter((r) => r.status === 'concluida').map((r) => runView(r, cfg.maxParcels)),
      objectId,
      createdAt: c.createdAt.toISOString(),
      today: openDayView(today, await dayFigures(db, c.id, today), cfg.ileBps),
      taxReserveCents: await taxReserve(db, c.id, cfg.ileBps, today),
      statements: await companyStatementViews(db, c.id, 7),
      staff: await staffViews(db, c.id),
      staffCap: maxStaff(cfg.maxStaffByLevel, c.level),
      staffWageCents: cfg.wages[c.activity],
      staffBonusEachPct: cfg.staffBonusPct,
      committedCents: await committedBuys(db, c.id),
      status: c.status as 'ativa' | 'recuperacao',
      insolventDays: c.insolventDays,
      recoveryUntil: c.recoveryUntil,
      events: await eventViews(db, c.id),
    });
  }
  return out;
}

/** Dados públicos de cada empresa no mapa (nome, atividade, nível, se está produzindo). */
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

export async function mapCompanies(db: Db, viewerId: string): Promise<MapCompany[]> {
  const rows = await db
    .select({
      objectId: plots.worldObjectId,
      id: companies.id,
      name: companies.name,
      cne: companies.cne,
      activity: companies.activity,
      level: companies.level,
      owner: companies.ownerUserId,
      status: companies.status,
      producing: sql<boolean>`exists(select 1 from production_runs pr where pr.company_id = ${companies.id} and pr.status = 'em_producao')`,
    })
    .from(companies)
    .innerJoin(plots, eq(plots.id, companies.plotId))
    .where(ne(companies.status, 'encerrada'));
  return rows
    .filter((r) => r.objectId)
    .map((r) => ({
      objectId: r.objectId!,
      companyId: r.id,
      name: r.name,
      cne: r.cne,
      activity: r.activity,
      activityName: COMPANY_ACTIVITIES[r.activity].name,
      level: r.level,
      producing: r.producing,
      recovering: r.status === 'recuperacao',
      mine: r.owner === viewerId,
    }));
}
