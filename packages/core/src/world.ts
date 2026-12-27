import {
  auditLog,
  plotBuilds,
  plots,
  productionRuns,
  profiles,
  townWorks,
  worldObjects,
  worldVersions,
  type Db,
} from '@nd/db';
import {
  placementProblem,
  PLACEMENT_MESSAGES,
  planGrowth,
  starterWorld,
  WORLD_SIZE,
  worldKind,
  type PlacementProblem,
  type WorldPlacement,
} from '@nd/shared';
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, ne, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';

export interface WorldObject extends WorldPlacement {
  id: string;
  label: string | null;
}

const columns = {
  id: worldObjects.id,
  kind: worldObjects.kind,
  x: worldObjects.x,
  y: worldObjects.y,
  rot: worldObjects.rot,
  label: worldObjects.label,
};

/** Edições do mapa são em série: duas pessoas não conseguem pôr coisas no mesmo lote ao mesmo tempo. */
export async function lockWorld(tx: Tx) {
  await tx.execute(sql`select pg_advisory_xact_lock(727002)`);
}

function assertPlacement(p: WorldPlacement, others: WorldPlacement[]) {
  const problem = placementProblem(p, others);
  if (problem) throw placementError(problem);
}
const placementError = (problem: PlacementProblem) =>
  new DomainError(problem, PLACEMENT_MESSAGES[problem], problem === 'OVERLAP' ? 409 : 400);

async function audit(
  tx: Tx,
  actorId: string,
  action: string,
  entityId: string | null,
  data: { old?: unknown; new?: unknown },
) {
  await tx.insert(auditLog).values({
    actorId,
    actorKind: 'user',
    action,
    entity: 'world',
    entityId,
    oldData: data.old,
    newData: data.new,
  });
}

export async function listWorld(db: Db): Promise<WorldObject[]> {
  return db.select(columns).from(worldObjects).orderBy(asc(worldObjects.y), asc(worldObjects.x));
}

export interface PlaceInput {
  kind: string;
  x: number;
  y: number;
  rot?: number;
  label?: string | null;
}

export async function placeObject(db: Db, actorId: string, input: PlaceInput): Promise<WorldObject> {
  if (worldKind(input.kind)?.work)
    throw new DomainError('TOWN_WORK', 'Este prédio nasce de uma obra do bairro', 409);
  return db.transaction(async (tx) => {
    await lockWorld(tx);
    const p = { kind: input.kind, x: input.x, y: input.y, rot: input.rot ?? 0 };
    assertPlacement(p, await tx.select(columns).from(worldObjects));
    const [row] = await tx
      .insert(worldObjects)
      .values({ ...p, label: input.label || null, createdBy: actorId })
      .returning(columns);
    await audit(tx, actorId, 'world.placed', row!.id, { new: row });
    return row!;
  });
}

export async function updateObject(
  db: Db,
  actorId: string,
  id: string,
  patch: { x?: number; y?: number; rot?: number; label?: string | null },
): Promise<WorldObject> {
  return db.transaction(async (tx) => {
    await lockWorld(tx);
    const [cur] = await tx.select(columns).from(worldObjects).where(eq(worldObjects.id, id));
    if (!cur) throw new DomainError('WORLD_OBJECT_NOT_FOUND', 'Elemento não encontrado', 404);
    const next = {
      kind: cur.kind,
      x: patch.x ?? cur.x,
      y: patch.y ?? cur.y,
      rot: patch.rot ?? cur.rot,
    };
    const problem = placementProblem(
      next,
      await tx.select(columns).from(worldObjects).where(ne(worldObjects.id, id)),
    );
    // Lote antigo num lugar guardado continua podendo girar e mudar de nome.
    const still = next.x === cur.x && next.y === cur.y;
    if (problem && !(problem === 'RESERVED' && still)) throw placementError(problem);
    const [row] = await tx
      .update(worldObjects)
      .set({
        x: next.x,
        y: next.y,
        rot: next.rot,
        label: patch.label === undefined ? cur.label : patch.label || null,
        updatedAt: new Date(),
      })
      .where(eq(worldObjects.id, id))
      .returning(columns);
    await audit(tx, actorId, 'world.updated', id, { old: cur, new: row });
    return row!;
  });
}

async function assertNoPlotOn(tx: Tx, objectId: string) {
  const [p] = await tx.select({ id: plots.id }).from(plots).where(eq(plots.worldObjectId, objectId));
  if (p)
    throw new DomainError(
      'LOT_OWNED',
      'Este lote é o terreno de um cidadão e não pode ser removido. Mover continua permitido.',
      409,
    );
}

export async function removeObject(db: Db, actorId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    await lockWorld(tx);
    await assertNoPlotOn(tx, id);
    if (await tx.$count(townWorks, eq(townWorks.worldObjectId, id)))
      throw new DomainError(
        'TOWN_WORK',
        'Este prédio é uma obra do bairro. Você pode mudar o lugar dele.',
        409,
      );
    const [row] = await tx.delete(worldObjects).where(eq(worldObjects.id, id)).returning(columns);
    if (!row) throw new DomainError('WORLD_OBJECT_NOT_FOUND', 'Elemento não encontrado', 404);
    await audit(tx, actorId, 'world.removed', id, { old: row });
  });
}

/**
 * Carrega o bairro inicial do piloto. Sem `replace`, só funciona com o mapa vazio
 * (para ninguém apagar o trabalho de modelagem sem querer).
 */
export async function loadStarterWorld(db: Db, actorId: string, opts: { replace: boolean }): Promise<number> {
  return db.transaction(async (tx) => {
    await lockWorld(tx);
    const [{ n }] = (await tx.select({ n: sql<number>`count(*)::int` }).from(worldObjects)) as [
      { n: number },
    ];
    if (n > 0 && !opts.replace)
      throw new DomainError('WORLD_NOT_EMPTY', 'O mapa já tem elementos. Confirme para substituir.', 409);
    const [{ placed }] = (await tx
      .select({ placed: count() })
      .from(plots)
      .where(isNotNull(plots.worldObjectId))) as [{ placed: number }];
    if (placed > 0)
      throw new DomainError(
        'WORLD_HAS_OWNERS',
        'Já há terrenos de cidadãos no mapa; o bairro não pode ser substituído. Edite os elementos um a um.',
        409,
      );
    const before = await tx.select(columns).from(worldObjects);
    if (n > 0) await tx.delete(worldObjects);
    const items = starterWorld().filter((p) => worldKind(p.kind));
    await tx.insert(worldObjects).values(items.map((p) => ({ ...p, createdBy: actorId })));
    const report = { removed: n, added: items.length };
    await tx.insert(worldVersions).values({ kind: 'modelo', snapshot: before, report, createdBy: actorId });
    await audit(tx, actorId, 'world.template_loaded', null, { new: report });
    return items.length;
  });
}

// ───────────────────────────── O mapa cresce (doc 52, seção 7) ─────────────────────────────

export interface GrowthReport {
  /** Terrenos e empresas no mapa, e quantos deles vão para a Recepção. */
  plots: number;
  companies: number;
  moved: number;
  /** O que está em andamento e continua no mesmo relógio. */
  runs: number;
  builds: number;
  newLots: number;
  removed: number;
  added: number;
}

type Reader = Pick<Tx, 'select' | 'execute'>;

async function growthOf(tx: Reader) {
  const objects = await tx.select(columns).from(worldObjects).orderBy(asc(worldObjects.id));
  if (!objects.length)
    throw new DomainError('WORLD_EMPTY', 'O mapa está vazio. Carregue o bairro inicial.', 409);
  const [done] = await tx.select({ id: worldVersions.id }).from(worldVersions).limit(1);
  if (done) throw new DomainError('WORLD_ALREADY_GROWN', 'O mapa novo já está no ar.', 409);
  const owned = await tx
    .select({ id: plots.id, objectId: plots.worldObjectId, purpose: plots.purpose })
    .from(plots)
    .where(isNotNull(plots.worldObjectId))
    .orderBy(asc(plots.createdAt), asc(plots.id));
  const has = new Set(owned.map((p) => p.objectId));
  const plan = planGrowth(objects.map((o) => ({ ...o, owned: has.has(o.id) })));
  if (!plan)
    throw new DomainError(
      'RECEPTION_FULL',
      'Há mais terrenos para mudar do que lotes na Recepção. Mova alguns antes, um a um.',
      409,
    );
  const [runs] = await tx
    .select({ n: count() })
    .from(productionRuns)
    .where(eq(productionRuns.status, 'em_producao'));
  const [builds] = await tx.select({ n: count() }).from(plotBuilds).where(eq(plotBuilds.status, 'em_obra'));
  const report: GrowthReport = {
    plots: owned.filter((p) => p.purpose === 'residencial').length,
    companies: owned.filter((p) => p.purpose === 'empresa').length,
    moved: plan.move.length,
    runs: runs!.n,
    builds: builds!.n,
    newLots: plan.add.filter((p) => p.kind === 'lote').length,
    removed: plan.remove.length,
    added: plan.add.length,
  };
  return { objects, plan, report };
}

/** Conferência antes da troca: nada é gravado. */
export async function previewGrowth(db: Db): Promise<GrowthReport> {
  return (await growthOf(db)).report;
}

/** Tudo o que é dos jogadores e não pode mudar na troca do mapa. */
async function belongings(tx: Reader): Promise<string> {
  const r = await tx.execute<{ v: string }>(sql`select concat_ws('|',
    (select md5(coalesce(string_agg(concat_ws(',', id, cnp, owner_user_id, status, purpose, level, world_object_id), ';' order by id), '')) from plots),
    (select md5(coalesce(string_agg(b::text, ';' order by b.id), '')) from plot_builds b),
    (select md5(coalesce(string_agg(c::text, ';' order by c.id), '')) from companies c),
    (select md5(coalesce(string_agg(p::text, ';' order by p.id), '')) from production_runs p where p.status = 'em_producao'),
    (select concat(count(*), ',', coalesce(sum(qty), 0)) from stock_entries),
    (select md5(coalesce(string_agg(o::text, ';' order by o.id), '')) from market_orders o where o.status = 'aberta')
  ) as v`);
  return r.rows[0]!.v;
}

/**
 * Troca o mapa pelo de 50 × 50. Terreno e empresa continuam no mesmo lote (mesmo id), então obra, produção,
 * estoque e anúncio nem percebem. Quem está onde entra uma obra vai para a Recepção.
 * Se qualquer coisa dos jogadores sair diferente, tudo é desfeito.
 */
export async function growWorld(db: Db, actorId: string): Promise<GrowthReport> {
  try {
    return await db.transaction(
      async (tx) => {
        await lockWorld(tx);
        const { objects, plan, report } = await growthOf(tx);
        const before = await belongings(tx);
        if (plan.remove.length) await tx.delete(worldObjects).where(inArray(worldObjects.id, plan.remove));
        const old = new Map(objects.map((o) => [o.id, o]));
        const now = new Date();
        const moves = plan.move.map((m) => ({
          id: m.id,
          from: { x: old.get(m.id)!.x, y: old.get(m.id)!.y },
          to: { x: m.x, y: m.y },
        }));
        for (const m of moves)
          await tx
            .update(worldObjects)
            .set({ ...m.to, updatedAt: now })
            .where(eq(worldObjects.id, m.id));
        for (let i = 0; i < plan.add.length; i += 500)
          await tx
            .insert(worldObjects)
            .values(plan.add.slice(i, i + 500).map((p) => ({ ...p, createdBy: actorId })));
        // Todos ganham uma mudança grátis, mesmo quem já tinha usado a sua no mapa pequeno.
        await tx.update(plots).set({ freeMoves: 1 }).where(isNotNull(plots.worldObjectId));
        if (moves.length)
          await tx
            .update(plots)
            .set({ relocatedAt: now })
            .where(
              inArray(
                plots.worldObjectId,
                moves.map((m) => m.id),
              ),
            );
        if ((await belongings(tx)) !== before)
          throw new DomainError(
            'WORLD_CHECK_FAILED',
            'A conferência não bateu e nada foi alterado. O mapa continua como estava.',
            500,
          );
        await tx
          .insert(worldVersions)
          .values({ kind: 'troca', snapshot: objects, report: { ...report, moves }, createdBy: actorId });
        await audit(tx, actorId, 'world.grown', null, { new: { ...report, moves } });
        return report;
      },
      // Uma foto só do começo ao fim: a conferência não confunde uma produção que terminou no meio.
      { isolationLevel: 'repeatable read' },
    );
  } catch (e) {
    const code =
      (e as { cause?: { code?: string }; code?: string }).cause?.code ?? (e as { code?: string }).code;
    if (code === '40001' || code === '23503' || code === '40P01')
      throw new DomainError(
        'WORLD_BUSY',
        'Alguém mexeu no mapa neste instante e nada foi alterado. Tente de novo.',
        409,
      );
    throw e;
  }
}

/** Quando o mapa cresceu (nulo antes da troca) e se o admin ainda pode trocar. */
export async function growthState(db: Db): Promise<{ grownAt: Date | null; canGrow: boolean }> {
  const [last] = await db
    .select({ kind: worldVersions.kind, at: worldVersions.createdAt })
    .from(worldVersions)
    .orderBy(desc(worldVersions.createdAt))
    .limit(1);
  return { grownAt: last?.kind === 'troca' ? last.at : null, canGrow: !last };
}

// ───────────────────────────── Terrenos (CNP) no mapa ─────────────────────────────

/** Terreno visto no mapa. O nome do dono só aparece se ele permitir (privacidade) ou se for o próprio. */
export interface MapPlot {
  objectId: string;
  cnp: string;
  status: string;
  mine: boolean;
  ownerName: string | null;
  /** Nível da construção (0 = terreno vazio). */
  level: number;
  /** Há obra em andamento: o mapa mostra o canteiro. */
  building: boolean;
}

export interface MyPlot {
  cnp: string;
  status: string;
  objectId: string | null;
  x: number | null;
  y: number | null;
  freeMoves: number;
  /** A troca do mapa levou este terreno para a Recepção. */
  relocatedAt: Date | null;
}

export async function mapPlots(db: Db, viewerId: string): Promise<MapPlot[]> {
  const rows = await db
    .select({
      objectId: plots.worldObjectId,
      cnp: plots.cnp,
      status: plots.status,
      owner: plots.ownerUserId,
      name: profiles.name,
      privacy: profiles.privacy,
      level: plots.level,
      building: sql<boolean>`exists(select 1 from plot_builds pb where pb.plot_id = ${plots.id} and pb.status = 'em_obra')`,
    })
    .from(plots)
    .leftJoin(profiles, eq(profiles.userId, plots.ownerUserId))
    // Lotes de empresa aparecem pelo mapCompanies (companies.ts), com nome e atividade.
    .where(and(isNotNull(plots.worldObjectId), eq(plots.purpose, 'residencial')));
  return rows.map((r) => {
    const mine = r.owner === viewerId;
    const show = mine || !!(r.privacy as { showNameOnPlot?: boolean } | null)?.showNameOnPlot;
    return {
      objectId: r.objectId!,
      cnp: r.cnp,
      status: r.status,
      mine,
      ownerName: show ? r.name : null,
      level: r.level,
      building: r.building,
    };
  });
}

export async function myPlots(db: Db, userId: string): Promise<MyPlot[]> {
  return (
    db
      .select({
        cnp: plots.cnp,
        status: plots.status,
        objectId: plots.worldObjectId,
        x: worldObjects.x,
        y: worldObjects.y,
        freeMoves: plots.freeMoves,
        relocatedAt: plots.relocatedAt,
      })
      .from(plots)
      .leftJoin(worldObjects, eq(worldObjects.id, plots.worldObjectId))
      // O lote de uma empresa encerrada voltou ao Estado: o registro fica só como histórico.
      .where(and(eq(plots.ownerUserId, userId), ne(plots.status, 'livre')))
      .orderBy(asc(plots.createdAt))
  );
}

/** Lotes livres no mapa e terrenos de cidadãos esperando lote (painel do admin). */
export async function lotStats(db: Db): Promise<{ freeLots: number; waitingPlots: number }> {
  const [free] = (await db
    .select({ n: count() })
    .from(worldObjects)
    .leftJoin(plots, eq(plots.worldObjectId, worldObjects.id))
    .where(and(eq(worldObjects.kind, 'lote'), isNull(plots.id)))) as [{ n: number }];
  const [waiting] = (await db
    .select({ n: count() })
    .from(plots)
    .where(and(isNotNull(plots.ownerUserId), isNull(plots.worldObjectId), ne(plots.status, 'livre')))) as [
    { n: number },
  ];
  return { freeLots: free.n, waitingPlots: waiting.n };
}

/**
 * O cidadão põe o terreno reservado num lote livre do mapa. Sem `objectId`, escolhe o lote livre
 * mais perto do centro. Um lote só recebe um terreno (trava do mundo + índice único).
 */
export async function claimLot(db: Db, userId: string, objectId: string | null): Promise<MyPlot> {
  return db.transaction(async (tx) => {
    await lockWorld(tx);
    const mine = await tx
      .select({
        id: plots.id,
        cnp: plots.cnp,
        objectId: plots.worldObjectId,
        freeMoves: plots.freeMoves,
      })
      .from(plots)
      .where(and(eq(plots.ownerUserId, userId), eq(plots.purpose, 'residencial')))
      .orderBy(asc(plots.createdAt))
      .for('update');
    if (!mine.length) throw new DomainError('NO_PLOT', 'Você ainda não tem terreno no CNP.', 404);
    const plot = mine.find((p) => !p.objectId);
    if (!plot) throw new DomainError('PLOT_ALREADY_PLACED', 'Seu terreno já está no mapa.', 409);

    const free = await freeLots(tx);
    let target: (typeof free)[number] | undefined;
    if (objectId) target = await freeLot(tx, free, objectId);
    else {
      const c = (WORLD_SIZE - 1) / 2;
      const d = (o: { x: number; y: number }) => (o.x - c) ** 2 + (o.y - c) ** 2;
      target = [...free].sort((a, b) => d(a) - d(b) || a.y - b.y || a.x - b.x)[0];
      if (!target)
        throw new DomainError(
          'NO_FREE_LOTS',
          'Os lotes livres acabaram. Seu terreno continua reservado no CNP até a abertura de novos lotes.',
          409,
        );
    }
    await tx
      .update(plots)
      .set({ worldObjectId: target.id, placedAt: new Date() })
      .where(eq(plots.id, plot.id));
    await tx.insert(auditLog).values({
      actorId: userId,
      actorKind: 'user',
      action: 'plot.placed',
      entity: 'plot',
      entityId: plot.id,
      newData: { cnp: plot.cnp, objectId: target.id, x: target.x, y: target.y },
    });
    return {
      cnp: plot.cnp,
      status: 'reservado',
      objectId: target.id,
      x: target.x,
      y: target.y,
      freeMoves: plot.freeMoves,
      relocatedAt: null,
    };
  });
}

async function freeLots(tx: Tx) {
  return tx
    .select({ id: worldObjects.id, x: worldObjects.x, y: worldObjects.y })
    .from(worldObjects)
    .leftJoin(plots, eq(plots.worldObjectId, worldObjects.id))
    .where(and(eq(worldObjects.kind, 'lote'), isNull(plots.id)));
}

/** O lote pedido, se estiver livre; senão, o motivo. */
async function freeLot(tx: Tx, free: Awaited<ReturnType<typeof freeLots>>, objectId: string) {
  const target = free.find((o) => o.id === objectId);
  if (target) return target;
  const [obj] = await tx
    .select({ kind: worldObjects.kind })
    .from(worldObjects)
    .where(eq(worldObjects.id, objectId));
  if (!obj) throw new DomainError('WORLD_OBJECT_NOT_FOUND', 'Elemento não encontrado', 404);
  if (obj.kind !== 'lote') throw new DomainError('NOT_A_LOT', 'Só dá para escolher um lote livre.', 400);
  throw new DomainError('LOT_TAKEN', 'Este lote já tem dono. Escolha outro.', 409);
}

/**
 * O dono muda o terreno ou a empresa para outro lote livre, de graça. Só o endereço muda: CNP, casa, obra,
 * produção e estoque vão junto, porque tudo aponta para o terreno, não para o lote.
 */
export async function moveLot(
  db: Db,
  userId: string,
  cnp: string,
  objectId: string,
): Promise<{ objectId: string }> {
  return db.transaction(async (tx) => {
    await lockWorld(tx);
    const [plot] = await tx
      .select()
      .from(plots)
      .where(and(eq(plots.cnp, cnp), eq(plots.ownerUserId, userId)))
      .for('update');
    if (!plot?.worldObjectId) throw new DomainError('NO_PLOT', 'Este terreno não está no mapa.', 404);
    if (plot.freeMoves < 1)
      throw new DomainError('NO_MOVES', 'Você já usou a mudança grátis deste terreno.', 409);
    const target = await freeLot(tx, await freeLots(tx), objectId);
    await tx
      .update(plots)
      .set({ worldObjectId: target.id, freeMoves: plot.freeMoves - 1, placedAt: new Date() })
      .where(eq(plots.id, plot.id));
    await tx.insert(auditLog).values({
      actorId: userId,
      actorKind: 'user',
      action: 'plot.moved',
      entity: 'plot',
      entityId: plot.id,
      oldData: { cnp, objectId: plot.worldObjectId },
      newData: { cnp, objectId: target.id, x: target.x, y: target.y },
    });
    return { objectId: target.id };
  });
}
