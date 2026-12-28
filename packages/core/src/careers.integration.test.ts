import {
  activitySessions,
  careerMembers,
  libraryItems,
  plots,
  createDb,
  prepareTestDatabase,
  seedDefaults,
  settings,
  users,
  xpEvents,
} from '@nd/db';
import { CAREER_ACTIVITY, type RankRules } from '@nd/shared';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  acceleratorBalance,
  ActivityRegistry,
  answerRound,
  applyCareerPace,
  bootstrapState,
  careerPromotion,
  careersOverview,
  claimMission,
  libraryComplete,
  libraryList,
  libraryOpen,
  missionsToday,
  checkLedger,
  completeOnboarding,
  createCareerQuestion,
  finishSession,
  fillCareerVacancies,
  joinCareer,
  promoteCareer,
  promotionNews,
  registerMinigames,
  savePushDevice,
  setCareerQuestionActive,
  setCareerStatus,
  startSession,
  todayForYou,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const H = 3_600_000;
const D = 24 * H;
const T0 = new Date(Date.now() + 500 * D);
const registry = registerMinigames(new ActivityRegistry());
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

describe.skipIf(!baseUrl)('carreiras e XP (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let n = 0;

  async function citizen() {
    const [u] = await db
      .insert(users)
      .values({ email: `cr${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Carreirista',
        nickname: `cr${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    return u!.id;
  }
  /** Joga uma atividade acertando tudo ou errando tudo. */
  async function play(userId: string, code: string, right: boolean, at: Date) {
    const s = await startSession(db, registry, userId, code, { tz: TZ, now: at });
    const [row] = await db.select().from(activitySessions).where(eq(activitySessions.id, s.sessionId));
    const rounds = (row!.secretState as { rounds: { correct: number }[] }).rounds;
    const answers = rounds.map((r) => (right ? r.correct : (r.correct + 1) % 4));
    return finishSession(
      db,
      registry,
      userId,
      s.sessionId,
      { answers },
      { now: new Date(at.getTime() + 60_000) },
    );
  }
  const setRanks = (v: unknown) =>
    db.update(settings).set({ value: v }).where(eq(settings.key, 'careers.ranks'));

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'careers');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const [u] = await db
      .insert(users)
      .values({ email: 'admin-cr@teste.dev', roles: ['admin'] })
      .returning();
    admin = u!.id;
  });
  afterAll(() => pool.end());

  it('encurta as últimas patentes uma vez, sem mexer no que a administração ajustou', async () => {
    const read = async () =>
      (await db.select().from(settings).where(eq(settings.key, 'careers.ranks')))[0]!.value as RankRules;
    const now = await read();
    expect(now.minDays.reduce((a, b) => a + b)).toBe(30);
    const old = { ...now, minDays: [0, 3, 7, 14, 30], vacancies: [0, 0, 0, 7, 2] };
    await setRanks(old);
    const runs = await Promise.all([1, 2].map(() => applyCareerPace(db)));
    expect(runs.filter((r) => r.applied)).toEqual([{ applied: true, changed: true }]);
    expect(await read()).toEqual({ ...old, minDays: now.minDays });
    // Depois, o que a administração mudar fica.
    await setRanks(old);
    expect(await applyCareerPace(db)).toEqual({ applied: false, changed: false });
    expect(await read()).toEqual(old);
    await setRanks(now);
  });

  it('o banco inicial tem perguntas suficientes para todas as carreiras', async () => {
    const o = await careersOverview(db, await citizen(), TZ, T0);
    expect(o.items.map((c) => c.id)).toEqual([
      'cientista',
      'engenheiro',
      'industrial',
      'economista',
      'jurista',
      'militar',
      'policia',
      'bombeiro',
    ]);
    // As duas do bairro (doc 53) recebem as perguntas pelo painel: o repositório é público.
    for (const c of o.items)
      if (c.id !== 'policia' && c.id !== 'bombeiro') expect(c.questions).toBeGreaterThanOrEqual(10);
  });

  it('admissão: reprovado não ingressa; espera para nova tentativa; aprovado ingressa', async () => {
    const u = await citizen();
    const adm = CAREER_ACTIVITY.admissao('engenheiro');
    expect(
      await codeOf(startSession(db, registry, u, CAREER_ACTIVITY.quiz('engenheiro'), { tz: TZ, now: T0 })),
    ).toBe('CAREER_NOT_MEMBER');
    expect(await codeOf(joinCareer(db, u, 'engenheiro', T0))).toBe('ADMISSION_REQUIRED');
    const bad = await play(u, adm, false, T0);
    expect(bad.score).toBe(0);
    expect(bad.reward.grantedCents).toBe(0);
    expect(await codeOf(joinCareer(db, u, 'engenheiro', T0))).toBe('ADMISSION_REQUIRED');
    expect(
      await codeOf(startSession(db, registry, u, adm, { tz: TZ, now: new Date(T0.getTime() + H) })),
    ).toBe('EXAM_RETRY_WAIT');
    const later = new Date(T0.getTime() + 13 * H);
    expect((await play(u, adm, true, later)).score).toBe(100);
    expect(await joinCareer(db, u, 'engenheiro', later)).toMatchObject({ rank: 0, returned: false });
    expect(await codeOf(joinCareer(db, u, 'engenheiro', later))).toBe('CAREER_ALREADY');
    expect(
      await codeOf(startSession(db, registry, u, adm, { tz: TZ, now: new Date(later.getTime() + 13 * H) })),
    ).toBe('CAREER_ALREADY');
  });

  it('prova: mostra o resultado na hora, e sair depois de ver gasta a tentativa', async () => {
    const adm = CAREER_ACTIVITY.admissao('engenheiro');
    const at = (sec: number) => new Date(T0.getTime() + sec * 1000);
    const begin = (u: string, sec: number) => startSession(db, registry, u, adm, { tz: TZ, now: at(sec) });
    // Sem responder nada, dá para abrir de novo.
    const u = await citizen();
    await begin(u, 0);
    const s = await begin(u, 1);
    expect((s.public as { secondsPerRound: number }).secondsPerRound).toBe(30);
    expect(await answerRound(db, registry, u, s.sessionId, 0, null, { now: at(20) })).toMatchObject({
      right: false,
      explanation: expect.any(String),
    });
    expect(await codeOf(begin(u, 21))).toBe('EXAM_RETRY_WAIT');
    // Ver e sair correndo também gasta.
    const v = await citizen();
    const f = await begin(v, 0);
    for (let i = 0; i < 10; i++) await answerRound(db, registry, v, f.sessionId, i, 0, { now: at(1) });
    expect(await codeOf(begin(v, 2))).toBe('EXAM_RETRY_WAIT');
  });

  it('Quiz Profissional: XP por acerto com teto diário, acelerador da área e treino além do limite', async () => {
    const u = await citizen();
    await play(u, CAREER_ACTIVITY.admissao('cientista'), true, T0);
    await joinCareer(db, u, 'cientista', T0);
    const code = CAREER_ACTIVITY.quiz('cientista');
    const r1 = await play(u, code, true, T0);
    expect(r1.accelerators).toEqual({ kind: 'pesquisa', units: 5 });
    expect(r1.reward.grantedCents).toBe(0);
    expect((await careersOverview(db, u, TZ, T0)).items.find((c) => c.id === 'cientista')!.member!.xp).toBe(
      50,
    );
    await play(u, code, true, T0); // 2ª recompensada, mas o teto diário de XP (50) já foi usado
    const o = (await careersOverview(db, u, TZ, T0)).items.find((c) => c.id === 'cientista')!.member!;
    expect(o.xp).toBe(50);
    const r3 = await play(u, code, true, T0); // 3ª: treino
    expect(r3.practice).toBe(true);
    expect(r3.accelerators).toBeNull();
    expect((await acceleratorBalance(db, u)).pesquisa).toBe(10);
  });

  it('XP é só inserção e quem não está na carreira não ganha', async () => {
    const [e] = await db.select().from(xpEvents).limit(1);
    await expect(db.update(xpEvents).set({ xp: 9999 }).where(eq(xpEvents.id, e!.id))).rejects.toThrow();
    await expect(db.execute(sql`delete from xp_events`)).rejects.toThrow();
  });

  it('promoção exige XP, tempo na patente, exame e vaga; licença e retorno preservam o histórico', async () => {
    const u = await citizen();
    await play(u, CAREER_ACTIVITY.admissao('industrial'), true, T0);
    await joinCareer(db, u, 'industrial', T0);
    const promo = CAREER_ACTIVITY.promocao('industrial');
    expect(await codeOf(promoteCareer(db, u, 'industrial', T0))).toBe('PROMO_XP');
    await db.insert(xpEvents).values({
      userId: u,
      career: 'industrial',
      source: 'quiz',
      xp: 200,
      day: '2099-01-01',
      idempotencyKey: `teste:${u}`,
    });
    expect(await codeOf(promoteCareer(db, u, 'industrial', T0))).toBe('PROMO_MISSIONS');
    // Duas missões em dias diferentes (a missão de qualquer carreira: o Quiz Profissional).
    const quiz = CAREER_ACTIVITY.quiz('industrial');
    expect(await codeOf(claimMission(db, u, 'industrial.quiz', TZ, T0))).toBe('MISSION_NOT_READY');
    await play(u, quiz, true, T0);
    expect(await claimMission(db, u, 'industrial.quiz', TZ, T0)).toMatchObject({ xpGranted: 20 });
    expect(await codeOf(claimMission(db, u, 'industrial.quiz', TZ, T0))).toBe('MISSION_DONE');
    const t01 = new Date(T0.getTime() + D);
    await play(u, quiz, true, t01);
    await claimMission(db, u, 'industrial.quiz', TZ, t01);
    expect(await codeOf(promoteCareer(db, u, 'industrial', T0))).toBe('PROMO_TIME');
    // O servidor diz a hora exata em que o tempo termina.
    expect((await careerPromotion(db, u, 'industrial', t01)).days).toMatchObject({
      have: 1,
      need: 3,
      ok: false,
      readyAt: new Date(T0.getTime() + 3 * D).toISOString(),
    });
    // Tempo cumprido, exame não: o aviso diz o que falta e o "Para você hoje" ainda não chama.
    await savePushDevice(db, u, { platform: 'app', token: `aparelho-carreira-${u}` });
    const t3 = new Date(T0.getTime() + 3 * D);
    const news = async (at: Date) =>
      (await promotionNews(db, new Date(at.getTime() - H), at)).filter((n) => n.userId === u);
    const today = async (at: Date) =>
      (await todayForYou(db, u, false, TZ, at)).items.filter((i) => i.kind === 'promocao');
    expect(await news(new Date(t3.getTime() - 1))).toEqual([]);
    expect(await news(t3)).toMatchObject([
      { title: 'Tempo de patente cumprido', body: 'Para chegar a Técnico ainda falta: o exame de promoção.' },
    ]);
    expect(await today(t3)).toEqual([]);
    const t1 = new Date(T0.getTime() + 4 * D);
    expect(await codeOf(promoteCareer(db, u, 'industrial', t1))).toBe('PROMO_EXAM');
    expect((await play(u, promo, false, t1)).score).toBe(0);
    expect(await codeOf(promoteCareer(db, u, 'industrial', t1))).toBe('PROMO_EXAM');
    const t2 = new Date(t1.getTime() + 13 * H);
    await play(u, promo, true, t2);
    // A prova termina alguns segundos depois de começar.
    expect(await news(new Date(t2.getTime() + 5 * 60_000))).toMatchObject([
      { title: 'Você já pode evoluir para Técnico', route: '/carreiras' },
    ]);
    expect(await today(t2)).toMatchObject([{ route: '/carreiras' }]);
    expect((await todayForYou(db, u, false, TZ, t2)).badges.cidadao).toBe(1);
    expect(await promoteCareer(db, u, 'industrial', t2)).toMatchObject({ rank: 1, name: 'Técnico' });
    // Promovido pela própria mão: nada a avisar.
    expect(await news(t2)).toEqual([]);
    expect(await today(t2)).toEqual([]);
    expect(await codeOf(promoteCareer(db, u, 'industrial', t2))).toBe('PROMO_XP');

    await setCareerStatus(db, u, 'industrial', 'licenca', t2);
    expect(
      await codeOf(startSession(db, registry, u, CAREER_ACTIVITY.quiz('industrial'), { tz: TZ, now: t2 })),
    ).toBe('CAREER_NOT_MEMBER');
    expect(await joinCareer(db, u, 'industrial', t2)).toMatchObject({ rank: 1, returned: true });
  });

  it('vagas limitam a patente: a segunda pessoa espera', async () => {
    await setRanks({
      xp: [0, 10, 20, 30, 40],
      minDays: [0, 0, 0, 0, 0],
      vacancies: [0, 1, 0, 0, 0],
      missions: [0, 0, 0, 0, 0],
    });
    const a = await citizen();
    const b = await citizen();
    for (const u of [a, b]) {
      await play(u, CAREER_ACTIVITY.admissao('economista'), true, T0);
      await joinCareer(db, u, 'economista', T0);
      await db.insert(xpEvents).values({
        userId: u,
        career: 'economista',
        source: 'quiz',
        xp: 15,
        day: '2099-01-02',
        idempotencyKey: `v:${u}`,
      });
      await play(u, CAREER_ACTIVITY.promocao('economista'), true, T0);
    }
    expect(await promoteCareer(db, a, 'economista', T0)).toMatchObject({ rank: 1 });
    await savePushDevice(db, b, { platform: 'app', token: `aparelho-carreira-${b}` });
    const news = async () =>
      (await promotionNews(db, new Date(T0.getTime() - H), T0)).filter((n) => n.userId === b);
    const calls = async () =>
      (await todayForYou(db, b, false, TZ, T0)).items.filter((i) => i.kind === 'promocao').length;
    expect(await news()).toMatchObject([{ title: 'Tudo cumprido para Economista' }]);
    expect(await calls()).toBe(1);
    expect(await codeOf(promoteCareer(db, b, 'economista', T0))).toBe('PROMO_VACANCY');
    // Na fila não há o que fazer: ninguém é chamado à toa.
    expect(await news()).toEqual([]);
    expect(await calls()).toBe(0);
    const [m] = await db.select().from(careerMembers).where(eq(careerMembers.userId, b));
    expect(m!.rank).toBe(0);
    // Esperar não custa nada: o XP e a aprovação ficam, e a vaga nova vai para quem está na fila.
    expect(m!.qualifiedAt).not.toBeNull();
    expect(await fillCareerVacancies(db, T0)).toBe(0);
    await setRanks({
      xp: [0, 10, 20, 30, 40],
      minDays: [0, 0, 0, 0, 0],
      vacancies: [0, 2, 0, 0, 0],
      missions: [0, 0, 0, 0, 0],
    });
    expect(await fillCareerVacancies(db, T0)).toBe(1);
    const [up] = await db.select().from(careerMembers).where(eq(careerMembers.userId, b));
    expect(up).toMatchObject({ rank: 1, qualifiedAt: null });
    expect(await news()).toMatchObject([{ title: 'Abriu a vaga: agora você é Economista' }]);
  });

  it('Biblioteca: XP uma vez por conteúdo, só pela conclusão, com tempo mínimo e teto diário', async () => {
    const u = await citizen();
    await play(u, CAREER_ACTIVITY.admissao('jurista'), true, T0);
    await joinCareer(db, u, 'jurista', T0);
    const { items } = await libraryList(db, u, 'jurista');
    expect(items.length).toBeGreaterThanOrEqual(2);
    const leitura = items.find((i) => i.kind === 'leitura')!;
    const artigo = items.find((i) => i.kind === 'artigo')!;
    expect(leitura.xp).toBe(5);
    const opened = await libraryOpen(db, u, leitura.id, T0);
    expect(JSON.stringify(opened)).not.toContain('correct');
    const [row] = await db.select().from(libraryItems).where(eq(libraryItems.id, leitura.id));
    const right = row!.options[row!.correct]!;
    const wrong = row!.options.find((o) => o !== right)!;
    expect(await codeOf(libraryComplete(db, u, leitura.id, right, TZ, new Date(T0.getTime() + 1000)))).toBe(
      'TOO_FAST',
    );
    const later = new Date(T0.getTime() + 60_000);
    expect(await libraryComplete(db, u, leitura.id, wrong, TZ, later)).toMatchObject({
      right: false,
      xpGranted: 0,
    });
    expect(await libraryComplete(db, u, leitura.id, right, TZ, later)).toMatchObject({
      right: true,
      xpGranted: 5,
      done: true,
    });
    expect(await codeOf(libraryComplete(db, u, leitura.id, right, TZ, later))).toBe('ALREADY_DONE');
    expect(await codeOf(libraryComplete(db, u, artigo.id, 'x', TZ, later))).toBe('NOT_OPENED');
    // Teto diário da Biblioteca usado: o conteúdo não é dado como concluído (o XP ainda é devido).
    await db.update(settings).set({ value: 5 }).where(eq(settings.key, 'xp.daily_cap_library'));
    await libraryOpen(db, u, artigo.id, T0);
    const capped = await libraryComplete(
      db,
      u,
      artigo.id,
      (await db.select().from(libraryItems).where(eq(libraryItems.id, artigo.id)))[0]!.options[0]!,
      TZ,
      later,
    );
    expect(capped).toMatchObject({ right: true, xpGranted: 0, capped: true, done: false });
    await db.update(settings).set({ value: 60 }).where(eq(settings.key, 'xp.daily_cap_library'));
    expect(
      await libraryComplete(
        db,
        u,
        artigo.id,
        (await db.select().from(libraryItems).where(eq(libraryItems.id, artigo.id)))[0]!.options[0]!,
        TZ,
        later,
      ),
    ).toMatchObject({ xpGranted: 10, done: true });
  });

  it('Missões: só para quem está na carreira e conferidas pelo servidor', async () => {
    const u = await citizen();
    expect(await codeOf(claimMission(db, u, 'jurista.quiz', TZ, T0))).toBe('CAREER_NOT_MEMBER');
    expect(await codeOf(claimMission(db, u, 'nao.existe', TZ, T0))).toBe('NOT_FOUND');
    await play(u, CAREER_ACTIVITY.admissao('jurista'), true, T0);
    await joinCareer(db, u, 'jurista', T0);
    expect((await missionsToday(db, u, 'jurista', TZ, T0)).items.map((m) => m.id)).toEqual([
      'jurista.quiz',
      'jurista.constituicao',
    ]);
    expect(await codeOf(claimMission(db, u, 'jurista.constituicao', TZ, T0))).toBe('MISSION_NOT_READY');
  });

  it('Missões: diz onde se cumpre e por que não dá agora', async () => {
    const u = await citizen();
    const mission = async (career: string) => (await missionsToday(db, u, career, TZ, T0)).items[1]!;
    expect(await mission('cientista')).toMatchObject({ route: '/governo#ciencia' });
    expect((await mission('cientista')).blocked).toMatch(/Nenhuma pesquisa/);
    expect((await mission('industrial')).blocked).toMatch(/empresa/);
    expect((await mission('economista')).blocked).toMatch(/empresa/);
    expect((await mission('engenheiro')).blocked).toBeNull();
    await db.update(plots).set({ level: 3 }).where(eq(plots.ownerUserId, u));
    expect((await mission('engenheiro')).blocked).toMatch(/nível máximo/);
    expect((await mission('jurista')).blocked).toBeNull();
  });

  it('admin cria e desativa perguntas com validação', async () => {
    expect(
      await codeOf(
        createCareerQuestion(db, admin, {
          career: 'jurista',
          question: 'x',
          options: ['a', 'b', 'c', 'd'],
          correct: 0,
          explanation: '',
        }),
      ),
    ).toBe('BAD_QUESTION');
    const q = await createCareerQuestion(db, admin, {
      career: 'jurista',
      question: 'Pergunta de teste válida?',
      options: ['sim', 'não', 'talvez', 'nunca'],
      correct: 0,
      explanation: 'teste',
    });
    expect(await setCareerQuestionActive(db, admin, q.id, false)).toEqual({ id: q.id, active: false });
    expect((await checkLedger(db)).ok).toBe(true);
  });
});
