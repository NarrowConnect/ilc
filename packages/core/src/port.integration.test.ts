import {
  companies,
  companyStages,
  createDb,
  exportLoads,
  importedItems,
  ledgerEntries,
  plots,
  prepareTestDatabase,
  seedDefaults,
  settings,
  townWorks,
  tradeShips,
  trainTrips,
  users,
} from '@nd/db';
import {
  DEFAULT_FLIGHT_RULES,
  DEFAULT_IMPORT_PRICES,
  shipShare,
  DEFAULT_SHIP_RULES,
  taxOn,
} from '@nd/shared';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  airportOverview,
  balanceOf,
  bootstrapState,
  buyImport,
  checkLedger,
  citizenAccountId,
  closeCompanyDays,
  companySales,
  completeOnboarding,
  dayFigures,
  gameDate,
  companyConfig,
  listWorld,
  loadShip,
  loadStarterWorld,
  mapPort,
  moveStock,
  openCompany,
  placeImport,
  portNews,
  portOverview,
  portTick,
  sendFlight,
  setTrain,
  stockOf,
  systemAccountId,
  todayForYou,
  trainTick,
  transfer,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const HOUR = 3_600_000;
/** 27/12/2026, 12h em Brasília. */
const T0 = new Date('2026-12-27T15:00:00Z');
const at = (hours: number) => new Date(T0.getTime() + hours * HOUR);

describe.skipIf(!baseUrl)('porto e trem (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  const who: Record<string, string> = {};
  const firm: Record<string, string> = {};
  let n = 0;
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);
  const tick = (h: number) => portTick(db, { tz: TZ, now: at(h) });
  const set = (key: string, value: unknown) =>
    db.update(settings).set({ value }).where(eq(settings.key, key));
  const see = (u: string, h = 0) => portOverview(db, who[u]!, { tz: TZ, now: at(h) });
  const give = (c: string, product: 'trigo' | 'farinha', qty: number) =>
    db.transaction((tx) =>
      moveStock(tx, { companyId: firm[c]!, product, qty, reason: 'compra', key: `t${n++}` }),
    );
  const load = (u: string, ship: string, qty: number, h = 0, key: string = randomUUID()) =>
    loadShip(db, who[u]!, ship, { companyId: firm[u]!, qty, key }, { tz: TZ, now: at(h) });
  const fund = async () => balanceOf(db, await systemAccountId(db, 'trade_fund'));
  const work = (w: string) => db.insert(townWorks).values({ work: w, status: 'concluida', closedAt: T0 });

  beforeAll(async () => {
    ({ db, pool } = createDb(await prepareTestDatabase(baseUrl!, 'core_port')));
    await seedDefaults(db);
    await bootstrapState(db);
    const [admin] = await db.insert(users).values({ email: 'admin@p.dev' }).returning({ id: users.id });
    await loadStarterWorld(db, admin!.id, { replace: false });
    const lots = (await listWorld(db)).filter((o) => o.kind === 'lote');
    for (const [i, name] of ['ana', 'bia', 'caio'].entries()) {
      const [u] = await db
        .insert(users)
        .values({ email: `${name}@p.dev` })
        .returning({ id: users.id });
      who[name] = u!.id;
      const person = { name, bio: '', interests: [], trajectory: 'cidadao', birthDate: '1990-01-01' };
      await completeOnboarding(db, u!.id, { ...person, nickname: `p_${name}` }, { tz: TZ, now: T0 });
      await db.transaction(async (tx) =>
        transfer(tx, {
          from: await systemAccountId(tx, 'treasury'),
          to: (await citizenAccountId(tx, u!.id))!,
          amountCents: 5000_00,
          reason: 'adjustment',
          description: 'teste',
          idempotencyKey: `seed:${name}`,
        }),
      );
      const c = await openCompany(
        db,
        u!.id,
        { name: `Roça de ${name}`, activity: 'fazenda', objectId: lots[i]!.id },
        { tz: TZ, now: T0 },
      );
      firm[name] = c.id;
    }
  });
  afterAll(() => pool?.end());

  it('fechado ou sem o prédio, nenhum navio chega e nada sai da Reserva', async () => {
    const reserve = async () => balanceOf(db, await systemAccountId(db, 'bcd_reserve'));
    const before = await reserve();
    await set('trade.open', 1);
    expect(await tick(0)).toEqual({ left: 0, docked: 0, flights: 0 });
    await set('trade.open', 0);
    await work('porto');
    expect(await tick(0)).toEqual({ left: 0, docked: 0, flights: 0 });
    expect(await fund()).toBe(0);
    expect(await codeOf(buyImport(db, who.ana!, 'gnomo'))).toBe('PORT_CLOSED');
    await set('trade.open', 1);
    expect(await tick(0)).toEqual({ left: 0, docked: 1, flights: 0 });
    expect(await fund()).toBe(100_000_00);
    expect(before - (await reserve())).toBe(100_000_00);
    // Repetir não abre outro fundo nem outro navio, mesmo com o valor mudado depois.
    await set('trade.fund_cents', 50_000_00);
    expect(await tick(0)).toEqual({ left: 0, docked: 0, flights: 0 });
    expect(await fund()).toBe(100_000_00);
  });

  it('o navio compra o que se faz aqui, 25% acima do Mercado Nacional, dentro do valor', async () => {
    const v = await see('ana');
    expect(v.ships).toHaveLength(1);
    expect(v.next).toHaveLength(2);
    const s = v.ships[0]!;
    expect(s.product).toBe('trigo');
    expect(s.unitCents).toBeCloseTo(s.marketUnitCents * 1.25, 3);
    expect(s.share * 4).toBe(s.qty);
    const [row] = await db.select().from(tradeShips).where(eq(tradeShips.id, s.id));
    expect(row!.totalCents).toBeLessThanOrEqual(DEFAULT_SHIP_RULES.loadCents);
    expect(v.dayLeftCents).toBe(2000_00 - row!.totalCents);
    expect((await mapPort(db)).ships).toEqual([{ id: s.id, country: s.country, fill: 0 }]);
  });

  it('embarque: paga na hora com IC, uma vez por envio, e nunca passa da parte da pessoa', async () => {
    const s = (await see('ana')).ships[0]!;
    expect(await codeOf(load('ana', s.id, 10))).toBe('STOCK_INSUFFICIENT');
    await give('ana', 'trigo', s.qty);
    expect((await todayForYou(db, who.ana!, false, TZ, at(0))).items.map((i) => i.id)).toContain(
      `navio:${s.id}`,
    );
    const news = await portNews(db, at(-1), at(1));
    expect(news.map((x) => [x.userId, x.key])).toEqual([[who.ana, `navio:${s.id}:chegou`]]);
    const [c] = await db.select().from(companies).where(eq(companies.id, firm.ana!));
    const [cash, box] = [await balanceOf(db, c!.accountId), await fund()];
    const key = randomUUID();
    const twice = await Promise.all([load('ana', s.id, 100, 0, key), load('ana', s.id, 100, 0, key)]);
    expect(twice[0]).toEqual(twice[1]);
    const r = twice[0]!;
    expect(r.netCents).toBe(r.totalCents - taxOn(r.totalCents, 500));
    expect((await balanceOf(db, c!.accountId)) - cash).toBe(r.netCents);
    expect(box - (await fund())).toBe(r.totalCents);
    expect((await stockOf(db, firm.ana!)).trigo).toBe(s.qty - 100);
    expect(await codeOf(load('ana', s.id, s.share))).toBe('SHIP_LIMIT');
    expect(
      await codeOf(
        loadShip(db, who.bia!, s.id, { companyId: firm.ana!, qty: 1, key: 'x' }, { tz: TZ, now: at(0) }),
      ),
    ).toBe('COMPANY_NOT_FOUND');
    await load('ana', s.id, s.share - 100);
    expect(await codeOf(load('ana', s.id, 1))).toBe('SHIP_SHARE');
    expect((await see('ana')).ships[0]).toMatchObject({ mine: s.share, left: 0 });
    // Entra na receita do dia, no extrato de vendas e na lista do dia some.
    const day = await dayFigures(db, firm.ana!, gameDate(at(0), TZ), await companyConfig(db));
    expect(day.revenueCents).toBeGreaterThan(r.totalCents);
    expect((await companySales(db, who.ana!, firm.ana!)).sales[0]).toMatchObject({ buyer: 'navio' });
    expect((await todayForYou(db, who.ana!, false, TZ, at(0))).items.map((i) => i.id)).not.toContain(
      `navio:${s.id}`,
    );
  });

  it('dois ao mesmo tempo não passam da carga, e o navio cheio vai embora', async () => {
    const s = (await see('bia')).ships[0]!;
    await set('trade.ship', { ...DEFAULT_SHIP_RULES, sharePct: 50 });
    await give('bia', 'trigo', s.qty);
    await give('caio', 'trigo', s.qty);
    const part = s.qty / 2;
    const both = await Promise.all([codeOf(load('bia', s.id, part)), codeOf(load('caio', s.id, part))]);
    const first = [...both];
    expect(both.sort()).toEqual(['SHIP_LIMIT', 'ok']);
    const rest = s.qty / 4;
    expect(await codeOf(load(first[0] === 'ok' ? 'caio' : 'bia', s.id, rest))).toMatch(/ok/);
    expect(await codeOf(load('bia', s.id, 1))).toBe('SHIP_FULL');
    const [row] = await db.select().from(tradeShips).where(eq(tradeShips.id, s.id));
    expect(row!.loaded).toBe(row!.qty);
    // Cheio, ele sai; o próximo espera o limite do dia seguinte.
    expect(await tick(1)).toEqual({ left: 1, docked: 0, flights: 0 });
    expect(await see('ana', 1)).toMatchObject({ ships: [], waiting: 'dia' });
    expect(await tick(13)).toEqual({ left: 0, docked: 1, flights: 0 });
    await set('trade.ship', DEFAULT_SHIP_RULES);
  });

  it('o trem leva na hora marcada, respeita o mínimo e o guardado, e uma vez só', async () => {
    const plan = { companyId: firm.bia!, hours: [14, 8], keepQty: 100 };
    expect(await codeOf(setTrain(db, who.bia!, plan, at(13)))).toBe('NO_STATION');
    await work('estacao');
    expect(await codeOf(setTrain(db, who.bia!, { ...plan, hours: [9] }, at(13)))).toBe('BAD_HOUR');
    expect((await setTrain(db, who.bia!, plan, at(13))).hours).toEqual([8, 14]);
    const s = (await see('bia', 14)).ships[0]!;
    await give('bia', 'trigo', 800);
    await db.update(companyStages).set({ reservedQty: 250 }).where(eq(companyStages.companyId, firm.bia!));
    await db
      .insert(companyStages)
      .values({ companyId: firm.bia!, activity: 'moinho', status: 'pronta', readyAt: T0, completedAt: T0 });
    const before = (await stockOf(db, firm.bia!)).trigo;
    const max = Math.min(200, before - 250 - 100, s.left);
    // 28/12 às 7h ainda não; às 8h, sim.
    const run = (h: number) => trainTick(db, { tz: TZ, now: at(h) });
    expect(await run(19)).toBe(0);
    expect((await Promise.all([run(20), run(20)])).reduce((a, b) => a + b)).toBe(1);
    expect(before - (await stockOf(db, firm.bia!)).trigo).toBe(max);
    expect(await run(21)).toBe(0);
    const v = await see('bia', 21);
    expect(v.companies[0]!.trips[0]).toMatchObject({ hour: 8, result: 'levou', qty: max });
    expect(v.train.next).toEqual({ hour: 14, tomorrow: false });
    const [l] = await db.select().from(exportLoads).where(eq(exportLoads.via, 'trem'));
    expect(l).toMatchObject({ qty: max, companyId: firm.bia });
    // Sem nada livre, o trem sai vazio e o dono é avisado.
    await db.update(companyStages).set({ reservedQty: 9999 }).where(eq(companyStages.companyId, firm.bia!));
    expect(await run(26)).toBe(1);
    expect((await db.select().from(trainTrips)).map((t) => t.result).sort()).toEqual([
      'levou',
      'sem_estoque',
    ]);
    expect((await portNews(db, at(25), at(27))).map((x) => x.route)).toContain('/porto#trem');
  });

  it('vencido, o navio parte e não aceita mais carga', async () => {
    const s = (await see('caio', 14)).ships[0]!;
    const late = 13 + 24 * 3;
    expect(await codeOf(load('caio', s.id, 1, late))).toBe('SHIP_LEFT');
    expect((await tick(late)).left).toBe(1);
    expect(s.qty).toBeGreaterThan(shipShare(s.qty, DEFAULT_SHIP_RULES));
  });

  it('enfeite: paga ao fundo uma vez, e um terreno mostra um por vez', async () => {
    const box = await fund();
    const two = await Promise.all([1, 2].map(() => codeOf(buyImport(db, who.ana!, 'gnomo'))));
    expect(two.sort()).toEqual(['IMPORT_OWNED', 'ok']);
    await buyImport(db, who.ana!, 'cerejeira');
    expect((await fund()) - box).toBe(DEFAULT_IMPORT_PRICES.gnomo + DEFAULT_IMPORT_PRICES.cerejeira);
    const v = await see('ana');
    const plot = v.plots.find((p) => p.purpose === 'empresa')!;
    expect(await codeOf(placeImport(db, who.ana!, 'fonte', plot.id))).toBe('IMPORT_NOT_OWNED');
    expect(await codeOf(placeImport(db, who.bia!, 'gnomo', plot.id))).toBe('IMPORT_NOT_OWNED');
    await placeImport(db, who.ana!, 'gnomo', plot.id);
    await placeImport(db, who.ana!, 'cerejeira', plot.id);
    expect((await mapPort(db)).ornaments.map((o) => o.item)).toEqual(['cerejeira']);
    await placeImport(db, who.ana!, 'cerejeira', null);
    expect((await mapPort(db)).ornaments).toEqual([]);
    const other = (await db.select().from(plots).where(eq(plots.ownerUserId, who.bia!)))[0]!;
    expect(await codeOf(placeImport(db, who.ana!, 'gnomo', other.id))).toBe('PLOT_NOT_FOUND');
    expect(await db.$count(importedItems)).toBe(2);
  });

  describe('aeroporto', () => {
    /** 5/1/2027, 0h em Brasília. */
    const D = 12 + 24 * 8;
    const air = (u: string, h: number) => airportOverview(db, who[u]!, { tz: TZ, now: at(h) });
    const fly = (u: string, id: string, h: number, key: string = randomUUID()) =>
      sendFlight(db, who[u]!, id, { companyId: firm[u]!, key }, { tz: TZ, now: at(h) });
    const stock = (qty: number) =>
      Promise.all(['ana', 'bia', 'caio'].flatMap((u) => [give(u, 'trigo', qty), give(u, 'farinha', qty)]));

    it('sem o prédio nada abre; com ele, um pedido por vez, de dia e com intervalo', async () => {
      expect((await tick(D + 6)).flights).toBe(0);
      expect(await air('ana', D + 6)).toMatchObject({ airport: null, level: 0, upgrade: null, flights: [] });
      await work('aeroporto');
      expect((await tick(D + 6)).flights).toBe(0);
      expect((await air('ana', D + 6)).waiting).toBe('noite');
      expect((await tick(D + 7)).flights).toBe(1);
      expect((await tick(D + 8)).flights).toBe(0);
      expect((await tick(D + 8.5)).flights).toBe(1);
      const v = await air('ana', D + 8.5);
      expect(v).toMatchObject({ level: 1, perDay: 1, sentToday: 0, upgrade: { tech: 'carga_aerea' } });
      for (const f of v.flights) {
        expect(f.unitCents).toBeCloseTo(f.marketUnitCents * 1.4, 2);
        const [row] = await db.select().from(tradeShips).where(eq(tradeShips.id, f.id));
        expect(row!.totalCents).toBeLessThanOrEqual(DEFAULT_FLIGHT_RULES.maxCents);
      }
      expect((await mapPort(db)).flights).toHaveLength(2);
      // O porto não mistura os pedidos do avião com os navios.
      expect((await see('ana', D + 8.5)).ships.map((s) => s.id)).not.toContain(v.flights[0]!.id);
    });

    it('um pedido é de uma empresa só, pago na hora, e cada pessoa manda um por dia', async () => {
      const [first, second] = (await air('ana', D + 9)).flights;
      await stock(2000);
      const todo = await todayForYou(db, who.ana!, false, TZ, at(D + 9));
      expect(todo.items.map((i) => i.id)).toContain(`aviao:${first!.id}`);
      const news = (await portNews(db, at(D + 6), at(D + 9))).filter((x) => x.key === `voo:${first!.id}`);
      expect(news.map((x) => x.userId)).toContain(who.ana);
      expect(news[0]!.route).toBe('/aeroporto');
      expect(await codeOf(load('ana', first!.id, 1, D + 9))).toBe('SHIP_NOT_FOUND');
      const box = await fund();
      const race = await Promise.all([
        codeOf(fly('ana', first!.id, D + 9)),
        codeOf(fly('bia', first!.id, D + 9)),
      ]);
      expect([...race].sort()).toEqual(['FLIGHT_TAKEN', 'ok']);
      const [won, lost] = race[0] === 'ok' ? ['ana', 'bia'] : ['bia', 'ana'];
      const [row] = await db.select().from(tradeShips).where(eq(tradeShips.id, first!.id));
      expect(row).toMatchObject({ status: 'partiu', loaded: row!.qty, paidCents: row!.totalCents });
      expect(box - (await fund())).toBe(row!.totalCents);
      expect(await codeOf(fly(won!, second!.id, D + 9))).toBe('FLIGHT_DAY');
      const key = randomUUID();
      const twice = await Promise.all([
        fly(lost!, second!.id, D + 9, key),
        fly(lost!, second!.id, D + 9, key),
      ]);
      expect(twice[0]).toEqual(twice[1]);
      expect((await companySales(db, who[won!]!, firm[won!]!)).sales[0]).toMatchObject({ buyer: 'aviao' });
      expect((await air(won!, D + 9)).sentToday).toBe(1);
    });

    it('os aviões ficam na parte deles do dia, e o pedido vencido devolve o lugar', async () => {
      const next = D + 24;
      const max = (2000_00 * DEFAULT_FLIGHT_RULES.dayPct) / 100;
      await set('trade.flight', { ...DEFAULT_FLIGHT_RULES, open: 6, gapMinutes: 5, longMinHours: 12 });
      let n = 0;
      for (let i = 0; i < 12; i++) n += (await tick(next + 7 + i / 10)).flights;
      const rows = await db
        .select()
        .from(tradeShips)
        .where(eq(tradeShips.dockedDay, gameDate(at(next + 7), TZ)));
      const planes = rows.filter((r) => r.via === 'aviao');
      expect(planes).toHaveLength(n);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(planes.reduce((a, r) => a + r.totalCents, 0)).toBeLessThanOrEqual(max);
      expect(await codeOf(fly('ana', planes[0]!.id, next + 20))).toBe('FLIGHT_LEFT');
      // Seis horas depois todos venceram, e o mesmo dia ainda recebe pedidos.
      const again = await tick(next + 15);
      expect(again.left).toBeGreaterThanOrEqual(n);
      expect(again.flights).toBe(1);
      await set('trade.flight', DEFAULT_FLIGHT_RULES);
    });

    it('os níveis liberam dois envios por dia, prazo maior e mais navios no cais', async () => {
      const day = D + 48;
      await work('aeroporto_2');
      await work('aeroporto_3');
      await work('porto_2');
      await tick(day + 7);
      await tick(day + 9);
      const v = await air('ana', day + 9);
      expect(v).toMatchObject({ level: 3, perDay: 2, upgrade: null });
      for (const f of v.flights) {
        expect(new Date(f.leavesAt).getTime() - at(day + 9).getTime()).toBeGreaterThan(3 * HOUR);
        expect((await fly('ana', f.id, day + 9)).netCents).toBeGreaterThan(0);
      }
      expect(v.flights).toHaveLength(2);
      const port = await see('ana', day + 9);
      expect(port).toMatchObject({ level: 2, berths: 2, upgrade: { tech: 'porto_automatico' } });
      // O limite do dia não cresce: o segundo navio encosta no dia seguinte.
      await tick(day + 25);
      expect((await see('ana', day + 25)).ships.length).toBeGreaterThanOrEqual(1);
      expect((await see('ana', day + 25)).ships.length).toBeLessThanOrEqual(2);
    });
  });

  it('sem dinheiro no fundo, nenhum navio encosta; e as contas fecham', async () => {
    const left = await fund();
    await db.transaction(async (tx) =>
      transfer(tx, {
        from: await systemAccountId(tx, 'trade_fund'),
        to: await systemAccountId(tx, 'treasury'),
        amountCents: left - 100_00,
        reason: 'adjustment',
        description: 'teste',
        idempotencyKey: 'seca',
      }),
    );
    expect((await tick(24 * 14)).docked).toBe(0);
    await tick(24 * 18);
    expect(await see('ana', 24 * 18)).toMatchObject({ ships: [], waiting: 'fundo' });
    expect(await closeCompanyDays(db, { tz: TZ, now: at(24 * 3) })).toBeGreaterThan(0);
    expect((await checkLedger(db)).ok).toBe(true);
    expect(await db.$count(ledgerEntries, eq(ledgerEntries.reason, 'export_sale'))).toBe(
      await db.$count(exportLoads),
    );
    await expect(db.update(exportLoads).set({ qty: 1 })).rejects.toThrow();
  });
});
