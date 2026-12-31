import {
  activitySessions,
  careerMembers,
  createDb,
  feedFollows,
  phaseWins,
  prepareTestDatabase,
  seedDefaults,
  settings,
  users,
} from '@nd/db';
import { arcade } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ActivityRegistry,
  arcadeCode,
  arcadeLevel,
  phaseMap,
  phaseRanking,
  phaseRestart,
  bootstrapState,
  claimMission,
  completeOnboarding,
  finishSession,
  missionsToday,
  planForYou,
  setCareerStatus,
  xpTotal,
  registerMinigames,
  startSession,
  type ArcadePublic,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const TZ = 'America/Sao_Paulo';
const T0 = new Date('2026-12-24T15:00:00Z');
const at = (s: number) => new Date(T0.getTime() + s * 1000);
const ids = arcade.ARCADE_GAMES.map((g) => g.id);
const registry = registerMinigames(new ActivityRegistry());

describe.skipIf(!baseUrl)('novos mini jogos no motor (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;
  const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

  async function citizen() {
    const [u] = await db
      .insert(users)
      .values({ email: `arc${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'Jogadora',
        nickname: `arc${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: TZ, now: T0 },
    );
    return u!.id;
  }
  /** Joga o Posto de Fronteira com `right` decisões certas. */
  async function border(u: string, s0: number, right = 99) {
    const s = await startSession(db, registry, u, arcadeCode('fronteira'), { tz: TZ, now: at(s0) });
    const { board } = s.public as { board: arcade.FronteiraPublic };
    const moves = board.travelers.map((t, i) => {
      const ok = arcade.fronteiraCheck(t, board.today) ? 0 : 1;
      return i < right ? ok : 1 - ok;
    });
    return finishSession(db, registry, u, s.sessionId, { moves }, { now: at(s0 + 40) });
  }

  beforeAll(async () => {
    ({ db, pool } = createDb(await prepareTestDatabase(baseUrl!, 'arcade')));
    await seedDefaults(db);
    await bootstrapState(db);
  });
  afterAll(() => pool.end());

  it('todos começam no nível 1, sem mandar o gabarito ao aparelho', async () => {
    const u = await citizen();
    for (const id of ids) {
      const s = await startSession(db, registry, u, arcadeCode(id), { tz: TZ, now: T0 });
      const pub = s.public as ArcadePublic;
      expect(pub.level).toBe(1);
      expect(Object.keys(pub).sort()).toEqual(['board', 'level']);
      // O Raio-X é a exceção: o aparelho precisa saber onde está a fratura para desenhar a imagem.
      if (id !== 'raiox') expect(JSON.stringify(pub)).not.toContain('broken');
    }
  });

  it('os seis jogos abertos contam em Jogar; os de carreira, não', async () => {
    const jogar = async (u: string) => {
      const p = await planForYou(db, u, [], TZ, at(60));
      return [
        p.daily.areas.find((a) => a.id === 'jogo')!.done,
        p.journey.steps.find((s) => s.id === 'jogo')!.done,
      ];
    };
    const u = await citizen();
    expect(await jogar(u)).toEqual([false, false]);
    expect((await border(u, 0)).score).toBe(100);
    expect(await jogar(u)).toEqual([true, true]);

    for (const [id, counts] of [...ids.map((i) => [i, true]), ['dados', false]] as [string, boolean][]) {
      const v = await citizen();
      await db.insert(activitySessions).values({
        userId: v,
        activity: registry.get(arcadeCode(id)).code,
        source: 'minigame',
        seed: 's',
        publicState: {},
        secretState: {},
        status: 'completed',
        day: '2026-12-24',
        startedAt: T0,
        minFinishAt: T0,
        deadlineAt: T0,
        finishedAt: T0,
        score: 80,
      });
      expect(await jogar(v), id).toEqual([counts, counts]);
    }
  });

  it('nota alta abre o nível seguinte; nota mínima não', async () => {
    const u = await citizen();
    expect((await border(u, 0, 5)).passed).toBe(true);
    expect(await arcadeLevel(db, u, 'fronteira')).toBe(1);
    expect((await border(u, 100)).score).toBe(100);
    expect(await arcadeLevel(db, u, 'fronteira')).toBe(2);
    expect(await arcadeLevel(db, u, 'obras')).toBe(1);
    for (const t of [200, 300, 400]) await border(u, t);
    expect(await arcadeLevel(db, u, 'fronteira')).toBe(5);
  });

  it('a pessoa escolhe entre os níveis que já abriu, e nenhum acima', async () => {
    const u = await citizen();
    await border(u, 0);
    const start = (level: number) =>
      startSession(db, registry, u, arcadeCode('fronteira'), { tz: TZ, now: at(100), level });
    await expect(start(3)).rejects.toMatchObject({ code: 'LEVEL_LOCKED' });
    expect(((await start(1)).public as ArcadePublic).level).toBe(1);
    expect(((await start(2)).public as ArcadePublic).level).toBe(2);
  });

  it('três derrotas seguidas: o jogo começa no nível anterior, mas o de cima segue aberto', async () => {
    const u = await citizen();
    await border(u, 0);
    const lose = () => border(u, 100 + n++ * 100, 1);
    let n = 0;
    const next = async (level?: number) =>
      (
        (await startSession(db, registry, u, arcadeCode('fronteira'), { tz: TZ, now: at(5000), level }))
          .public as ArcadePublic
      ).level;
    for (let i = 0; i < 2; i++) expect((await lose()).passed).toBe(false);
    expect(await next()).toBe(2);
    await lose();
    expect(await next()).toBe(1);
    expect(await next(2)).toBe(2);
  });

  it('conta a melhor nota anterior, só da mesma pessoa e do mesmo nível', async () => {
    const u = await citizen();
    expect((await border(u, 0, 4)).previousBest).toBeNull();
    const second = await border(u, 100, 5);
    expect(second.previousBest).toBeLessThan(second.score);
    expect((await border(u, 200)).previousBest).toBe(second.score);
    // Subiu de nível: a comparação recomeça.
    expect((await border(u, 300)).previousBest).toBeNull();
    expect((await border(await citizen(), 0)).previousBest).toBeNull();
  });

  it('divide as cinco partidas pagas do dia com os mini jogos atuais; depois é treino', async () => {
    const u = await citizen();
    for (let i = 0; i < 5; i++) expect((await border(u, i * 100)).reward.grantedCents).toBe(20_00);
    const sixth = await border(u, 600);
    expect(sixth.practice).toBe(true);
    expect(sixth.reward.requestedCents).toBe(0);
  });

  it('recusa partida mais curta do que os próprios toques levariam', async () => {
    const u = await citizen();
    const s = await startSession(db, registry, u, arcadeCode('obras'), { tz: TZ, now: T0 });
    // Um andar que balançou 30 segundos não pode chegar em 10.
    const send = finishSession(db, registry, u, s.sessionId, { moves: [1800] }, { now: at(10) });
    expect(await codeOf(send)).toBe('TOO_FAST');
    const [row] = await db.select().from(activitySessions).where(eq(activitySessions.id, s.sessionId));
    expect(row!.status).toBe('rejected');
  });

  it('desligado na Configuração, só a administração joga', async () => {
    const u = await citizen();
    const go = () => codeOf(startSession(db, registry, u, arcadeCode('obras'), { tz: TZ, now: T0 }));
    await db.update(settings).set({ value: 0 }).where(eq(settings.key, 'arcade.open'));
    expect(await go()).toBe('GAME_CLOSED');
    await db
      .update(users)
      .set({ roles: ['citizen', 'admin'] })
      .where(eq(users.id, u));
    expect(await go()).toBe('ok');
    await db.update(settings).set({ value: 1 }).where(eq(settings.key, 'arcade.open'));
  });

  it('jogo de carreira: só para quem está nela, com XP uma vez por dia e sem Đ', async () => {
    const u = await citizen();
    const start = (id: string, s: number) =>
      startSession(db, registry, u, arcadeCode(id), { tz: TZ, now: at(s) });
    expect(await codeOf(start('dados', 0))).toBe('CAREER_NOT_MEMBER');
    await db
      .insert(careerMembers)
      .values({ userId: u, career: 'cientista', rank: 0, joinedAt: T0, rankSince: T0 });
    const play = async (s: number, right: number) => {
      const g = await start('dados', s);
      const { board } = g.public as { board: arcade.DadosPublic };
      const moves = board.rounds.map((q, i) => (i < right ? arcade.dadosAnswer(q) : null));
      return finishSession(db, registry, u, g.sessionId, { moves }, { now: at(s + 40) });
    };
    const mission = async () =>
      (await missionsToday(db, u, 'cientista', TZ, T0)).items.find((m) => m.id === 'cientista.analise')!;
    // Sem pesquisa no país a missão não tinha como sair; o jogo a cumpre.
    expect((await play(0, 2)).passed).toBe(false);
    expect(await xpTotal(db, u, 'cientista')).toBe(0);
    expect(await mission()).toMatchObject({ ready: false, games: [{ id: 'dados' }, { id: 'mistura' }] });
    expect((await play(100, 6)).reward.grantedCents).toBe(0);
    await play(200, 6);
    expect(await xpTotal(db, u, 'cientista')).toBe(20);
    expect(await mission()).toMatchObject({ ready: true, xp: 0, blocked: null });
    const won = await claimMission(db, u, 'cientista.analise', TZ, T0);
    expect(won).toMatchObject({ xpGranted: 0, capped: false });
    expect(won.rewardCents).toBeGreaterThan(0);
    expect(await xpTotal(db, u, 'cientista')).toBe(20);
    expect(await codeOf(claimMission(db, u, 'cientista.quiz', TZ, T0))).toBe('MISSION_NOT_READY');
    // De licença, o jogo fecha.
    await setCareerStatus(db, u, 'cientista', 'licenca', T0);
    expect(await codeOf(start('dados', 400))).toBe('CAREER_NOT_MEMBER');
  });

  it('todos os jogos de carreira abrem e recusam envio estranho', async () => {
    const u = await citizen();
    for (const g of arcade.CAREER_GAMES) {
      await db
        .insert(careerMembers)
        .values({ userId: u, career: g.career!, rank: 0, joinedAt: T0, rankSince: T0 })
        .onConflictDoNothing();
      const s = await startSession(db, registry, u, arcadeCode(g.id), { tz: TZ, now: T0 });
      const bad = finishSession(
        db,
        registry,
        u,
        s.sessionId,
        { moves: [{ a: 1 }] },
        { now: at(g.minSeconds + 2) },
      );
      expect(await codeOf(bad), g.id).toBe('BAD_SUBMISSION');
    }
  });

  it('Feira: fases em ordem, estrelas, ajudas, posição entre seguidos e recomeço', async () => {
    const [u, friend, other] = [await citizen(), await citizen(), await citizen()];
    let clock = 0;
    const open = (who: string, level?: number) =>
      startSession(db, registry, who, arcadeCode('feira'), { tz: TZ, now: at((clock += 1000)), level });
    /** Joga sempre a troca que mais recolhe, e guarda as jogadas. */
    const win = async (who: string, level?: number, before: [number, number][] = []) => {
      for (let i = 0; i < 15; i++) {
        const s = await open(who, level);
        const { board } = s.public as { board: arcade.FeiraPublic };
        const moves = [...before];
        let st = before.reduce(
          (x, [c, d]) => arcade.feiraHelp(board, x, d - 2, c).state,
          arcade.feiraStart(board),
        );
        while (!st.done && arcade.feiraLeft(board, st) > 0) {
          const best = arcade
            .feiraMoves(st)
            .map((m) => ({ m, n: arcade.feiraSwap(board, st, ...m).state }))
            .sort((a, b) => b.n.got[0]! + b.n.points / 1e4 - (a.n.got[0]! + a.n.points / 1e4))[0]!;
          moves.push(best.m);
          st = best.n;
        }
        const r = await finishSession(db, registry, who, s.sessionId, { moves }, { now: at(clock + 60) });
        if (r.passed) return r;
      }
      throw new Error('não venceu');
    };
    expect(await phaseMap(db, u, 'feira')).toMatchObject({
      open: 1,
      helps: [1, 1, 1],
      phases: [],
      finished: false,
    });
    expect(await codeOf(open(u, 2))).toBe('PHASE_LOCKED');
    // Embaralhar antes de começar gasta a ajuda; vencer vale a nota cheia.
    const r = await win(u, undefined, [[0, 4]]);
    expect(r.score).toBe(100);
    const m = await phaseMap(db, u, 'feira');
    expect(m).toMatchObject({ open: 2, phases: [{ phase: 1 }] });
    const spent = m.helps[2];
    expect(spent).toBeLessThanOrEqual(1);
    expect(((await open(u)).public as ArcadePublic).level).toBe(2);
    expect(((await open(u, 1)).public as ArcadePublic).level).toBe(1);

    // Posição: só quem a pessoa segue, sem mostrar pontos.
    await win(friend);
    await win(other);
    await db.insert(feedFollows).values({ followerId: u, followedId: friend });
    const rank = (await phaseRanking(db, u, 'feira', 1)).items;
    expect(rank.map((x) => x.userId).sort()).toEqual([u, friend].sort());
    expect(rank.find((x) => x.me)!.userId).toBe(u);
    expect(rank[0]).not.toHaveProperty('points');

    // Recomeçar só depois da última, e as ajudas ficam.
    expect(await codeOf(phaseRestart(db, u, 'feira'))).toBe('MAP_NOT_FINISHED');
    await db
      .insert(phaseWins)
      .values({ userId: u, game: 'feira', round: 1, phase: 40, stars: 1, points: 10 });
    const helps = (await phaseMap(db, u, 'feira')).helps;
    expect(await phaseRestart(db, u, 'feira')).toEqual({
      open: 1,
      round: 2,
      phases: [],
      helps,
      finished: false,
    });
    expect((await phaseRanking(db, u, 'feira', 1)).items).toHaveLength(2);
  }, 60_000);

  it('Balões: escolha na fila, ajuda gasta e mapa separado do da Feira', async () => {
    const u = await citizen();
    let clock = 0;
    const open = () =>
      startSession(db, registry, u, arcadeCode('baloes'), { tz: TZ, now: at((clock += 1000)) });
    let score = 0;
    for (let i = 0; i < 15 && score < 100; i++) {
      const s = await open();
      const { board } = s.public as { board: arcade.BaloesPublic };
      // Começa com o arco-íris guardado, se ainda houver, e depois mira onde mais avança.
      const help = board.helps[1] > 0;
      const moves: unknown[] = help ? [[1, 1]] : [];
      let st = arcade.baloesStart(board);
      if (help) st = arcade.baloesHelp(board, st, 1);
      while (!st.done && st.used < st.shots) {
        let best: { v: number; i: number; aim: number; n: arcade.BaloesState } | null = null;
        for (const i of [0, 1, 2]) {
          const from = i ? arcade.baloesPick(board, st, i) : st;
          for (let aim = -280; aim <= 280; aim += 40) {
            const n = arcade.baloesShoot(board, from, aim);
            const v = n.got[0]! * 100 + n.points;
            if (!best || v > best.v) best = { v, i, aim, n };
          }
        }
        if (best!.i) moves.push([0, best!.i]);
        moves.push(best!.aim);
        st = best!.n;
      }
      const r = await finishSession(db, registry, u, s.sessionId, { moves }, { now: at(clock + 60) });
      score = r.score;
    }
    expect(score).toBe(100);
    const m = await phaseMap(db, u, 'baloes');
    expect(m).toMatchObject({ open: 2, phases: [{ phase: 1 }] });
    expect(m.helps[1]).toBeLessThanOrEqual(1);
    expect((await phaseMap(db, u, 'feira')).open).toBe(1);
    expect((await phaseRanking(db, u, 'baloes', 1)).items).toHaveLength(1);
    expect((await phaseRanking(db, u, 'feira', 1)).items).toHaveLength(0);
    expect(await codeOf(phaseMap(db, u, 'corrida'))).toBe('NO_PHASES');
  }, 60_000);

  it('formato estranho é resposta inválida, e não erro do servidor', async () => {
    const u = await citizen();
    for (const id of ids)
      for (const bad of [null, {}, { moves: 'x' }, { score: 100 }, { moves: [{ a: 1 }] }]) {
        const s = await startSession(db, registry, u, arcadeCode(id), { tz: TZ, now: T0 });
        const now = at(arcade.arcadeGame(id)!.minSeconds + 5);
        expect(await codeOf(finishSession(db, registry, u, s.sessionId, bad, { now })), id).toBe(
          'BAD_SUBMISSION',
        );
      }
  });
});
