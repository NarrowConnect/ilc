import { auditLog, createDb, econSnapshots, prepareTestDatabase, seedDefaults, users } from '@nd/db';
import { basketValue, changeBps, eventPrice, inflationBand } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bootstrapState,
  checkLedger,
  companyConfig,
  createEconEvent,
  economyPanel,
  economySnapshot,
  economyStatus,
  endEconEvent,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';

describe('estabilidade econômica (regras puras)', () => {
  it('faixas de inflação', () => {
    const b = { stable: 200, attention: 500, instability: 1000 };
    expect(inflationBand(-1, b)).toBe('deflacao');
    expect(inflationBand(0, b)).toBe('estavel');
    expect(inflationBand(200, b)).toBe('estavel');
    expect(inflationBand(201, b)).toBe('atencao');
    expect(inflationBand(1000, b)).toBe('instabilidade');
    expect(inflationBand(1001, b)).toBe('crise');
  });
  it('preço com evento e variação da cesta', () => {
    expect(eventPrice(20, -3000)).toBe(14);
    expect(eventPrice(1, -9000)).toBe(0.1);
    expect(changeBps(100, 103)).toBe(300);
    const prices = { trigo: 20, farinha: 50, pao: 30, madeira: 30, tabua: 80, minerio: 40, aco: 150 };
    expect(basketValue(prices, { trigo: 2, aco: 1 })).toBe(190);
  });
});

describe.skipIf(!baseUrl)('SNEE (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'snee');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const [u] = await db
      .insert(users)
      .values({ email: 'admin-snee@teste.dev', roles: ['admin'] })
      .returning();
    admin = u!.id;
  });
  afterAll(() => pool.end());

  it('retrato diário, evento que baixa o preço, mudança de faixa e expiração', async () => {
    const t0 = new Date();
    expect(await economySnapshot(db, { tz: TZ, now: t0 })).toBe(true);
    expect(await economySnapshot(db, { tz: TZ, now: t0 })).toBe(false); // um por dia
    const [first] = await db.select().from(econSnapshots);
    expect(first).toMatchObject({ inflationBps: null, band: 'estavel' });

    // Superprodução agrícola: trigo −30% por 5 dias.
    const base = (await companyConfig(db)).prices.trigo;
    const ev = await createEconEvent(db, admin, {
      kind: 'superproducao_agricola',
      product: 'trigo',
      effectBps: -3000,
      days: 5,
      note: 'safra recorde',
    });
    expect((await companyConfig(db)).prices.trigo).toBe(eventPrice(base, -3000));

    const t1 = new Date(t0.getTime() + 86_400_000);
    expect(await economySnapshot(db, { tz: TZ, now: t1 })).toBe(true);
    const status = await economyStatus(db);
    expect(status.band).toBe('deflacao');
    expect(status.inflationBps!).toBeLessThan(0);
    const alerts = await db.select().from(auditLog).where(eq(auditLog.action, 'snee.band_changed'));
    expect(alerts).toHaveLength(1);

    const panel = await economyPanel(db, { days: 30 });
    expect(panel.series).toHaveLength(2);
    expect(panel.events[0]).toMatchObject({ kind: 'superproducao_agricola', active: true, effectBps: -3000 });

    // Encerrado antes do prazo: o preço volta ao normal.
    await endEconEvent(db, admin, ev.id);
    expect((await companyConfig(db)).prices.trigo).toBe(base);
    expect((await economyPanel(db, { days: 1 })).events[0]!.active).toBe(false);

    await expect(
      createEconEvent(db, admin, {
        kind: 'crise_energetica',
        product: 'aco',
        effectBps: 0,
        days: 3,
      }),
    ).rejects.toMatchObject({ code: 'BAD_EVENT' });
    expect((await checkLedger(db)).ok).toBe(true);
  });
});
