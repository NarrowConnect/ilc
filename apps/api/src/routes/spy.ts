import { createSpyTicket, roomsOnline, spyPrizeRules } from '@nd/core';
import type { FastifyInstance } from 'fastify';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/** Jogo dos espiões (doc 39). A partida corre no serviço de salas; aqui só se pega o bilhete de entrada. */
export async function spyRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  app.get('/spy', citizen, async (req) => ({
    online: await roomsOnline(ctx.db),
    prize: await spyPrizeRules(ctx.db, req.user!.id, ctx.tz),
  }));
  app.post(
    '/spy/ticket',
    { ...citizen, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (req) => createSpyTicket(ctx.db, { userId: req.user!.id }),
  );
}
