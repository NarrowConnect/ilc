import {
  companyEvents,
  companyStaff,
  companyStages,
  createDb,
  prepareTestDatabase,
  productionRuns,
  pushDevices,
  pushOutbox,
  seedDefaults,
  settings,
  users,
} from '@nd/db';
import type { ActivityId, ProductId } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  balanceOf,
  bootstrapState,
  cancelOrder,
  checkLedger,
  citizenAccountId,
  collectPush,
  companySales,
  companyWorth,
  completeDueRuns,
  completeOnboarding,
  completeStages,
  expandCompany,
  hireStaff,
  installMachines,
  makeFurniture,
  moveStock,
  ornamentsOverview,
  placeImport,
  setStageRecipe,
  mapCompanies,
  moveCompanyMoney,
  myCompanies,
  openCompany,
  placeObject,
  placeOrder,
  setStageKeep,
  startAutoRuns,
  startRun,
  stockOf,
  systemAccountId,
  tradeWithMarket,
  transfer,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date('2026-12-18T12:00:00Z');
const hours = (h: number) => new Date(T0.getTime() + h * 3_600_000);
const opts = (now = T0) => ({ tz: TZ, now });

describe.skipIf(!baseUrl)('empresa que cresce (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let n = 0;
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

  /** Cidadão com empresa aberta e dinheiro no caixa dela. */
  async function firm(activity: ActivityId, cashCents = 10_000_00) {
    const [u] = await db
      .insert(users)
      .values({ email: `g${++n}@teste.dev` })
      .returning({ id: users.id });
    const person = { name: 'Dona', bio: '', interests: [], trajectory: 'cidadao', birthDate: '1990-01-01' };
    await completeOnboarding(db, u!.id, { ...person, nickname: `g${n}` }, opts());
    await db.transaction(async (tx) =>
      transfer(tx, {
        from: await systemAccountId(tx, 'treasury'),
        to: (await citizenAccountId(tx, u!.id))!,
        amountCents: cashCents + 600_00,
        reason: 'adjustment',
        description: 'teste',
        idempotencyKey: `fund:${n}`,
      }),
    );
    const lot = await placeObject(db, admin, { kind: 'lote', x: n, y: 1 });
    const co = await openCompany(db, u!.id, { name: `Firma ${n}`, activity, objectId: lot.id });
    if (cashCents) await moveCompanyMoney(db, u!.id, co.id, 'aportar', cashCents, opts());
    return { user: u!.id, id: co.id };
  }
  const view = async (f: { user: string }, now: Date) => (await myCompanies(db, f.user, opts(now)))[0]!;
  const stage = async (f: { user: string }, a: ActivityId, now: Date) =>
    (await view(f, now)).stages.find((s) => s.activity === a)!;
  /** Ampliação já pronta, sem passar pelas horas da obra. */
  const grow = async (f: { user: string; id: string }, a: ActivityId, now = T0) => {
    await expandCompany(db, f.user, f.id, a, opts(now));
    await db.update(companyStages).set({ readyAt: now }).where(eq(companyStages.companyId, f.id));
    await completeStages(db, opts(now), f.id);
  };
  const run = (f: { user: string; id: string }, activity: ActivityId, now: Date) =>
    startRun(db, f.user, f.id, { tz: TZ, now, activity });

  beforeAll(async () => {
    ({ db, pool } = createDb(await prepareTestDatabase(baseUrl!, 'core_stages')));
    await seedDefaults(db);
    await bootstrapState(db);
    await db.update(settings).set({ value: '2026-12-01' }).where(eq(settings.key, 'tax.period_anchor'));
    admin = (await db.insert(users).values({ email: 'admin@g.dev' }).returning())[0]!.id;
  });
  afterAll(() => pool?.end());

  it('ampliar: preço e obra por etapa, só a vizinha, uma por vez, e o preço vai para o Tesouro', async () => {
    const f = await firm('fazenda');
    const treasury = async () => balanceOf(db, await systemAccountId(db, 'treasury'));
    const before = await treasury();
    expect((await view(f, T0)).expansion).toEqual({
      open: true,
      options: [{ activity: 'moinho', costCents: 2_500_00, seconds: 24 * 3600 }],
    });
    expect(await codeOf(expandCompany(db, f.user, f.id, 'padaria', opts()))).toBe('BAD_STAGE');
    expect(await codeOf(expandCompany(db, f.user, f.id, 'serraria', opts()))).toBe('BAD_STAGE');
    expect(await codeOf(expandCompany(db, f.user, f.id, 'fazenda', opts()))).toBe('STAGE_EXISTS');

    // Dois toques ao mesmo tempo cobram uma vez só.
    const taps = await Promise.all(
      [1, 2].map(() => codeOf(expandCompany(db, f.user, f.id, 'moinho', opts()))),
    );
    expect(taps.sort()).toEqual(['STAGE_EXISTS', 'ok']);
    expect((await view(f, T0)).balanceCents).toBe(10_500_00 - 2_500_00);
    expect((await treasury()) - before).toBe(2_500_00);
    expect(await codeOf(run(f, 'moinho', T0))).toBe('STAGE_NOT_READY');
    expect(await codeOf(expandCompany(db, f.user, f.id, 'padaria', opts()))).toBe('STAGE_IN_WORK');
    expect((await mapCompanies(db, f.user)).find((c) => c.companyId === f.id)).toMatchObject({
      stages: ['fazenda'],
      building: 'moinho',
    });

    expect(await completeStages(db, opts(hours(23.9)))).toBe(0);
    expect(await completeStages(db, opts(hours(24)))).toBe(1);
    expect(await completeStages(db, opts(hours(24)))).toBe(0);
    const c = await view(f, hours(24));
    expect(c.stages.map((s) => [s.activity, s.status, s.feeds])).toEqual([
      ['fazenda', 'pronta', 'moinho'],
      ['moinho', 'pronta', null],
    ]);
    expect(c.expansion.options).toEqual([{ activity: 'padaria', costCents: 4_500_00, seconds: 48 * 3600 }]);
    const [event] = await db.select().from(companyEvents).where(eq(companyEvents.companyId, f.id));
    expect(event!.kind).toBe('ampliada');
    // Um aviso só, mesmo com o worker passando duas vezes.
    await db.insert(pushDevices).values({
      userId: f.user,
      platform: 'app',
      token: 'aparelho',
      createdAt: T0,
    });
    await collectPush(db, hours(24.1));
    await collectPush(db, hours(24.2));
    const push = (await db.select().from(pushOutbox)).filter((m) => m.key.startsWith('ampliacao:'));
    expect(push).toMatchObject([{ userId: f.user, topic: 'producao' }]);
    expect(push[0]!.body).toContain('Moinho');
  });

  it('sem caixa ou com as ampliações fechadas, nada começa nem é cobrado', async () => {
    const f = await firm('moinho', 0);
    expect(await codeOf(expandCompany(db, f.user, f.id, 'fazenda', opts()))).toBe('INSUFFICIENT_FUNDS');
    const rich = await firm('moinho');
    await db.update(settings).set({ value: 0 }).where(eq(settings.key, 'cne.expansions_open'));
    expect(await codeOf(expandCompany(db, rich.user, rich.id, 'fazenda', opts()))).toBe('EXPANSIONS_CLOSED');
    await db.update(settings).set({ value: 1 }).where(eq(settings.key, 'cne.expansions_open'));
    expect((await view(rich, T0)).balanceCents).toBe(10_500_00);
    // Para trás também vale, pelo mesmo preço.
    await grow(rich, 'fazenda');
    expect((await view(rich, T0)).stages.map((s) => s.activity)).toEqual(['fazenda', 'moinho']);
  });

  it('do trigo à padaria: cada etapa no seu ciclo, com o mesmo depósito', async () => {
    const f = await firm('fazenda');
    await grow(f, 'moinho');
    await grow(f, 'padaria');
    await run(f, 'fazenda', T0);
    expect(await codeOf(run(f, 'fazenda', T0))).toBe('RUN_IN_PROGRESS');
    expect(await codeOf(run(f, 'moinho', T0))).toBe('STOCK_INSUFFICIENT');
    await completeDueRuns(db, hours(8));
    expect(await stockOf(db, f.id)).toMatchObject({ trigo: 100 });
    // Moinho e fazenda trabalham ao mesmo tempo.
    await run(f, 'moinho', hours(8));
    await run(f, 'fazenda', hours(8));
    expect(await completeDueRuns(db, hours(16))).toBeGreaterThanOrEqual(2);
    expect(await stockOf(db, f.id)).toMatchObject({ trigo: 100, farinha: 80, pao: 0 });
    await run(f, 'padaria', hours(16));
    await completeDueRuns(db, hours(20));
    expect(await stockOf(db, f.id)).toMatchObject({ farinha: 40, pao: 100 });
    const t = await tradeWithMarket(
      db,
      f.user,
      { companyId: f.id, product: 'pao', qty: 100, side: 'venda' },
      opts(hours(20)),
    );
    expect(t.netCents).toBeGreaterThan(0);
    // O insumo veio de casa: o recibo não inventa custo, e o painel usa o que a farinha renderia.
    expect((await companySales(db, f.user, f.id)).sales[0]!.inputCents).toBeNull();
    const w = await companyWorth(db, f.user, f.id, opts(hours(20)));
    expect(w).toMatchObject({ activity: 'padaria', unit: { product: 'pao', own: true, guess: false } });
    expect(w.unit.outCents).toBeCloseTo((170 * 0.85 * 0.95 * 40) / 100, 0);
    const farm = await companyWorth(db, f.user, f.id, { ...opts(hours(20)), activity: 'fazenda' });
    expect(farm.unit).toMatchObject({ product: 'trigo', input: null, own: false });
  });

  it('destino: o guardado segue produção, compra, uso, venda e anúncio', async () => {
    const f = await firm('fazenda');
    const kept = async (h = 0) => (await stage(f, 'fazenda', hours(h))).reservedQty;
    expect(await codeOf(setStageKeep(db, f.user, f.id, 'fazenda', 50))).toBe('STAGE_NOT_READY');
    await run(f, 'fazenda', T0);
    await completeDueRuns(db, hours(8));
    // O que já estava no depósito fica guardado quando o moinho nasce.
    await grow(f, 'moinho', hours(8));
    expect(await kept(8)).toBe(100);
    await setStageKeep(db, f.user, f.id, 'fazenda', 50);
    expect(await kept(8)).toBe(50);
    await run(f, 'fazenda', hours(8));
    await completeDueRuns(db, hours(16));
    expect(await kept(16)).toBe(100);
    // Vender a parte livre não mexe no guardado; vender além dela, sim.
    const sell = (qty: number) =>
      tradeWithMarket(db, f.user, { companyId: f.id, product: 'trigo', qty, side: 'venda' }, opts(hours(16)));
    await sell(100);
    expect(await kept(16)).toBe(100);
    await sell(30);
    expect(await kept(16)).toBe(70);
    await tradeWithMarket(
      db,
      f.user,
      { companyId: f.id, product: 'trigo', qty: 30, side: 'compra' },
      opts(hours(16)),
    );
    expect(await kept(16)).toBe(100);
    const { order } = await placeOrder(
      db,
      f.user,
      { companyId: f.id, side: 'venda', product: 'trigo', qty: 40, limitPriceCents: 60 },
      opts(hours(16)),
    );
    expect(await kept(16)).toBe(60);
    await cancelOrder(db, f.user, order.id);
    expect(await kept(16)).toBe(60);
    await setStageKeep(db, f.user, f.id, 'fazenda', 100);
    await run(f, 'moinho', hours(16));
    expect(await kept(16)).toBe(0);
  });

  it('Automático: cada etapa começa sozinha com o guardado, e a que recebe de casa espera sem avisar', async () => {
    const f = await firm('fazenda');
    await grow(f, 'moinho');
    await db.insert(companyStaff).values(
      [1, 2].map(() => ({
        companyId: f.id,
        title: 'Teste',
        dailyWageCents: 1,
        hiredDay: '2026-12-18',
        skills: ['automatico' as const],
      })),
    );
    const mine = async () =>
      (await db.select().from(productionRuns).where(eq(productionRuns.companyId, f.id)))
        .filter((r) => r.status === 'em_producao')
        .map((r) => r.activity)
        .sort();
    await startAutoRuns(db, opts());
    expect(await mine()).toEqual(['fazenda']);
    expect((await view(f, T0)).auto).toMatchObject({ waiting: false });
    await completeDueRuns(db, hours(8));
    // Tudo para vender: a equipe não toca no trigo.
    await setStageKeep(db, f.user, f.id, 'fazenda', 0);
    await startAutoRuns(db, opts(hours(8)));
    expect(await mine()).toEqual(['fazenda']);
    await setStageKeep(db, f.user, f.id, 'fazenda', 100);
    await startAutoRuns(db, opts(hours(8.1)));
    expect(await mine()).toEqual(['fazenda', 'moinho']);
    // Moinho sozinho, sem fazenda, continua avisando que falta comprar.
    const m = await firm('moinho');
    await db.insert(companyStaff).values(
      [1, 2].map(() => ({
        companyId: m.id,
        title: 'Teste',
        dailyWageCents: 1,
        hiredDay: '2026-12-18',
        skills: ['automatico' as const],
      })),
    );
    await startAutoRuns(db, opts(hours(8.2)));
    expect((await stage(m, 'moinho', hours(8.2))).auto.waiting).toBe(true);
    // A fazenda nova resolve a espera.
    await grow(m, 'fazenda', hours(9));
    expect((await stage(m, 'moinho', hours(9))).auto.waiting).toBe(false);
  });

  it('equipe: o teto do salário soma as etapas prontas, para quem já trabalha e para quem chega', async () => {
    const f = await firm('fazenda');
    const first = await hireStaff(db, f.user, f.id, opts());
    expect(first.dailyWageCents).toBe(45_00);
    await grow(f, 'moinho');
    const second = await hireStaff(db, f.user, f.id, opts());
    expect(second.dailyWageCents).toBe(45_00 + 75_00);
    const c = await view(f, T0);
    expect(c.staff.map((s) => s.dailyWageCents)).toEqual([120_00, 120_00]);
    expect(c.staffWageCents).toBe(120_00);
    expect((await checkLedger(db)).ok).toBe(true);
  });

  const give = (f: { id: string }, product: ProductId, qty: number) =>
    db.transaction((tx) =>
      moveStock(tx, { companyId: f.id, product, qty, reason: 'compra', key: `g:${f.id}:${product}` }),
    );

  it('pão especial: escolha do dono, vale no ciclo seguinte, e só a padaria tem', async () => {
    const f = await firm('padaria');
    const other = await firm('moinho');
    await give(f, 'farinha', 200);
    expect(await stage(f, 'padaria', T0)).toMatchObject({
      special: false,
      other: { output: { product: 'pao_especial' } },
    });
    expect((await stage(other, 'moinho', T0)).other).toBeNull();
    await run(f, 'padaria', T0);
    await setStageRecipe(db, f.user, f.id, 'padaria', true);
    expect((await stage(f, 'padaria', T0)).current!.outputProduct).toBe('pao');
    await completeDueRuns(db, hours(6));
    await run(f, 'padaria', hours(6));
    await completeDueRuns(db, hours(12));
    expect(await stockOf(db, f.id)).toMatchObject({ pao: 100, pao_especial: 60, farinha: 120 });
    const w = await companyWorth(db, f.user, f.id, opts(hours(12)));
    expect(w.unit).toMatchObject({ product: 'pao_especial' });
    expect(await codeOf(setStageRecipe(db, other.user, other.id, 'moinho', true))).toBe('NO_SPECIAL');
    expect(await codeOf(setStageRecipe(db, other.user, f.id, 'padaria', false))).toBe('COMPANY_NOT_FOUND');
  });

  it('máquinas: saem do depósito uma vez só, encurtam os ciclos novos e param no prazo', async () => {
    const f = await firm('fazenda');
    expect(await codeOf(installMachines(db, f.user, f.id, T0))).toBe('STOCK_INSUFFICIENT');
    await give(f, 'maquinas', 12);
    const before = (await stage(f, 'fazenda', T0)).recipe.seconds;
    const taps = await Promise.all([1, 2].map(() => codeOf(installMachines(db, f.user, f.id, T0))));
    expect(taps.sort()).toEqual(['MACHINES_ON', 'ok']);
    expect((await stockOf(db, f.id)).maquinas).toBe(7);
    const on = await view(f, T0);
    expect(on.machines).toMatchObject({ qty: 5, speedPct: 10, until: hours(7 * 24).toISOString() });
    expect(on.stages[0]!.recipe.seconds).toBe(before * 0.9);
    const { finishAt } = (await run(f, 'fazenda', T0)) as { finishAt: string | Date };
    expect(new Date(finishAt).getTime() - T0.getTime()).toBe(before * 900);
    const off = await view(f, hours(7 * 24));
    expect(off.machines.until).toBeNull();
    expect(off.stages[0]!.recipe.seconds).toBe(before);
    expect(await codeOf(installMachines(db, f.user, f.id, hours(7 * 24)))).toBe('ok');
  });

  it('cadeia inteira até os móveis, e o móvel vira enfeite uma vez só', async () => {
    const f = await firm('serraria');
    await grow(f, 'marcenaria');
    await give(f, 'tabua', 40);
    await run(f, 'marcenaria', T0);
    await completeDueRuns(db, hours(4));
    expect(await stockOf(db, f.id)).toMatchObject({ tabua: 0, moveis: 20 });
    expect(await codeOf(makeFurniture(db, f.user, 'mesa', f.id))).toBe('STOCK_INSUFFICIENT');
    const taps = await Promise.all([1, 2].map(() => codeOf(makeFurniture(db, f.user, 'banco', f.id))));
    expect(taps.sort()).toEqual(['IMPORT_OWNED', 'ok']);
    expect((await stockOf(db, f.id)).moveis).toBe(0);
    const o = await ornamentsOverview(db, f.user);
    expect(o.mine).toEqual([{ id: 'banco', plotId: null }]);
    expect(o.plots).toHaveLength(1);
    await placeImport(db, f.user, 'banco', o.plots[0]!.id);
    expect((await ornamentsOverview(db, f.user)).mine[0]!.plotId).toBe(o.plots[0]!.id);
  });
});
