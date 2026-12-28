import {
  careerMembers,
  createDb,
  ledgerEntries,
  prepareTestDatabase,
  seedDefaults,
  settings,
  userDays,
  users,
} from '@nd/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  balanceOf,
  bootstrapState,
  careersOverview,
  checkLedger,
  citizenAccountId,
  completeOnboarding,
  myIncomeTax,
  payCareerSalaries,
  systemAccountId,
  transfer,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const DAY = '2026-12-28';

describe.skipIf(!baseUrl)('salário das carreiras (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;
  async function citizen(lastSeen: string, ...members: [string, number, ('ativo' | 'licenca')?][]) {
    const [u] = await db
      .insert(users)
      .values({ email: `sal${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Assalariado',
        nickname: `sal${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ },
    );
    await db.insert(userDays).values({ userId: u!.id, day: lastSeen });
    for (const [career, rank, status = 'ativo'] of members)
      await db.insert(careerMembers).values({ userId: u!.id, career, rank, status });
    const account = (await citizenAccountId(db, u!.id))!;
    const start = await balanceOf(db, account);
    return { id: u!.id, account, gained: async () => (await balanceOf(db, account)) - start };
  }

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'career_salary');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
  });
  afterAll(() => pool.end());

  it('paga uma vez por dia, só o maior, e pula licença, quem não tem carreira e conta parada', async () => {
    const top = await citizen(DAY, ['jurista', 4]);
    const two = await citizen('2026-12-21', ['industrial', 1], ['cientista', 2]);
    const leave = await citizen(DAY, ['jurista', 4, 'licenca']);
    const none = await citizen(DAY);
    const idle = await citizen('2026-12-20', ['militar', 0]);
    const runs = await Promise.all([1, 2].map(() => payCareerSalaries(db, DAY)));
    expect(runs.reduce((a, r) => a + r.paid, 0)).toBe(2);
    expect(await top.gained()).toBe(500_00);
    expect(await two.gained()).toBe(200_00);
    for (const c of [leave, none, idle]) expect(await c.gained()).toBe(0);

    // Subir de patente no mesmo dia não paga de novo nem falha: o valor novo vale amanhã.
    await db.update(careerMembers).set({ rank: 3 }).where(eq(careerMembers.career, 'cientista'));
    expect(await payCareerSalaries(db, DAY)).toMatchObject({ paid: 0, alreadyPaid: 2, failed: 0 });
    await payCareerSalaries(db, '2026-12-29');
    // Oito dias sem abrir: pausou.
    expect(await two.gained()).toBe(200_00);
    // Voltou a abrir o jogo: recebe outra vez, já com a patente nova.
    await db.insert(userDays).values({ userId: two.id, day: '2026-12-29' });
    await payCareerSalaries(db, '2026-12-30');
    expect(await two.gained()).toBe(515_00);
    expect((await checkLedger(db)).ok).toBe(true);

    const view = await careersOverview(db, two.id, TZ);
    expect(view.salary).toMatchObject({ career: 'cientista', idleDays: 7 });
  });

  it('conta para o IR', async () => {
    const c = await citizen(DAY, ['engenheiro', 4]);
    await db.update(settings).set({ value: DAY }).where(eq(settings.key, 'tax.period_anchor'));
    await payCareerSalaries(db, '2026-12-31');
    expect((await myIncomeTax(db, c.id, TZ, new Date('2026-12-31T15:00:00Z'))).incomeCents).toBe(425_00);
  });

  it('sem saldo no Tesouro, para e avisa, sem deixar nada negativo', async () => {
    const treasury = await systemAccountId(db, 'treasury');
    await db.transaction(async (tx) =>
      transfer(tx, {
        from: treasury,
        to: await systemAccountId(tx, 'npc_fund'),
        amountCents: (await balanceOf(tx, treasury)) - 1,
        reason: 'adjustment',
        description: 't',
        idempotencyKey: 'sal-drain',
      }),
    );
    expect((await payCareerSalaries(db, '2027-01-01')).stoppedReason).toMatch(/Tesouro/);
    const [r] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(ledgerEntries)
      .where(eq(ledgerEntries.refId, '2027-01-01'));
    expect(r!.n).toBe(0);
    expect((await checkLedger(db)).ok).toBe(true);
  });
});
