import { auditLog, createDb, prepareTestDatabase, profiles, seedDefaults, users } from '@nd/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bootstrapState,
  claimLot,
  completeOnboarding,
  loadStarterWorld,
  lotStats,
  mapPlots,
  myPlots,
  placeObject,
  removeObject,
  updateObject,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';

describe.skipIf(!baseUrl)('terrenos no mapa (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;
  let admin: string;

  async function citizen(name = 'Cidadã Teste') {
    const [u] = await db
      .insert(users)
      .values({ email: `t${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      { name, nickname: `t${n}`, bio: '', interests: [], trajectory: 'cidadao', birthDate: '1990-01-01' },
      { tz: TZ },
    );
    return u!.id;
  }
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'land');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const [u] = await db
      .insert(users)
      .values({ email: 'admin@teste.dev', roles: ['admin'] })
      .returning();
    admin = u!.id;
  });
  afterAll(async () => pool?.end());

  it('terreno nasce reservado sem lugar; escolhe um lote livre; um lote, um dono', async () => {
    const ana = await citizen('Ana');
    expect(await myPlots(db, ana)).toEqual([expect.objectContaining({ objectId: null, x: null })]);
    expect((await lotStats(db)).waitingPlots).toBeGreaterThanOrEqual(1);

    // Sem lotes no mapa: fica reservado e avisa.
    expect(await codeOf(claimLot(db, ana, null))).toBe('NO_FREE_LOTS');

    const lote = await placeObject(db, admin, { kind: 'lote', x: 5, y: 5 });
    const casa = await placeObject(db, admin, { kind: 'casa', x: 6, y: 5 });
    expect(await codeOf(claimLot(db, ana, casa.id))).toBe('NOT_A_LOT');

    const placed = await claimLot(db, ana, lote.id);
    expect(placed).toMatchObject({ objectId: lote.id, x: 5, y: 5 });
    expect(await codeOf(claimLot(db, ana, null))).toBe('PLOT_ALREADY_PLACED');

    const bia = await citizen('Bia');
    expect(await codeOf(claimLot(db, bia, lote.id))).toBe('LOT_TAKEN');

    const [log] = await db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.action, 'plot.placed'), eq(auditLog.actorId, ana)));
    expect(log?.newData).toMatchObject({ cnp: placed.cnp, x: 5, y: 5 });
  });

  it('“escolher para mim” pega o lote livre mais perto do centro', async () => {
    const longe = await placeObject(db, admin, { kind: 'lote', x: 1, y: 1 });
    const perto = await placeObject(db, admin, { kind: 'lote', x: 19, y: 20 });
    const caio = await citizen('Caio');
    expect((await claimLot(db, caio, null)).objectId).toBe(perto.id);
    const duda = await citizen('Duda');
    expect((await claimLot(db, duda, null)).objectId).toBe(longe.id);
  });

  it('concorrência: 6 pedidos para 2 lotes livres → 2 aceitos, sem lote com dois donos', async () => {
    await placeObject(db, admin, { kind: 'lote', x: 30, y: 30 });
    await placeObject(db, admin, { kind: 'lote', x: 32, y: 30 });
    const people = await Promise.all(Array.from({ length: 6 }, (_, i) => citizen(`P${i}`)));
    const results = await Promise.all(people.map((p) => codeOf(claimLot(db, p, null))));
    expect(results.filter((r) => r === 'ok')).toHaveLength(2);
    expect(results.filter((r) => r === 'NO_FREE_LOTS')).toHaveLength(4);
    const owners = (await mapPlots(db, admin)).map((p) => p.objectId);
    expect(new Set(owners).size).toBe(owners.length);
    expect((await lotStats(db)).freeLots).toBe(0);
  });

  it('privacidade: o nome do dono só aparece com permissão dele', async () => {
    const eva = await citizen('Eva');
    const lote = await placeObject(db, admin, { kind: 'lote', x: 10, y: 30 });
    await claimLot(db, eva, lote.id);
    const seen = async (viewer: string) => (await mapPlots(db, viewer)).find((p) => p.objectId === lote.id)!;

    expect(await seen(admin)).toMatchObject({ mine: false, ownerName: null });
    expect(await seen(eva)).toMatchObject({ mine: true, ownerName: 'Eva' });

    const [p] = await db.select().from(profiles).where(eq(profiles.userId, eva));
    await db
      .update(profiles)
      .set({ privacy: { ...(p!.privacy as object), showNameOnPlot: true } })
      .where(eq(profiles.userId, eva));
    expect(await seen(admin)).toMatchObject({ ownerName: 'Eva' });
  });

  it('admin: não remove lote com dono nem substitui o bairro; mover leva o terreno junto', async () => {
    const fabi = await citizen('Fabi');
    const lote = await placeObject(db, admin, { kind: 'lote', x: 12, y: 34 });
    await claimLot(db, fabi, lote.id);

    expect(await codeOf(removeObject(db, admin, lote.id))).toBe('LOT_OWNED');
    expect(await codeOf(loadStarterWorld(db, admin, { replace: true }))).toBe('WORLD_HAS_OWNERS');

    await updateObject(db, admin, lote.id, { x: 14 });
    expect(await myPlots(db, fabi)).toEqual([expect.objectContaining({ objectId: lote.id, x: 14, y: 34 })]);

    // Lote sem dono continua removível.
    const vazio = await placeObject(db, admin, { kind: 'lote', x: 16, y: 34 });
    expect(await codeOf(removeObject(db, admin, vazio.id))).toBe('ok');
  });
});
