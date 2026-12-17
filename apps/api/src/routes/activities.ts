import { finishSession, gameDate, getNumber, REWARD_SETTING, rewardsToday, startSession } from '@nd/core';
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

  app.post('/activities/:code/sessions', limited, async (req) => {
    const { code } = z.object({ code: z.string().min(1).max(80) }).parse(req.params);
    return startSession(ctx.db, ctx.activities, req.user!.id, code, { tz: ctx.tz });
  });

  app.post('/sessions/:id/finish', limited, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    // Só a resposta é lida; qualquer outro campo (valor, nota, tempo) é ignorado.
    const { submission } = z.object({ submission: z.unknown() }).parse(req.body ?? {});
    return finishSession(ctx.db, ctx.activities, req.user!.id, id, submission);
  });

  app.get('/rewards/today', citizen, async (req) =>
    rewardsToday(ctx.db, req.user!.id, gameDate(new Date(), ctx.tz)),
  );
}
