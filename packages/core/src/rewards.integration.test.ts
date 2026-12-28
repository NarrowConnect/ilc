import {
  activitySessions,
  createDb,
  ledgerEntries,
  prepareTestDatabase,
  rewardGrants,
  seedDefaults,
  settings,
  users,
} from '@nd/db';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ActivityRegistry,
  balanceOf,
  bootstrapState,
  checkLedger,
  citizenAccountId,
  completeOnboarding,
  DomainError,
  economyReport,
  expireStaleSessions,
  finishSession,
  rewardsToday,
  rngFromSeed,
  startSession,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date('2026-12-17T15:00:00Z');
const at = (s: number) => new Date(T0.getTime() + s * 1000);

/** Atividade de teste: somar dois números. O gabarito fica só no servidor. */
const registry = new ActivityRegistry()
  .register<{ a: number; b: number }, { sum: number }>({
    code: 'teste.soma',
    title: 'Soma',
    source: 'quiz',
    minSeconds: 5,
    maxSeconds: 60,
    start: (rng) => {
      const a = Math.floor(rng() * 100);
      const b = Math.floor(rng() * 100);
      return { public: { a, b }, secret: { sum: a + b } };
    },
    grade: (secret, sub) => {
      const v = (sub as { answer?: unknown })?.answer;
      if (typeof v !== 'number') throw new DomainError('INVALID_SUBMISSION', 'Resposta inválida');
      return { score: v === secret.sum ? 100 : 0 };
    },
  })
  .register({
    code: 'teste.missao',
    title: 'Missão',
    source: 'mission',
    minSeconds: 0,
    maxSeconds: 600,
    start: () => ({ public: {}, secret: {} }),
    grade: () => ({ score: 100 }),
  });

describe.skipIf(!baseUrl)('motor de recompensas (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;

  async function citizen() {
    const [u] = await db
      .insert(users)
      .values({ email: `r${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Cidadã Teste',
        nickname: `c${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    return u!.id;
  }
  const secretOf = async (id: string) =>
    (await db.select().from(activitySessions).where(eq(activitySessions.id, id)))[0]!.secretState as {
      sum: number;
    };

  async function playSoma(userId: string, opts: { startAt?: Date; finishAt?: Date; correct?: boolean } = {}) {
    const s = await startSession(db, registry, userId, 'teste.soma', { tz: TZ, now: opts.startAt ?? T0 });
    const { sum } = await secretOf(s.sessionId);
    return finishSession(
      db,
      registry,
      userId,
      s.sessionId,
      { answer: opts.correct === false ? sum + 1 : sum, rewardCents: 999_999_00 },
      { now: opts.finishAt ?? at(10) },
    );
  }

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'rewards');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
  });
  afterAll(() => pool.end());

  it('a mesma semente monta a mesma partida', () => {
    const a = rngFromSeed('abc');
    const b = rngFromSeed('abc');
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('o cliente não escolhe o valor: paga o valor da Configuração e esconde o gabarito', async () => {
    const u = await citizen();
    const s = await startSession(db, registry, u, 'teste.soma', { tz: TZ, now: T0 });
    expect(s.public).toHaveProperty('a');
    expect(JSON.stringify(s)).not.toContain('sum');
    const { sum } = await secretOf(s.sessionId);
    const r = await finishSession(
      db,
      registry,
      u,
      s.sessionId,
      { answer: sum, rewardCents: 999_999_00 },
      { now: at(10) },
    );
    expect(r.score).toBe(100);
    expect(r.reward.grantedCents).toBe(30_00); // rewards.quiz
    expect(r.reward.complementaryCents).toBe(10_00);
  });

  it('a renda complementar paga uma vez por dia, mesmo errando', async () => {
    const u = await citizen();
    const first = await playSoma(u, { correct: false });
    expect(first.passed).toBe(false);
    expect(first.reward.grantedCents).toBe(0);
    expect(first.reward.complementaryCents).toBe(10_00);
    const second = await playSoma(u, { startAt: at(20), finishAt: at(30) });
    expect(second.reward.complementaryCents).toBe(0);
    const keys = await db
      .select()
      .from(ledgerEntries)
      .where(eq(ledgerEntries.idempotencyKey, `prbc:c:${u}:2026-12-17`));
    expect(keys).toHaveLength(1);
    // No dia seguinte paga de novo.
    const tomorrow = await playSoma(u, { startAt: at(86_400), finishAt: at(86_410) });
    expect(tomorrow.reward.complementaryCents).toBe(10_00);
  });

  const setCap = (value: number) =>
    db.update(settings).set({ value }).where(eq(settings.key, 'economy.daily_reward_cap'));

  it('o teto diário vale somando todas as fontes', async () => {
    const u = await citizen();
    // Teto de Đ120 só neste teste: Đ90 de quiz; a missão vale Đ100 mas só cabem Đ30.
    await setCap(120_00);
    for (let i = 0; i < 3; i++) await playSoma(u, { startAt: at(i * 20), finishAt: at(i * 20 + 10) });
    const m1 = await startSession(db, registry, u, 'teste.missao', { tz: TZ, now: at(100) });
    const r = await finishSession(db, registry, u, m1.sessionId, {}, { now: at(101) });
    expect(r.reward.requestedCents).toBe(100_00);
    expect(r.reward.grantedCents).toBe(30_00);
    expect(r.reward.capped).toBe(true);
    const after = await playSoma(u, { startAt: at(200), finishAt: at(210) });
    expect(after.reward.grantedCents).toBe(0);
    const t = await rewardsToday(db, u, '2026-12-17');
    await setCap(300_00);
    expect(t.earnedCents).toBe(120_00);
    expect(t.remainingCents).toBe(0);
    expect(t.complementaryPaid).toBe(true);
  });

  it('pedidos simultâneos não furam o teto', async () => {
    const u = await citizen();
    const multi = new ActivityRegistry();
    for (let i = 0; i < 6; i++) multi.register({ ...registry.get('teste.missao'), code: `teste.m${i}` });
    const sessions = await Promise.all(
      multi.list().map((d) => startSession(db, multi, u, d.code, { tz: TZ, now: T0 })),
    );
    await Promise.all(sessions.map((s) => finishSession(db, multi, u, s.sessionId, {}, { now: at(1) })));
    const [row] = await db
      .select({ total: sql<string>`sum(${rewardGrants.grantedCents})` })
      .from(rewardGrants)
      .where(and(eq(rewardGrants.userId, u), eq(rewardGrants.day, '2026-12-17')));
    expect(Number(row!.total)).toBe(300_00); // teto global da Alpha
  });

  it('não aceita a mesma partida duas vezes (anti-replay)', async () => {
    const u = await citizen();
    const s = await startSession(db, registry, u, 'teste.soma', { tz: TZ, now: T0 });
    const { sum } = await secretOf(s.sessionId);
    await finishSession(db, registry, u, s.sessionId, { answer: sum }, { now: at(10) });
    await expect(
      finishSession(db, registry, u, s.sessionId, { answer: sum }, { now: at(11) }),
    ).rejects.toMatchObject({
      code: 'SESSION_CLOSED',
    });
    // Outro cidadão não encerra a partida de ninguém.
    const other = await citizen();
    const s2 = await startSession(db, registry, u, 'teste.soma', { tz: TZ, now: at(20) });
    await expect(
      finishSession(db, registry, other, s2.sessionId, { answer: 0 }, { now: at(30) }),
    ).rejects.toMatchObject({
      code: 'SESSION_NOT_FOUND',
    });
  });

  it('recusa partida rápida demais, fora do prazo ou malformada', async () => {
    const u = await citizen();
    await expect(playSoma(u, { finishAt: at(2) })).rejects.toMatchObject({ code: 'TOO_FAST' });
    await expect(playSoma(u, { startAt: at(100), finishAt: at(100 + 70) })).rejects.toMatchObject({
      code: 'SESSION_EXPIRED',
    });
    const s = await startSession(db, registry, u, 'teste.soma', { tz: TZ, now: at(300) });
    await expect(
      finishSession(db, registry, u, s.sessionId, { answer: 'x' }, { now: at(310) }),
    ).rejects.toMatchObject({
      code: 'INVALID_SUBMISSION',
    });
    // A malformada continua aberta: dá para responder direito.
    const { sum } = await secretOf(s.sessionId);
    const ok = await finishSession(db, registry, u, s.sessionId, { answer: sum }, { now: at(311) });
    expect(ok.reward.grantedCents).toBe(30_00);
    const statuses = (await db.select().from(activitySessions).where(eq(activitySessions.userId, u))).map(
      (r) => r.status,
    );
    expect(statuses.sort()).toEqual(['completed', 'expired', 'rejected']);
    expect((await rewardsToday(db, u, '2026-12-17')).earnedCents).toBe(30_00);
  });

  it('começar de novo encerra a partida aberta; o worker expira as abandonadas', async () => {
    const u = await citizen();
    const a = await startSession(db, registry, u, 'teste.soma', { tz: TZ, now: T0 });
    await startSession(db, registry, u, 'teste.soma', { tz: TZ, now: at(1) });
    await expect(
      finishSession(db, registry, u, a.sessionId, { answer: 0 }, { now: at(10) }),
    ).rejects.toMatchObject({
      code: 'SESSION_CLOSED',
    });
    expect(await expireStaleSessions(db, registry, at(3600))).toBeGreaterThanOrEqual(1);
  });

  it('o teto vem da Configuração e o registro de recompensas não pode ser alterado', async () => {
    await db.update(settings).set({ value: 40_00 }).where(eq(settings.key, 'economy.daily_reward_cap'));
    try {
      const u = await citizen();
      const r = await playSoma(u);
      const r2 = await playSoma(u, { startAt: at(20), finishAt: at(30) });
      expect([r.reward.grantedCents, r2.reward.grantedCents]).toEqual([30_00, 10_00]);
    } finally {
      await db.update(settings).set({ value: 120_00 }).where(eq(settings.key, 'economy.daily_reward_cap'));
    }
    await expect(db.execute(sql`update reward_grants set granted_cents = 0`)).rejects.toThrow();
  });

  it('painel de economia soma emissões por dia e fonte; o ledger fecha', async () => {
    const rep = await economyReport(db, { days: 7, tz: TZ, now: at(60) });
    const today = rep.days.find((d) => d.day === '2026-12-17')!;
    expect(today.rewardsBySource.quiz!.granted).toBeGreaterThan(0);
    expect(today.rewardsBySource.mission!.requested).toBeGreaterThan(today.rewardsBySource.mission!.granted);
    // O ledger grava a hora real (não a data simulada do teste): soma o painel do dia real.
    const real = await economyReport(db, { days: 1, tz: TZ });
    const out = real.days.find((d) => d.day === real.today)!.treasuryOutByReason;
    expect(out.reward).toBeGreaterThan(0);
    expect(out.prbc_complementary).toBeGreaterThan(0);
    expect(rep.issuedCents).toBe(10_000_000_00);
    const u = await citizen();
    expect(await balanceOf(db, (await citizenAccountId(db, u))!)).toBe(500_00);
    expect((await checkLedger(db)).ok).toBe(true);
  });
});
