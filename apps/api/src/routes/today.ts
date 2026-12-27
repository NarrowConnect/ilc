import { claimDaily, claimJourney, gameDate, markActive, openAreas, planForYou, todayForYou } from '@nd/core';
import type { FastifyInstance } from 'fastify';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/** "Para você hoje", contadores do menu, plano do dia e próximo passo: só do próprio cidadão. */
export async function todayRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  // A tela consulta a cada minuto: grava a presença uma vez por dia e por pessoa.
  let day = '';
  let seen = new Set<string>();

  app.get('/today', citizen, async (req) => {
    const { id, roles } = req.user!;
    const d = gameDate(new Date(), ctx.tz);
    if (d !== day) {
      day = d;
      seen = new Set();
    }
    if (!seen.has(id)) {
      await markActive(ctx.db, id, ctx.tz);
      seen.add(id);
    }
    const today = await todayForYou(ctx.db, id, roles.includes('admin'), ctx.tz);
    return {
      ...today,
      open: await openAreas(ctx.db),
      plan: await planForYou(ctx.db, id, today.items, ctx.tz),
    };
  });
  app.post('/plan/daily', citizen, async (req) => claimDaily(ctx.db, req.user!.id, ctx.tz));
  app.post('/plan/journey', citizen, async (req) => claimJourney(ctx.db, req.user!.id));
}
