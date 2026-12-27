import {
  auditLog,
  companies,
  createDb,
  econSnapshots,
  marketReferences,
  marketTrades,
  prepareTestDatabase,
  seedDefaults,
  settings,
  stockEntries,
  users,
} from '@nd/db';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  applyPricePlan,
  bootstrapState,
  companyConfig,
  completeOnboarding,
  economySnapshot,
  gameDate,
  myCompanies,
  myOrders,
  openCompany,
  placeObject,
  placeOrder,
  systemAccountId,
  citizenAccountId,
  transfer,
  updateMarketReferences,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const DAY = 86_400_000;
// `created_at` é a hora real do banco: o teste da troca precisa andar junto com ela.
const NOW = new Date();
const opts = (days = 0) => ({ tz: TZ, now: new Date(NOW.getTime() + days * DAY) });
const iso = (days: number) => gameDate(opts(days).now, TZ);

/** Troca da tabela de preços num banco que já estava em uso (doc 46, etapa 1). */
describe.skipIf(!baseUrl)('preços novos num banco em uso (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let n = 0;

  async function company(activity: 'fazenda' | 'moinho') {
    const [u] = await db
      .insert(users)
      .values({ email: `pp${++n}@teste.dev` })
      .returning({ id: users.id });
    const id = u!.id;
    await completeOnboarding(
      db,
      id,
      {
        name: 'Dono',
        nickname: `pp${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      opts(-3),
    );
    await db.transaction(async (tx) =>
      transfer(tx, {
        from: await systemAccountId(tx, 'treasury'),
        to: (await citizenAccountId(tx, id))!,
        amountCents: 1000_00,
        reason: 'adjustment',
        description: 't',
        idempotencyKey: `pp-${n}`,
      }),
    );
    const lot = await placeObject(db, admin, { kind: 'lote', x: 5 + n * 2, y: 5 });
    const c = await openCompany(db, id, { name: `Empresa ${n}`, activity, objectId: lot.id });
    await db.insert(stockEntries).values({
      companyId: c.id,
      product: 'trigo',
      qty: 500,
      reason: 'ajuste',
      idempotencyKey: `pp-stock-${n}`,
    });
    return { userId: id, id: c.id };
  }

  beforeAll(async () => {
    ({ db, pool } = createDb(await prepareTestDatabase(baseUrl!, 'priceplan')));
    await seedDefaults(db);
    const set = (key: string, value: unknown) =>
      db.update(settings).set({ value }).where(eq(settings.key, key));
    await set('market.reference_prices', {
      trigo: 20,
      farinha: 50,
      pao: 40,
      madeira: 30,
      tabua: 80,
      minerio: 40,
      aco: 150,
      pao_especial: 260,
      moveis: 650,
      maquinas: 800,
    });
    await set('payroll.margin_pct', 60);
    await db.insert(settings).values({
      key: 'cne.staff_bonus_pct',
      value: 5,
      description: 'antigo',
      status: 'ilustrativo',
      ref: '',
    });
    await bootstrapState(db);
    const [u] = await db
      .insert(users)
      .values({ email: 'admin-pp@teste.dev', roles: ['admin'] })
      .returning();
    admin = u!.id;
  });
  afterAll(() => pool.end());

  it('vale uma vez, e o passado não puxa os preços novos', async () => {
    const [a, b] = [await company('fazenda'), await company('moinho')];
    // Referência já formada por jogadores, 40 negociações a Đ0,22 e um retrato com a cesta antiga.
    await db
      .insert(marketReferences)
      .values({ day: iso(-1), product: 'trigo', priceMilli: 22_000, trades: 20 });
    await db.insert(marketTrades).values(
      Array.from({ length: 40 }, (_, i) => ({
        id: randomUUID(),
        day: iso(-20 + Math.floor(i / 3)),
        product: 'trigo' as const,
        qty: 10,
        unitPriceCents: 22,
        totalCents: 220,
        taxCents: 11,
        buyerCompanyId: b.id,
        sellerCompanyId: a.id,
      })),
    );
    expect((await companyConfig(db)).prices.trigo).toBe(22);
    await economySnapshot(db, opts(-1));

    const old = await placeOrder(
      db,
      a.userId,
      { companyId: a.id, side: 'venda', product: 'trigo', qty: 200, limitPriceCents: 25 },
      opts(),
    );
    expect(old.order.status).toBe('aberta');
    // Faixa do pão: 40 ± 20% antes, 130 ± 20% depois. Esta compra também sai, e libera o caixa.
    await placeOrder(
      db,
      b.userId,
      { companyId: b.id, side: 'compra', product: 'pao', qty: 10, limitPriceCents: 40 },
      opts(),
    );

    const runs = await Promise.all([1, 2].map(() => applyPricePlan(db)));
    expect(runs.filter((r) => r.applied)).toEqual([{ applied: true, ordersCancelled: 2 }]);

    const cfg = await companyConfig(db);
    expect(cfg.prices).toMatchObject({ trigo: 60, farinha: 170, pao: 130, aco: 220 });
    expect(cfg).toMatchObject({ payrollMarginPct: 20, teamBonusPct: 60 });
    expect(await myOrders(db, a.id)).toHaveLength(0);
    expect((await myCompanies(db, a.userId, opts()))[0]!.stock.trigo).toBe(500);
    expect((await myCompanies(db, b.userId, opts()))[0]!.committedCents).toBe(0);
    expect(await db.select().from(settings).where(eq(settings.key, 'cne.staff_bonus_pct'))).toHaveLength(0);
    expect(
      (await db.select().from(auditLog).where(eq(auditLog.entityId, 'market.reference_prices'))).map(
        (l) => l.action,
      ),
    ).toEqual(expect.arrayContaining(['setting.updated', 'price_plan.applied']));

    // No dia seguinte, as negociações antigas não mexem na referência nem viram inflação.
    await updateMarketReferences(db, opts(1));
    expect((await companyConfig(db)).prices.trigo).toBe(60);
    await economySnapshot(db, opts(1));
    const [snap] = await db
      .select()
      .from(econSnapshots)
      .where(eq(econSnapshots.day, iso(1)));
    expect(snap).toMatchObject({ inflationBps: null, band: 'estavel' });

    // Depois, o que o admin mudar fica.
    await db.update(settings).set({ value: 25 }).where(eq(settings.key, 'payroll.margin_pct'));
    expect(await applyPricePlan(db)).toEqual({ applied: false, ordersCancelled: 0 });
    expect((await companyConfig(db)).payrollMarginPct).toBe(25);
    expect((await db.select().from(companies)).every((c) => c.status === 'ativa')).toBe(true);
  });
});
