import {
  activitySessions,
  createDb,
  prepareTestDatabase,
  researchPpEvents,
  seedDefaults,
  settings,
  users,
} from '@nd/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ActivityRegistry,
  answerRound,
  activePpToday,
  balanceOf,
  bootstrapState,
  checkLedger,
  citizenAccountId,
  completeOnboarding,
  contributeResearch,
  createFacility,
  distributeBudget,
  registerMinigames,
  researchOverview,
  RESEARCH_ACTIVITY_CODE,
  startResearch,
  updateTech,
  startSession,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date(Date.now() + 400 * 86_400_000);
const DAY = '2099-01-01';
const registry = registerMinigames(new ActivityRegistry());
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

describe.skipIf(!baseUrl)('PP ativo: Análise de Dados (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let project: string;
  let n = 0;

  async function citizen() {
    const [u] = await db
      .insert(users)
      .values({ email: `pa${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Cientista',
        nickname: `pa${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    return u!.id;
  }
  /** Joga acertando tudo (ou nada), esperando o tempo mínimo do relógio simulado. */
  const setSetting = (_d: unknown, _a: string, key: string, value: number) =>
    db.update(settings).set({ value }).where(eq(settings.key, key));
  async function play(userId: string, right: boolean, at: Date, pid = project) {
    const s = await startSession(db, registry, userId, RESEARCH_ACTIVITY_CODE, { tz: TZ, now: at });
    const [row] = await db.select().from(activitySessions).where(eq(activitySessions.id, s.sessionId));
    const rounds = (row!.secretState as { rounds: { correct: number }[] }).rounds;
    const answers = rounds.map((r) => (right ? r.correct : (r.correct + 1) % 4));
    const later = new Date(at.getTime() + 30_000);
    return contributeResearch(db, registry, userId, s.sessionId, { answers }, pid, DAY, later);
  }

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'research_activity');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const [u] = await db
      .insert(users)
      .values({ email: 'admin-pa@teste.dev', roles: ['admin'] })
      .returning();
    admin = u!.id;
    await distributeBudget(db, admin, { amountCents: 1_000_000_00, key: 'pa-dist' });
    await createFacility(db, admin, { kind: 'universidade', name: 'Universidade Teste' });
    // Meta alta para o projeto não encher no meio dos testes.
    await updateTech(db, admin, 'educacao_basica', { ppGoal: 1000 });
    await startResearch(db, admin, 'educacao_basica', T0);
    project = (await researchOverview(db, T0)).tree.find((t) => t.id === 'educacao_basica')!.project!.id;
  });
  afterAll(() => pool.end());

  it('diz na hora se acertou, com a regra da sequência', async () => {
    const u = await citizen();
    const s = await startSession(db, registry, u, RESEARCH_ACTIVITY_CODE, { tz: TZ, now: T0 });
    const [row] = await db.select().from(activitySessions).where(eq(activitySessions.id, s.sessionId));
    const [r] = (row!.secretState as { rounds: { correct: number; answer: number }[] }).rounds;
    const check = await answerRound(db, registry, u, s.sessionId, 0, r!.correct, { now: T0 });
    expect(check.right).toBe(true);
    expect(check.explanation).toContain(`O próximo é ${r!.answer}.`);
  });

  it('paga PP ao projeto e Đ ao cientista, sem PP pessoal', async () => {
    const u = await citizen();
    const before = await balanceOf(db, (await citizenAccountId(db, u))!);
    const r = await play(u, true, T0);
    expect(r.ppGranted).toBe(50);
    expect(r.reward.grantedCents).toBeGreaterThan(0);
    expect(await balanceOf(db, (await citizenAccountId(db, u))!)).toBeGreaterThan(before);
    const ev = await db.select().from(researchPpEvents).where(eq(researchPpEvents.userId, u));
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ source: 'ativo', projectId: project, ppMilli: 50_000 });
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('nota zero não dá PP; projeto fora de pesquisa é recusado antes de encerrar a partida', async () => {
    const u = await citizen();
    expect((await play(u, false, T0)).ppGranted).toBe(0);
    const s = await startSession(db, registry, u, RESEARCH_ACTIVITY_CODE, { tz: TZ, now: T0 });
    expect(
      await codeOf(
        contributeResearch(
          db,
          registry,
          u,
          s.sessionId,
          { answers: [0, 0, 0, 0, 0] },
          crypto.randomUUID(),
          DAY,
        ),
      ),
    ).toBe('PROJECT_NOT_ACTIVE');
    const [row] = await db.select().from(activitySessions).where(eq(activitySessions.id, s.sessionId));
    expect(row!.status).toBe('open');
  });

  it('teto diário de PP ativo e partidas além do limite viram treino', async () => {
    const u = await citizen();
    await setSetting(db, admin, 'research.active_pp_daily_cap', 70);
    expect((await play(u, true, T0)).ppGranted).toBe(50);
    expect((await play(u, true, T0)).ppGranted).toBe(20);
    expect((await play(u, true, T0)).ppGranted).toBe(0);
    expect((await activePpToday(db, u, DAY)).remainingPp).toBe(0);
    // 4ª partida do dia: treino (limite de 3 com PP) — sem PP e sem Đ.
    await setSetting(db, admin, 'research.active_pp_daily_cap', 1000);
    const r = await play(u, true, T0);
    expect(r.practice).toBe(true);
    expect(r.ppGranted).toBe(0);
    expect(r.reward.grantedCents).toBe(0);
    await setSetting(db, admin, 'research.active_pp_daily_cap', 150);
  });
});
