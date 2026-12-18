import { auditLog, plots, profiles, worldObjects, type Db } from '@nd/db';
import {
  placementProblem,
  PLACEMENT_MESSAGES,
  starterWorld,
  WORLD_SIZE,
  worldKind,
  type WorldPlacement,
} from '@nd/shared';
import { and, asc, count, eq, isNotNull, isNull, ne, sql } from 'drizzle-orm';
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
  if (problem) throw new DomainError(problem, PLACEMENT_MESSAGES[problem], problem === 'OVERLAP' ? 409 : 400);
}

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
    assertPlacement(next, await tx.select(columns).from(worldObjects).where(ne(worldObjects.id, id)));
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
    if (n > 0) await tx.delete(worldObjects);
    const items = starterWorld().filter((p) => worldKind(p.kind));
    await tx.insert(worldObjects).values(items.map((p) => ({ ...p, createdBy: actorId })));
    await audit(tx, actorId, 'world.template_loaded', null, { new: { removed: n, added: items.length } });
    return items.length;
  });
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
  return db
    .select({
      cnp: plots.cnp,
      status: plots.status,
      objectId: plots.worldObjectId,
      x: worldObjects.x,
      y: worldObjects.y,
    })
    .from(plots)
    .leftJoin(worldObjects, eq(worldObjects.id, plots.worldObjectId))
    .where(eq(plots.ownerUserId, userId))
    .orderBy(asc(plots.createdAt));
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
    .where(and(isNotNull(plots.ownerUserId), isNull(plots.worldObjectId)))) as [{ n: number }];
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
      .select({ id: plots.id, cnp: plots.cnp, objectId: plots.worldObjectId })
      .from(plots)
      .where(eq(plots.ownerUserId, userId))
      .orderBy(asc(plots.createdAt))
      .for('update');
    if (!mine.length) throw new DomainError('NO_PLOT', 'Você ainda não tem terreno no CNP.', 404);
    const plot = mine.find((p) => !p.objectId);
    if (!plot) throw new DomainError('PLOT_ALREADY_PLACED', 'Seu terreno já está no mapa.', 409);

    const free = await tx
      .select({ id: worldObjects.id, x: worldObjects.x, y: worldObjects.y, kind: worldObjects.kind })
      .from(worldObjects)
      .leftJoin(plots, eq(plots.worldObjectId, worldObjects.id))
      .where(and(eq(worldObjects.kind, 'lote'), isNull(plots.id)));
    let target: (typeof free)[number] | undefined;
    if (objectId) {
      target = free.find((o) => o.id === objectId);
      if (!target) {
        const [obj] = await tx
          .select({ kind: worldObjects.kind })
          .from(worldObjects)
          .where(eq(worldObjects.id, objectId));
        if (!obj) throw new DomainError('WORLD_OBJECT_NOT_FOUND', 'Elemento não encontrado', 404);
        if (obj.kind !== 'lote')
          throw new DomainError('NOT_A_LOT', 'Só dá para escolher um lote livre.', 400);
        throw new DomainError('LOT_TAKEN', 'Este lote já tem dono. Escolha outro.', 409);
      }
    } else {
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
    return { cnp: plot.cnp, status: 'reservado', objectId: target.id, x: target.x, y: target.y };
  });
}
