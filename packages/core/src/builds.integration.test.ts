import {
  acceleratorEntries,
  createDb,
  plotBuilds,
  prepareTestDatabase,
  seedDefaults,
  stockEntries,
  users,
} from '@nd/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  acceleratorBalance,
  accelerateBuild,
  balanceOf,
  bootstrapState,
  checkLedger,
  citizenAccountId,
  claimLot,
  completeDueBuilds,
  completeOnboarding,
  grantAccelerator,
  mapPlots,
  myBuilds,
  openCompany,
  systemAccountId,
  transfer,
  placeObject,
  startBuild,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date('2026-12-18T12:00:00Z');
const at = (s: number) => new Date(T0.getTime() + s * 1000);
const H = 3600;

describe.skipIf(!baseUrl)('aceleradores e obras no terreno (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let n = 0;

  async function citizen() {
    const [u] = await db
      .insert(users)
      .values({ email: `b${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Construtora',
        nickname: `b${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    return u!.id;
  }
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);
  const give = (userId: string, kind: 'universal' | 'producao', units: number, key: string) =>
    db.transaction((tx) =>
      grantAccelerator(tx, {
        userId,
        kind,
        units,
        reason: 'adjustment',
        description: 'teste',
        idempotencyKey: key,
      }),
    );

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'builds');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const [u] = await db
      .insert(users)
      .values({ email: 'admin-b@teste.dev', roles: ['admin'] })
      .returning();
    admin = u!.id;
  });
  afterAll(() => pool.end());

  it('obra com duração real, aceleradores proporcionais com teto de 1/3 e conclusão pelo job', async () => {
    const u = await citizen();
    const [state] = await myBuilds(db, u, T0);
    expect(state).toMatchObject({
      level: 0,
      placed: false,
      current: null,
      next: { level: 1, costCents: 500_00 },
    });
    expect(await codeOf(startBuild(db, u, state!.plotId, T0))).toBe('PLOT_NOT_PLACED');

    const lote = await placeObject(db, admin, { kind: 'lote', x: 3, y: 23 });
    await claimLot(db, u, lote.id);
    const b = await startBuild(db, u, state!.plotId, T0);
    expect(b).toMatchObject({ toLevel: 1, baseSeconds: 6 * H, parcelsRoom: 5, status: 'em_obra' });
    expect(b.finishAt).toBe(at(6 * H).toISOString());
    expect(await balanceOf(db, (await citizenAccountId(db, u))!)).toBe(0);
    expect(await codeOf(startBuild(db, u, state!.plotId, T0))).toBe('BUILD_IN_PROGRESS');

    // Sem parcelas; tipo errado; teto por obra.
    expect(await codeOf(accelerateBuild(db, u, b.id, 'universal', 1, at(60)))).toBe(
      'ACCELERATOR_INSUFFICIENT',
    );
    expect(await give(u, 'universal', 7, 'k1')).toBe(true);
    expect(await give(u, 'universal', 7, 'k1')).toBe(false); // mesma chave não duplica
    await give(u, 'producao', 2, 'k2');
    expect(await codeOf(accelerateBuild(db, u, b.id, 'producao', 1, at(60)))).toBe('ACCELERATOR_WRONG_AREA');

    const a1 = await accelerateBuild(db, u, b.id, 'universal', 3, at(60));
    expect(a1.reducedSeconds).toBe(72 * 60); // 6 h × 3 ÷ 15
    expect(a1.finishAt).toBe(at(6 * H - 72 * 60).toISOString());
    expect(await codeOf(accelerateBuild(db, u, b.id, 'universal', 3, at(90)))).toBe(
      'ACCELERATOR_PROJECT_CAP',
    );
    const a2 = await accelerateBuild(db, u, b.id, 'universal', 2, at(90));
    expect(a2).toMatchObject({ reducedSeconds: 2 * H, parcelsUsed: 5, parcelsRoom: 0 });
    expect(await codeOf(accelerateBuild(db, u, b.id, 'universal', 1, at(100)))).toBe(
      'ACCELERATOR_PROJECT_CAP',
    );
    expect(await acceleratorBalance(db, u)).toMatchObject({ universal: 2, producao: 2, construcao: 0 });

    // Antes do fim nada muda; no fim o job conclui e o terreno sobe de nível.
    expect(await completeDueBuilds(db, at(4 * H - 1))).toBe(0);
    expect((await mapPlots(db, u)).find((p) => p.objectId === lote.id)).toMatchObject({
      level: 0,
      building: true,
    });
    expect(await completeDueBuilds(db, at(4 * H))).toBe(1);
    const [after] = await myBuilds(db, u, at(4 * H));
    expect(after).toMatchObject({ level: 1, levelName: 'Casa simples', current: null, next: { level: 2 } });
    expect((await mapPlots(db, u)).find((p) => p.objectId === lote.id)).toMatchObject({
      level: 1,
      building: false,
      status: 'construido',
    });

    // O nível 2 exige tábua das empresas do dono: sem estoque nada é criado (F5-8).
    expect(await codeOf(startBuild(db, u, state!.plotId, at(5 * H)))).toBe('MATERIALS_MISSING');
    const open = await db.select().from(plotBuilds).where(eq(plotBuilds.status, 'em_obra'));
    expect(open).toHaveLength(0);
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('materiais: a obra consome o estoque das empresas do dono (F5-8)', async () => {
    const u = await citizen();
    const lote = await placeObject(db, admin, { kind: 'lote', x: 6, y: 23 });
    await claimLot(db, u, lote.id);
    const [state] = await myBuilds(db, u, T0);
    await startBuild(db, u, state!.plotId, T0);
    expect(await completeDueBuilds(db, at(6 * H))).toBeGreaterThan(0);

    // Sem empresa: o nível 2 pede 100 de tábua e o estado mostra o que falta.
    const [st] = await myBuilds(db, u, at(7 * H));
    expect(st!.next).toMatchObject({ level: 2, materials: { tabua: 100 } });
    expect(st!.materialsOwned.tabua).toBe(0);
    expect(await codeOf(startBuild(db, u, st!.plotId, at(7 * H)))).toBe('MATERIALS_MISSING');

    // Com empresa e estoque, a obra consome a tábua (motivo `obra`) e cobra o Đ.
    await db.transaction(async (tx) =>
      transfer(tx, {
        from: await systemAccountId(tx, 'treasury'),
        to: (await citizenAccountId(tx, u))!,
        amountCents: 20000_00,
        reason: 'adjustment',
        description: 'teste',
        idempotencyKey: 'fund-f58',
      }),
    );
    const lote2 = await placeObject(db, admin, { kind: 'lote', x: 7, y: 23 });
    const co = await openCompany(db, u, { name: 'Serraria Teste', activity: 'serraria', objectId: lote2.id });
    await db.insert(stockEntries).values({
      companyId: co.id,
      product: 'tabua',
      qty: 150,
      reason: 'ajuste',
      idempotencyKey: 'seed-tabua-f58',
    });
    expect((await myBuilds(db, u, at(7 * H)))[0]!.materialsOwned.tabua).toBe(150);
    // O que entra na empresa soma na hora para a casa; o que vai para um anúncio de venda sai da conta.
    await db.insert(stockEntries).values([
      { companyId: co.id, product: 'tabua', qty: 30, reason: 'compra', idempotencyKey: 'mais-tabua-f58' },
      { companyId: co.id, product: 'tabua', qty: -30, reason: 'reserva', idempotencyKey: 'anuncio-f58' },
    ]);
    expect((await myBuilds(db, u, at(7 * H)))[0]!.materialsOwned.tabua).toBe(150);
    const before = await balanceOf(db, (await citizenAccountId(db, u))!);
    const b = await startBuild(db, u, st!.plotId, at(7 * H));
    expect(b.toLevel).toBe(2);
    expect((await myBuilds(db, u, at(7 * H)))[0]!.materialsOwned.tabua).toBe(50);
    expect(await balanceOf(db, (await citizenAccountId(db, u))!)).toBeLessThan(before);
    const rows = await db.select().from(stockEntries).where(eq(stockEntries.reason, 'obra'));
    expect(rows.some((r) => r.companyId === co.id && r.qty === -100)).toBe(true);
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('acelerador que passa do fim conclui a obra na hora; o inventário é somente inserção', async () => {
    const u = await citizen();
    const lote = await placeObject(db, admin, { kind: 'lote', x: 4, y: 23 });
    await claimLot(db, u, lote.id);
    const [state] = await myBuilds(db, u, T0);
    const b = await startBuild(db, u, state!.plotId, T0);
    await give(u, 'universal', 5, 'k3');
    // Faltando 1 h, 5 parcelas tiram 2 h: termina na hora.
    const done = await accelerateBuild(db, u, b.id, 'universal', 5, at(5 * H));
    expect(done.status).toBe('concluida');
    expect((await myBuilds(db, u, at(5 * H)))[0]!.level).toBe(1);

    await expect(db.execute(sql`update accelerator_entries set units = 99`)).rejects.toThrow();
    await expect(db.delete(acceleratorEntries)).rejects.toThrow();
  });
});
