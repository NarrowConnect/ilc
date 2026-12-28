import {
  activitySessions,
  copaEntries,
  createDb,
  missionClaims,
  prepareTestDatabase,
  projectContributions,
  seedDefaults,
  snppCycles,
  snppProposals,
  users,
  xpEvents,
  careerMembers,
} from '@nd/db';
import { COPA_ACTIVITY, COPA_MAX_SECONDS, COPA_ROUNDS, QUIZ_READ_SECONDS } from '@nd/shared';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ActivityRegistry,
  answerRound,
  expireStaleSessions,
  leaveRound,
  bootstrapState,
  cancelProject,
  checkLedger,
  completeOnboarding,
  contributeToProject,
  copaOverview,
  copaReview,
  copaTick,
  createProject,
  decideCopa,
  finishSession,
  gameDate,
  homologationQueue,
  meritSummary,
  openCopa,
  projectsOverview,
  registerMinigames,
  seedMinigameBankIfEmpty,
  startSession,
  todayForYou,
  walletSummary,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const D = 86_400_000;
const T0 = new Date(Date.now() + 700 * D);
const plus = (d: Date, ms: number) => new Date(d.getTime() + ms);
const registry = registerMinigames(new ActivityRegistry());
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

describe.skipIf(!baseUrl)('Copa e projetos nacionais (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let n = 0;

  async function citizen(roles: string[] = []) {
    const [u] = await db
      .insert(users)
      .values({ email: `copa${++n}@teste.dev`, roles: roles as never })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Competidor',
        nickname: `copa${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    return u!.id;
  }
  /** Faz a prova acertando as `hits` primeiras e levando `seconds`. */
  async function play(userId: string, hits: number, seconds: number, at: Date) {
    const s = await startSession(db, registry, userId, COPA_ACTIVITY, { tz: TZ, now: at });
    expect(JSON.stringify(s.public)).not.toContain('correct');
    const [row] = await db.select().from(activitySessions).where(eq(activitySessions.id, s.sessionId));
    const rounds = (row!.secretState as { rounds: { correct: number }[] }).rounds;
    const answers = rounds.map((r, i) => (i < hits ? r.correct : (r.correct + 1) % 4));
    return finishSession(db, registry, userId, s.sessionId, { answers }, { now: plus(at, seconds * 1000) });
  }

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'copa');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    await seedMinigameBankIfEmpty(db);
    admin = await citizen(['admin']);
  });
  afterAll(() => pool.end());

  it('edição completa: uma prova por pessoa, gabarito guardado, apuração, homologação e prêmio', async () => {
    const [a, b, c, low] = [await citizen(), await citizen(), await citizen(), await citizen()];
    expect(await codeOf(play(a, 5, 60, T0))).toBe('COPA_CLOSED');
    // Sem edição anterior, o job não abre nada sozinho.
    expect(await copaTick(db, T0)).toEqual({ closed: false, opened: false });
    const ed = await openCopa(db, admin, T0);
    expect(await codeOf(openCopa(db, admin, T0))).toBe('COPA_OPEN');
    expect((await todayForYou(db, a, false, TZ, T0)).items.some((i) => i.kind === 'copa')).toBe(true);

    const ra = await play(a, 12, 100, T0);
    expect(ra.score).toBe(80);
    expect(ra.feedback).toBeUndefined();
    expect(ra.reward.grantedCents).toBe(0);
    expect(await codeOf(play(a, 15, 60, T0))).toBe('COPA_ALREADY');
    expect((await todayForYou(db, a, false, TZ, T0)).items.some((i) => i.kind === 'copa')).toBe(false);
    await play(b, 12, 90, T0); // empata com a, mais rápido
    await play(low, 7, 40, T0); // abaixo de 50%: classifica, mas não leva prêmio
    await play(admin, 15, 30, T0); // admin joga fora da classificação
    // Começar já conta: abandonar não dá outra chance.
    await startSession(db, registry, c, COPA_ACTIVITY, { tz: TZ, now: T0 });
    expect(await codeOf(play(c, 15, 60, plus(T0, 1000)))).toBe('COPA_ALREADY');
    expect(await codeOf(copaReview(db, a, ed.id))).toBe('COPA_OPEN');

    const end = plus(T0, 3 * D);
    const late = await citizen();
    expect(await codeOf(play(late, 15, 60, end))).toBe('COPA_CLOSED');
    // Espera o tempo de quem começou no último minuto.
    expect((await copaTick(db, end)).closed).toBe(false);
    const closed = plus(end, (COPA_MAX_SECONDS + COPA_ROUNDS * QUIZ_READ_SECONDS) * 1000 + 10_000);
    expect(await copaTick(db, closed)).toEqual({ closed: true, opened: false });
    expect((await copaTick(db, closed)).closed).toBe(false);

    const o1 = (await copaOverview(db, a, closed)).editions[0]!;
    expect(o1).toMatchObject({ status: 'apuracao', participants: 4, top: [] });
    expect(o1.mine!.rank).toBeNull();
    expect(((await copaReview(db, a, ed.id)).items as unknown[]).length).toBe(15);
    const item = (await homologationQueue(db)).find((i) => i.kind === 'copa')!;
    expect(item.id).toBe(ed.id);

    const before = (await walletSummary(db, b, TZ, closed)).balanceCents;
    expect(await codeOf(decideCopa(db, b, ed.id, true, 'Resultado conferido', closed))).toBe(
      'SELF_NOMINATION',
    );
    await decideCopa(db, admin, ed.id, true, 'Resultado conferido', closed);
    expect(await codeOf(decideCopa(db, admin, ed.id, true, 'De novo', closed))).toBe('COPA_DECIDED');
    expect((await walletSummary(db, b, TZ, closed)).balanceCents - before).toBe(100_000);
    expect((await meritSummary(db, b)).pmc).toBe(100);
    expect((await meritSummary(db, a)).pmc).toBe(60);
    expect((await meritSummary(db, low)).pmc).toBe(0);
    const o2 = (await copaOverview(db, low, closed)).editions[0]!;
    expect(o2.top.map((t) => t.userId)).toEqual([b, a, low]);
    expect(o2.mine!.rank).toBe(3);
    expect((await checkLedger(db)).ok).toBe(true);
  });

  it('a edição seguinte abre sozinha no intervalo e pode ser anulada sem pagar', async () => {
    expect((await copaTick(db, plus(T0, 15 * D))).opened).toBe(false);
    const t = plus(T0, 16 * D);
    expect((await copaTick(db, t)).opened).toBe(true);
    const u = await citizen();
    await play(u, 15, 60, t);
    const done = plus(t, 4 * D);
    expect((await copaTick(db, done)).closed).toBe(true);
    const ed = (await copaOverview(db, u, done)).editions[0]!;
    expect(ed.number).toBe(2);
    await decideCopa(db, admin, ed.id, false, 'Suspeita de fraude', done);
    expect((await meritSummary(db, u)).pmc).toBe(0);
    expect((await copaOverview(db, u, done)).editions[0]).toMatchObject({ status: 'anulada', top: [] });
    const [e] = await db
      .select()
      .from(copaEntries)
      .where(and(eq(copaEntries.editionId, ed.id), eq(copaEntries.userId, u)));
    expect(e!.rank).toBe(1);
  });

  it('Copa: correção na hora, leitura fora do tempo e prova abandonada entregue com o que tem', async () => {
    const t = plus(T0, 60 * D);
    const ed = await openCopa(db, admin, t);
    const at = (sec: number) => plus(t, sec * 1000);
    const begin = async (u: string) => {
      const s = await startSession(db, registry, u, COPA_ACTIVITY, { tz: TZ, now: t });
      const [row] = await db.select().from(activitySessions).where(eq(activitySessions.id, s.sessionId));
      return { id: s.sessionId, right: (row!.secretState as { rounds: { correct: number }[] }).rounds };
    };
    const entry = async (u: string) =>
      (
        await db
          .select()
          .from(copaEntries)
          .where(and(eq(copaEntries.editionId, ed.id), eq(copaEntries.userId, u)))
      )[0]!;

    // 5 s pensando e 10 s lendo em cada pergunta: só os 5 s contam.
    const a = await citizen();
    const g = await begin(a);
    for (const [i, r] of g.right.entries()) {
      const check = await answerRound(db, registry, a, g.id, i, r.correct, { now: at(i * 15 + 5) });
      expect(check).toMatchObject({ right: true, explanation: expect.any(String) });
      if (i + 1 < g.right.length) await leaveRound(db, a, g.id, i, { now: at(i * 15 + 15) });
    }
    await finishSession(db, registry, a, g.id, { answers: g.right.map(() => null) }, { now: at(225) });
    expect(await entry(a)).toMatchObject({ hits: 15, durationMs: 75_000 });

    // Enrolar na leitura desconta no máximo o tempo dela, e avisar atrasado não muda nada.
    const b = await citizen();
    const h = await begin(b);
    await answerRound(db, registry, b, h.id, 0, h.right[0]!.correct, { now: at(5) });
    await leaveRound(db, b, h.id, 0, { now: at(65) });
    await answerRound(db, registry, b, h.id, 1, h.right[1]!.correct, { now: at(70) });
    await leaveRound(db, b, h.id, 0, { now: at(71) });
    // Fechou o aplicativo: o worker entrega, e o tempo para na última resposta.
    await expireStaleSessions(db, registry, at(3600));
    expect(await entry(b)).toMatchObject({ hits: 2, durationMs: 50_000 });
    expect(await codeOf(begin(b))).toBe('COPA_ALREADY');
    const done = plus(t, 4 * D);
    expect((await copaTick(db, done)).closed).toBe(true);
    await decideCopa(db, admin, ed.id, false, 'Edição de teste', done);
  });

  it('projeto nacional: exige missão no dia, uma contribuição por dia e XP só para quem fez o mínimo', async () => {
    const [u, v, w] = [await citizen(), await citizen(), await citizen()];
    for (const id of [u, v, w])
      await db.insert(careerMembers).values({ userId: id, career: 'engenheiro', rank: 0 });
    const mission = (id: string, at: Date) =>
      db.insert(missionClaims).values({
        userId: id,
        career: 'engenheiro',
        missionId: 'engenheiro.quiz',
        day: gameDate(at, TZ),
        xpGranted: 20,
      });
    const { id: p } = await createProject(db, admin, {
      title: 'Ponte nacional',
      career: 'engenheiro',
      goal: 5,
    });
    const { id: other } = await createProject(db, admin, {
      title: 'Reforma jurídica',
      career: 'jurista',
      goal: 5,
    });
    expect(await codeOf(contributeToProject(db, u, p, TZ, T0))).toBe('MISSION_REQUIRED');
    await mission(u, T0);
    expect(await codeOf(contributeToProject(db, u, other, TZ, T0))).toBe('MISSION_REQUIRED');
    expect(await contributeToProject(db, u, p, TZ, T0)).toEqual({ done: 1, goal: 5, completed: false });
    expect(await codeOf(contributeToProject(db, u, p, TZ, T0))).toBe('ALREADY_CONTRIBUTED');
    for (const k of [1, 2]) {
      await mission(u, plus(T0, k * D));
      await contributeToProject(db, u, p, TZ, plus(T0, k * D));
    }
    // A última vaga da meta é disputada por duas pessoas ao mesmo tempo.
    await mission(v, T0);
    await contributeToProject(db, v, p, TZ, T0);
    const last = plus(T0, 3 * D);
    await mission(v, last);
    await mission(w, last);
    const r = await Promise.all([v, w].map((x) => codeOf(contributeToProject(db, x, p, TZ, last))));
    expect(r.sort()).toEqual(['PROJECT_CLOSED', 'ok']);
    const xp = await db.select().from(xpEvents).where(eq(xpEvents.source, 'projeto'));
    expect(xp).toHaveLength(1);
    expect(xp[0]).toMatchObject({ userId: u, xp: 100, career: 'engenheiro' });
    const o = await projectsOverview(db, u, TZ, false, last);
    expect(o.items.find((i) => i.id === p)).toMatchObject({ status: 'concluido', done: 5, mine: 3 });
    await expect(db.delete(projectContributions)).rejects.toThrow();
    expect((await cancelProject(db, admin, other)).status).toBe('cancelado');
  });

  it('proposta aprovada no SNPP vira projeto uma vez e fica executada na conclusão', async () => {
    const [cy] = await db
      .insert(snppCycles)
      .values({ title: 'C', status: 'encerrado', stage1Days: 1, stage2Days: 1, createdBy: admin })
      .returning();
    const [ok, no] = await db
      .insert(snppProposals)
      .values([
        { cycleId: cy!.id, title: 'Praças', category: 'social', status: 'aprovado' },
        { cycleId: cy!.id, title: 'Outra', category: 'social', status: 'rejeitado' },
      ])
      .returning();
    expect((await projectsOverview(db, admin, TZ, true)).proposals.map((x) => x.id)).toEqual([ok!.id]);
    expect(await codeOf(createProject(db, admin, { title: 'Outra', goal: 1, proposalId: no!.id }))).toBe(
      'PROPOSAL_NOT_APPROVED',
    );
    const { id } = await createProject(db, admin, { title: 'Praças', goal: 1, proposalId: ok!.id });
    expect(await codeOf(createProject(db, admin, { title: 'Praças', goal: 1, proposalId: ok!.id }))).toBe(
      'DUPLICATE',
    );
    expect((await projectsOverview(db, admin, TZ, true)).proposals).toEqual([]);
    const u = await citizen();
    const at = plus(T0, 40 * D);
    await db.insert(careerMembers).values({ userId: u, career: 'jurista', rank: 0 });
    await db.insert(missionClaims).values({
      userId: u,
      career: 'jurista',
      missionId: 'jurista.quiz',
      day: gameDate(at, TZ),
      xpGranted: 20,
    });
    expect((await contributeToProject(db, u, id, TZ, at)).completed).toBe(true);
    const [p] = await db.select().from(snppProposals).where(eq(snppProposals.id, ok!.id));
    expect(p!.status).toBe('executado');
  });
});
