import { auditLog, worldObjects, type Db } from '@nd/db';
import {
  placementProblem,
  PLACEMENT_MESSAGES,
  starterWorld,
  worldKind,
  type WorldPlacement,
} from '@nd/shared';
import { asc, eq, ne, sql } from 'drizzle-orm';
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
async function lockWorld(tx: Tx) {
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

export async function removeObject(db: Db, actorId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    await lockWorld(tx);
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
    if (n > 0) await tx.delete(worldObjects);
    const items = starterWorld().filter((p) => worldKind(p.kind));
    await tx.insert(worldObjects).values(items.map((p) => ({ ...p, createdBy: actorId })));
    await audit(tx, actorId, 'world.template_loaded', null, { new: { removed: n, added: items.length } });
    return items.length;
  });
}
