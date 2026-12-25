import {
  companies,
  createDb,
  populationDays,
  prepareTestDatabase,
  seedDefaults,
  settings,
  users,
} from '@nd/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bootstrapState,
  citizenAccountId,
  completeOnboarding,
  hireStaff,
  marketToday,
  openCompany,
  placeObject,
  populationDaily,
  populationReport,
  systemAccountId,
  transfer,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const D0 = new Date('2026-12-18T15:00:00Z');
const day = (n: number) => new Date(D0.getTime() + n * 86_400_000);

describe.skipIf(!baseUrl)('população virtual (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'population');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    admin = (await bootstrapState(db, { adminEmails: ['adm@teste.dev'] })).adminId!;
  });
  afterAll(async () => pool?.end());

  it('cresce pela taxa configurada (4 dias = 1 ano), é idempotente e a demanda acompanha', async () => {
    const set = (key: string, value: number) =>
      db.update(settings).set({ value }).where(eq(settings.key, key));
    await set('pop.size', 100_000);
    await set('pop.growth_bps_per_year', 200);
    expect(await populationDaily(db, { tz: TZ, now: D0 })).toBe(1); // dia 0: base
    expect(await populationDaily(db, { tz: TZ, now: D0 })).toBe(0); // idempotente
    expect(await populationDaily(db, { tz: TZ, now: day(4) })).toBe(4); // recupera os dias atrasados
    const rows = await db.select().from(populationDays).orderBy(populationDays.day);
    expect(rows).toHaveLength(5);
    expect(rows[0]!.total).toBe(100_000);
    expect(rows[4]!.total).toBe(102_000);
    expect(rows[4]!.active).toBe(61_200);

    const trigo = (await marketToday(db, { tz: TZ, now: day(4) })).find((m) => m.product === 'trigo')!;
    expect(trigo.demand).toBe(Math.floor((102_000 / 1000) * 60)); // 60 kg por mil habitantes
    await expect(db.execute(sql`delete from population_days`)).rejects.toThrow();
    expect((await populationReport(db)).total).toBe(102_000);
  });

  it('empregados nunca passam da mão de obra ativa', async () => {
    const [u] = await db.insert(users).values({ email: 'pop@teste.dev' }).returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Dona',
        nickname: 'dona',
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: D0 },
    );
    await db.transaction(async (tx) =>
      transfer(tx, {
        from: await systemAccountId(tx, 'treasury'),
        to: (await citizenAccountId(tx, u!.id))!,
        amountCents: 1000_00,
        reason: 'adjustment',
        description: 'teste',
        idempotencyKey: 'pop-fund',
      }),
    );
    const lot = await placeObject(db, admin, { kind: 'lote', x: 5, y: 5 });
    const co = await openCompany(db, u!.id, { name: 'Pequena', activity: 'fazenda', objectId: lot.id });
    // Uma população tão pequena que só 1 pessoa está em idade ativa.
    await db.update(settings).set({ value: 100 }).where(eq(settings.key, 'pop.active_share_pct'));
    await db.execute(sql`alter table population_days disable trigger population_days_append_only`);
    await db.execute(
      sql`update population_days set total = 2 where day = (select max(day) from population_days)`,
    );
    await db.execute(sql`alter table population_days enable trigger population_days_append_only`);
    await db.update(settings).set({ value: 50 }).where(eq(settings.key, 'pop.active_share_pct'));
    await hireStaff(db, u!.id, co.id, { tz: TZ, now: day(4) });
    await expect(hireStaff(db, u!.id, co.id, { tz: TZ, now: day(4) })).rejects.toMatchObject({
      code: 'NO_LABOR',
    });
    const r = await populationReport(db);
    expect(r).toMatchObject({ total: 2, active: 1, employed: 1, unemployed: 0 });
    expect((await db.select().from(companies)).length).toBe(1);
  });
});
