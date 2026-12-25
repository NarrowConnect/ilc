import {
  companies,
  companyStaff,
  companyStatements,
  companyTaxPeriods,
  createDb,
  prepareTestDatabase,
  plots,
  rewardGrants,
  marketTrades,
  settings,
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
  closeCompanyDays,
  companyConfig,
  companyStatementViews,
  completeDueRuns,
  completeOnboarding,
  cancelOrder,
  companySales,
  fireStaff,
  marketBook,
  myOrders,
  placeOrder,
  grantAccelerator,
  hireStaff,
  mapCompanies,
  mapPlots,
  marketToday,
  missionsToday,
  moveCompanyMoney,
  myBuilds,
  myCompanies,
  openCompany,
  placeObject,
  reactivateStaff,
  startRun,
  systemAccountId,
  tradeWithMarket,
  transfer,
  upgradeCompany,
  updateMarketReferences,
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
  /** Suspensão por falta de caixa: só existe em empresas de antes da Alpha, mas a recuperação segue valendo. */
  const suspend = (companyId: string) =>
    db
      .update(companyStaff)
      .set({ status: 'suspenso', endedDay: '2026-12-18' })
      .where(eq(companyStaff.companyId, companyId));
  const wallet = async (userId: string) => balanceOf(db, (await citizenAccountId(db, userId))!);
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'companies');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await db.update(settings).set({ value: '2026-12-01' }).where(eq(settings.key, 'tax.period_anchor'));
    // Tabela própria do teste: aqui se confere a regra, e o valor em vigor pode mudar.
    for (const [key, value] of Object.entries({
      'market.reference_prices': {
        trigo: 20,
        farinha: 50,
        pao: 40,
        madeira: 30,
        tabua: 80,
        minerio: 40,
        aco: 150,
      },
      'market.npc_demand_per_1000': {
        trigo: 10,
        farinha: 10,
        pao: 20,
        madeira: 0,
        tabua: 10,
        minerio: 0,
        aco: 8,
      },
      'market.npc_supply_per_day': {
        trigo: 2000,
        farinha: 1000,
        pao: 0,
        madeira: 1500,
        tabua: 0,
        minerio: 1500,
        aco: 0,
      },
    }))
      await db.update(settings).set({ value }).where(eq(settings.key, key));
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
    expect(view!.stock).toEqual({
      trigo: 0,
      farinha: 0,
      pao: 0,
      madeira: 0,
      tabua: 0,
      minerio: 0,
      aco: 0,
    });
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

  it('Mercado Nacional: compra abaixo e vende acima da referência, com fundo próprio, cota diária; moinho com bônus de atividade', async () => {
    const farmer = await citizen();
    await fund(farmer, 1000_00, 'f3');
    await placeObject(db, admin, { kind: 'lote', x: 9, y: 5 });
    const farm = await openCompany(db, farmer, { name: 'Sítio Alto', activity: 'fazenda' });
    await startRun(db, farmer, farm.id, opts());
    await completeDueRuns(db, at(8 * H));
    const day2 = at(9 * H);

    // Trigo: referência Đ0,20 por kg, margem de 20%; demanda do dia = 100 mil ÷ 1000 × 10 = 1.000 kg.
    const before = await marketToday(db, opts(day2));
    const trigo = before.find((p) => p.product === 'trigo')!;
    expect(trigo).toMatchObject({
      referenceCents: 20,
      priceCents: 16,
      supplyPriceCents: 24,
      demand: 1000,
      supply: 2000,
    });
    const npc = await db.transaction((tx) => systemAccountId(tx, 'npc_fund'));
    const fundBefore = await balanceOf(db, npc);
    const sold = await tradeWithMarket(
      db,
      farmer,
      { companyId: farm.id, product: 'trigo', qty: 60, side: 'venda' },
      opts(day2),
    );
    expect(sold.totalCents).toBe(9_60);
    expect(await balanceOf(db, npc)).toBe(fundBefore - 9_60);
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
    expect(await codeOf(upgradeCompany(db, u, id, opts()))).toBe('INSUFFICIENT_FUNDS');
    await moveCompanyMoney(db, u, id, 'aportar', 2100_00, opts()); // 500 + 2.100 − 2.500 = Đ100 na empresa
    expect(await upgradeCompany(db, u, id, opts())).toEqual({ level: 2 });
    const run = await startRun(db, u, id, opts());
    expect(run.outputQty).toBe(200);

    const other = await citizen();
    expect(await codeOf(moveCompanyMoney(db, other, id, 'retirar', 1, opts()))).toBe('COMPANY_NOT_FOUND');
    const w = await wallet(u);
    await moveCompanyMoney(db, u, id, 'retirar', 10_00, opts());
    expect(await wallet(u)).toBe(w + 10_00);
    expect(await codeOf(moveCompanyMoney(db, u, id, 'retirar', 1_000_000_00, opts()))).toBe(
      'INSUFFICIENT_FUNDS',
    );
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('tributos: IC retido na venda, reserva do ILE e fechamento diário com demonstrativo (doc 15)', async () => {
    const u = await citizen();
    await fund(u, 1000_00, 'f6');
    await placeObject(db, admin, { kind: 'lote', x: 15, y: 5 });
    const { id } = await openCompany(db, u, { name: 'Lavoura Real', activity: 'fazenda' });
    await startRun(db, u, id, opts());
    await completeDueRuns(db, at(8 * H));
    const sameDay = at(9 * H); // 18/12, 18 h em Brasília
    const treasury = await db.transaction((tx) => systemAccountId(tx, 'treasury'));
    const treasuryBefore = await balanceOf(db, treasury);

    // 100 kg × Đ0,16 = Đ16, pagos pelo fundo dos NPCs; IC de 5% = Đ0,80 vai ao Tesouro.
    const sale = await tradeWithMarket(
      db,
      u,
      { companyId: id, product: 'trigo', qty: 100, side: 'venda' },
      opts(sameDay),
    );
    expect(sale).toEqual({ qty: 100, totalCents: 16_00, taxCents: 80, netCents: 15_20 });
    expect(await balanceOf(db, treasury)).toBe(treasuryBefore + 80);

    // Resultado de Đ15,20: provisão de Đ1,52 do ILE, reservada no caixa.
    const [v] = await myCompanies(db, u, opts(sameDay));
    expect(v!.balanceCents).toBe(515_20);
    expect(v!.taxReserveCents).toBe(1_52);
    expect(v!.today).toMatchObject({
      revenueCents: 16_00,
      salesTaxCents: 80,
      inputsCents: 0,
      salariesCents: 0,
      resultCents: 15_20,
      ileDueCents: 1_52,
      closed: false,
    });
    expect(await codeOf(moveCompanyMoney(db, u, id, 'retirar', 515_20, opts(sameDay)))).toBe('TAX_RESERVE');
    await moveCompanyMoney(db, u, id, 'retirar', 513_68, opts(sameDay)); // sobra exatamente a reserva

    // O dia só fecha depois que acaba.
    expect(await closeCompanyDays(db, opts(sameDay))).toBe(0);
    const nextDay = at(30 * H);
    expect(await closeCompanyDays(db, opts(nextDay))).toBeGreaterThanOrEqual(1);
    expect(await closeCompanyDays(db, opts(nextDay))).toBe(0);
    const [st] = await companyStatementViews(db, id, 7);
    expect(st).toMatchObject({
      day: '2026-12-18',
      resultCents: 15_20,
      ileBps: 1000,
      ileDueCents: 1_52,
      ilePaidCents: 0,
      closed: true,
    });
    const [after] = await myCompanies(db, u, opts(nextDay));
    expect(after!.balanceCents).toBe(1_52);
    expect(after!.taxReserveCents).toBe(1_52);
    expect(after!.today.revenueCents).toBe(0);

    // Dia só com compra de insumo (prejuízo) também fecha, com ILE zero.
    const mills = await db.select().from(companies).where(eq(companies.name, 'Moinho Bom'));
    expect((await companyStatementViews(db, mills[0]!.id, 7))[0]).toMatchObject({
      resultCents: -24_00,
      ileDueCents: 0,
      ilePaidCents: 0,
    });

    await expect(
      db.execute(sql`update company_statements set ile_paid_cents = 0 where company_id = ${id}`),
    ).rejects.toThrow();
    await expect(db.delete(companyStatements).where(eq(companyStatements.companyId, id))).rejects.toThrow();
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('ILE: uma cobrança só, no fim do período fiscal de 30 dias (doc 40)', async () => {
    const [co] = await db.select().from(companies).where(eq(companies.name, 'Lavoura Real'));
    // O período vai de 01/12 a 30/12: no último dia nada é cobrado.
    const paid = () => db.select().from(companyTaxPeriods).where(eq(companyTaxPeriods.companyId, co!.id));
    await closeCompanyDays(db, opts(new Date('2026-12-30T15:00:00Z')));
    expect(await paid()).toHaveLength(0);
    const jan = opts(new Date('2027-01-01T15:00:00Z'));
    await Promise.all([closeCompanyDays(db, jan), closeCompanyDays(db, jan)]);
    expect(await paid()).toMatchObject([
      {
        periodStart: '2026-12-01',
        periodEnd: '2026-12-30',
        profitCents: 15_20,
        dueCents: 1_52,
        paidCents: 1_52,
      },
    ]);
    expect(await balanceOf(db, co!.accountId)).toBe(0);
    await expect(db.delete(companyTaxPeriods)).rejects.toThrow();
    // Prejuízo no período não gera imposto.
    const [mill] = await db.select().from(companies).where(eq(companies.name, 'Moinho Bom'));
    const rows = await db.select().from(companyTaxPeriods).where(eq(companyTaxPeriods.companyId, mill!.id));
    expect(rows[0]).toMatchObject({ profitCents: -24_00, dueCents: 0, paidCents: 0 });
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('funcionários NPC: equipe completa rende +60% e recebe 20% do lucro novo; sem lucro não há folha (doc 46)', async () => {
    const u = await citizen();
    await fund(u, 2000_00, 'f7');
    await placeObject(db, admin, { kind: 'lote', x: 17, y: 5 });
    const { id } = await openCompany(db, u, { name: 'Sítio Equipe', activity: 'fazenda' });
    const fund7 = await db.transaction((tx) => systemAccountId(tx, 'npc_fund'));
    const stranger = await citizen();

    const a = await hireStaff(db, u, id, opts());
    await hireStaff(db, u, id, opts());
    expect(a).toMatchObject({ title: 'Trabalhador agrícola', dailyWageCents: 45_00, status: 'ativo' });
    expect(await codeOf(hireStaff(db, u, id, opts()))).toBe('STAFF_FULL'); // nível I = 2 vagas
    expect(await codeOf(hireStaff(db, stranger, id, opts()))).toBe('COMPANY_NOT_FOUND');

    // Sem venda não há margem: a equipe não custa nada e ninguém é suspenso.
    const [v] = await myCompanies(db, u, opts());
    expect(v).toMatchObject({ staffCap: 2, payrollMarginPct: 20, bonusNowPct: 60, nextOutputQty: 160 });
    expect(v!.today).toMatchObject({ salariesCents: 0, resultCents: 0 });
    expect((await startRun(db, u, id, opts())).outputQty).toBe(160); // 100 kg + 60% da equipe completa
    const day2 = at(30 * H);
    await completeDueRuns(db, day2);
    await closeCompanyDays(db, opts(day2));
    expect((await myCompanies(db, u, opts(day2)))[0]!.staff.map((x) => x.status)).toEqual(['ativo', 'ativo']);

    // 100 kg × Đ0,16 = Đ16, menos o IC de Đ0,80: lucro de Đ15,20 e folha de Đ3,04 (20%).
    await tradeWithMarket(db, u, { companyId: id, product: 'trigo', qty: 100, side: 'venda' }, opts(day2));
    expect((await myCompanies(db, u, opts(day2)))[0]!.today).toMatchObject({
      salariesCents: 3_04,
      resultCents: 12_16,
      ileDueCents: 1_21,
    });
    const before = await balanceOf(db, fund7);
    const day3 = at(54 * H);
    await closeCompanyDays(db, opts(day3));
    // O salário volta para o fundo que paga as vendas.
    expect(await balanceOf(db, fund7)).toBe(before + 3_04);
    expect(await closeCompanyDays(db, opts(day3))).toBe(0);
    // O dia seguinte não paga de novo sobre a mesma margem.
    await closeCompanyDays(db, opts(at(78 * H)));
    expect((await companyStatementViews(db, id, 7))[0]).toMatchObject({
      day: '2026-12-20',
      salariesCents: 0,
    });
    await fireStaff(db, u, a.id, opts(at(78 * H)));
    // Com metade das vagas, metade da produção e metade da folha.
    expect((await myCompanies(db, u, opts(at(78 * H))))[0]!.bonusNowPct).toBe(30);
    await tradeWithMarket(
      db,
      u,
      { companyId: id, product: 'trigo', qty: 50, side: 'venda' },
      opts(at(78 * H)),
    );
    expect((await myCompanies(db, u, opts(at(78 * H))))[0]!.today).toMatchObject({
      revenueCents: 8_00,
      salariesCents: 76, // 10% de Đ7,60
    });
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('falência: insolvência, recuperação, encerramento com liquidação e lote devolvido (F5-2)', async () => {
    const set = (key: string, value: number) =>
      db.update(settings).set({ value }).where(eq(settings.key, key));
    await set('bankruptcy.grace_days', 2);
    await set('bankruptcy.recovery_days', 3);
    const lot = await placeObject(db, admin, { kind: 'lote', x: 19, y: 5 });
    const u = await citizen();
    await fund(u, 1000_00, 'f8');
    const { id } = await openCompany(db, u, { name: 'Roça Falida', activity: 'fazenda', objectId: lot.id });
    await startRun(db, u, id, opts());
    await completeDueRuns(db, at(8 * H)); // 100 kg de trigo em estoque
    await hireStaff(db, u, id, opts());
    await suspend(id);
    await moveCompanyMoney(db, u, id, 'retirar', 500_00, opts(at(9 * H))); // caixa zerado
    const walletBefore = await wallet(u);

    await closeCompanyDays(db, opts(at(30 * H))); // fecha 18/12: funcionário suspenso, 1º dia
    let [v] = await myCompanies(db, u, opts(at(30 * H)));
    expect(v).toMatchObject({ status: 'ativa', insolventDays: 1 });
    expect(v!.staff[0]!.status).toBe('suspenso');

    await closeCompanyDays(db, opts(at(54 * H))); // fecha 19/12: 2º dia → recuperação até 22/12
    [v] = await myCompanies(db, u, opts(at(54 * H)));
    expect(v).toMatchObject({ status: 'recuperacao', recoveryUntil: '2026-12-22' });
    expect(v!.events[0]).toMatchObject({ kind: 'recuperacao' });
    expect(await codeOf(hireStaff(db, u, id, opts(at(54 * H))))).toBe('IN_RECOVERY');
    expect(await codeOf(moveCompanyMoney(db, u, id, 'retirar', 1, opts(at(54 * H))))).toBe('IN_RECOVERY');
    expect(await codeOf(upgradeCompany(db, u, id, opts(at(54 * H))))).toBe('IN_RECOVERY');
    expect((await mapCompanies(db, u)).find((m) => m.companyId === id)).toMatchObject({ recovering: true });

    // Vencido o prazo sem regularizar: encerra, vende o estoque com 30% de deságio e devolve o lote.
    await closeCompanyDays(db, opts(at(200 * H)));
    const [co] = await db.select().from(companies).where(eq(companies.id, id));
    expect(co!.status).toBe('encerrada');
    expect(await wallet(u)).toBe(walletBefore + 14_00); // 100 kg × Đ0,20 × 70%
    const [pl] = await db.select().from(plots).where(eq(plots.id, co!.plotId));
    expect(pl).toMatchObject({ worldObjectId: null, status: 'livre' });
    expect((await mapCompanies(db, u)).some((m) => m.companyId === id)).toBe(false);
    await closeCompanyDays(db, opts(at(300 * H)));
    expect((await myCompanies(db, u, opts(at(300 * H)))).length).toBe(0);

    // Encerrada não conta no limite: o mesmo dono abre outra empresa no mesmo lote, sem sanção.
    const again = await openCompany(db, u, { name: 'Roça Nova', activity: 'fazenda', objectId: lot.id });
    expect(again.id).not.toBe(id);
    await expect(db.execute(sql`delete from company_events`)).rejects.toThrow();
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('recuperação: regularizar a folha tira a empresa da recuperação (F5-2)', async () => {
    const lot = await placeObject(db, admin, { kind: 'lote', x: 21, y: 5 });
    const u = await citizen();
    await fund(u, 1000_00, 'f9');
    const { id } = await openCompany(db, u, { name: 'Horta Firme', activity: 'fazenda', objectId: lot.id });
    const w = await hireStaff(db, u, id, opts());
    await suspend(id);
    await moveCompanyMoney(db, u, id, 'retirar', 500_00, opts());
    await closeCompanyDays(db, opts(at(54 * H))); // 18 e 19/12: 2 dias seguidos → recuperação
    let [v] = await myCompanies(db, u, opts(at(54 * H)));
    expect(v!.status).toBe('recuperacao');
    await moveCompanyMoney(db, u, id, 'aportar', 100_00, opts(at(54 * H)));
    await reactivateStaff(db, u, w.id, opts(at(54 * H)));
    await closeCompanyDays(db, opts(at(78 * H))); // fecha 20/12 com a folha paga
    [v] = await myCompanies(db, u, opts(at(78 * H)));
    expect(v).toMatchObject({ status: 'ativa', insolventDays: 0, recoveryUntil: null });
    expect(v!.events.map((e) => e.kind)).toEqual(['recuperada', 'recuperacao']);
    await set0();
    expect((await checkLedger(db)).ok).toBe(true);

    async function set0() {
      await db.update(settings).set({ value: 7 }).where(eq(settings.key, 'bankruptcy.grace_days'));
      await db.update(settings).set({ value: 14 }).where(eq(settings.key, 'bankruptcy.recovery_days'));
    }
  });

  it('mercado entre jogadores: casamento, IC, faixa, trava de estoque e referência (F5-4)', async () => {
    const lotA = await placeObject(db, admin, { kind: 'lote', x: 23, y: 5 });
    const lotB = await placeObject(db, admin, { kind: 'lote', x: 25, y: 5 });
    const seller = await citizen();
    const buyer = await citizen();
    await fund(seller, 1000_00, 'f10');
    await fund(buyer, 1000_00, 'f11');
    const a = await openCompany(db, seller, { name: 'Vendedora SA', activity: 'fazenda', objectId: lotA.id });
    const b = await openCompany(db, buyer, { name: 'Compradora SA', activity: 'moinho', objectId: lotB.id });
    await startRun(db, seller, a.id, opts());
    await completeDueRuns(db, at(8 * H)); // 100 kg de trigo
    const treasury = await db.transaction((tx) => systemAccountId(tx, 'treasury'));
    const T = opts(at(9 * H));

    // Venda de 60 kg a Đ0,22 trava o estoque; trigo é "comum", faixa de ±30%.
    const ask = await placeOrder(
      db,
      seller,
      { companyId: a.id, side: 'venda', product: 'trigo', qty: 60, limitPriceCents: 22 },
      T,
    );
    expect(ask).toMatchObject({ filledQty: 0, order: { status: 'aberta', qtyLeft: 60 } });
    expect((await myCompanies(db, seller, T))[0]!.stock.trigo).toBe(40);
    expect(
      await codeOf(
        placeOrder(
          db,
          seller,
          { companyId: a.id, side: 'venda', product: 'trigo', qty: 50, limitPriceCents: 22 },
          T,
        ),
      ),
    ).toBe('STOCK_INSUFFICIENT');
    // Auto-negociação não casa: o próprio dono comprando fica na fila.
    const own = await placeOrder(
      db,
      seller,
      { companyId: a.id, side: 'compra', product: 'trigo', qty: 10, limitPriceCents: 26 },
      T,
    );
    expect(own.filledQty).toBe(0);
    await cancelOrder(db, seller, own.order.id);

    // Compra de 100 kg a até Đ0,25: leva 60 kg a Đ0,22 (preço de quem já estava no livro) e sobra na fila.
    const treasuryBefore = await balanceOf(db, treasury);
    const bid = await placeOrder(
      db,
      buyer,
      { companyId: b.id, side: 'compra', product: 'trigo', qty: 100, limitPriceCents: 25 },
      T,
    );
    expect(bid).toMatchObject({ filledQty: 60, order: { status: 'aberta', qtyLeft: 40 } });
    const [bv] = await myCompanies(db, buyer, T);
    expect(bv!.stock.trigo).toBe(60);
    expect(bv!.balanceCents).toBe(500_00 - 13_20); // 60 × Đ0,22
    expect(bv!.committedCents).toBe(40 * 25);
    expect(await balanceOf(db, treasury)).toBe(treasuryBefore + 66); // IC 5% de Đ13,20
    const [sv] = await myCompanies(db, seller, T);
    expect(sv!.balanceCents).toBe(500_00 + 13_20 - 66);
    expect(sv!.today).toMatchObject({ revenueCents: 13_20, salesTaxCents: 66 });
    expect(bv!.today.inputsCents).toBe(13_20);
    // Negociar com outro jogador também cumpre a missão do economista, para os dois lados.
    for (const who of [seller, buyer])
      expect((await missionsToday(db, who, 'economista', TZ, T.now)).items[1]).toMatchObject({
        have: 1,
        ready: true,
        blocked: null,
      });
    // O dinheiro comprometido não pode ser retirado.
    expect(await codeOf(moveCompanyMoney(db, buyer, b.id, 'retirar', 500_00 - 13_20, T))).toBe('TAX_RESERVE');

    // Recibo da venda: os dois lados do Mercado entram, da mais nova para a mais antiga, e só o dono vê.
    const one = await companySales(db, seller, a.id);
    expect(one).toMatchObject({ count: 1, netCents: 13_20 - 66 });
    expect(one.sales[0]).toMatchObject({
      buyer: 'cidadao',
      qty: 60,
      unitCents: 22,
      grossCents: 13_20,
      taxCents: 66,
      first: true,
      record: false,
      milestoneCents: null,
      referenceCents: null,
      inputCents: null,
    });
    const small = await tradeWithMarket(
      db,
      seller,
      { companyId: a.id, side: 'venda', product: 'trigo', qty: 10 },
      T,
    );
    const two = await companySales(db, seller, a.id);
    expect(two.count).toBe(2);
    expect(two.netCents).toBe(13_20 - 66 + small.netCents);
    expect(two.sales[0]).toMatchObject({
      buyer: 'mercado',
      netCents: small.netCents,
      first: false,
      record: false,
      referenceCents: 20,
    });
    expect(await codeOf(companySales(db, buyer, a.id))).toBe('COMPANY_NOT_FOUND');
    expect((await companySales(db, buyer, b.id)).sales).toEqual([]);

    // Uma negociação só não mexe na referência (precisa de 20); cancelar devolve o que sobrou.
    expect(await marketBook(db, 'trigo')).toMatchObject({ referenceCents: 20, minCents: 14, maxCents: 26 });
    expect((await myOrders(db, b.id)).length).toBe(1);
    await cancelOrder(db, buyer, bid.order.id);
    expect(await codeOf(cancelOrder(db, buyer, bid.order.id))).toBe('ORDER_CLOSED');
    expect(await codeOf(cancelOrder(db, seller, bid.order.id))).toBe('ORDER_NOT_FOUND');
    expect(await myOrders(db, a.id)).toHaveLength(0); // a venda executou por inteiro
    expect((await myCompanies(db, seller, T))[0]!.stock.trigo).toBe(30); // 100 − 60 ao cidadão − 10 ao Mercado

    // Faixa regulada: farinha é essencial (ref. Đ0,50, ±20%).
    await db.insert(stockEntries).values({
      companyId: a.id,
      product: 'farinha',
      qty: 10,
      reason: 'ajuste',
      idempotencyKey: 'seed-farinha-f5-4',
    });
    expect(
      await codeOf(
        placeOrder(
          db,
          seller,
          { companyId: a.id, side: 'venda', product: 'farinha', qty: 5, limitPriceCents: 80 },
          T,
        ),
      ),
    ).toBe('PRICE_BAND');
    // Caixa insuficiente.
    expect(
      await codeOf(
        placeOrder(
          db,
          buyer,
          { companyId: b.id, side: 'compra', product: 'trigo', qty: 1_000_000, limitPriceCents: 25 },
          T,
        ),
      ),
    ).toBe('INSUFFICIENT_FUNDS');

    // O fechamento do dia inclui as duas pontas, e as negociações são imutáveis.
    await closeCompanyDays(db, opts(at(30 * H)));
    expect((await companyStatementViews(db, a.id, 3))[0]).toMatchObject({
      revenueCents: 13_20 + 1_60,
      salesTaxCents: 66 + 8,
    });
    expect((await companyStatementViews(db, b.id, 3))[0]).toMatchObject({ inputsCents: 13_20 });
    await expect(db.delete(marketTrades)).rejects.toThrow();
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('oferta do Mercado Nacional recua com a produção dos jogadores (F5-5)', async () => {
    const day = '2026-12-30';
    const before = (await marketToday(db, { tz: TZ, now: new Date('2026-12-30T15:00:00Z') })).find(
      (m) => m.product === 'trigo',
    )!;
    expect(before.supply).toBeLessThanOrEqual(before.supplyBase);
    const { playerProduction7d } = await import('./companies.js');
    const made = (await playerProduction7d(db, day, TZ)).trigo;
    // A produção concluída em 18/12 já saiu da janela de 7 dias de 30/12; a oferta é a base menos o recuo.
    expect(made).toBeGreaterThanOrEqual(0);
    const mid = (await marketToday(db, { tz: TZ, now: new Date('2026-12-19T15:00:00Z') })).find(
      (m) => m.product === 'trigo',
    )!;
    expect(mid.supply).toBeLessThan(mid.supplyBase); // havia produção de jogadores em 18/12
    expect(mid.supply).toBeGreaterThanOrEqual(Math.floor(mid.supplyBase * 0.2)); // piso de 20%
  });

  it('2ª leva de setores: madeireira → serraria → tábua vendida ao Mercado (F5-7)', async () => {
    const lotA = await placeObject(db, admin, { kind: 'lote', x: 27, y: 5 });
    const lotB = await placeObject(db, admin, { kind: 'lote', x: 29, y: 5 });
    const lenhador = await citizen();
    const serrador = await citizen();
    await fund(lenhador, 1000_00, 'f12');
    await fund(serrador, 1000_00, 'f13');
    const a = await openCompany(db, lenhador, {
      name: 'Madeireira Norte',
      activity: 'madeireira',
      objectId: lotA.id,
    });
    const b = await openCompany(db, serrador, {
      name: 'Serraria Sul',
      activity: 'serraria',
      objectId: lotB.id,
    });
    await startRun(db, lenhador, a.id, opts());
    await completeDueRuns(db, at(8 * H));
    expect((await myCompanies(db, lenhador, opts(at(9 * H))))[0]!.stock.madeira).toBe(100);

    // Madeira é "comum": negocia no livro a Đ0,30; a serraria transforma 100 kg em 70 tábuas.
    const T = opts(at(9 * H));
    await placeOrder(
      db,
      lenhador,
      { companyId: a.id, side: 'venda', product: 'madeira', qty: 100, limitPriceCents: 30 },
      T,
    );
    const buy = await placeOrder(
      db,
      serrador,
      { companyId: b.id, side: 'compra', product: 'madeira', qty: 100, limitPriceCents: 30 },
      T,
    );
    expect(buy.filledQty).toBe(100);
    const run = await startRun(db, serrador, b.id, T);
    expect(run).toMatchObject({
      inputProduct: 'madeira',
      inputQty: 100,
      outputProduct: 'tabua',
      outputQty: 70,
    });
    await completeDueRuns(db, at(16 * H));
    const sale = await tradeWithMarket(
      db,
      serrador,
      { companyId: b.id, product: 'tabua', qty: 70, side: 'venda' },
      opts(at(16 * H)),
    );
    expect(sale.totalCents).toBe(70 * 68); // Đ0,80 menos a margem de 15%
    // Aço (estratégico) exige preço dentro da faixa de ±30% da referência de Đ1,50.
    await db
      .insert(stockEntries)
      .values({ companyId: b.id, product: 'aco', qty: 5, reason: 'ajuste', idempotencyKey: 'seed-aco-f5-7' });
    expect(
      await codeOf(
        placeOrder(
          db,
          serrador,
          { companyId: b.id, side: 'venda', product: 'aco', qty: 5, limitPriceCents: 400 },
          opts(at(16 * H)),
        ),
      ),
    ).toBe('PRICE_BAND');
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('até 10 ordens abertas por jogador, somando as empresas (doc 40)', async () => {
    const lot = await placeObject(db, admin, { kind: 'lote', x: 31, y: 5 });
    const u = await citizen();
    await fund(u, 1000_00, 'f14');
    const { id } = await openCompany(db, u, { name: 'Ordens SA', activity: 'moinho', objectId: lot.id });
    const one = () =>
      codeOf(
        placeOrder(
          db,
          u,
          { companyId: id, side: 'compra', product: 'trigo', qty: 1, limitPriceCents: 15 },
          opts(),
        ),
      );
    const all = await Promise.all(Array.from({ length: 12 }, one));
    expect(all.filter((x) => x === 'ok')).toHaveLength(10);
    expect(all.filter((x) => x === 'TOO_MANY_ORDERS')).toHaveLength(2);
  });

  it('referência: últimas 20 negociações válidas, no máximo 5% por dia e sem combinação entre duas empresas', async () => {
    const [a, b, c2, d] = await db.select().from(companies).limit(4);
    const [real] = await db.select().from(marketTrades).limit(1);
    const trade = (n: number, buyer: string, seller: string, day: string) =>
      db.insert(marketTrades).values(
        Array.from({ length: n }, () => ({
          day,
          id: crypto.randomUUID(),
          product: 'pao' as const,
          qty: 10,
          unitPriceCents: 60,
          totalCents: 600,
          taxCents: 30,
          buyerCompanyId: buyer,
          sellerCompanyId: seller,
          buyOrderId: real!.buyOrderId,
          sellOrderId: real!.sellOrderId,
          ledgerEntryId: real!.ledgerEntryId,
        })),
      );
    const cfg = async () => (await companyConfig(db)).prices.pao;
    const start = await cfg();
    // 25 negociações entre as mesmas duas empresas no mesmo dia: só 3 contam, a referência não anda.
    await trade(25, a!.id, b!.id, '2028-01-01');
    await updateMarketReferences(db, { tz: TZ, now: new Date('2028-01-02T15:00:00Z') });
    expect(await cfg()).toBe(start);
    for (const day of ['2028-01-03', '2028-01-04']) {
      for (const [x, y] of [
        [a!, c2!],
        [a!, d!],
        [b!, c2!],
        [b!, d!],
      ])
        await trade(3, x!.id, y!.id, day);
    }
    await updateMarketReferences(db, { tz: TZ, now: new Date('2028-01-05T15:00:00Z') });
    const next = await cfg();
    expect(next).toBeGreaterThan(start);
    expect(next).toBeLessThanOrEqual(start * 1.05 + 0.001);
    // Rodar de novo no mesmo dia não soma outros 5%.
    await updateMarketReferences(db, { tz: TZ, now: new Date('2028-01-05T20:00:00Z') });
    expect(await cfg()).toBe(next);
  });
});
