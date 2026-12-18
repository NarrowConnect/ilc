import {
  companies,
  createDb,
  prepareTestDatabase,
  rewardGrants,
  seedDefaults,
  stockEntries,
  users,
} from '@nd/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  accelerateRun,
  balanceOf,
  bootstrapState,
  checkLedger,
  citizenAccountId,
  completeDueRuns,
  completeOnboarding,
  grantAccelerator,
  mapCompanies,
  mapPlots,
  marketToday,
  moveCompanyMoney,
  myBuilds,
  myCompanies,
  openCompany,
  placeObject,
  startRun,
  systemAccountId,
  tradeWithMarket,
  transfer,
  upgradeCompany,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date('2026-12-18T12:00:00Z');
const at = (s: number) => new Date(T0.getTime() + s * 1000);
const H = 3600;
const opts = (now = T0) => ({ tz: TZ, now });

describe.skipIf(!baseUrl)('empresas e Mercado Nacional (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let n = 0;

  async function citizen() {
    const [u] = await db
      .insert(users)
      .values({ email: `e${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Empresária',
        nickname: `e${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    return u!.id;
  }
  /** Ajuste do Tesouro para a carteira (só no teste, para ter saldo). */
  const fund = async (userId: string, cents: number, key: string) =>
    db.transaction(async (tx) =>
      transfer(tx, {
        from: await systemAccountId(tx, 'treasury'),
        to: (await citizenAccountId(tx, userId))!,
        amountCents: cents,
        reason: 'adjustment',
        description: 'teste',
        idempotencyKey: key,
      }),
    );
  const wallet = async (userId: string) => balanceOf(db, (await citizenAccountId(db, userId))!);
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'companies');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const [u] = await db
      .insert(users)
      .values({ email: 'admin-e@teste.dev', roles: ['admin'] })
      .returning();
    admin = u!.id;
  });
  afterAll(() => pool.end());

  it('abrir: compra o lote e põe o capital na conta da empresa; sem saldo nada é criado', async () => {
    const u = await citizen();
    const lote = await placeObject(db, admin, { kind: 'lote', x: 5, y: 5 });
    const input = { name: 'Fazenda Sol', activity: 'fazenda' as const, objectId: lote.id };
    // Đ500 iniciais não cobrem lote (Đ100) + capital (Đ500).
    expect(await codeOf(openCompany(db, u, input))).toBe('INSUFFICIENT_FUNDS');
    expect(await db.select().from(companies)).toHaveLength(0);
    expect(await codeOf(openCompany(db, u, { ...input, name: 'ab' }))).toBe('BAD_NAME');

    await fund(u, 1000_00, 'f1');
    const co = await openCompany(db, u, input);
    expect(co.cne).toMatch(/^CNE-\d{6}$/);
    expect(await wallet(u)).toBe(1500_00 - 600_00);
    expect(await codeOf(openCompany(db, u, { ...input, objectId: null }))).toBe('COMPANY_LIMIT');

    const [view] = await myCompanies(db, u, opts());
    expect(view).toMatchObject({ name: 'Fazenda Sol', level: 1, balanceCents: 500_00, objectId: lote.id });
    expect(view!.stock).toEqual({ trigo: 0, farinha: 0, pao: 0 });
    // No mapa aparece como empresa, não como terreno residencial; e não entra nas obras da casa.
    expect((await mapCompanies(db, u)).find((c) => c.objectId === lote.id)).toMatchObject({
      name: 'Fazenda Sol',
      activityName: 'Fazenda',
      mine: true,
      producing: false,
    });
    expect((await mapPlots(db, u)).some((p) => p.objectId === lote.id)).toBe(false);
    expect((await myBuilds(db, u, T0)).map((b) => b.cnp)).not.toContain(view!.cnp);
  });

  it('produzir: ciclo de tempo real, aceleradores de produção, job conclui e o estoque é só inserção', async () => {
    const u = await citizen();
    await fund(u, 1000_00, 'f2');
    await placeObject(db, admin, { kind: 'lote', x: 7, y: 5 });
    const { id } = await openCompany(db, u, { name: 'Campo Verde', activity: 'fazenda' });

    const run = await startRun(db, u, id, opts());
    expect(run).toMatchObject({ inputQty: 0, outputProduct: 'trigo', outputQty: 100, bonusPct: 0 });
    expect(run.finishAt).toBe(at(8 * H).toISOString());
    expect(await codeOf(startRun(db, u, id, opts()))).toBe('RUN_IN_PROGRESS');

    await db.transaction((tx) =>
      grantAccelerator(tx, {
        userId: u,
        kind: 'producao',
        units: 2,
        reason: 'adjustment',
        description: 't',
        idempotencyKey: 'p2',
      }),
    );
    await db.transaction((tx) =>
      grantAccelerator(tx, {
        userId: u,
        kind: 'construcao',
        units: 1,
        reason: 'adjustment',
        description: 't',
        idempotencyKey: 'c1',
      }),
    );
    expect(await codeOf(accelerateRun(db, u, run.id, 'construcao', 1, at(60)))).toBe(
      'ACCELERATOR_WRONG_AREA',
    );
    const fast = await accelerateRun(db, u, run.id, 'producao', 2, at(60));
    expect(fast.reducedSeconds).toBe(64 * 60); // 8 h × 2 ÷ 15

    expect(await completeDueRuns(db, at(6 * H))).toBe(0);
    expect(await completeDueRuns(db, at(8 * H - 64 * 60))).toBeGreaterThanOrEqual(1);
    const [view] = await myCompanies(db, u, opts(at(8 * H)));
    expect(view!.stock.trigo).toBe(100);
    expect(view!.current).toBeNull();
    expect(view!.recent[0]).toMatchObject({ status: 'concluida', outputQty: 100 });

    await expect(
      db.execute(sql`update stock_entries set qty = 999 where company_id = ${id}`),
    ).rejects.toThrow();
    await expect(db.delete(stockEntries).where(eq(stockEntries.companyId, id))).rejects.toThrow();
  });

  it('Mercado Nacional: vende a preço de referência, cota diária, compra insumo com margem; moinho com bônus de atividade', async () => {
    const farmer = await citizen();
    await fund(farmer, 1000_00, 'f3');
    await placeObject(db, admin, { kind: 'lote', x: 9, y: 5 });
    const farm = await openCompany(db, farmer, { name: 'Sítio Alto', activity: 'fazenda' });
    await startRun(db, farmer, farm.id, opts());
    await completeDueRuns(db, at(8 * H));
    const day2 = at(9 * H);

    // Trigo: Đ0,20 por kg; demanda do dia = 100 mil ÷ 1000 × 10 = 1.000 kg.
    const before = await marketToday(db, opts(day2));
    const trigo = before.find((p) => p.product === 'trigo')!;
    expect(trigo).toMatchObject({ priceCents: 20, supplyPriceCents: 24, demand: 1000, supply: 2000 });
    const sold = await tradeWithMarket(
      db,
      farmer,
      { companyId: farm.id, product: 'trigo', qty: 60, side: 'venda' },
      opts(day2),
    );
    expect(sold.totalCents).toBe(12_00);
    expect(
      await codeOf(
        tradeWithMarket(
          db,
          farmer,
          { companyId: farm.id, product: 'trigo', qty: 50, side: 'venda' },
          opts(day2),
        ),
      ),
    ).toBe('STOCK_INSUFFICIENT');
    expect((await marketToday(db, opts(day2))).find((p) => p.product === 'trigo')!.demandLeft).toBe(
      trigo.demandLeft - 60,
    );

    const miller = await citizen();
    await fund(miller, 1000_00, 'f4');
    await placeObject(db, admin, { kind: 'lote', x: 11, y: 5 });
    const mill = await openCompany(db, miller, { name: 'Moinho Bom', activity: 'moinho' });
    expect(await codeOf(startRun(db, miller, mill.id, opts(day2)))).toBe('STOCK_INSUFFICIENT');
    expect(
      await codeOf(
        tradeWithMarket(
          db,
          miller,
          { companyId: mill.id, product: 'trigo', qty: 5000, side: 'compra' },
          opts(day2),
        ),
      ),
    ).toBe('MARKET_QUOTA');
    const bought = await tradeWithMarket(
      db,
      miller,
      { companyId: mill.id, product: 'trigo', qty: 100, side: 'compra' },
      opts(day2),
    );
    expect(bought.totalCents).toBe(24_00);

    // Ativo no dia (concluiu alguma atividade) → +20% no ciclo.
    await db
      .insert(rewardGrants)
      .values({ userId: miller, day: '2026-12-18', source: 'minigame', requestedCents: 0, grantedCents: 0 });
    const r = await startRun(db, miller, mill.id, opts(day2));
    expect(r).toMatchObject({
      inputProduct: 'trigo',
      inputQty: 100,
      outputProduct: 'farinha',
      outputQty: 96,
      bonusPct: 20,
    });
    const [mv] = await myCompanies(db, miller, opts(day2));
    expect(mv!.stock.trigo).toBe(0);
    expect(mv!.balanceCents).toBe(500_00 - 24_00);
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('nível e dinheiro: subir de nível sai da conta da empresa e dobra a produção; aporte e retirada', async () => {
    const u = await citizen();
    await fund(u, 5000_00, 'f5');
    await placeObject(db, admin, { kind: 'lote', x: 13, y: 5 });
    const { id } = await openCompany(db, u, { name: 'Granja Nova', activity: 'fazenda' });
    expect(await codeOf(upgradeCompany(db, u, id))).toBe('INSUFFICIENT_FUNDS');
    await moveCompanyMoney(db, u, id, 'aportar', 2100_00); // 500 + 2.100 − 2.500 = Đ100 na empresa
    expect(await upgradeCompany(db, u, id)).toEqual({ level: 2 });
    const run = await startRun(db, u, id, opts());
    expect(run.outputQty).toBe(200);

    const other = await citizen();
    expect(await codeOf(moveCompanyMoney(db, other, id, 'retirar', 1))).toBe('COMPANY_NOT_FOUND');
    const w = await wallet(u);
    await moveCompanyMoney(db, u, id, 'retirar', 10_00);
    expect(await wallet(u)).toBe(w + 10_00);
    expect(await codeOf(moveCompanyMoney(db, u, id, 'retirar', 1_000_000_00))).toBe('INSUFFICIENT_FUNDS');
    expect((await checkLedger(db)).ok).toBe(true);
  });
});
