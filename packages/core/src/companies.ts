import {
  accounts,
  auditLog,
  companies,
  companyEvents,
  companyStages,
  companyStaff,
  companyStatements,
  companyTaxPeriods,
  marketOrders,
  marketReferences,
  marketTrades,
  npcMarketTrades,
  plots,
  populationDays,
  productionRuns,
  rewardGrants,
  stockEntries,
  outsideSales,
  worldObjects,
  type Db,
} from '@nd/db';
import {
  ACTIVITY_IDS,
  COMPANY_ACTIVITIES,
  buybackPrice,
  buyTotal,
  categoriesSchema,
  companyLevelsSchema,
  companyNameSchema,
  dailyDemand,
  dayIle,
  dayResult,
  eventPrice,
  laborPool,
  marginPayroll,
  newMargin,
  maxStaff,
  npcSupply,
  perCategoryNumbers,
  sellTotal,
  autoRunsOn,
  orderDaysSchema,
  crewEffects,
  nextTraining,
  STAFF_SKILL_NAMES,
  staffLevelName,
  swapCost,
  trainingCostsSchema,
  teamShare,
  staffByLevelSchema,
  taxOn,
  taxPeriodAt,
  taxPeriodOf,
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
  expansionFor,
  expansionsSchema,
  growthOptions,
  inChainOrder,
  makerOf,
  MAKES,
  machineRulesSchema,
  machinesNeeded,
  SPECIALS,
  specialRecipesSchema,
  type MachineRules,
  type SpecialRecipes,
  nextStage,
  previousStage,
  type Expansion,
  type KeepPct,
  type AcceleratorKind,
  type ActivityId,
  type CompanyLevel,
  type PerCategory,
  type PerProduct,
  type ProductCategory,
  type ProductId,
  type Recipe,
  type StaffRules,
  type StaffSkill,
  type TaxPeriod,
} from '@nd/shared';
import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, gte, inArray, isNull, lte, ne, sql } from 'drizzle-orm';
import { useAccelerator } from './accelerators.js';
import { activeEventEffects } from './econ-events.js';
import { DomainError } from './errors.js';
import { assertAllowedText } from './feed.js';
import { perksOf } from './career-skills.js';
import { techEffect } from './research.js';
import { townProductionPct } from './town.js';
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
  /** Receitas especiais e máquinas (doc 53, etapa 8). */
  specials: SpecialRecipes;
  machines: MachineRules;
  /** Ampliações (doc 53, etapa 5): preço e obra, e se há ampliação nova agora. */
  expansions: Expansion[];
  expansionsOpen: boolean;
  activeBonusPct: number;
  population: number;
  activeSharePct: number;
  /** Referência vigente de cada produto (centavos, com fração), já com os eventos econômicos. */
  prices: PerProduct;
  demandPer1000: PerProduct;
  supplyPerDay: PerProduct;
  /** Quanto cada cidadão sempre pode comprar por dia, mesmo sem oferta nacional. */
  citizenQuota: PerProduct;
  supplyDecayPer1000: number;
  supplyFloorPct: number;
  /** Margens do Mercado Nacional por categoria: quanto compra abaixo e quanto vende acima da referência. */
  buyMarginsBps: PerCategory;
  supplyMarginsBps: PerCategory;
  /** IC sobre cada venda (doc 15). */
  icBps: number;
  /** ILE sobre o lucro de cada período fiscal. */
  ileBps: number;
  /** Período fiscal: início do primeiro e duração em dias (doc 40, etapa 2). */
  taxAnchor: string;
  taxPeriodDays: number;
  /** Folha: parte do lucro novo que vai para a equipe completa (%). */
  payrollMarginPct: number;
  graceDays: number;
  recoveryDays: number;
  liquidationDiscountPct: number;
  categories: Record<ProductId, ProductCategory>;
  bandsPct: PerCategory;
  maxOpenOrders: number;
  orderValidDays: number[];
  refWindowTrades: number;
  maxStaffByLevel: number[];
  teamBonusPct: number;
  /** Níveis e habilidades dos funcionários (doc 46). */
  staffRules: StaffRules;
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
export async function latestPopulation(db: Conn, fallback: number): Promise<number> {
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

/**
 * Referência gravada mais recente de cada produto (centavos, com fração). Produto que ainda não teve
 * negociações suficientes entre jogadores fica com o preço inicial da Configuração. O que foi gravado
 * antes de `market.prices_since` pertence à tabela de preços anterior.
 */
export async function baseReferences(
  db: Conn,
  seed: Record<ProductId, number>,
  since: string,
): Promise<PerProduct> {
  const rows = await db
    .selectDistinctOn([marketReferences.product])
    .from(marketReferences)
    .where(gte(marketReferences.createdAt, new Date(since)))
    .orderBy(marketReferences.product, desc(marketReferences.day));
  const out = { ...seed } as PerProduct;
  for (const r of rows) out[r.product as ProductId] = Number(r.priceMilli) / 1000;
  return out;
}

export async function companyConfig(db: Conn): Promise<CompanyConfig> {
  const s = await getSettings(db, [
    'cne.lot_price',
    'cne.max_per_citizen',
    'cne.levels',
    'cne.activities',
    'cne.special_recipes',
    'cne.machines',
    'cne.expansions',
    'cne.expansions_open',
    'cne.active_bonus_pct',
    'pop.size',
    'pop.active_share_pct',
    'market.reference_prices',
    'market.prices_since',
    'market.npc_demand_per_1000',
    'market.npc_supply_per_day',
    'market.citizen_daily_quota',
    'market.npc_margins_bps',
    'market.npc_supply_decay_per_1000',
    'market.npc_supply_floor_pct',
    'tax.ic_bps',
    'tax.ile_bps',
    'bankruptcy.grace_days',
    'bankruptcy.recovery_days',
    'bankruptcy.liquidation_discount_pct',
    'market.product_categories',
    'market.price_bands_pct',
    'tax.period_anchor',
    'tax.period_days',
    'payroll.margin_pct',
    'market.max_open_orders',
    'market.order_valid_days',
    'market.ref_window_trades',
    'cne.max_staff_by_level',
    'cne.team_bonus_pct',
    'cne.staff_level_days',
    'cne.staff_training_costs',
    'cne.skill_production_pct',
    'cne.skill_speed_pct',
    'cne.skill_auto_per_day',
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
  const current = await baseReferences(db, basePrices, s['market.prices_since'] as string);
  const margins = parsed(perCategoryNumbers(10_000), s['market.npc_margins_bps'], 'market.npc_margins_bps');
  // Pesquisa que barateia o insumo: encolhe a margem de venda do Mercado Nacional.
  const supplyCut = 100 - Math.min(100, await techEffect(db, 'market_supply_cost_pct'));
  const prices = Object.fromEntries(
    PRODUCT_IDS.map((p) => [p, eventPrice(current[p], effects[p] ?? 0)]),
  ) as PerProduct;
  return {
    lotPriceCents: s['cne.lot_price'] as number,
    maxPerCitizen: s['cne.max_per_citizen'] as number,
    levels: parsed(companyLevelsSchema, s['cne.levels'], 'cne.levels'),
    recipes: parsed(recipesSchema, s['cne.activities'], 'cne.activities') as Record<ActivityId, Recipe>,
    specials: parsed(specialRecipesSchema, s['cne.special_recipes'], 'cne.special_recipes'),
    machines: parsed(machineRulesSchema, s['cne.machines'], 'cne.machines'),
    expansions: parsed(expansionsSchema, s['cne.expansions'], 'cne.expansions'),
    expansionsOpen: s['cne.expansions_open'] === 1,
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
    citizenQuota: parsed(
      perProductSchema,
      s['market.citizen_daily_quota'],
      'market.citizen_daily_quota',
    ) as PerProduct,
    buyMarginsBps: margins,
    supplyMarginsBps: {
      common: Math.round((margins.common * supplyCut) / 100),
      essential: Math.round((margins.essential * supplyCut) / 100),
      strategic: Math.round((margins.strategic * supplyCut) / 100),
    },
    supplyDecayPer1000: s['market.npc_supply_decay_per_1000'] as number,
    supplyFloorPct: s['market.npc_supply_floor_pct'] as number,
    icBps: s['tax.ic_bps'] as number,
    ileBps: s['tax.ile_bps'] as number,
    taxAnchor: s['tax.period_anchor'] as string,
    taxPeriodDays: s['tax.period_days'] as number,
    payrollMarginPct: s['payroll.margin_pct'] as number,
    graceDays: s['bankruptcy.grace_days'] as number,
    recoveryDays: s['bankruptcy.recovery_days'] as number,
    liquidationDiscountPct: s['bankruptcy.liquidation_discount_pct'] as number,
    categories: parsed(
      categoriesSchema,
      s['market.product_categories'],
      'market.product_categories',
    ) as Record<ProductId, ProductCategory>,
    bandsPct: parsed(perCategoryNumbers(100), s['market.price_bands_pct'], 'market.price_bands_pct'),
    maxOpenOrders: s['market.max_open_orders'] as number,
    orderValidDays: parsed(orderDaysSchema, s['market.order_valid_days'], 'market.order_valid_days'),
    refWindowTrades: s['market.ref_window_trades'] as number,
    maxStaffByLevel: parsed(staffByLevelSchema, s['cne.max_staff_by_level'], 'cne.max_staff_by_level'),
    teamBonusPct: s['cne.team_bonus_pct'] as number,
    staffRules: {
      daysPerLevel: s['cne.staff_level_days'] as number,
      trainingCents: parsed(trainingCostsSchema, s['cne.staff_training_costs'], 'cne.staff_training_costs'),
      productionPct: s['cne.skill_production_pct'] as number,
      speedPct: s['cne.skill_speed_pct'] as number,
      autoPerDay: s['cne.skill_auto_per_day'] as number,
    },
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
    reason: (typeof stockEntries.$inferInsert)['reason'];
    key: string;
    refType?: string;
    refId?: string;
  },
) {
  let left: number | null = null;
  if (input.qty < 0) {
    left = (await stockOf(tx, input.companyId))[input.product] + input.qty;
    if (left < 0)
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
  await moveReserve(tx, input, left);
}

/**
 * O que está guardado para a etapa seguinte (doc 53, etapa 5) acompanha o depósito: a produção entra na
 * parte escolhida pelo dono, a compra entra inteira, o insumo sai dali primeiro, e a venda nunca deixa
 * guardado mais do que há. Só vale para o produto que a própria empresa faz.
 */
async function moveReserve(
  tx: Tx,
  m: { companyId: string; product: ProductId; qty: number; reason: string },
  left: number | null,
) {
  const maker = makerOf(m.product);
  if (!maker) return;
  const { keepPct, reservedQty } = companyStages;
  const value =
    left !== null
      ? sql`greatest(0, least(${reservedQty} + ${m.reason === 'insumo' ? m.qty : 0}::int, ${left}::int))`
      : m.reason === 'compra'
        ? sql`${reservedQty} + ${m.qty}::int`
        : m.reason === 'producao'
          ? sql`${reservedQty} + ${m.qty}::int * ${keepPct} / 100`
          : // Anúncio cancelado: o que volta era da venda, a não ser que tudo fique guardado.
            sql`${reservedQty} + case when ${keepPct} = 100 then ${m.qty}::int else 0 end`;
  await tx
    .update(companyStages)
    .set({ reservedQty: value })
    .where(and(eq(companyStages.companyId, m.companyId), eq(companyStages.activity, maker)));
}

// ───────────── ordens do Mercado: travas e fechamento ─────────────

/** Trava do livro de um produto. Sempre ANTES da trava da empresa; vários produtos, na ordem de `PRODUCT_IDS`. */
export async function lockProduct(tx: Tx, product: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'market:' + product}))`);
}

/** Fecha uma ordem aberta e devolve ao estoque o que ela guardava. Quem chama já tem as travas. */
export async function closeOrder(
  tx: Tx,
  o: typeof marketOrders.$inferSelect,
  status: 'cancelada' | 'expirada' = 'cancelada',
) {
  if (o.side === 'venda' && o.qtyLeft > 0)
    await moveStock(tx, {
      companyId: o.companyId,
      product: o.product as ProductId,
      qty: o.qtyLeft,
      reason: 'reserva',
      key: `order:${o.id}:release`,
      refType: 'market_order',
      refId: o.id,
    });
  const [fresh] = await tx.update(marketOrders).set({ status }).where(eq(marketOrders.id, o.id)).returning();
  return fresh!;
}

/** Cancela todas as ordens abertas de uma empresa. Quem chama já tem a trava de todos os produtos e a da empresa. */
async function closeCompanyOrders(tx: Tx, companyId: string) {
  const open = await tx
    .select()
    .from(marketOrders)
    .where(and(eq(marketOrders.companyId, companyId), eq(marketOrders.status, 'aberta')))
    .for('update');
  for (const o of open) await closeOrder(tx, o);
}

// ───────────── abrir ─────────────

export interface OpenCompanyInput {
  name: string;
  activity: ActivityId;
  /** Lote livre escolhido no mapa; sem ele, o mais perto do centro. */
  objectId?: string | null;
}

/** Abre a empresa: compra o lote (Tesouro), põe o capital do nível I na conta da empresa e gera o CNE. */
/** O nome aparece para todos no mapa: passa pelo mesmo filtro de termos do Feed. */
async function checkCompanyName(db: Db, raw: string): Promise<string> {
  const name = companyNameSchema.safeParse(raw);
  if (!name.success) throw new DomainError('BAD_NAME', name.error.issues[0]!.message, 400);
  await assertAllowedText(db, name.data);
  return name.data;
}

/** Troca o nome da empresa e o da conta dela. O extrato antigo guarda o nome da época. */
export async function renameCompany(
  db: Db,
  userId: string,
  companyId: string,
  raw: string,
): Promise<{ name: string }> {
  const name = await checkCompanyName(db, raw);
  return db.transaction(async (tx) => {
    await lockCompany(tx, companyId);
    const c = await ownCompany(tx, userId, companyId);
    if (c.name === name) return { name };
    await tx.update(companies).set({ name }).where(eq(companies.id, c.id));
    await tx
      .update(accounts)
      .set({ name: `${name} (${c.cne})` })
      .where(eq(accounts.id, c.accountId));
    await tx.insert(auditLog).values({
      actorId: userId,
      actorKind: 'user',
      action: 'company.renamed',
      entity: 'company',
      entityId: c.id,
      oldData: { name: c.name },
      newData: { name },
    });
    return { name };
  });
}

export async function openCompany(
  db: Db,
  userId: string,
  input: OpenCompanyInput,
): Promise<{ id: string; cne: string }> {
  const name = await checkCompanyName(db, input.name);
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
      name: `${name} (${cne})`,
      ownerUserId: userId,
    });
    const [co] = await tx
      .insert(companies)
      .values({
        cne,
        ownerUserId: userId,
        name: name,
        activity: input.activity,
        accountId,
        plotId: plot!.id,
      })
      .returning({ id: companies.id });
    const born = new Date();
    await tx.insert(companyStages).values({
      companyId: co!.id,
      activity: input.activity,
      status: 'pronta',
      startedAt: born,
      readyAt: born,
      completedAt: born,
    });

    // Sem saldo para o lote ou o capital, `transfer` lança INSUFFICIENT_FUNDS e nada é criado.
    if (lotPrice > 0)
      await transfer(tx, {
        from: citizen,
        to: await systemAccountId(tx, 'treasury'),
        amountCents: lotPrice,
        reason: 'lot_purchase',
        description: `Lote para a empresa ${name} (${cnp})`,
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
        description: `Capital inicial: ${name} (${cne})`,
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
      newData: { cne, cnp, name: name, activity: input.activity, objectId: lot.id, x: lot.x, y: lot.y },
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
  /** Etapa que produz. */
  activity: ActivityId;
  status: 'em_producao' | 'concluida';
  inputProduct: ProductId | null;
  inputQty: number;
  outputProduct: ProductId;
  outputQty: number;
  bonusPct: number;
  /** Começou sozinho, pela equipe. */
  auto: boolean;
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
    activity: r.activity,
    status: r.status,
    inputProduct: r.inputProduct as ProductId | null,
    inputQty: r.inputQty,
    outputProduct: r.outputProduct as ProductId,
    outputQty: r.outputQty,
    bonusPct: r.bonusPct,
    auto: r.auto,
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

/**
 * Conclui os ciclos vencidos (job do worker a cada minuto; as telas também chamam). Um ciclo por transação:
 * cada um mexe no guardado da sua empresa, e segurar várias de uma vez poderia travar com uma venda.
 */
export async function completeDueRuns(db: Db, now = new Date(), companyId?: string): Promise<number> {
  const due = and(
    eq(productionRuns.status, 'em_producao'),
    lte(productionRuns.finishAt, now),
    companyId ? eq(productionRuns.companyId, companyId) : undefined,
  );
  let done = 0;
  for (const { id } of await db.select({ id: productionRuns.id }).from(productionRuns).where(due))
    await db.transaction(async (tx) => {
      const [r] = await tx
        .select()
        .from(productionRuns)
        .where(and(eq(productionRuns.id, id), due))
        .for('update', { skipLocked: true });
      if (!r) return;
      await completeRun(tx, r, now);
      done++;
    });
  return done;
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

const multiplierOf = (cfg: CompanyConfig, level: number) =>
  cfg.levels.find((l) => l.level === level)?.multiplier ?? 1;

/** Receita que a etapa segue agora: a comum ou a especial escolhida pelo dono (doc 53, etapa 8). */
export const recipeOf = (
  cfg: Pick<CompanyConfig, 'recipes' | 'specials'>,
  s: { activity: ActivityId; special: boolean },
): Recipe => (s.special && cfg.specials[s.activity]) || cfg.recipes[s.activity];

/** Uma etapa com o que decide o próximo ciclo dela. */
type Runner = Pick<typeof companies.$inferSelect, 'id' | 'level' | 'machinesUntil'> & {
  activity: ActivityId;
  special: boolean;
};

/** O que um ciclo iniciado agora gastaria, renderia e demoraria. A tela e o servidor usam a mesma conta. */
async function runPlan(
  db: Conn,
  cfg: CompanyConfig,
  c: Runner,
  active: boolean,
  now: Date,
  today: string,
  perks: Awaited<ReturnType<typeof perksOf>>,
) {
  const recipe = recipeOf(cfg, c);
  const mult = multiplierOf(cfg, c.level);
  // Tecnologias desbloqueadas (doc 20): o ciclo guarda o efeito vigente no início.
  const crew = crewEffects(
    await activeCrew(db, c.id),
    maxStaff(cfg.maxStaffByLevel, c.level),
    cfg.teamBonusPct,
    cfg.staffRules,
  );
  const timeCut = Math.min(
    90,
    (await techEffect(db, 'run_time_reduction_pct', c.activity)) +
      perks.runTimePct +
      crew.speedPct +
      (c.machinesUntil && c.machinesUntil > now ? cfg.machines.speedPct : 0),
  );
  const team = crew.productionPct;
  // Atributos do bairro (doc 53): soma ou tira, e fica gravado no ciclo.
  const townPct = await townProductionPct(db, today);
  /** As partes do bônus, para a tela mostrar o que está somando. */
  const parts = {
    active: active ? cfg.activeBonusPct : 0,
    team,
    research: await techEffect(db, 'production_multiplier_pct', c.activity),
    skills: perks.runBonusPct,
    town: townPct,
  };
  const bonus = Object.values(parts).reduce((a, n) => a + n, 0);
  return {
    seconds: Math.max(1, Math.floor((recipe.seconds * (100 - timeCut)) / 100)),
    bonusPct: Math.round(bonus),
    bonusParts: parts,
    townPct,
    autoPicks: crew.autoPicks,
    inputQty: recipe.input ? runInput(recipe.input.qty, mult, team) : 0,
    outputQty: runOutput(recipe.output.qty, mult, bonus),
  };
}

const openRun = async (db: Conn, companyId: string, activity: ActivityId) =>
  (
    await db
      .select({ id: productionRuns.id })
      .from(productionRuns)
      .where(
        and(
          eq(productionRuns.companyId, companyId),
          eq(productionRuns.activity, activity),
          eq(productionRuns.status, 'em_producao'),
        ),
      )
  )[0];

type StageRow = typeof companyStages.$inferSelect;

/** Etapas da empresa, na ordem da cadeia. */
export async function stagesOf(db: Conn, companyId: string): Promise<StageRow[]> {
  return inChainOrder(await db.select().from(companyStages).where(eq(companyStages.companyId, companyId)));
}
const readyOf = (stages: readonly StageRow[], activity: ActivityId | null) =>
  stages.find((s) => s.activity === activity && s.status === 'pronta');

const stageIs = (companyId: string, activity: ActivityId) =>
  and(eq(companyStages.companyId, companyId), eq(companyStages.activity, activity));

/** Grava o ciclo planejado e gasta o insumo. Quem chama já tem a trava da empresa. */
async function beginRun(
  tx: Tx,
  cfg: CompanyConfig,
  c: Runner,
  plan: Awaited<ReturnType<typeof runPlan>>,
  now: Date,
  auto: boolean,
): Promise<RunRow> {
  const recipe = recipeOf(cfg, c);
  const [row] = await tx
    .insert(productionRuns)
    .values({
      companyId: c.id,
      activity: c.activity,
      inputProduct: recipe.input?.product ?? null,
      inputQty: plan.inputQty,
      outputProduct: recipe.output.product,
      outputQty: plan.outputQty,
      bonusPct: plan.bonusPct,
      baseSeconds: plan.seconds,
      auto,
      startedAt: now,
      finishAt: new Date(now.getTime() + plan.seconds * 1000),
    })
    .returning();
  if (recipe.input)
    await moveStock(tx, {
      companyId: c.id,
      product: recipe.input.product,
      qty: -plan.inputQty,
      reason: 'insumo',
      key: `run:${row!.id}:input`,
      refType: 'production_run',
      refId: row!.id,
    });
  await tx.update(companyStages).set({ autoWaitingSince: null }).where(stageIs(c.id, c.activity));
  return row!;
}

/** Inicia um ciclo de uma etapa (sem dizer qual, a da abertura): gasta o insumo agora e marca o fim em tempo real. */
export async function startRun(
  db: Db,
  userId: string,
  companyId: string,
  opts: { tz: string; now?: Date; activity?: ActivityId },
): Promise<RunView> {
  const now = opts.now ?? new Date();
  const cfg = await companyConfig(db);
  return db.transaction(async (tx) => {
    const own = await ownCompany(tx, userId, companyId);
    await lockCompany(tx, own.id);
    const stage = readyOf(await stagesOf(tx, own.id), opts.activity ?? own.activity);
    if (!stage) throw new DomainError('STAGE_NOT_READY', 'A empresa ainda não tem esta etapa pronta.', 409);
    const c = { ...own, activity: stage.activity, special: stage.special };
    if (await openRun(tx, c.id, c.activity))
      throw new DomainError('RUN_IN_PROGRESS', 'Já há um ciclo de produção em andamento.', 409);
    const today = gameDate(now, opts.tz);
    const active = await activeToday(tx, userId, today);
    const plan = await runPlan(tx, cfg, c, active, now, today, await perksOf(tx, userId));
    return runView(await beginRun(tx, cfg, c, plan, now, false), cfg.maxParcels);
  });
}

/** Ciclos de uma etapa que já começaram sozinhos num dia de jogo. */
async function autoRunsStarted(
  db: Conn,
  companyId: string,
  activity: ActivityId,
  day: string,
  tz: string,
): Promise<number> {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(productionRuns)
    .where(
      and(
        eq(productionRuns.companyId, companyId),
        eq(productionRuns.activity, activity),
        eq(productionRuns.auto, true),
        sql`(${productionRuns.startedAt} at time zone ${tz})::date = ${day}::date`,
      ),
    );
  return r?.n ?? 0;
}

/**
 * Habilidade Automático (doc 46): etapa parada, com cota do dia e insumo no depósito, começa o ciclo
 * sozinha. Nunca compra nada: sem insumo, marca a espera, e o aviso sai uma vez por espera. A etapa que
 * recebe de outra da mesma empresa usa só o que está guardado para ela e espera calada: o material vem
 * da própria produção. Roda no worker a cada minuto, depois de concluir os ciclos vencidos.
 */
export async function startAutoRuns(db: Db, opts: { tz: string; now?: Date }): Promise<number> {
  const now = opts.now ?? new Date();
  const today = gameDate(now, opts.tz);
  const idle = await db.execute<{ id: string; activity: ActivityId }>(sql`
    select c.id, g.activity from companies c join company_stages g on g.company_id = c.id
    where c.status <> 'encerrada' and g.status = 'pronta'
      and exists (select 1 from company_staff s
        where s.company_id = c.id and s.status = 'ativo' and s.skills @> '["automatico"]'::jsonb)
      and not exists (select 1 from production_runs r
        where r.company_id = c.id and r.activity = g.activity and r.status = 'em_producao')`);
  if (!idle.rows.length) return 0;
  const cfg = await companyConfig(db);
  let started = 0;
  for (const { id, activity } of idle.rows)
    // Uma empresa com problema não pode parar as outras.
    try {
      const done = await db.transaction(async (tx) => {
        await lockCompany(tx, id);
        const [own] = await tx.select().from(companies).where(eq(companies.id, id));
        if (!own || own.status === 'encerrada' || (await openRun(tx, id, activity))) return false;
        const stages = await stagesOf(tx, id);
        const stage = readyOf(stages, activity);
        if (!stage) return false;
        const c = { ...own, activity, special: stage.special };
        const active = await activeToday(tx, c.ownerUserId, today);
        const plan = await runPlan(tx, cfg, c, active, now, today, await perksOf(tx, c.ownerUserId));
        const slots = maxStaff(cfg.maxStaffByLevel, c.level);
        const quota = autoRunsOn(today, plan.autoPicks, slots, cfg.staffRules.autoPerDay);
        if ((await autoRunsStarted(tx, id, activity, today, opts.tz)) >= quota) return false;
        const input = recipeOf(cfg, stage).input;
        const feeder = readyOf(stages, previousStage(activity));
        if (input && feeder && feeder.reservedQty < plan.inputQty) return false;
        if (input && (await stockOf(tx, id))[input.product] < plan.inputQty) {
          if (!feeder && !stage.autoWaitingSince)
            await tx.update(companyStages).set({ autoWaitingSince: now }).where(stageIs(id, activity));
          return false;
        }
        await beginRun(tx, cfg, c, plan, now, true);
        return true;
      });
      if (done) started++;
    } catch (e) {
      console.error(`[empresas] ciclo automático de ${id}:`, e);
    }
  return started;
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
    await ensureFreeCash(tx, c, next.costCents, cfg, gameDate(opts.now ?? new Date(), opts.tz));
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

// ───────────── ampliar pela cadeia (doc 53, etapa 5) ─────────────

/** Começa a obra de uma etapa vizinha: o preço sai do caixa livre para o Tesouro. Uma obra por vez. */
export async function expandCompany(
  db: Db,
  userId: string,
  companyId: string,
  activity: ActivityId,
  opts: { tz: string; now?: Date },
): Promise<{ readyAt: string }> {
  const now = opts.now ?? new Date();
  const cfg = await companyConfig(db);
  return db.transaction(async (tx) => {
    const c = await ownCompany(tx, userId, companyId);
    await lockCompany(tx, c.id);
    notInRecovery(c);
    const stages = await stagesOf(tx, c.id);
    if (stages.some((s) => s.activity === activity))
      throw new DomainError('STAGE_EXISTS', 'A empresa já tem esta etapa.', 409);
    if (!cfg.expansionsOpen)
      throw new DomainError('EXPANSIONS_CLOSED', 'As ampliações estão fechadas agora.', 409);
    if (stages.some((s) => s.status === 'em_obra'))
      throw new DomainError('STAGE_IN_WORK', 'Espere a obra em andamento terminar.', 409);
    if (!growthOptions(stages.map((s) => s.activity)).includes(activity))
      throw new DomainError('BAD_STAGE', 'Esta etapa não faz parte da cadeia da empresa.', 400);
    const next = expansionFor(cfg.expansions, stages.length);
    const name = COMPANY_ACTIVITIES[activity].name;
    await ensureFreeCash(tx, c, next.costCents, cfg, gameDate(now, opts.tz));
    if (next.costCents > 0)
      await transfer(tx, {
        from: c.accountId,
        to: await systemAccountId(tx, 'treasury'),
        amountCents: next.costCents,
        reason: 'company_expansion',
        description: `${c.name}: obra de ${name.toLowerCase()}`,
        idempotencyKey: `cne:expand:${c.id}:${activity}`,
        refType: 'company',
        refId: c.id,
      });
    const readyAt = new Date(now.getTime() + next.seconds * 1000);
    await tx.insert(companyStages).values({
      companyId: c.id,
      activity,
      status: 'em_obra',
      costCents: next.costCents,
      startedAt: now,
      readyAt,
    });
    await tx.insert(auditLog).values({
      actorId: userId,
      actorKind: 'user',
      action: 'company.expanded',
      entity: 'company',
      entityId: c.id,
      oldData: { stages: stages.map((s) => s.activity) },
      newData: { activity, costCents: next.costCents, seconds: next.seconds },
    });
    return { readyAt: readyAt.toISOString() };
  });
}

/** Conclui as ampliações vencidas (worker, a cada minuto; as telas também chamam). */
export async function completeStages(
  db: Db,
  opts: { tz: string; now?: Date },
  companyId?: string,
): Promise<number> {
  const now = opts.now ?? new Date();
  const due = and(
    eq(companyStages.status, 'em_obra'),
    lte(companyStages.readyAt, now),
    companyId ? eq(companyStages.companyId, companyId) : undefined,
  );
  const list = await db
    .select({ id: companyStages.id, companyId: companyStages.companyId })
    .from(companyStages)
    .innerJoin(companies, eq(companies.id, companyStages.companyId))
    .where(and(due, ne(companies.status, 'encerrada')));
  if (!list.length) return 0;
  const cfg = await companyConfig(db);
  let done = 0;
  for (const d of list)
    await db.transaction(async (tx) => {
      await lockCompany(tx, d.companyId);
      const [s] = await tx
        .update(companyStages)
        .set({ status: 'pronta', completedAt: now })
        .where(and(eq(companyStages.id, d.id), eq(companyStages.status, 'em_obra')))
        .returning();
      if (!s) return;
      // O que já está no depósito passa a contar como guardado para a etapa que o usa.
      const stock = await stockOf(tx, s.companyId);
      for (const a of [previousStage(s.activity), s.activity])
        if (a)
          await tx
            .update(companyStages)
            .set({ reservedQty: sql`${stock[MAKES[a]]}::int * ${companyStages.keepPct} / 100` })
            .where(stageIs(s.companyId, a));
      // Quem esperava comprar o insumo agora recebe da própria empresa.
      await tx
        .update(companyStages)
        .set({ autoWaitingSince: null })
        .where(eq(companyStages.companyId, s.companyId));
      // A equipe passa a cuidar também da etapa nova: o teto do salário dela sobe junto.
      await tx
        .update(companyStaff)
        .set({ dailyWageCents: sql`${companyStaff.dailyWageCents} + ${cfg.wages[s.activity]}::int` })
        .where(and(eq(companyStaff.companyId, s.companyId), ne(companyStaff.status, 'dispensado')));
      await addEvent(
        tx,
        s.companyId,
        gameDate(now, opts.tz),
        'ampliada',
        `${COMPANY_ACTIVITIES[s.activity].name} pronta para produzir.`,
      );
      done++;
    });
  return done;
}

/** Escolhe quanto do que a etapa faz fica guardado para a seguinte. Vale já para o que está no depósito. */
export async function setStageKeep(
  db: Db,
  userId: string,
  companyId: string,
  activity: ActivityId,
  keepPct: KeepPct,
): Promise<void> {
  await db.transaction(async (tx) => {
    const c = await ownCompany(tx, userId, companyId);
    await lockCompany(tx, c.id);
    const stages = await stagesOf(tx, c.id);
    if (!readyOf(stages, activity) || !readyOf(stages, nextStage(activity)))
      throw new DomainError('STAGE_NOT_READY', 'Esta escolha precisa da etapa seguinte pronta.', 409);
    const stock = (await stockOf(tx, c.id))[MAKES[activity]];
    await tx
      .update(companyStages)
      .set({ keepPct, reservedQty: Math.floor((stock * keepPct) / 100) })
      .where(stageIs(c.id, activity));
  });
}

/** Escolhe entre a receita comum e a especial de uma etapa. Vale a partir do próximo ciclo. */
export async function setStageRecipe(
  db: Db,
  userId: string,
  companyId: string,
  activity: ActivityId,
  special: boolean,
): Promise<void> {
  await db.transaction(async (tx) => {
    const c = await ownCompany(tx, userId, companyId);
    await lockCompany(tx, c.id);
    if (!SPECIALS[activity]) throw new DomainError('NO_SPECIAL', 'Esta etapa só tem uma receita.', 400);
    if (!readyOf(await stagesOf(tx, c.id), activity))
      throw new DomainError('STAGE_NOT_READY', 'A empresa ainda não tem esta etapa pronta.', 409);
    await tx.update(companyStages).set({ special }).where(stageIs(c.id, activity));
  });
}

/** Instala máquinas do depósito: todos os ciclos novos da empresa ficam mais curtos por alguns dias. */
export async function installMachines(
  db: Db,
  userId: string,
  companyId: string,
  now = new Date(),
): Promise<{ qty: number; until: string }> {
  const cfg = await companyConfig(db);
  return db.transaction(async (tx) => {
    const own = await ownCompany(tx, userId, companyId);
    await lockCompany(tx, own.id);
    const [c] = await tx.select().from(companies).where(eq(companies.id, own.id));
    if (c!.machinesUntil && c!.machinesUntil > now)
      throw new DomainError('MACHINES_ON', 'As máquinas desta empresa ainda estão funcionando.', 409);
    const stages = (await stagesOf(tx, own.id)).filter((s) => s.status === 'pronta').length;
    const qty = machinesNeeded(cfg.machines, multiplierOf(cfg, c!.level), stages);
    const until = new Date(now.getTime() + cfg.machines.days * 86_400_000);
    await moveStock(tx, {
      companyId: own.id,
      product: 'maquinas',
      qty: -qty,
      reason: 'maquina',
      key: `machines:${own.id}:${now.getTime()}`,
      refType: 'company',
      refId: own.id,
    });
    await tx.update(companies).set({ machinesUntil: until }).where(eq(companies.id, own.id));
    return { qty, until: until.toISOString() };
  });
}

/** Salário de referência de quem trabalha em todas as etapas prontas. */
const crewWage = (cfg: CompanyConfig, stages: readonly StageRow[]) =>
  stages.filter((s) => s.status === 'pronta').reduce((n, s) => n + cfg.wages[s.activity], 0);

// ───────────── Mercado Nacional ─────────────

export interface MarketProductView {
  product: ProductId;
  priceCents: number;
  /** A que preço o Mercado Nacional vende. `priceCents` é a que preço ele compra. */
  supplyPriceCents: number;
  /** Referência vigente entre jogadores. */
  referenceCents: number;
  demand: number;
  demandLeft: number;
  supply: number;
  /** Oferta base, antes do recuo causado pela produção dos jogadores. */
  supplyBase: number;
  /** O que ainda dá para comprar hoje. Com o cidadão informado, nunca menos que a cota dele. */
  supplyLeft: number;
  /** Recursos do dia: a cota do cidadão e o que falta dela. */
  quota: number;
  quotaLeft: number;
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

/** Quanto um cidadão já comprou do Mercado Nacional hoje, somando todas as empresas dele. */
async function boughtByCitizen(db: Conn, day: string, product: ProductId, userId: string): Promise<number> {
  const [r] = await db
    .select({ q: sql<number>`coalesce(sum(${npcMarketTrades.qty}), 0)::int` })
    .from(npcMarketTrades)
    .innerJoin(companies, eq(companies.id, npcMarketTrades.companyId))
    .where(
      and(
        eq(npcMarketTrades.day, day),
        eq(npcMarketTrades.product, product),
        eq(npcMarketTrades.side, 'compra'),
        eq(companies.ownerUserId, userId),
      ),
    );
  return r?.q ?? 0;
}

/** Preços e quanto o Mercado Nacional ainda compra e vende hoje, por produto. */
export async function marketToday(
  db: Conn,
  opts: { tz: string; now?: Date; userId?: string },
): Promise<MarketProductView[]> {
  const cfg = await companyConfig(db);
  const day = gameDate(opts.now ?? new Date(), opts.tz);
  const supplyToday = await npcSupplyToday(db, cfg, day, opts.tz);
  return Promise.all(
    PRODUCT_IDS.map(async (p) => {
      const demand = dailyDemand(cfg.population, cfg.demandPer1000[p]);
      const supply = supplyToday[p];
      const quota = cfg.citizenQuota[p];
      const quotaLeft = opts.userId
        ? Math.max(0, quota - (await boughtByCitizen(db, day, p, opts.userId)))
        : 0;
      return {
        product: p,
        referenceCents: cfg.prices[p],
        priceCents: buybackPrice(cfg.prices[p], cfg.buyMarginsBps[cfg.categories[p]]),
        supplyPriceCents: supplyPrice(cfg.prices[p], cfg.supplyMarginsBps[cfg.categories[p]]),
        demand,
        demandLeft: Math.max(0, demand - (await tradedToday(db, day, p, 'venda'))),
        supply,
        supplyBase: cfg.supplyPerDay[p],
        supplyLeft: Math.max(quotaLeft, supply - (await tradedToday(db, day, p, 'compra'))),
        quota,
        quotaLeft,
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
 * sob trava própria. O fundo do Mercado Nacional paga as vendas e recebe as compras: nenhum Đ nasce
 * aqui, e sem saldo no fundo o Mercado para de comprar até ser reabastecido.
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
    // Recursos do dia: a cota do cidadão vale mesmo sem oferta nacional. A trava acima é por produto,
    // então compras ao mesmo tempo em duas empresas da mesma pessoa não passam da cota.
    const own = sell
      ? 0
      : cfg.citizenQuota[input.product] - (await boughtByCitizen(tx, day, input.product, userId));
    const left = Math.max(0, own, cap - (await tradedToday(tx, day, input.product, input.side)));
    if (left <= 0)
      throw new DomainError(
        sell ? 'MARKET_NO_DEMAND' : 'MARKET_NO_SUPPLY',
        sell
          ? 'O Mercado Nacional já comprou tudo o que precisava deste produto hoje.'
          : 'Você já comprou a sua cota deste produto hoje. Amanhã tem mais.',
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
    const category = cfg.categories[input.product];
    const reference = cfg.prices[input.product];
    const unit = sell
      ? buybackPrice(reference, cfg.buyMarginsBps[category])
      : supplyPrice(reference, cfg.supplyMarginsBps[category]);
    // Desconto do economista: sobre o total, e nunca abaixo da referência do produto.
    const full = buyTotal(unit, input.qty);
    const total = sell
      ? sellTotal(unit, input.qty)
      : Math.min(
          full,
          Math.max(buyTotal(reference, input.qty), withCut(full, (await perksOf(tx, userId)).supplyPct)),
        );
    // O dinheiro prometido nas ordens de compra a outros jogadores não paga o Mercado Nacional.
    if (!sell) {
      const committed = await committedBuys(tx, c.id);
      const free = (await balanceOf(tx, c.accountId)) - committed;
      if (committed > 0 && total > free)
        throw new DomainError(
          'CASH_RESERVED',
          `Đ ${(committed / 100).toFixed(2).replace('.', ',')} do caixa estão reservados nas suas ofertas de compra. Livre agora: Đ ${(Math.max(0, free) / 100).toFixed(2).replace('.', ',')}. Cancele uma oferta para usar o restante.`,
          409,
        );
    }
    const fund = await systemAccountId(tx, 'npc_fund');
    if (sell && total > (await balanceOf(tx, fund)))
      throw new DomainError(
        'MARKET_NO_FUNDS',
        'O fundo do Mercado Nacional não cobre esta compra agora. Venda uma parte menor ou anuncie no Mercado entre jogadores.',
        409,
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
    const t = await transfer(tx, {
      from: sell ? fund : c.accountId,
      to: sell ? c.accountId : fund,
      amountCents: total,
      reason: sell ? 'market_sale' : 'market_purchase',
      description: `${sell ? 'Venda ao' : 'Compra do'} Mercado Nacional: ${label}`,
      idempotencyKey: `npc:${key}`,
      refType: 'company',
      refId: c.id,
    });
    // IC: retido na venda e recolhido ao Tesouro.
    const tax = sell ? taxOn(total, cfg.icBps) : 0;
    if (tax > 0)
      await transfer(tx, {
        from: c.accountId,
        to: await systemAccountId(tx, 'treasury'),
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
      unitPriceCents: Math.round(unit),
      unitPriceMilli: Math.round(unit * 1000),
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
        await companyConfig(tx),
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
  /** Aprendiz, Oficial, Especialista ou Mestre: um nível por habilidade (doc 46). */
  levelName: string;
  skills: StaffSkill[];
  workedDays: number;
  /** Próximo treino; null para o Mestre. */
  training: ReturnType<typeof nextTraining>;
  swapCents: number;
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

/** Habilidades de cada funcionário ativo (lista vazia para o Aprendiz). */
async function activeCrew(db: Conn, companyId: string): Promise<StaffSkill[][]> {
  const rows = await db
    .select({ skills: companyStaff.skills })
    .from(companyStaff)
    .where(and(eq(companyStaff.companyId, companyId), eq(companyStaff.status, 'ativo')));
  return rows.map((r) => r.skills);
}

/** Dias de jogo em que a empresa terminou ao menos um ciclo, em ordem. */
async function workDays(db: Conn, companyId: string, tz: string): Promise<string[]> {
  const r = await db.execute<{ day: string }>(sql`
    select distinct (completed_at at time zone ${tz})::date::text as day from production_runs
    where company_id = ${companyId} and status = 'concluida' order by day`);
  return r.rows.map((x) => x.day);
}
const workedSince = (days: string[], hiredDay: string) => days.filter((d) => d >= hiredDay).length;

function staffView(r: StaffRow, days: string[], rules: StaffRules): StaffView {
  const worked = workedSince(days, r.hiredDay);
  return {
    id: r.id,
    title: r.title,
    dailyWageCents: r.dailyWageCents,
    status: r.status as 'ativo' | 'suspenso',
    hiredDay: r.hiredDay,
    levelName: staffLevelName(r.skills.length),
    skills: r.skills,
    workedDays: worked,
    training: nextTraining(r.skills.length, worked, rules),
    swapCents: swapCost(r.skills.length, rules),
  };
}

async function staffViews(db: Conn, companyId: string, tz: string, rules: StaffRules): Promise<StaffView[]> {
  const rows = await db
    .select()
    .from(companyStaff)
    .where(and(eq(companyStaff.companyId, companyId), sql`${companyStaff.status} <> 'dispensado'`))
    .orderBy(asc(companyStaff.createdAt));
  const days = rows.length ? await workDays(db, companyId, tz) : [];
  return rows.map((r) => staffView(r, days, rules));
}

/**
 * Contrata um funcionário da população virtual. O salário é a referência da atividade e o teto do dia:
 * a folha sai só do lucro novo (`marginPayroll`), então não é preciso ter caixa para contratar.
 */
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
    const wage = crewWage(cfg, await stagesOf(tx, c.id));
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
    return staffView(row!, await workDays(tx, c.id, opts.tz), cfg.staffRules);
  });
}

/** O que as empresas da pessoa pedem agora: insumo para o Automático e funcionários prontos para treinar. */
export async function companyTodo(db: Conn, userId: string, tz: string) {
  const { staffRules } = await companyConfig(db);
  const rows = await db
    .select()
    .from(companies)
    .where(and(eq(companies.ownerUserId, userId), eq(companies.status, 'ativa')));
  const out: { id: string; name: string; waiting: boolean; ready: number }[] = [];
  for (const c of rows) {
    const crew = (await staffViews(db, c.id, tz, staffRules)).filter((w) => w.status === 'ativo');
    const ready = crew.filter((w) => w.training?.daysLeft === 0).length;
    const waiting =
      (await stagesOf(db, c.id)).some((s) => s.autoWaitingSince) &&
      crew.some((w) => w.skills.includes('automatico'));
    if (ready || waiting) out.push({ id: c.id, name: c.name, waiting, ready });
  }
  return out;
}

async function ownStaff(tx: Tx, userId: string, staffId: string) {
  const [r] = await tx.select().from(companyStaff).where(eq(companyStaff.id, staffId));
  if (!r || r.status === 'dispensado')
    throw new DomainError('STAFF_NOT_FOUND', 'Funcionário não encontrado', 404);
  const c = await ownCompany(tx, userId, r.companyId);
  return { staff: r, company: c };
}

/** Treino e troca: mesma cobrança do caixa livre para o Tesouro, com auditoria. */
async function chargeStaffFee(
  tx: Tx,
  cfg: CompanyConfig,
  c: { id: string; name: string; accountId: string },
  userId: string,
  day: string,
  fee: {
    cents: number;
    key: string;
    text: string;
    action: string;
    before: StaffSkill[];
    after: StaffSkill[];
  },
  staffId: string,
) {
  await ensureFreeCash(tx, c, fee.cents, cfg, day);
  if (fee.cents > 0)
    await transfer(tx, {
      from: c.accountId,
      to: await systemAccountId(tx, 'treasury'),
      amountCents: fee.cents,
      reason: 'staff_training',
      description: `${c.name}: ${fee.text}`,
      idempotencyKey: fee.key,
      refType: 'company',
      refId: c.id,
      meta: { staffId },
    });
  await tx.insert(auditLog).values({
    actorId: userId,
    actorKind: 'user',
    action: fee.action,
    entity: 'company',
    entityId: c.id,
    oldData: { staffId, skills: fee.before },
    newData: { staffId, skills: fee.after, costCents: fee.cents },
  });
}

/** Funcionário ativo da empresa, relido depois da trava. */
async function lockedStaff(tx: Tx, userId: string, staffId: string) {
  const { company } = await ownStaff(tx, userId, staffId);
  await lockCompany(tx, company.id);
  notInRecovery(company);
  const [staff] = await tx.select().from(companyStaff).where(eq(companyStaff.id, staffId)).for('update');
  if (staff!.status !== 'ativo')
    throw new DomainError('STAFF_INACTIVE', 'Este funcionário não está trabalhando.', 409);
  return { staff: staff!, company };
}

/**
 * Treina um funcionário: paga o treino e ele ganha a habilidade escolhida (doc 46). `level` é o número de
 * habilidades que a pessoa viu na tela: um toque repetido não compra dois treinos.
 */
export async function trainStaff(
  db: Db,
  userId: string,
  staffId: string,
  input: { skill: StaffSkill; level: number },
  opts: { tz: string; now?: Date },
): Promise<StaffView> {
  const cfg = await companyConfig(db);
  const today = gameDate(opts.now ?? new Date(), opts.tz);
  return db.transaction(async (tx) => {
    const { staff, company } = await lockedStaff(tx, userId, staffId);
    const n = staff.skills.length;
    if (n !== input.level)
      throw new DomainError('STAFF_CHANGED', 'Este funcionário já mudou. Confira e tente de novo.', 409);
    const days = await workDays(tx, company.id, opts.tz);
    const next = nextTraining(n, workedSince(days, staff.hiredDay), cfg.staffRules);
    if (!next) throw new DomainError('STAFF_MAX_LEVEL', 'Este funcionário já está no nível máximo.', 409);
    if (next.daysLeft > 0)
      throw new DomainError(
        'STAFF_NOT_READY',
        `Falta trabalhar ${next.daysLeft} ${next.daysLeft === 1 ? 'dia' : 'dias'} para este treino.`,
        409,
      );
    const skills = [...staff.skills, input.skill];
    await chargeStaffFee(
      tx,
      cfg,
      company,
      userId,
      today,
      {
        cents: next.costCents,
        key: `cne:train:${staff.id}:${n + 1}`,
        text: `treino de ${staffLevelName(n + 1)} em ${STAFF_SKILL_NAMES[input.skill]}`,
        action: 'company.train',
        before: staff.skills,
        after: skills,
      },
      staff.id,
    );
    const [row] = await tx
      .update(companyStaff)
      .set({ skills })
      .where(eq(companyStaff.id, staff.id))
      .returning();
    return staffView(row!, days, cfg.staffRules);
  });
}

/** Troca uma habilidade já escolhida, pagando de novo o último treino. */
export async function swapStaffSkill(
  db: Db,
  userId: string,
  staffId: string,
  input: { slot: number; skill: StaffSkill },
  opts: { tz: string; now?: Date },
): Promise<StaffView> {
  const cfg = await companyConfig(db);
  const today = gameDate(opts.now ?? new Date(), opts.tz);
  return db.transaction(async (tx) => {
    const { staff, company } = await lockedStaff(tx, userId, staffId);
    const old = staff.skills[input.slot];
    if (!old) throw new DomainError('SKILL_NOT_FOUND', 'Habilidade não encontrada', 404);
    if (old === input.skill)
      throw new DomainError('SAME_SKILL', 'O funcionário já tem esta habilidade aqui.', 409);
    const skills = staff.skills.map((s, i) => (i === input.slot ? input.skill : s));
    await chargeStaffFee(
      tx,
      cfg,
      company,
      userId,
      today,
      {
        cents: swapCost(staff.skills.length, cfg.staffRules),
        key: `cne:swap:${staff.id}:${staff.swaps + 1}`,
        text: `troca de ${STAFF_SKILL_NAMES[old]} por ${STAFF_SKILL_NAMES[input.skill]}`,
        action: 'company.swap_skill',
        before: staff.skills,
        after: skills,
      },
      staff.id,
    );
    const [row] = await tx
      .update(companyStaff)
      .set({ skills, swaps: staff.swaps + 1 })
      .where(eq(companyStaff.id, staff.id))
      .returning();
    return staffView(row!, await workDays(tx, company.id, opts.tz), cfg.staffRules);
  });
}

/** Dispensa: o dia da saída já não é pago, e o nível e as habilidades se perdem. */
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
  const today = gameDate(opts.now ?? new Date(), opts.tz);
  await db.transaction(async (tx) => {
    const { staff, company } = await ownStaff(tx, userId, staffId);
    await lockCompany(tx, company.id);
    if (staff.status !== 'suspenso')
      throw new DomainError('STAFF_NOT_SUSPENDED', 'Este funcionário não está suspenso.', 409);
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
  kind: CompanyEventView['kind'],
  detail: string,
) {
  await tx.insert(companyEvents).values({ companyId, day, kind, detail });
}

/**
 * Chamada ao fechar cada dia: empresa com funcionário suspenso por falta de caixa soma um dia de
 * insolvência; passado `grace_days` entra em recuperação; sair da insolvência a recupera; vencido o
 * prazo sem sair, é encerrada. Nada disso gera sanção cívica.
 */
async function advanceSolvency(
  tx: Tx,
  companyId: string,
  day: string,
  cfg: CompanyConfig,
  /** O chamador já travou os produtos? Sem isso não dá para fechar as ordens, e o encerramento fica para o próximo dia. */
  booksLocked: boolean,
) {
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
  } else if (booksLocked && c.recoveryUntil && day >= c.recoveryUntil)
    await liquidateCompany(tx, c, day, cfg);
  else await tx.update(companies).set({ insolventDays: days }).where(eq(companies.id, c.id));
}

type Closing = Pick<typeof companies.$inferSelect, 'id' | 'name' | 'accountId' | 'ownerUserId'>;

/** Vende todo o estoque ao Mercado Nacional com o deságio da liquidação. Devolve quanto entrou. */
async function sellOffStock(tx: Tx, c: Closing, cfg: CompanyConfig, key: string): Promise<number> {
  const fund = await systemAccountId(tx, 'npc_fund');
  const stock = await stockOf(tx, c.id);
  let proceeds = 0;
  for (const product of PRODUCT_IDS) {
    const qty = stock[product];
    if (qty <= 0) continue;
    proceeds += sellTotal((cfg.prices[product] * (100 - cfg.liquidationDiscountPct)) / 100, qty);
    await moveStock(tx, {
      companyId: c.id,
      product,
      qty: -qty,
      reason: 'venda',
      key: `${key}:${product}`,
      refType: 'company',
      refId: c.id,
    });
  }
  proceeds = Math.min(proceeds, await balanceOf(tx, fund));
  if (proceeds > 0)
    await transfer(tx, {
      from: fund,
      to: c.accountId,
      amountCents: proceeds,
      reason: 'market_sale',
      description: `Liquidação do estoque: ${c.name}`,
      idempotencyKey: `${key}:stock`,
      refType: 'company',
      refId: c.id,
      meta: { discountPct: cfg.liquidationDiscountPct },
    });
  return proceeds;
}

/** Devolve ao dono o caixa de uma empresa encerrada. */
async function returnCash(tx: Tx, c: Closing, key: string) {
  const cash = await balanceOf(tx, c.accountId);
  const owner = await citizenAccountId(tx, c.ownerUserId);
  if (cash > 0 && owner)
    await transfer(tx, {
      from: c.accountId,
      to: owner,
      amountCents: cash,
      reason: 'company_withdrawal',
      description: `Caixa devolvido no encerramento de ${c.name}`,
      idempotencyKey: `${key}:cash`,
      refType: 'company',
      refId: c.id,
    });
}

/**
 * Empresas encerradas antes da correção do doc 47 deixaram ordens na fila: cancela, vende o que elas
 * guardavam nas mesmas condições da liquidação e paga ao dono. Sem ordens assim, não faz nada.
 */
async function settleClosedOrders(db: Db, cfg: CompanyConfig) {
  const rows = await db
    .selectDistinct({ id: companies.id })
    .from(marketOrders)
    .innerJoin(companies, eq(companies.id, marketOrders.companyId))
    .where(and(eq(marketOrders.status, 'aberta'), eq(companies.status, 'encerrada')));
  for (const { id } of rows)
    await db.transaction(async (tx) => {
      for (const product of PRODUCT_IDS) await lockProduct(tx, product);
      await lockCompany(tx, id);
      const [c] = await tx.select().from(companies).where(eq(companies.id, id));
      await closeCompanyOrders(tx, id);
      const key = `liq:${id}:ordens`;
      await sellOffStock(tx, c!, cfg, key);
      await returnCash(tx, c!, key);
    });
}

/** Encerra a empresa: cancela as ordens, conclui o ciclo, dispensa a equipe, vende o estoque com deságio, devolve o caixa e o lote. */
async function liquidateCompany(tx: Tx, c: typeof companies.$inferSelect, day: string, cfg: CompanyConfig) {
  await lockWorld(tx);
  const now = new Date();
  const runs = await tx
    .select()
    .from(productionRuns)
    .where(and(eq(productionRuns.companyId, c.id), eq(productionRuns.status, 'em_producao')))
    .for('update');
  for (const r of runs) await completeRun(tx, r, now);
  await closeCompanyOrders(tx, c.id);
  await tx
    .update(companyStaff)
    .set({ status: 'dispensado', endedDay: day })
    .where(and(eq(companyStaff.companyId, c.id), sql`${companyStaff.status} <> 'dispensado'`));

  const proceeds = await sellOffStock(tx, c, cfg, `liq:${c.id}`);
  // O ILE do período em curso é acertado antes de devolver o caixa.
  await chargeIle(tx, c, taxPeriodOf(day, cfg.taxAnchor, cfg.taxPeriodDays), cfg);
  await returnCash(tx, c, `liq:${c.id}`);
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
  kind: 'recuperacao' | 'recuperada' | 'encerrada' | 'ampliada';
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

/** Vendas, IC e insumos da empresa entre dois dias (inclusive), a partir das operações com o Mercado. */
async function tradeFigures(db: Conn, companyId: string, from: string | null, to: string) {
  const span = (day: typeof npcMarketTrades.day | typeof marketTrades.day | typeof outsideSales.day) =>
    from ? sql`${day} between ${from}::date and ${to}::date` : sql`${day} <= ${to}::date`;
  const [r] = await db
    .select({
      revenue: sql<number>`coalesce(sum(${npcMarketTrades.totalCents}) filter (where ${npcMarketTrades.side} = 'venda'), 0)::bigint`,
      tax: sql<number>`coalesce(sum(${npcMarketTrades.taxCents}), 0)::bigint`,
      inputs: sql<number>`coalesce(sum(${npcMarketTrades.totalCents}) filter (where ${npcMarketTrades.side} = 'compra'), 0)::bigint`,
    })
    .from(npcMarketTrades)
    .where(and(eq(npcMarketTrades.companyId, companyId), span(npcMarketTrades.day)));
  const [m] = await db
    .select({
      revenue: sql<number>`coalesce(sum(${marketTrades.totalCents}) filter (where ${marketTrades.sellerCompanyId} = ${companyId}), 0)::bigint`,
      tax: sql<number>`coalesce(sum(${marketTrades.taxCents}) filter (where ${marketTrades.sellerCompanyId} = ${companyId}), 0)::bigint`,
      inputs: sql<number>`coalesce(sum(${marketTrades.totalCents}) filter (where ${marketTrades.buyerCompanyId} = ${companyId}), 0)::bigint`,
    })
    .from(marketTrades)
    .where(
      and(
        span(marketTrades.day),
        sql`(${marketTrades.sellerCompanyId} = ${companyId} or ${marketTrades.buyerCompanyId} = ${companyId})`,
      ),
    );
  // Material pago nas obras do bairro e carga dos navios (doc 53) também são venda.
  const [g] = await db
    .select({
      revenue: sql<number>`coalesce(sum(${outsideSales.totalCents}), 0)::bigint`,
      tax: sql<number>`coalesce(sum(${outsideSales.taxCents}), 0)::bigint`,
    })
    .from(outsideSales)
    .where(and(eq(outsideSales.companyId, companyId), span(outsideSales.day)));
  return {
    revenueCents: Number(r?.revenue ?? 0) + Number(m?.revenue ?? 0) + Number(g?.revenue ?? 0),
    salesTaxCents: Number(r?.tax ?? 0) + Number(m?.tax ?? 0) + Number(g?.tax ?? 0),
    inputsCents: Number(r?.inputs ?? 0) + Number(m?.inputs ?? 0),
  };
}

type TaxCfg = Pick<
  CompanyConfig,
  'taxAnchor' | 'taxPeriodDays' | 'payrollMarginPct' | 'maxStaffByLevel' | 'ileBps'
>;

/** Folhas já pagas entre dois dias. */
async function paidSalaries(db: Conn, companyId: string, from: string | null, to: string): Promise<number> {
  const [r] = await db
    .select({ n: sql<number>`coalesce(sum(${companyStatements.salariesCents}), 0)::bigint` })
    .from(companyStatements)
    .where(
      and(
        eq(companyStatements.companyId, companyId),
        from ? gte(companyStatements.day, from) : undefined,
        lte(companyStatements.day, to),
      ),
    );
  return Number(r?.n ?? 0);
}

/** Margem (vendas − IC − insumos) de cada dia com movimento, em ordem, terminando em `to`. */
async function dailyMargins(db: Conn, companyId: string, from: string | null, to: string): Promise<number[]> {
  const r = await db.execute<{ day: string; margin: string }>(sql`
    select day::text as day, sum(m) as margin from (
      select day, case when side = 'venda' then total_cents - tax_cents else -total_cents end as m
      from npc_market_trades where company_id = ${companyId}
      union all
      select day, total_cents - tax_cents from market_trades where seller_company_id = ${companyId}
      union all
      select day, -total_cents from market_trades where buyer_company_id = ${companyId}
      union all
      select day, total_cents - tax_cents from outside_sales where company_id = ${companyId}
    ) x
    where day <= ${to}::date and (${from}::date is null or day >= ${from}::date)
    group by day order by day`);
  const out = r.rows.map((x) => Number(x.margin));
  // Sem movimento no dia pedido, o lucro novo dele é zero.
  if (r.rows.at(-1)?.day !== to) out.push(0);
  return out;
}

/** Movimento de um dia da empresa e a folha sobre o lucro novo dele. */
export async function dayFigures(db: Conn, companyId: string, day: string, cfg: TaxCfg): Promise<DayFigures> {
  const crew = (await payrollFor(db, companyId, day)).filter((w) => w.status !== 'suspenso');
  let salariesCents = 0;
  if (crew.length > 0) {
    const [c] = await db
      .select({ level: companies.level })
      .from(companies)
      .where(eq(companies.id, companyId));
    // Desde o início das regras da Alpha: insumo comprado num mês e vendido no outro continua contando.
    const from = day >= cfg.taxAnchor ? cfg.taxAnchor : null;
    salariesCents = marginPayroll(
      newMargin(await dailyMargins(db, companyId, from, day)),
      crew.reduce((a, w) => a + w.dailyWageCents, 0),
      cfg.payrollMarginPct,
      teamShare(crew.length, maxStaff(cfg.maxStaffByLevel, c?.level ?? 1)),
    );
  }
  return { ...(await tradeFigures(db, companyId, day, day)), salariesCents };
}

function openDayView(day: string, f: DayFigures, ileBps: number): StatementView {
  const due = dayIle(f, ileBps);
  return { day, ...f, resultCents: dayResult(f), ileBps, ileDueCents: due, ilePaidCents: 0, closed: false };
}

/** Períodos fiscais com movimento e ainda sem fechamento, do mais antigo até o de hoje. */
async function openPeriods(db: Conn, companyId: string, today: string, cfg: TaxCfg): Promise<TaxPeriod[]> {
  const current = taxPeriodOf(today, cfg.taxAnchor, cfg.taxPeriodDays);
  const [last] = await db
    .select({ start: companyTaxPeriods.periodStart })
    .from(companyTaxPeriods)
    .where(eq(companyTaxPeriods.companyId, companyId))
    .orderBy(desc(companyTaxPeriods.periodStart))
    .limit(1);
  const [co] = await db
    .select({ createdAt: companies.createdAt })
    .from(companies)
    .where(eq(companies.id, companyId));
  const since = (day: string) => taxPeriodOf(day, cfg.taxAnchor, cfg.taxPeriodDays).index;
  const born = co ? since(co.createdAt.toISOString().slice(0, 10)) - 1 : 0;
  const first = Math.max(0, born, last ? since(last.start) + 1 : 0);
  const out: TaxPeriod[] = [];
  for (let i = first; i <= current.index; i++) out.push(taxPeriodAt(i, cfg.taxAnchor, cfg.taxPeriodDays));
  return out;
}

/** Lucro do período até agora e o ILE que ele gera, descontado o que já foi cobrado por dia. */
async function periodIle(db: Conn, companyId: string, p: TaxPeriod, cfg: TaxCfg) {
  const f = await tradeFigures(db, companyId, p.start, p.end);
  const profit =
    f.revenueCents - f.salesTaxCents - f.inputsCents - (await paidSalaries(db, companyId, p.start, p.end));
  const [old] = await db
    .select({ n: sql<number>`coalesce(sum(${companyStatements.ilePaidCents}), 0)::bigint` })
    .from(companyStatements)
    .where(
      and(
        eq(companyStatements.companyId, companyId),
        gte(companyStatements.day, p.start),
        lte(companyStatements.day, p.end),
      ),
    );
  return {
    profitCents: profit,
    dueCents: Math.max(0, taxOn(Math.max(0, profit), cfg.ileBps) - Number(old?.n ?? 0)),
  };
}

/** Provisão do ILE: o que já é devido nos períodos abertos. Essa parte do caixa fica reservada. */
export async function taxReserve(db: Conn, companyId: string, cfg: TaxCfg, today: string): Promise<number> {
  let total = 0;
  for (const p of await openPeriods(db, companyId, today, cfg))
    total += (await periodIle(db, companyId, p, cfg)).dueCents;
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
  cfg: TaxCfg,
  today: string,
) {
  const reserve = (await taxReserve(tx, c.id, cfg, today)) + (await committedBuys(tx, c.id));
  if (reserve <= 0) return;
  const free = (await balanceOf(tx, c.accountId)) - reserve;
  if (amountCents > free)
    throw new DomainError(
      'TAX_RESERVE',
      `Đ ${(reserve / 100).toFixed(2).replace('.', ',')} do caixa estão reservados (ILE do período e ordens de compra abertas). Disponível agora: Đ ${(Math.max(0, free) / 100).toFixed(2).replace('.', ',')}.`,
      409,
    );
}

/** Dias fechados por rodada do job. */
const CLOSE_BATCH = 500;

/**
 * Fechamento diário (job `cne.close_days`): para cada empresa e dia passado com movimento e sem
 * demonstrativo, paga a folha que a margem permite, provisiona o ILE e grava o demonstrativo. Quando um
 * período fiscal termina, o ILE dele é cobrado de uma vez sobre o lucro acumulado.
 * Idempotente: os índices únicos (empresa e dia, empresa e período) impedem cobrança dupla.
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
      select t.company_id, t.day::text as day from outside_sales t where t.day < ${today}::date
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
    limit ${CLOSE_BATCH}`);
  await settleClosedOrders(db, cfg);
  let closed = 0;
  for (const p of pending.rows) {
    const done = await db.transaction(async (tx) => {
      // Empresa que pode ser encerrada hoje: as ordens dela travam o produto antes da empresa.
      const [now] = await tx
        .select({ status: companies.status, until: companies.recoveryUntil })
        .from(companies)
        .where(eq(companies.id, p.company_id));
      const ending = now?.status === 'recuperacao' && !!now.until && p.day >= now.until;
      if (ending) for (const product of PRODUCT_IDS) await lockProduct(tx, product);
      await lockCompany(tx, p.company_id);
      const [exists] = await tx
        .select({ id: companyStatements.id })
        .from(companyStatements)
        .where(and(eq(companyStatements.companyId, p.company_id), eq(companyStatements.day, p.day)));
      if (exists) return false;
      const [c] = await tx.select().from(companies).where(eq(companies.id, p.company_id));
      if (!c || c.status === 'encerrada') return false;
      // Folha: parte do lucro novo do dia, na proporção das vagas ocupadas. Nunca passa do caixa. O salário
      // volta para o fundo que paga as vendas: é a população gastando o que ganhou (doc 46, seção 6).
      const projected = await dayFigures(tx, c.id, p.day, cfg);
      const salaries = Math.min(projected.salariesCents, await balanceOf(tx, c.accountId));
      const staff = (await payrollFor(tx, c.id, p.day)).filter((w) => w.status !== 'suspenso').length;
      if (salaries > 0)
        await transfer(tx, {
          from: c.accountId,
          to: await systemAccountId(tx, 'npc_fund'),
          amountCents: salaries,
          reason: 'salary',
          description: `Folha de ${p.day}: ${c.name}`,
          idempotencyKey: `payroll:${c.id}:${p.day}`,
          refType: 'company',
          refId: c.id,
          meta: { day: p.day, staff },
        });
      const f: DayFigures = { ...projected, salariesCents: salaries };
      await tx.insert(companyStatements).values({
        companyId: c.id,
        day: p.day,
        ...f,
        resultCents: dayResult(f),
        ileBps: cfg.ileBps,
        // Só a provisão: a cobrança acontece no fechamento do período fiscal.
        ileDueCents: dayIle(f, cfg.ileBps),
        ilePaidCents: 0,
        ledgerEntryId: null,
      });
      await advanceSolvency(tx, c.id, p.day, cfg, ending);
      return true;
    });
    if (done) closed++;
  }
  // Com lista cheia ainda há dias para trás: os períodos esperam a próxima rodada.
  if (pending.rows.length < CLOSE_BATCH) await closeIlePeriods(db, cfg, today);
  return closed;
}

/** Cobra o ILE de um período e grava o fechamento. Uma vez por empresa e período. */
async function chargeIle(
  tx: Tx,
  c: { id: string; name: string; accountId: string },
  p: TaxPeriod,
  cfg: TaxCfg,
): Promise<boolean> {
  if (p.index < 0) return false;
  const [exists] = await tx
    .select({ id: companyTaxPeriods.id })
    .from(companyTaxPeriods)
    .where(and(eq(companyTaxPeriods.companyId, c.id), eq(companyTaxPeriods.periodStart, p.start)));
  if (exists) return false;
  const { profitCents, dueCents } = await periodIle(tx, c.id, p, cfg);
  // O caixa nunca fica negativo: se faltar, cobra o que houver (a reserva evita isso na prática).
  const paid = Math.min(dueCents, await balanceOf(tx, c.accountId));
  let entryId: number | null = null;
  if (paid > 0)
    entryId = (
      await transfer(tx, {
        from: c.accountId,
        to: await systemAccountId(tx, 'treasury'),
        amountCents: paid,
        reason: 'tax',
        description: `ILE de ${p.start} a ${p.end}: ${c.name}`,
        idempotencyKey: `ile:${c.id}:periodo:${p.start}`,
        refType: 'company',
        refId: c.id,
        meta: { tax: 'ILE', bps: cfg.ileBps, baseCents: profitCents, periodStart: p.start, periodEnd: p.end },
      })
    ).entryId;
  await tx.insert(companyTaxPeriods).values({
    companyId: c.id,
    periodStart: p.start,
    periodEnd: p.end,
    profitCents,
    bps: cfg.ileBps,
    dueCents,
    paidCents: paid,
    ledgerEntryId: entryId,
  });
  return true;
}

/** Fecha os períodos fiscais encerrados de todas as empresas em atividade. */
async function closeIlePeriods(db: Db, cfg: TaxCfg, today: string): Promise<number> {
  const rows = await db.select({ id: companies.id }).from(companies).where(ne(companies.status, 'encerrada'));
  let closed = 0;
  for (const { id } of rows)
    for (const p of await openPeriods(db, id, today, cfg)) {
      if (p.end >= today) continue;
      const done = await db.transaction(async (tx) => {
        await lockCompany(tx, id);
        const [c] = await tx.select().from(companies).where(eq(companies.id, id));
        return c && c.status !== 'encerrada' ? chargeIle(tx, c, p, cfg) : false;
      });
      if (done) closed++;
    }
  return closed;
}

export interface TaxPeriodView {
  start: string;
  end: string;
  profitCents: number;
  dueCents: number;
  paidCents: number;
}

/** Últimos fechamentos do ILE de uma empresa. */
export async function companyTaxPeriodViews(db: Conn, companyId: string): Promise<TaxPeriodView[]> {
  const rows = await db
    .select()
    .from(companyTaxPeriods)
    .where(eq(companyTaxPeriods.companyId, companyId))
    .orderBy(desc(companyTaxPeriods.periodStart))
    .limit(6);
  return rows.map((r) => ({
    start: r.periodStart,
    end: r.periodEnd,
    profitCents: r.profitCents,
    dueCents: r.dueCents,
    paidCents: r.paidCents,
  }));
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

/** Uma etapa da empresa (doc 53, etapa 5). Os números são os do próximo ciclo dela, com tudo somado. */
export interface StageView {
  activity: ActivityId;
  status: 'em_obra' | 'pronta';
  startedAt: string;
  readyAt: string;
  recipe: Recipe;
  /** Faz a receita especial. `other` é a que ela não faz agora, com o tempo do catálogo; nula se só tem uma. */
  special: boolean;
  other: Recipe | null;
  bonusNowPct: number;
  /** De onde vem o bônus, em %. */
  bonusParts: { active: number; team: number; research: number; skills: number; town: number };
  townPct: number;
  nextInputQty: number;
  nextOutputQty: number;
  current: RunView | null;
  /** Automático: quantos ciclos começam sozinhos hoje, quantos já começaram e se espera insumo. */
  auto: { today: number; done: number; waiting: boolean };
  /** Etapa pronta que entrega o insumo desta. */
  fedBy: ActivityId | null;
  /** Etapa pronta que usa o que esta faz. */
  feeds: ActivityId | null;
  keepPct: number;
  /** Quanto do produto desta etapa está guardado para a seguinte. */
  reservedQty: number;
}

export interface CompanyView {
  id: string;
  cne: string;
  cnp: string;
  name: string;
  /** Atividade com que a empresa abriu. Receita, ciclo e bônus logo abaixo são os dela. */
  activity: ActivityId;
  /** Todas as etapas, na ordem da cadeia. */
  stages: StageView[];
  /** Etapas que dá para construir agora, com preço e tempo. */
  expansion: { open: boolean; options: ({ activity: ActivityId } & Expansion)[] };
  level: number;
  levelName: string;
  nextLevel: CompanyLevel | null;
  balanceCents: number;
  stock: PerProduct;
  recipe: Recipe;
  multiplier: number;
  /** Bônus que um ciclo iniciado agora teria (0 se o dono ainda não esteve ativo hoje). */
  bonusNowPct: number;
  /** Parte do bônus que vem dos atributos do bairro (doc 53); pode ser negativa. */
  townPct: number;
  /** O que um ciclo iniciado agora gasta e rende, com tudo somado. */
  nextInputQty: number;
  nextOutputQty: number;
  /** Jogou algum mini jogo hoje (vale o bônus de atividade). */
  activeToday: boolean;
  current: RunView | null;
  recent: RunView[];
  objectId: string | null;
  createdAt: string;
  /** Movimento de hoje e o ILE estimado (o demonstrativo fecha amanhã). */
  today: StatementView;
  /** Parte do caixa guardada para o ILE do período fiscal aberto. */
  taxReserveCents: number;
  /** Período fiscal de hoje e os últimos fechamentos do ILE. */
  taxPeriod: TaxPeriod;
  taxPeriods: TaxPeriodView[];
  /** Folha: parte do lucro novo que vai para a equipe completa (%). */
  payrollMarginPct: number;
  /** Últimos demonstrativos fechados. */
  statements: StatementView[];
  /** Equipe (F5-1): funcionários, vagas, salário de referência e o que cada um soma à produção (%). */
  staff: StaffView[];
  staffCap: number;
  staffWageCents: number;
  staffBonusEachPct: number;
  staffRules: StaffRules;
  /** Automático somado em todas as etapas. */
  auto: { today: number; done: number; waiting: boolean };
  /** Máquinas: até quando funcionam, quantas a próxima instalação gasta e o que elas fazem. */
  machines: { until: string | null; qty: number; speedPct: number; days: number };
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
    await completeStages(db, opts, c.id);
    const rowsOf = await stagesOf(db, c.id);
    const runs = await db
      .select()
      .from(productionRuns)
      .where(eq(productionRuns.companyId, c.id))
      .orderBy(desc(productionRuns.startedAt))
      .limit(6 * rowsOf.length);
    const lvl = cfg.levels.find((l) => l.level === c.level);
    const slots = maxStaff(cfg.maxStaffByLevel, c.level);
    const stages: StageView[] = [];
    for (const s of rowsOf) {
      const plan = await runPlan(
        db,
        cfg,
        { ...c, activity: s.activity, special: s.special },
        active,
        now,
        today,
        perks,
      );
      const open = runs.find((r) => r.status === 'em_producao' && r.activity === s.activity);
      const feeds = s.status === 'pronta' ? (readyOf(rowsOf, nextStage(s.activity))?.activity ?? null) : null;
      stages.push({
        activity: s.activity,
        status: s.status,
        startedAt: s.startedAt.toISOString(),
        readyAt: s.readyAt.toISOString(),
        // Tempo já com pesquisas e habilidades: é o que o próximo ciclo vai durar.
        recipe: { ...recipeOf(cfg, s), seconds: plan.seconds },
        special: s.special,
        other: SPECIALS[s.activity] ? recipeOf(cfg, { ...s, special: !s.special }) : null,
        bonusNowPct: plan.bonusPct,
        bonusParts: plan.bonusParts,
        townPct: plan.townPct,
        nextInputQty: plan.inputQty,
        nextOutputQty: plan.outputQty,
        current: open ? runView(open, cfg.maxParcels) : null,
        auto: {
          today: autoRunsOn(today, plan.autoPicks, slots, cfg.staffRules.autoPerDay),
          done: await autoRunsStarted(db, c.id, s.activity, today, opts.tz),
          waiting: s.autoWaitingSince !== null,
        },
        fedBy: readyOf(rowsOf, previousStage(s.activity))?.activity ?? null,
        feeds,
        keepPct: s.keepPct,
        reservedQty: feeds ? s.reservedQty : 0,
      });
    }
    const main = stages.find((s) => s.activity === c.activity)!;
    const building = rowsOf.some((s) => s.status === 'em_obra');
    out.push({
      id: c.id,
      cne: c.cne,
      cnp,
      name: c.name,
      activity: c.activity,
      stages,
      expansion: {
        open: cfg.expansionsOpen,
        options: building
          ? []
          : growthOptions(rowsOf.map((s) => s.activity)).map((activity) => ({
              activity,
              ...expansionFor(cfg.expansions, rowsOf.length),
            })),
      },
      level: c.level,
      levelName: lvl?.name ?? `Nível ${c.level}`,
      nextLevel: nextOf(c.level),
      balanceCents: await balanceOf(db, c.accountId),
      stock: await stockOf(db, c.id),
      recipe: main.recipe,
      activeToday: active,
      multiplier: lvl?.multiplier ?? 1,
      bonusNowPct: main.bonusNowPct,
      townPct: main.townPct,
      nextInputQty: main.nextInputQty,
      nextOutputQty: main.nextOutputQty,
      current: main.current,
      recent: runs.filter((r) => r.status === 'concluida').map((r) => runView(r, cfg.maxParcels)),
      objectId,
      createdAt: c.createdAt.toISOString(),
      today: openDayView(today, await dayFigures(db, c.id, today, cfg), cfg.ileBps),
      taxReserveCents: await taxReserve(db, c.id, cfg, today),
      taxPeriod: taxPeriodOf(today, cfg.taxAnchor, cfg.taxPeriodDays),
      taxPeriods: await companyTaxPeriodViews(db, c.id),
      payrollMarginPct: cfg.payrollMarginPct,
      statements: await companyStatementViews(db, c.id, 7),
      staff: await staffViews(db, c.id, opts.tz, cfg.staffRules),
      staffRules: cfg.staffRules,
      auto: {
        today: stages.reduce((n, s) => n + (s.status === 'pronta' ? s.auto.today : 0), 0),
        done: stages.reduce((n, s) => n + s.auto.done, 0),
        waiting: stages.some((s) => s.auto.waiting),
      },
      staffCap: slots,
      staffWageCents: crewWage(cfg, rowsOf),
      staffBonusEachPct: slots ? cfg.teamBonusPct / slots : 0,
      machines: {
        until: c.machinesUntil && c.machinesUntil > now ? c.machinesUntil.toISOString() : null,
        qty: machinesNeeded(
          cfg.machines,
          multiplierOf(cfg, c.level),
          rowsOf.filter((s) => s.status === 'pronta').length,
        ),
        speedPct: cfg.machines.speedPct,
        days: cfg.machines.days,
      },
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
  /** Etapas prontas, na ordem da cadeia. */
  stages: ActivityId[];
  /** Etapa em obra. */
  building: ActivityId | null;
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
  const all = await db
    .select({
      companyId: companyStages.companyId,
      activity: companyStages.activity,
      status: companyStages.status,
    })
    .from(companyStages)
    .where(
      inArray(
        companyStages.companyId,
        rows.map((r) => r.id),
      ),
    );
  const byCompany = new Map(rows.map((r) => [r.id, all.filter((s) => s.companyId === r.id)]));
  const list = new Intl.ListFormat('pt-BR');
  return rows
    .filter((r) => r.objectId)
    .map((r) => {
      const own = byCompany.get(r.id) ?? [];
      const stages = inChainOrder(own.filter((s) => s.status === 'pronta')).map((s) => s.activity);
      return {
        objectId: r.objectId!,
        companyId: r.id,
        name: r.name,
        cne: r.cne,
        activity: r.activity,
        activityName: list.format(stages.map((a) => COMPANY_ACTIVITIES[a].name)),
        stages,
        building: own.find((s) => s.status === 'em_obra')?.activity ?? null,
        level: r.level,
        producing: r.producing,
        recovering: r.status === 'recuperacao',
        mine: r.owner === viewerId,
      };
    });
}
