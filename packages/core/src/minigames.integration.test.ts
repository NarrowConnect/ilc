import {
  activitySessions,
  auditLog,
  createDb,
  minigameItems,
  prepareTestDatabase,
  seedDefaults,
  settings,
  users,
} from '@nd/db';
import { COPA_BANK, DAILY_QUIZ_BANK, DESPACHO_BANK, MINIGAMES, memoriaSwap, QUIZ_BANK } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  acceleratorBalance,
  achievements,
  ActivityRegistry,
  answerRound,
  bootstrapState,
  completeOnboarding,
  createMinigameItem,
  expireStaleSessions,
  finishSession,
  listMinigameItems,
  loadMinigameBank,
  minigameContentStats,
  paidSessionsLeft,
  planForYou,
  registerMinigames,
  seedMinigameBankIfEmpty,
  rewardsToday,
  startSession,
  updateMinigameItem,
  type DespachoPublic,
  type MemoriaPublic,
  type QuizPublic,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date('2026-12-17T15:00:00Z');
const at = (s: number) => new Date(T0.getTime() + s * 1000);
const registry = registerMinigames(new ActivityRegistry());

describe.skipIf(!baseUrl)('mini jogos (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let admin: string;
  let n = 0;

  async function citizen() {
    const [u] = await db
      .insert(users)
      .values({ email: `m${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Jogadora',
        nickname: `m${n}`,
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
    (await db.select().from(activitySessions).where(eq(activitySessions.id, id)))[0]!.secretState as Record<
      string,
      { correct?: number; decision?: string }[]
    >;
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'minigames');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
    const [u] = await db
      .insert(users)
      .values({ email: 'admin-mg@teste.dev', roles: ['admin'] })
      .returning();
    admin = u!.id;
  });
  afterAll(() => pool.end());

  it('sem conteúdo o jogo avisa; o banco inicial carrega uma vez só', async () => {
    const u = await citizen();
    expect(await codeOf(startSession(db, registry, u, MINIGAMES.quiz.code, { tz: TZ, now: T0 }))).toBe(
      'MINIGAME_NO_CONTENT',
    );
    expect(await loadMinigameBank(db, admin)).toBe(
      QUIZ_BANK.length + DAILY_QUIZ_BANK.length + DESPACHO_BANK.length + COPA_BANK.length,
    );
    expect(await loadMinigameBank(db, admin)).toBe(0);
    expect(await minigameContentStats(db)).toEqual({
      quiz: QUIZ_BANK.length,
      quiz_diario: DAILY_QUIZ_BANK.length,
      despacho: DESPACHO_BANK.length,
      copa: COPA_BANK.length,
    });
  });

  it('quiz constitucional: gabarito no servidor; paga aceleradores universais por acerto, sem Đ', async () => {
    const u = await citizen();
    const s = await startSession(db, registry, u, MINIGAMES.quiz.code, { tz: TZ, now: T0 });
    const pub = s.public as QuizPublic;
    expect(pub.rounds).toHaveLength(5);
    expect(JSON.stringify(pub)).not.toMatch(/correct|explanation/);
    const { rounds } = await secretOf(s.sessionId);
    // 4 de 5 certas → 4 parcelas universais; nenhum Đ (decisão de 18/12/2026).
    const answers = rounds!.map((r, i) => (i === 0 ? (r.correct! + 1) % 4 : r.correct!));
    const r = await finishSession(
      db,
      registry,
      u,
      s.sessionId,
      { answers, rewardCents: 9_999_00, accelerators: 99 },
      { now: at(30) },
    );
    expect(r.score).toBe(80);
    expect(r.reward.grantedCents).toBe(0);
    expect(r.reward.complementaryCents).toBe(10_00);
    expect(r.accelerators).toEqual({ kind: 'universal', units: 4 });
    expect(r.practice).toBe(false);
    expect((r.feedback as { right: boolean }[]).map((f) => f.right)).toEqual([false, true, true, true, true]);

    // A segunda partida do dia é treino: corrige, mas não dá parcelas.
    const s2 = await startSession(db, registry, u, MINIGAMES.quiz.code, { tz: TZ, now: at(40) });
    const r2 = await finishSession(
      db,
      registry,
      u,
      s2.sessionId,
      { answers: (await secretOf(s2.sessionId)).rounds!.map((x) => x.correct!) },
      { now: at(70) },
    );
    expect(r2.score).toBe(100);
    expect(r2.practice).toBe(true);
    expect(r2.accelerators).toBeNull();
    expect((await acceleratorBalance(db, u)).universal).toBe(4);
  });

  it('quiz diário: Đ10 por acerto sem nota mínima; uma partida paga por dia; resposta malformada é recusada', async () => {
    const u = await citizen();
    const s = await startSession(db, registry, u, MINIGAMES.quiz_diario.code, { tz: TZ, now: T0 });
    expect(JSON.stringify(s.public)).not.toMatch(/correct|explanation/);
    const { rounds } = await secretOf(s.sessionId);
    // 2 de 5 → Đ20, mesmo abaixo de 60%.
    const answers = rounds!.map((r, i) => (i < 2 ? r.correct! : null));
    const r = await finishSession(db, registry, u, s.sessionId, { answers }, { now: at(30) });
    expect(r.score).toBe(40);
    expect(r.passed).toBe(true);
    expect(r.reward.grantedCents).toBe(20_00);
    expect(r.accelerators).toBeNull();
    // Teto próprio (Đ50), dentro do teto global de Đ300.
    expect(r.reward.capCents).toBe(50_00);
    expect(r.reward.earnedTodayCents).toBe(20_00);
    expect((await rewardsToday(db, u, '2026-12-17')).earnedCents).toBe(20_00);

    const s2 = await startSession(db, registry, u, MINIGAMES.quiz_diario.code, { tz: TZ, now: at(40) });
    const r2 = await finishSession(
      db,
      registry,
      u,
      s2.sessionId,
      { answers: (await secretOf(s2.sessionId)).rounds!.map((x) => x.correct!) },
      { now: at(70) },
    );
    expect(r2.practice).toBe(true);
    expect(r2.reward.grantedCents).toBe(0);

    const s3 = await startSession(db, registry, u, MINIGAMES.quiz_diario.code, { tz: TZ, now: at(80) });
    expect(
      await codeOf(finishSession(db, registry, u, s3.sessionId, { answers: [0, 1] }, { now: at(100) })),
    ).toBe('BAD_SUBMISSION');

    // No dia seguinte volta a pagar, até onde o teto global deixar (Đ30 aqui).
    await db.update(settings).set({ value: 30_00 }).where(eq(settings.key, 'economy.daily_reward_cap'));
    const next = new Date(T0.getTime() + 24 * 3600 * 1000);
    const s4 = await startSession(db, registry, u, MINIGAMES.quiz_diario.code, { tz: TZ, now: next });
    const r4 = await finishSession(
      db,
      registry,
      u,
      s4.sessionId,
      { answers: (await secretOf(s4.sessionId)).rounds!.map((x) => x.correct!) },
      { now: new Date(next.getTime() + 30_000) },
    );
    expect(r4.practice).toBe(false);
    expect(r4.reward.grantedCents).toBe(30_00);
    await db.update(settings).set({ value: 300_00 }).where(eq(settings.key, 'economy.daily_reward_cap'));
  });

  it('quiz: diz na hora se acertou; a resposta mostrada não muda, nem no fim', async () => {
    const u = await citizen();
    const s = await startSession(db, registry, u, MINIGAMES.quiz_diario.code, { tz: TZ, now: T0 });
    const { rounds } = await secretOf(s.sessionId);
    const right = rounds!.map((r) => r.correct!);
    const wrong = (right[0]! + 1) % 4;
    const ask = (round: number, answer: number | null, sec = 5) =>
      answerRound(db, registry, u, s.sessionId, round, answer, { now: at(sec) });
    expect(await ask(0, wrong)).toMatchObject({ chosen: wrong, correct: right[0], right: false });
    // Tentar de novo depois de ver a certa não adianta.
    expect(await ask(0, right[0]!)).toMatchObject({ chosen: wrong, right: false });
    expect(await ask(1, right[1]!)).toMatchObject({ right: true, explanation: expect.any(String) });
    expect(await ask(2, null)).toMatchObject({ chosen: null, right: false });
    expect(await codeOf(ask(9, 0))).toBe('BAD_SUBMISSION');
    const other = await citizen();
    expect(await codeOf(answerRound(db, registry, other, s.sessionId, 3, 0, { now: at(5) }))).toBe(
      'SESSION_NOT_FOUND',
    );
    // O envio final diz que acertou tudo: valem as três já mostradas. Ler tem tempo próprio: 100 s + 3 × 20 s.
    const r = await finishSession(db, registry, u, s.sessionId, { answers: right }, { now: at(155) });
    expect((r.feedback as { right: boolean }[]).map((f) => f.right)).toEqual([
      false,
      true,
      false,
      true,
      true,
    ]);
    expect(r.reward.grantedCents).toBe(30_00);
    expect(await codeOf(ask(3, 0, 156))).toBe('SESSION_CLOSED');
  });

  it('quiz: ver o erro e recomeçar não devolve a partida do dia', async () => {
    const def = registry.get(MINIGAMES.quiz_diario.code);
    const day = '2026-12-17';
    const begin = (u: string, sec: number) =>
      startSession(db, registry, u, def.code, { tz: TZ, now: at(sec) });
    const hit = async (u: string, id: string, round: number, sec: number) =>
      answerRound(db, registry, u, id, round, (await secretOf(id)).rounds![round]!.correct!, {
        now: at(sec),
      });
    const row = async (id: string) =>
      (await db.select().from(activitySessions).where(eq(activitySessions.id, id)))[0]!;

    // Abre e fecha sem responder: a partida do dia continua lá.
    const u = await citizen();
    await begin(u, 0);
    const s = await begin(u, 1);
    expect(await paidSessionsLeft(db, def, u, day)).toBe(1);
    // Responde uma e abandona: a do dia já foi, e a nova começa como treino.
    await hit(u, s.sessionId, 0, 10);
    expect(await paidSessionsLeft(db, def, u, day)).toBe(0);
    const s2 = await begin(u, 12);
    expect(await row(s.sessionId)).toMatchObject({ status: 'completed', score: 20, rewardCents: 10_00 });
    const all = (await secretOf(s2.sessionId)).rounds!.map((r) => r.correct!);
    const r2 = await finishSession(db, registry, u, s2.sessionId, { answers: all }, { now: at(40) });
    expect(r2).toMatchObject({ practice: true, score: 100, reward: { grantedCents: 0 } });

    // Terminar rápido demais de propósito também não devolve.
    const v = await citizen();
    const f = await begin(v, 0);
    for (let i = 0; i < 5; i++) await answerRound(db, registry, v, f.sessionId, i, null, { now: at(1) });
    expect(await codeOf(finishSession(db, registry, v, f.sessionId, { answers: [] }, { now: at(2) }))).toBe(
      'TOO_FAST',
    );
    expect(await paidSessionsLeft(db, def, v, day)).toBe(0);

    // Parar pelo botão paga o que já foi respondido; app fechado, o worker paga depois.
    const w = await citizen();
    const p = await begin(w, 0);
    await hit(w, p.sessionId, 0, 6);
    const stopped = await finishSession(db, registry, w, p.sessionId, null, { now: at(9), settle: true });
    expect(stopped).toMatchObject({ score: 20, practice: false, reward: { grantedCents: 10_00 } });
    const x = await citizen();
    const q = await begin(x, 0);
    await hit(x, q.sessionId, 0, 6);
    await hit(x, q.sessionId, 1, 20);
    await expireStaleSessions(db, registry, at(3600));
    expect(await row(q.sessionId)).toMatchObject({ status: 'completed', score: 40, rewardCents: 20_00 });
  });

  it('despacho: diz na hora se a decisão estava certa e aceita o envio pelo formato novo', async () => {
    const u = await citizen();
    const s = await startSession(db, registry, u, MINIGAMES.despacho.code, { tz: TZ, now: T0 });
    const right = (await secretOf(s.sessionId)).rounds!.map((r) => r.correct!);
    const ask = (round: number, answer: number) =>
      answerRound(db, registry, u, s.sessionId, round, answer, { now: at(5) });
    expect(await codeOf(ask(0, 3))).toBe('BAD_SUBMISSION');
    expect(await ask(0, 1 - right[0]!)).toMatchObject({ right: false, correct: right[0] });
    expect(await ask(1, right[1]!)).toMatchObject({ right: true });
    const r = await finishSession(db, registry, u, s.sessionId, { answers: right }, { now: at(60) });
    expect(r.score).toBe(80);
  });

  it('despacho: deferir/indeferir pela norma, Đ20 × nota', async () => {
    const u = await citizen();
    const s = await startSession(db, registry, u, MINIGAMES.despacho.code, { tz: TZ, now: T0 });
    const pub = s.public as DespachoPublic;
    expect(pub.cases).toHaveLength(5);
    expect(JSON.stringify(pub)).not.toMatch(/deferir|explanation/);
    const { cases } = await secretOf(s.sessionId);
    const r = await finishSession(
      db,
      registry,
      u,
      s.sessionId,
      { decisions: cases!.map((c) => c.decision) },
      { now: at(60) },
    );
    expect(r.score).toBe(100);
    expect(r.reward.grantedCents).toBe(20_00);
  });

  it('memória: o servidor refaz as jogadas; jogada inválida é recusada', async () => {
    const u = await citizen();
    const s = await startSession(db, registry, u, MINIGAMES.memoria.code, { tz: TZ, now: T0 });
    const { cards } = s.public as MemoriaPublic;
    // Nível 1: 4 pares. Um erro por par, menos no último: 7 jogadas, 1 acima de 6 → 100 − 8 = 92.
    expect(cards).toHaveLength(8);
    const flips: number[] = [];
    const done = new Set<number>();
    for (let i = 0; i < cards.length; i++) {
      if (done.has(i)) continue;
      const j = cards.findIndex((c, k) => k !== i && c === cards[i]);
      const wrong = cards.findIndex((c, k) => !done.has(k) && k !== i && c !== cards[i]);
      if (wrong >= 0) flips.push(i, wrong);
      flips.push(i, j);
      done.add(i).add(j);
    }
    const r = await finishSession(db, registry, u, s.sessionId, { flips }, { now: at(40) });
    expect(r.feedback).toEqual({ pairs: 4, moves: 7, totalPairs: 4 });
    expect(r.score).toBe(92);
    expect(r.reward.grantedCents).toBe(18_40);

    const s2 = await startSession(db, registry, u, MINIGAMES.memoria.code, { tz: TZ, now: at(50) });
    expect(
      await codeOf(finishSession(db, registry, u, s2.sessionId, { flips: [0, 0] }, { now: at(70) })),
    ).toBe('BAD_SUBMISSION');
  });

  /** Abre os níveis com partidas já terminadas com nota alta. */
  const reach = async (u: string, code: string, level: number) => {
    for (let l = 1; l < level; l++)
      await db.insert(activitySessions).values({
        userId: u,
        activity: code,
        source: 'minigame',
        seed: 'x',
        publicState: { level: l },
        secretState: {},
        status: 'completed',
        score: 90,
        day: '2026-12-10',
        startedAt: at(-90_000 + l),
        minFinishAt: at(-90_000),
        deadlineAt: at(-90_000),
      });
  };

  it('memória nos níveis de cima: mais cartas e trocas de lugar que o servidor refaz', async () => {
    const u = await citizen();
    const code = MINIGAMES.memoria.code;
    expect(await codeOf(startSession(db, registry, u, code, { tz: TZ, now: T0, level: 2 }))).toBe(
      'LEVEL_LOCKED',
    );
    await reach(u, code, 5);
    const s = await startSession(db, registry, u, code, { tz: TZ, now: T0 });
    const pub = s.public as MemoriaPublic;
    expect(pub).toMatchObject({ level: 5, every: 3 });
    expect(pub.cards).toHaveLength(16);
    // Quem acompanha as trocas acha os oito pares sem errar.
    const cards = [...pub.cards];
    const matched = new Set<number>();
    const flips: number[] = [];
    let swaps = 0;
    while (matched.size < 16) {
      const a = cards.findIndex((_, k) => !matched.has(k));
      const b = cards.findIndex((c, k) => k > a && !matched.has(k) && c === cards[a]);
      flips.push(a, b);
      matched.add(a).add(b);
      const swap = memoriaSwap(pub.seed, flips.length / 2, pub.every, 16, matched);
      if (!swap) continue;
      swaps++;
      [cards[swap[0]], cards[swap[1]]] = [cards[swap[1]]!, cards[swap[0]]!];
    }
    expect(swaps).toBe(2);
    const r = await finishSession(db, registry, u, s.sessionId, { flips }, { now: at(40) });
    expect(r.score).toBe(100);
  });

  it('despacho: "falta documento" só aparece do nível 4 em diante', async () => {
    const u = await citizen();
    const code = MINIGAMES.despacho.code;
    const play = async (level: number, sec: number) => {
      const s = await startSession(db, registry, u, code, { tz: TZ, now: at(sec), level });
      const { cases } = await secretOf(s.sessionId);
      return { pub: s.public as DespachoPublic, id: s.sessionId, cases: cases! };
    };
    await reach(u, code, 5);
    for (let i = 0; i < 6; i++) {
      const easy = await play(3, i * 10);
      expect(easy.pub.choices).toBe(2);
      expect(easy.cases.some((c) => c.decision === 'completar')).toBe(false);
      const hard = await play(5, i * 10 + 5);
      expect(hard.pub.choices).toBe(3);
      const n = hard.cases.filter((c) => c.decision === 'completar').length;
      expect(n === 2 || n === 3).toBe(true);
    }
    const s = await play(4, 100);
    const answers = s.cases.map((c) => ['deferir', 'indeferir', 'completar'].indexOf(c.decision!));
    const r = await finishSession(db, registry, u, s.id, { answers }, { now: at(160) });
    expect(r.score).toBe(100);
  });

  it('quiz: a pergunta vista há pouco não volta, e a nova para a pessoa vem marcada', async () => {
    const u = await citizen();
    const seen: string[] = [];
    for (let i = 0; i < 10; i++) {
      const s = await startSession(db, registry, u, MINIGAMES.quiz_diario.code, { tz: TZ, now: at(i * 60) });
      const { rounds } = s.public as QuizPublic;
      for (const q of rounds) {
        expect(seen).not.toContain(q.question);
        expect(!!q.fresh).toBe(i > 0);
      }
      seen.push(...rounds.map((q) => q.question));
    }
    expect(new Set(seen).size).toBe(50);
  });

  it('na subida, entram só as perguntas novas da versão, sem mexer no que o admin mudou', async () => {
    const [off] = await listMinigameItems(db, 'despacho');
    await updateMinigameItem(db, admin, off!.id, { active: false });
    expect(await seedMinigameBankIfEmpty(db)).toBe(0);
    await db.delete(minigameItems).where(eq(minigameItems.code, 'diario.100'));
    expect(await seedMinigameBankIfEmpty(db)).toBe(1);
    expect((await listMinigameItems(db, 'despacho')).find((i) => i.id === off!.id)!.active).toBe(false);
    await updateMinigameItem(db, admin, off!.id, { active: true });
  });

  it('admin: cria, edita e desativa itens, tudo na auditoria', async () => {
    expect(await codeOf(createMinigameItem(db, admin, 'quiz', { question: 'Só isso?' }))).toBe(
      'INVALID_ITEM',
    );
    const item = await createMinigameItem(db, admin, 'quiz', {
      question: 'Quantas alternativas tem cada pergunta do quiz?',
      options: ['Duas', 'Três', 'Quatro', 'Cinco'],
      correct: 2,
      explanation: 'Cada pergunta tem quatro alternativas.',
    });
    expect(item.code).toBeNull();
    const edited = await updateMinigameItem(db, admin, item.id, {
      payload: { ...item.payload, explanation: 'São sempre quatro alternativas.' },
    });
    expect((edited.payload as { explanation: string }).explanation).toBe('São sempre quatro alternativas.');
    const off = await updateMinigameItem(db, admin, item.id, { active: false });
    expect(off.active).toBe(false);
    expect((await minigameContentStats(db)).quiz).toBe(QUIZ_BANK.length);
    expect((await listMinigameItems(db, 'quiz')).length).toBe(QUIZ_BANK.length + 1);

    const logs = await db.select().from(auditLog).where(eq(auditLog.entityId, item.id));
    expect(logs.map((l) => l.action).sort()).toEqual([
      'minigame.item_created',
      'minigame.item_updated',
      'minigame.item_updated',
    ]);
  });

  it('partida de verdade conta no plano do dia, nos primeiros passos e nas medalhas', async () => {
    for (const [game, area, step] of [
      ['quiz', 'estudo', 'quiz'],
      ['quiz_diario', 'estudo', 'quiz'],
      ['despacho', 'jogo', 'jogo'],
      ['memoria', 'jogo', 'jogo'],
    ] as const) {
      const u = await citizen();
      const state = async () => {
        const p = await planForYou(db, u, [], TZ, at(120));
        return [
          p.daily.areas.find((a) => a.id === area)!.done,
          p.journey.steps.find((s) => s.id === step)!.done,
        ];
      };
      expect(await state(), game).toEqual([false, false]);
      const s = await startSession(db, registry, u, MINIGAMES[game].code, { tz: TZ, now: T0 });
      const pairs = (cards: string[]) =>
        cards.flatMap((c, i) => (cards.indexOf(c) === i ? [i, cards.lastIndexOf(c)] : []));
      const answer = async () => {
        if (game === 'memoria') return { flips: pairs((s.public as MemoriaPublic).cards) };
        const secret = await secretOf(s.sessionId);
        return game === 'despacho'
          ? { decisions: secret.cases!.map((c) => c.decision) }
          : { answers: secret.rounds!.map((r) => r.correct) };
      };
      const r = await finishSession(db, registry, u, s.sessionId, await answer(), { now: at(60) });
      expect(r.score, game).toBeGreaterThan(0);
      expect(await state(), game).toEqual([true, true]);
      const medal = (await achievements(db, u)).find((m) => m.id === 'nota_maxima')!;
      expect(medal.earned, game).toBe(area === 'estudo');
    }
  });
});
