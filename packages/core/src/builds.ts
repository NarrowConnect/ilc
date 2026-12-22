import { auditLog, companies, plotBuilds, plots, type Db } from '@nd/db';
import {
  buildLevelsSchema,
  parcelsRoom,
  PRODUCT_IDS,
  PRODUCTS,
  reductionSeconds,
  type AcceleratorKind,
  type BuildLevel,
  type ProductId,
  withCut,
  type CareerPerks,
} from '@nd/shared';
import { and, asc, desc, eq, lte, ne } from 'drizzle-orm';
import { useAccelerator } from './accelerators.js';
import { lockCompany, moveStock, stockOf } from './companies.js';
import { perksOf } from './career-skills.js';
import { DomainError } from './errors.js';
import { citizenAccountId, systemAccountId, transfer, type Tx } from './ledger.js';
import { getNumber, getSettings } from './settings.js';

/**
 * Obras no terreno (CNP), Fase 5. Começar uma obra cobra o custo do nível ao Tesouro e marca
 * o fim em tempo real. Aceleradores de construção ou universais encurtam a obra (cada parcela
 * tira 1/15 da duração original, no máximo 5 parcelas por obra). Um job do worker conclui as
 * obras vencidas; as telas também concluem as do próprio cidadão ao abrir.
 */

type Conn = Db | Tx;

export async function buildLevels(db: Conn): Promise<BuildLevel[]> {
  const raw = (await getSettings(db, ['cnp.build_levels']))['cnp.build_levels'];
  const r = buildLevelsSchema.safeParse(raw);
  if (!r.success) throw new DomainError('BAD_SETTING', 'Parâmetro cnp.build_levels inválido', 500);
  return r.data;
}

/** O nível com os descontos das habilidades de engenheiro do dono (doc 34). */
const forOwner = (l: BuildLevel, perks: CareerPerks): BuildLevel => ({
  ...l,
  costCents: withCut(l.costCents, perks.buildCostPct),
  seconds: withCut(l.seconds, perks.buildTimePct),
});

export interface BuildView {
  id: string;
  plotId: string;
  toLevel: number;
  levelName: string;
  costCents: number;
  baseSeconds: number;
  reducedSeconds: number;
  parcelsUsed: number;
  parcelsRoom: number;
  status: 'em_obra' | 'concluida';
  startedAt: string;
  finishAt: string;
  completedAt: string | null;
}

function view(b: typeof plotBuilds.$inferSelect, levels: BuildLevel[], maxParcels: number): BuildView {
  return {
    id: b.id,
    plotId: b.plotId,
    toLevel: b.toLevel,
    levelName: levels.find((l) => l.level === b.toLevel)?.name ?? `Nível ${b.toLevel}`,
    costCents: b.costCents,
    baseSeconds: b.baseSeconds,
    reducedSeconds: b.reducedSeconds,
    parcelsUsed: b.parcelsUsed,
    parcelsRoom: parcelsRoom(b.parcelsUsed, maxParcels),
    status: b.status,
    startedAt: b.startedAt.toISOString(),
    finishAt: b.finishAt.toISOString(),
    completedAt: b.completedAt?.toISOString() ?? null,
  };
}

/** Conclui uma obra: sobe o nível do terreno. Precisa da linha travada. */
async function complete(tx: Tx, b: typeof plotBuilds.$inferSelect, now: Date): Promise<void> {
  await tx.update(plotBuilds).set({ status: 'concluida', completedAt: now }).where(eq(plotBuilds.id, b.id));
  await tx.update(plots).set({ level: b.toLevel, status: 'construido' }).where(eq(plots.id, b.plotId));
  await tx.insert(auditLog).values({
    actorId: null,
    actorKind: 'system',
    action: 'plot.build_completed',
    entity: 'plot',
    entityId: b.plotId,
    newData: { buildId: b.id, level: b.toLevel },
  });
}

/** Conclui as obras vencidas (job do worker). `userId` limita às do cidadão. */
export async function completeDueBuilds(db: Db, now = new Date(), userId?: string): Promise<number> {
  return db.transaction(async (tx) => {
    const due = await tx
      .select()
      .from(plotBuilds)
      .where(
        and(
          eq(plotBuilds.status, 'em_obra'),
          lte(plotBuilds.finishAt, now),
          userId ? eq(plotBuilds.userId, userId) : undefined,
        ),
      )
      .orderBy(asc(plotBuilds.finishAt))
      .limit(500)
      .for('update', { skipLocked: true });
    for (const b of due) await complete(tx, b, now);
    return due.length;
  });
}

export interface PlotBuildState {
  plotId: string;
  cnp: string;
  level: number;
  levelName: string | null;
  placed: boolean;
  current: BuildView | null;
  /** Próximo nível que dá para construir (null = nível máximo). */
  next: BuildLevel | null;
  history: BuildView[];
  /** Materiais que o dono tem hoje nas empresas (para a tela mostrar se basta). */
  materialsOwned: Record<ProductId, number>;
}

/** Estoque somado das empresas do cidadão (o que uma obra pode consumir). */
export async function materialsOwned(db: Conn, userId: string): Promise<Record<ProductId, number>> {
  const total = Object.fromEntries(PRODUCT_IDS.map((p) => [p, 0])) as Record<ProductId, number>;
  const mine = await db
    .select({ id: companies.id })
    .from(companies)
    .where(and(eq(companies.ownerUserId, userId), ne(companies.status, 'encerrada')));
  for (const c of mine) {
    const s = await stockOf(db, c.id);
    for (const p of PRODUCT_IDS) total[p] += s[p];
  }
  return total;
}

/** Retira os materiais do estoque das empresas do dono (na ordem de abertura) ou recusa a obra. */
async function consumeMaterials(
  tx: Tx,
  userId: string,
  buildId: string,
  materials: Partial<Record<ProductId, number>>,
) {
  const needed = PRODUCT_IDS.filter((p) => (materials[p] ?? 0) > 0);
  if (!needed.length) return;
  const mine = await tx
    .select({ id: companies.id })
    .from(companies)
    .where(and(eq(companies.ownerUserId, userId), ne(companies.status, 'encerrada')))
    .orderBy(asc(companies.createdAt));
  for (const c of [...mine].sort((a, b) => a.id.localeCompare(b.id))) await lockCompany(tx, c.id);
  const stocks = new Map<string, Record<ProductId, number>>();
  for (const c of mine) stocks.set(c.id, await stockOf(tx, c.id));
  const missing: string[] = [];
  for (const p of needed) {
    let left = materials[p]!;
    const have = mine.reduce((a, c) => a + stocks.get(c.id)![p], 0);
    if (have < left) {
      missing.push(`${left - have} ${PRODUCTS[p].unit} de ${PRODUCTS[p].name.toLowerCase()}`);
      continue;
    }
    for (const c of mine) {
      if (left <= 0) break;
      const take = Math.min(left, stocks.get(c.id)![p]);
      if (take <= 0) continue;
      await moveStock(tx, {
        companyId: c.id,
        product: p,
        qty: -take,
        reason: 'obra',
        key: `build:${buildId}:${p}:${c.id}`,
        refType: 'plot_build',
        refId: buildId,
      });
      left -= take;
    }
  }
  if (missing.length)
    throw new DomainError(
      'MATERIALS_MISSING',
      `Faltam materiais no estoque das suas empresas: ${missing.join(', ')}.`,
      422,
    );
}

/** Situação das obras de cada terreno do cidadão. */
export async function myBuilds(db: Db, userId: string, now = new Date()): Promise<PlotBuildState[]> {
  await completeDueBuilds(db, now, userId);
  const [levels, maxParcels] = await Promise.all([
    buildLevels(db),
    getNumber(db, 'accelerators.max_parcels_per_project'),
  ]);
  const mine = await db
    .select()
    .from(plots)
    .where(and(eq(plots.ownerUserId, userId), eq(plots.purpose, 'residencial')))
    .orderBy(asc(plots.createdAt));
  const out: PlotBuildState[] = [];
  const owned = await materialsOwned(db, userId);
  const perks = await perksOf(db, userId);
  const nextOf = (level: number) => {
    const l = levels.find((x) => x.level === level + 1);
    return l ? forOwner(l, perks) : null;
  };
  for (const p of mine) {
    const builds = await db
      .select()
      .from(plotBuilds)
      .where(eq(plotBuilds.plotId, p.id))
      .orderBy(desc(plotBuilds.startedAt));
    const views = builds.map((b) => view(b, levels, maxParcels));
    out.push({
      plotId: p.id,
      cnp: p.cnp,
      level: p.level,
      levelName: levels.find((l) => l.level === p.level)?.name ?? null,
      placed: !!p.worldObjectId,
      current: views.find((v) => v.status === 'em_obra') ?? null,
      next: nextOf(p.level),
      history: views.filter((v) => v.status === 'concluida'),
      materialsOwned: owned,
    });
  }
  return out;
}

/** Começa a obra do próximo nível. Cobra o custo agora; o terreno sobe de nível ao terminar. */
export async function startBuild(
  db: Db,
  userId: string,
  plotId: string,
  now = new Date(),
): Promise<BuildView> {
  const [levels, maxParcels] = await Promise.all([
    buildLevels(db),
    getNumber(db, 'accelerators.max_parcels_per_project'),
  ]);
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(plots).where(eq(plots.id, plotId)).for('update');
    if (!p || p.ownerUserId !== userId || p.purpose !== 'residencial')
      throw new DomainError('PLOT_NOT_FOUND', 'Terreno não encontrado', 404);
    if (!p.worldObjectId)
      throw new DomainError('PLOT_NOT_PLACED', 'Escolha primeiro o lote do seu terreno no mapa.', 409);
    const [open] = await tx
      .select({ id: plotBuilds.id })
      .from(plotBuilds)
      .where(and(eq(plotBuilds.plotId, p.id), eq(plotBuilds.status, 'em_obra')));
    if (open)
      throw new DomainError('BUILD_IN_PROGRESS', 'Já existe uma obra em andamento neste terreno.', 409);
    const level = levels.find((l) => l.level === p.level + 1);
    if (!level) throw new DomainError('MAX_LEVEL', 'Este terreno já está no nível máximo.', 409);
    const next = forOwner(level, await perksOf(tx, userId));

    const [row] = await tx
      .insert(plotBuilds)
      .values({
        plotId: p.id,
        userId,
        toLevel: next.level,
        costCents: next.costCents,
        baseSeconds: next.seconds,
        startedAt: now,
        finishAt: new Date(now.getTime() + next.seconds * 1000),
      })
      .returning();
    // Primeiro os materiais: se faltarem, nada foi cobrado em Đ (e a transação inteira desfaz).
    await consumeMaterials(tx, userId, row!.id, next.materials);
    if (next.costCents > 0) {
      const account = await citizenAccountId(tx, userId);
      if (!account) throw new DomainError('NO_ACCOUNT', 'Conta cidadã não encontrada', 404);
      // Se faltar saldo, `transfer` lança INSUFFICIENT_FUNDS e a obra não é criada.
      await transfer(tx, {
        from: account,
        to: await systemAccountId(tx, 'treasury'),
        amountCents: next.costCents,
        reason: 'construction',
        description: `Obra: ${next.name} (${p.cnp})`,
        idempotencyKey: `build:${row!.id}`,
        refType: 'plot_build',
        refId: row!.id,
      });
    }
    await tx.insert(auditLog).values({
      actorId: userId,
      actorKind: 'user',
      action: 'plot.build_started',
      entity: 'plot',
      entityId: p.id,
      newData: {
        buildId: row!.id,
        toLevel: next.level,
        costCents: next.costCents,
        seconds: next.seconds,
        materials: next.materials,
      },
    });
    return view(row!, levels, maxParcels);
  });
}

/**
 * Usa parcelas de acelerador numa obra. O tipo precisa ser `construcao` ou `universal`.
 * Respeita o teto por obra; se a obra passar do fim com a redução, ela termina na hora.
 */
export async function accelerateBuild(
  db: Db,
  userId: string,
  buildId: string,
  kind: AcceleratorKind,
  units: number,
  now = new Date(),
): Promise<BuildView> {
  const [levels, maxParcels, divisor] = await Promise.all([
    buildLevels(db),
    getNumber(db, 'accelerators.max_parcels_per_project'),
    getNumber(db, 'accelerators.parcel_divisor'),
  ]);
  return db.transaction(async (tx) => {
    const [b] = await tx.select().from(plotBuilds).where(eq(plotBuilds.id, buildId)).for('update');
    if (!b || b.userId !== userId) throw new DomainError('BUILD_NOT_FOUND', 'Obra não encontrada', 404);
    if (b.status !== 'em_obra' || b.finishAt <= now)
      throw new DomainError('BUILD_DONE', 'Esta obra já terminou.', 409);
    const room = parcelsRoom(b.parcelsUsed, maxParcels);
    if (units > room)
      throw new DomainError(
        'ACCELERATOR_PROJECT_CAP',
        room
          ? `Esta obra aceita só mais ${room} parcela(s) de acelerador.`
          : 'Esta obra já recebeu o máximo de aceleradores.',
        422,
      );
    await useAccelerator(tx, {
      userId,
      kind,
      area: 'construcao',
      units,
      description: `Obra: ${levels.find((l) => l.level === b.toLevel)?.name ?? `nível ${b.toLevel}`}`,
      idempotencyKey: `acc:use:build:${b.id}:${b.parcelsUsed}`,
      refType: 'plot_build',
      refId: b.id,
    });
    const parcels = b.parcelsUsed + units;
    const reduced = Math.min(b.baseSeconds - 1, reductionSeconds(b.baseSeconds, parcels, divisor));
    const finishAt = new Date(b.startedAt.getTime() + (b.baseSeconds - reduced) * 1000);
    const [row] = await tx
      .update(plotBuilds)
      .set({ parcelsUsed: parcels, reducedSeconds: reduced, finishAt })
      .where(eq(plotBuilds.id, b.id))
      .returning();
    if (finishAt <= now) await complete(tx, row!, now);
    const [fresh] = await tx.select().from(plotBuilds).where(eq(plotBuilds.id, b.id));
    return view(fresh!, levels, maxParcels);
  });
}
