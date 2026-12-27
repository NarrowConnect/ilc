import {
  accounts,
  auditLog,
  companies,
  createDb,
  plots,
  prepareTestDatabase,
  productionRuns,
  seedDefaults,
  stockEntries,
  users,
  worldObjects,
  worldVersions,
} from '@nd/db';
import { starterWorld } from '@nd/shared';
import { eq, isNotNull } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bootstrapState,
  claimLot,
  completeOnboarding,
  growthState,
  growWorld,
  listWorld,
  moveLot,
  myPlots,
  openCompany,
  placeObject,
  previewGrowth,
  startRun,
  systemAccountId,
  transfer,
  updateObject,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';

describe.skipIf(!baseUrl)('o mapa cresce sem perder nada (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let n = 0;
  let ana: string;
  let bia: string;
  let firm: string;
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);
  const at = async (x: number, y: number) => (await listWorld(db)).find((o) => o.x === x && o.y === y)!;
  const plotOf = async (user: string, purpose: 'residencial' | 'empresa') =>
    (await db.select().from(plots).where(eq(plots.ownerUserId, user))).find((p) => p.purpose === purpose)!;

  async function citizen(name: string) {
    const [u] = await db
      .insert(users)
      .values({ email: `g${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      { name, nickname: `g${n}`, bio: '', interests: [], trajectory: 'cidadao', birthDate: '1990-01-01' },
      { tz: TZ },
    );
    return u!.id;
  }

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'growth');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const [u] = await db
      .insert(users)
      .values({ email: 'admin@teste.dev', roles: ['admin'] })
      .returning();
    admin = u!.id;
    // O mapa de 40 × 40, como está no ar: sem os lotes e as ruas novas.
    await db.insert(worldObjects).values(
      starterWorld()
        .filter((p) => p.x < 40 && p.y < 40 && !(p.kind === 'lote' && (p.x > 9 || p.y > 29)))
        .map((p) => ({ ...p, createdBy: admin })),
    );
    ana = await citizen('Ana');
    bia = await citizen('Bia');
    await claimLot(db, ana, (await at(1, 21)).id);
    // Bia ganhou um lote onde vai entrar a delegacia: lugar guardado hoje, livre quando ela chegou.
    await db.delete(worldObjects).where(eq(worldObjects.id, (await at(22, 32))?.id ?? admin));
    const [site] = await db.insert(worldObjects).values({ kind: 'lote', x: 22, y: 32 }).returning();

    const [acc] = await db.select().from(accounts).where(eq(accounts.ownerUserId, bia));
    await db.transaction(async (tx) =>
      transfer(tx, {
        from: await systemAccountId(tx, 'treasury'),
        to: acc!.id,
        amountCents: 500_000,
        reason: 'adjustment',
        description: 'Saldo do teste',
        idempotencyKey: 'teste:bia',
      }),
    );
    firm = (await openCompany(db, bia, { name: 'Roça da Bia', activity: 'fazenda', objectId: site!.id })).id;
    await startRun(db, bia, firm, { tz: TZ });
    await updateObject(db, admin, (await at(11, 11)).id, { label: 'Palácio da Alvorada' });
  });
  afterAll(async () => pool?.end());

  it('a conferência conta tudo e não grava nada', async () => {
    const before = await listWorld(db);
    expect(await growthState(db)).toEqual({ grownAt: null, canGrow: true });
    expect(await previewGrowth(db)).toMatchObject({ plots: 1, companies: 1, moved: 1, runs: 1, newLots: 74 });
    expect(await listWorld(db)).toEqual(before);
    expect(await db.select().from(worldVersions)).toEqual([]);
  });

  it('terreno, empresa, produção e estoque ficam iguais; quem estava no caminho vai para a Recepção', async () => {
    const data = async () => ({
      plots: (await db.select().from(plots).where(isNotNull(plots.worldObjectId)))
        .map((p) => [p.id, p.cnp, p.worldObjectId, p.level, p.status])
        .sort(),
      companies: await db.select().from(companies),
      runs: await db.select().from(productionRuns),
      stock: await db.select().from(stockEntries),
    });
    const before = await data();
    const old = await listWorld(db);
    await moveLot(db, ana, (await plotOf(ana, 'residencial')).cnp, (await at(3, 21)).id);
    const beforeMoves = await data();
    const report = await growWorld(db, admin);
    expect(await data()).toEqual(beforeMoves);
    expect(before.runs).toEqual(beforeMoves.runs);
    expect(report).toMatchObject({ moved: 1, runs: 1 });

    const map = await listWorld(db);
    expect(map.find((o) => o.label === 'Palácio da Alvorada')).toMatchObject({ x: 11, y: 11 });
    expect(Math.max(...map.map((o) => o.x))).toBe(49);
    const [firmPlot] = (await myPlots(db, bia)).filter((p) => p.objectId);
    expect(firmPlot).toMatchObject({ x: 11, y: 31, freeMoves: 1, relocatedAt: expect.any(Date) });
    // A mudança usada antes da troca volta a valer.
    expect((await myPlots(db, ana))[0]).toMatchObject({ x: 3, y: 21, freeMoves: 1, relocatedAt: null });

    const [version] = await db.select().from(worldVersions);
    expect(version!.snapshot).toHaveLength(old.length);
    const [log] = await db.select().from(auditLog).where(eq(auditLog.action, 'world.grown'));
    expect(log!.newData).toMatchObject({ moves: [{ from: { x: 22, y: 32 }, to: { x: 11, y: 31 } }] });
    expect(await codeOf(growWorld(db, admin))).toBe('WORLD_ALREADY_GROWN');
    expect((await growthState(db)).canGrow).toBe(false);
  });

  it('mudança: uma vez, só para lote livre, só do dono, e a produção continua', async () => {
    const plot = await plotOf(bia, 'empresa');
    const free = await at(31, 21);
    const taken = await at(3, 21);
    expect(await codeOf(moveLot(db, ana, plot.cnp, free.id))).toBe('NO_PLOT');
    expect(await codeOf(moveLot(db, bia, plot.cnp, taken.id))).toBe('LOT_TAKEN');
    expect(await codeOf(moveLot(db, bia, plot.cnp, (await at(11, 11)).id))).toBe('NOT_A_LOT');
    const runs = await db.select().from(productionRuns);
    // Dois toques ao mesmo tempo: só um vale.
    const twice = await Promise.all([1, 2].map(() => codeOf(moveLot(db, bia, plot.cnp, free.id))));
    expect(twice.sort()).toEqual(['NO_MOVES', 'ok']);
    expect((await plotOf(bia, 'empresa')).worldObjectId).toBe(free.id);
    expect(await db.select().from(productionRuns)).toEqual(runs);
    // O lote antigo volta a ficar livre.
    expect(await codeOf(claimLot(db, bia, (await at(11, 31)).id))).toBe('ok');
  });

  it('lugar guardado: ninguém põe lote, e lote antigo ali ainda pode ser renomeado', async () => {
    const [spot] = await db.insert(worldObjects).values({ kind: 'lote', x: 31, y: 12 }).returning();
    expect(await codeOf(updateObject(db, admin, spot!.id, { label: 'Antigo' }))).toBe('ok');
    expect(await codeOf(updateObject(db, admin, spot!.id, { x: 32 }))).toBe('RESERVED');
    expect(await codeOf(placeObject(db, admin, { kind: 'lote', x: 41, y: 12 }))).toBe('RESERVED');
  });
});
