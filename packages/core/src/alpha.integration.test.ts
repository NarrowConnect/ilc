import {
  auditLog,
  createDb,
  incomeTaxStatements,
  prepareTestDatabase,
  rewardGrants,
  seedDefaults,
  settings,
  surveyAnswers,
  userDays,
  users,
  xpEvents,
} from '@nd/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  alphaChecklist,
  alphaConfigDiff,
  answerSurvey,
  applyAlphaConfig,
  balanceOf,
  bootstrapState,
  checkLedger,
  citizenAccountId,
  closeIncomeTaxPeriods,
  completeOnboarding,
  myIncomeTax,
  mySurvey,
  releaseFromReserve,
  setAlphaCheck,
  surveyResults,
  systemAccountId,
  transfer,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date('2026-12-24T15:00:00Z');
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

describe.skipIf(!baseUrl)('Alpha 1.0 (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;
  async function citizen() {
    const [u] = await db
      .insert(users)
      .values({ email: `al${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Testador',
        nickname: `al${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    return u!.id;
  }
  const valueOf = async (key: string) =>
    (await db.select().from(settings).where(eq(settings.key, key)))[0]!.value;

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'alpha');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
  });
  afterAll(() => pool.end());

  it('grava os valores das etapas uma vez só, com auditoria, e depois respeita o que o admin mudar', async () => {
    const cap = eq(settings.key, 'economy.daily_reward_cap');
    await db.update(settings).set({ value: 1200_00 }).where(cap);
    expect((await alphaConfigDiff(db)).map((d) => d.key)).toEqual(['economy.daily_reward_cap']);
    const runs = await Promise.all([1, 2].map(() => applyAlphaConfig(db, { tz: TZ, now: T0 })));
    expect(runs.filter((r) => r.applied)).toHaveLength(1);
    expect(await valueOf('economy.daily_reward_cap')).toBe(300_00);
    expect(await valueOf('tax.period_anchor')).toBe('2026-12-24');
    expect(await alphaConfigDiff(db)).toHaveLength(0);
    const logs = await db.select().from(auditLog).where(eq(auditLog.entityId, 'economy.daily_reward_cap'));
    expect(logs[0]).toMatchObject({ oldData: { value: 1200_00 }, newData: { value: 300_00 } });

    await db.update(settings).set({ value: 250_00 }).where(cap);
    expect(await applyAlphaConfig(db, { tz: TZ })).toEqual({ applied: false, changed: 0 });
    expect(await valueOf('economy.daily_reward_cap')).toBe(250_00);
    await db.update(settings).set({ value: 300_00 }).where(cap);
  });

  it('a Reserva só repõe Tesouro e fundo dos NPCs abaixo do piso, uma vez por dia', async () => {
    const [treasury, reserve] = [
      await systemAccountId(db, 'treasury'),
      await systemAccountId(db, 'bcd_reserve'),
    ];
    await releaseFromReserve(db, { tz: TZ, now: T0 });
    const full = await balanceOf(db, reserve);
    expect(full).toBe(8_000_000_00);
    await db.transaction(async (tx) =>
      transfer(tx, {
        from: treasury,
        to: await systemAccountId(tx, 'npc_fund'),
        amountCents: (await balanceOf(tx, treasury)) - 1000_00,
        reason: 'adjustment',
        description: 't',
        idempotencyKey: 'al-drain',
      }),
    );
    await Promise.all([1, 2].map(() => releaseFromReserve(db, { tz: TZ, now: T0 })));
    expect(await balanceOf(db, treasury)).toBeGreaterThan(200_000_00);
    expect(await balanceOf(db, treasury)).toBe(1000_00 + full - (await balanceOf(db, reserve)));
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('IR: só a renda profissional do período, uma vez, sem carteira negativa', async () => {
    const [rich, plain] = [await citizen(), await citizen()];
    const grant = (userId: string, source: 'mission' | 'minigame', cents: number) =>
      db
        .insert(rewardGrants)
        .values({ userId, day: '2026-12-30', source, requestedCents: cents, grantedCents: cents });
    await grant(rich, 'mission', 100_000_00);
    await grant(plain, 'minigame', 100_000_00);
    const during = await myIncomeTax(db, rich, TZ, new Date('2027-01-05T15:00:00Z'));
    expect(during).toMatchObject({ incomeCents: 100_000_00, period: { end: '2027-01-22' } });
    expect(during.dueCents).toBeGreaterThan(500_00);
    expect(await myIncomeTax(db, plain, TZ, new Date('2027-01-05T15:00:00Z'))).toMatchObject({
      incomeCents: 0,
      dueCents: 0,
    });
    expect(await closeIncomeTaxPeriods(db, { tz: TZ, now: new Date('2027-01-22T15:00:00Z') })).toBe(0);
    const after = { tz: TZ, now: new Date('2027-01-23T15:00:00Z') };
    await Promise.all([closeIncomeTaxPeriods(db, after), closeIncomeTaxPeriods(db, after)]);
    const rows = await db.select().from(incomeTaxStatements);
    expect(rows).toHaveLength(1);
    // Devia mais do que tinha: paga os Đ500 da carteira e para no zero.
    expect(rows[0]).toMatchObject({ userId: rich, dueCents: during.dueCents, paidCents: 500_00 });
    expect(await balanceOf(db, (await citizenAccountId(db, rich))!)).toBe(0);
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('questionário: a cada dois dias de uso, uma resposta por vez, sem dar nem tirar nada', async () => {
    const u = await citizen();
    const useDay = (day: string) => db.insert(userDays).values({ userId: u, day }).onConflictDoNothing();
    await db.delete(userDays).where(eq(userDays.userId, u));
    await useDay('2026-12-20'); // antes da Alpha não conta
    await useDay('2026-12-24');
    expect((await mySurvey(db, u)).due).toBe(false);
    const answers = {
      diversao: 'Sim',
      velocidade: 'Equilibrada',
      interesse: 'O mapa',
      cansativo: '',
      continuaria: 'Sim',
      problemas: '',
      melhorias: '',
      nota: 9,
    };
    expect(await codeOf(answerSurvey(db, u, answers))).toBe('SURVEY_DONE');
    await useDay('2026-12-27'); // dias alternados: conta o uso, não o calendário
    expect(await mySurvey(db, u)).toMatchObject({ due: true, usageDays: 2 });
    expect(await codeOf(answerSurvey(db, u, { ...answers, nota: 99 }))).toBe('BAD_SURVEY');

    const wallet = (await citizenAccountId(db, u))!;
    const before = await balanceOf(db, wallet);
    const twice = await Promise.all([1, 2].map(() => codeOf(answerSurvey(db, u, answers))));
    expect(twice.sort()).toEqual(['SURVEY_DONE', 'ok']);
    expect((await mySurvey(db, u)).due).toBe(false);
    expect(await balanceOf(db, wallet)).toBe(before);
    expect(await db.select().from(xpEvents).where(eq(xpEvents.userId, u))).toHaveLength(0);

    const res = await surveyResults(db);
    expect(res).toMatchObject({ total: 1, people: 1, averageScore: 9 });
    expect(JSON.stringify(res)).not.toContain(u);
    await expect(db.delete(surveyAnswers)).rejects.toThrow();
  });

  it('checklist: 12 itens e as informações gerais, com auditoria', async () => {
    const [adm] = await db
      .insert(users)
      .values({ email: 'admin-al@teste.dev', roles: ['admin'] })
      .returning();
    const list = await alphaChecklist(db);
    expect(list).toHaveLength(13);
    expect(list.every((c) => !c.check.done)).toBe(true);
    await setAlphaCheck(db, adm!.id, 'transacoes', { done: true });
    await setAlphaCheck(db, adm!.id, 'geral', { version: 'Alpha 1.0', notes: 'ok', checkedOn: '2026-12-24' });
    expect((await alphaChecklist(db)).filter((c) => c.check.done).map((c) => c.id)).toEqual(['transacoes']);
    expect(await codeOf(setAlphaCheck(db, adm!.id, 'nada', { done: true }))).toBe('CHECK_NOT_FOUND');
    expect(await db.select().from(auditLog).where(eq(auditLog.action, 'alpha.check_updated'))).toHaveLength(
      2,
    );
  });
});
