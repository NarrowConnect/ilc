import {
  answerRound,
  arcadeCode,
  leaveRound,
  arcadeBests,
  arcadeLevel,
  arcadeOpen,
  arcadeRecent,
  careerGameDone,
  inCareer,
  finishSession,
  gameDate,
  earnedOn,
  getNumber,
  minigameContentStats,
  OWN_CAP_SETTING,
  paidSessionsLeft,
  REWARD_SETTING,
  rewardsToday,
  startSession,
  phaseMap,
  phaseRanking,
  phaseRestart,
} from '@nd/core';
import {
  arcade,
  careerById,
  CONTENT_GAMES,
  MINIGAME_PASS_SCORE,
  MINIGAME_REWARD,
  MINIGAMES,
  hasLevels,
  minigameSeconds,
  type MinigameId,
} from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/**
 * Motor de atividades: o cliente pede uma partida, joga e envia só a resposta.
 * Gabarito, relógio, nota e valor ficam no servidor.
 */
export async function activityRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  const limited = { ...citizen, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } };

  // Correção na hora: uma chamada por pergunta, então cabe mais que uma partida inteira por minuto.
  const perRound = { ...citizen, config: { rateLimit: { max: 120, timeWindow: '1 minute' } } };

  app.get('/activities', citizen, async () => {
    const items = await Promise.all(
      ctx.activities.list().map(async (d) => ({
        code: d.code,
        title: d.title,
        source: d.source,
        baseRewardCents: await getNumber(ctx.db, REWARD_SETTING[d.source]),
        minSeconds: d.minSeconds,
        maxSeconds: d.maxSeconds,
      })),
    );
    return { items };
  });

  /** Mini jogos dos prédios: o que o popup e a tela do jogo precisam mostrar antes de começar. */
  app.get('/minigames', citizen, async (req) => {
    const stats = await minigameContentStats(ctx.db);
    const day = gameDate(new Date(), ctx.tz);
    const globalCap = await getNumber(ctx.db, 'economy.daily_reward_cap');
    const globalEarned = await earnedOn(ctx.db, req.user!.id, day);
    const perHit = await getNumber(ctx.db, 'rewards.quiz_daily_per_hit');
    const userId = req.user!.id;
    // Nível aberto, nível oferecido e melhor nota em cada um, nos jogos que têm cinco níveis.
    const [bests, recent] = await Promise.all([arcadeBests(ctx.db, userId), arcadeRecent(ctx.db, userId)]);
    const levels = (id: string) => {
      const best = bests.get(id) ?? arcade.ARCADE_LEVELS.map(() => 0);
      return {
        level: arcade.openLevel(best),
        offer: arcade.offerLevel(best, recent.get(id) ?? []),
        best,
      };
    };
    const items = await Promise.all(
      (Object.keys(MINIGAMES) as MinigameId[]).map(async (id) => {
        const m = MINIGAMES[id];
        const rule = MINIGAME_REWARD[id];
        const hasContent = (CONTENT_GAMES as readonly string[]).includes(id);
        const ownCapKey = OWN_CAP_SETTING[m.source];
        const ownCapCents = ownCapKey ? await getNumber(ctx.db, ownCapKey) : null;
        return {
          id,
          code: m.code,
          title: m.title,
          building: m.building,
          rounds: m.rounds,
          seconds: minigameSeconds(id),
          passScore: rule.passScore,
          /** democratas_por_acerto | aceleradores | democratas_por_nota */
          rewardKind: rule.kind,
          baseRewardCents:
            rule.kind === 'democratas_por_nota' ? await getNumber(ctx.db, REWARD_SETTING[m.source]) : 0,
          perHitCents: rule.kind === 'democratas_por_acerto' ? perHit : 0,
          /** Partidas pagas que ainda restam hoje (null = só o teto diário geral). */
          paidLeft: await paidSessionsLeft(ctx.db, ctx.activities.get(m.code), req.user!.id, day),
          /** Teto próprio do jogo e quanto ainda cabe hoje, contando também o teto geral; null = só o teto geral. */
          ownCapCents,
          ownCapLeftCents:
            ownCapCents === null
              ? null
              : Math.max(
                  0,
                  Math.min(
                    ownCapCents - (await earnedOn(ctx.db, req.user!.id, day, m.source)),
                    globalCap - globalEarned,
                  ),
                ),
          ready: !hasContent || stats[id as keyof typeof stats] >= m.rounds,
          ...(hasLevels(id) ? levels(id) : {}),
        };
      }),
    );
    // Novos mini jogos (doc 42): mesma fonte, mesmo limite de partidas pagas, com nível.
    if (await arcadeOpen(ctx.db, userId)) {
      const baseRewardCents = await getNumber(ctx.db, REWARD_SETTING.minigame);
      const news = await Promise.all(
        arcade.ARCADE_GAMES.map(async (g) => ({
          id: g.id,
          code: arcadeCode(g.id),
          title: g.title,
          building: g.building,
          rounds: 0,
          seconds: g.maxSeconds,
          passScore: MINIGAME_PASS_SCORE,
          rewardKind: 'democratas_por_nota' as const,
          baseRewardCents,
          perHitCents: 0,
          paidLeft: await paidSessionsLeft(ctx.db, ctx.activities.get(arcadeCode(g.id)), userId, day),
          ownCapCents: null,
          ownCapLeftCents: null,
          ready: true,
          ...(g.phases ? { level: await arcadeLevel(ctx.db, userId, g.id), phases: g.phases } : levels(g.id)),
        })),
      );
      // Jogos de carreira (doc 43): quem está fora vê com cadeado.
      const xp = await getNumber(ctx.db, 'xp.career_game');
      const careers = await Promise.all(
        arcade.CAREER_GAMES.map(async (g) => ({
          id: g.id,
          code: arcadeCode(g.id),
          title: g.title,
          building: g.building,
          rounds: 0,
          seconds: g.maxSeconds,
          passScore: MINIGAME_PASS_SCORE,
          rewardKind: 'xp' as const,
          baseRewardCents: 0,
          perHitCents: 0,
          paidLeft: (await careerGameDone(ctx.db, userId, g.id, day)) ? 0 : 1,
          ownCapCents: null,
          ownCapLeftCents: null,
          ready: true,
          ...levels(g.id),
          xp,
          career: { id: g.career!, name: careerById(g.career!)!.name },
          locked: !(await inCareer(ctx.db, userId, g.career!)),
        })),
      );
      return { items: [...items, ...news, ...careers] };
    }
    return { items };
  });

  app.post('/activities/:code/sessions', limited, async (req) => {
    const { code } = z.object({ code: z.string().min(1).max(80) }).parse(req.params);
    // `level` é a fase ou o nível escolhido; o servidor confere se já abriu.
    const { level } = z.object({ level: z.int().min(1).max(200).optional() }).parse(req.body ?? {});
    return startSession(ctx.db, ctx.activities, req.user!.id, code, { tz: ctx.tz, level });
  });

  /** Jogos com mapa (docs 55 e 56): fases vencidas, estrelas e ajudas. */
  const gameParam = z.object({ game: z.string().min(1).max(40) });
  app.get('/arcade/:game/map', citizen, async (req) =>
    phaseMap(ctx.db, req.user!.id, gameParam.parse(req.params).game),
  );
  app.get('/arcade/:game/phases/:phase/ranking', citizen, async (req) => {
    const { game, phase } = gameParam
      .extend({ phase: z.coerce.number().int().min(1).max(200) })
      .parse(req.params);
    return phaseRanking(ctx.db, req.user!.id, game, phase);
  });
  app.post('/arcade/:game/restart', limited, async (req) =>
    phaseRestart(ctx.db, req.user!.id, gameParam.parse(req.params).game),
  );

  app.post('/sessions/:id/finish', limited, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    // Só a resposta é lida; qualquer outro campo (valor, nota, tempo) é ignorado.
    const { submission } = z.object({ submission: z.unknown() }).parse(req.body ?? {});
    return finishSession(ctx.db, ctx.activities, req.user!.id, id, submission);
  });

  /** Quiz: corrige uma pergunta na hora. Resposta nula é tempo esgotado. */
  app.post('/sessions/:id/answer', perRound, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { round, answer } = z
      .object({
        round: z.number().int().min(0).max(50),
        answer: z.number().int().min(0).max(65_535).nullable(),
      })
      .parse(req.body);
    return answerRound(ctx.db, ctx.activities, req.user!.id, id, round, answer);
  });

  /** Prova com tempo que vale (Copa): a pessoa leu a correção e seguiu. */
  app.post('/sessions/:id/next', perRound, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { round } = z.object({ round: z.number().int().min(0).max(50) }).parse(req.body);
    return leaveRound(ctx.db, req.user!.id, id, round);
  });

  /** Quiz: parar no meio. Vale o que já foi respondido. */
  app.post('/sessions/:id/leave', limited, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    return finishSession(ctx.db, ctx.activities, req.user!.id, id, null, { settle: true });
  });

  app.get('/rewards/today', citizen, async (req) =>
    rewardsToday(ctx.db, req.user!.id, gameDate(new Date(), ctx.tz)),
  );
}
