import {
  activitySessions,
  auditLog,
  createDb,
  prepareTestDatabase,
  seedDefaults,
  settings,
  users,
} from '@nd/db';
import { COPA_BANK, DAILY_QUIZ_BANK, DESPACHO_BANK, MINIGAMES, QUIZ_BANK } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  acceleratorBalance,
  achievements,
  ActivityRegistry,
  bootstrapState,
  completeOnboarding,
  createMinigameItem,
  finishSession,
  listMinigameItems,
  loadMinigameBank,
  minigameContentStats,
  planForYou,
  registerMinigames,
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
    expect(cards).toHaveLength(16);
    // Um erro proposital por par, menos no último (15 jogadas: 3 acima de 12 → 100 − 3×4 = 88).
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
    expect(r.feedback).toEqual({ pairs: 8, moves: 15, totalPairs: 8 });
    expect(r.score).toBe(88);
    expect(r.reward.grantedCents).toBe(17_60);

    const s2 = await startSession(db, registry, u, MINIGAMES.memoria.code, { tz: TZ, now: at(50) });
    expect(
      await codeOf(finishSession(db, registry, u, s2.sessionId, { flips: [0, 0] }, { now: at(70) })),
    ).toBe('BAD_SUBMISSION');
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
