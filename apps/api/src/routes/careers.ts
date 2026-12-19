import { careersOverview, joinCareer, promoteCareer, setCareerStatus } from '@nd/core';
import { CAREER_IDS } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/**
 * Carreiras e XP (doc 21). As provas e o Quiz Profissional usam as rotas de atividades
 * (`/activities/carreira.*` e `/sessions/:id/finish`); aqui ficam ingresso, promoção e status.
 */
export async function careerRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  const idOf = (req: { params: unknown }) => z.object({ id: z.enum(CAREER_IDS) }).parse(req.params).id;

  app.get('/careers', citizen, async (req) => careersOverview(ctx.db, req.user!.id, ctx.tz));
  app.post('/careers/:id/join', citizen, async (req) => joinCareer(ctx.db, req.user!.id, idOf(req)));
  app.post('/careers/:id/promote', citizen, async (req) => promoteCareer(ctx.db, req.user!.id, idOf(req)));
  app.post('/careers/:id/status', citizen, async (req) => {
    const { status } = z.object({ status: z.enum(['licenca', 'saiu']) }).parse(req.body);
    return setCareerStatus(ctx.db, req.user!.id, idOf(req), status);
  });
}
