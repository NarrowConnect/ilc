import { snppOverview, voteStage1, voteStage2 } from '@nd/core';
import { SNPP_CHOICES } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/** Participação popular (doc 23). Votar é do cidadão; criar e apurar ciclos é do admin. */
export async function snppRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  app.get('/snpp', { preHandler: ctx.guards.citizen }, async (req) =>
    snppOverview(ctx.db, req.user!.id, req.user!.roles.includes('admin')),
  );

  app.post('/snpp/cycles/:id/vote1', { preHandler: ctx.guards.citizen }, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { choices } = z.object({ choices: z.record(z.uuid(), z.enum(SNPP_CHOICES)) }).parse(req.body);
    return voteStage1(ctx.db, req.user!.id, id, choices);
  });

  app.post('/snpp/cycles/:id/vote2', { preHandler: ctx.guards.citizen }, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { order } = z.object({ order: z.array(z.uuid()).min(1).max(20) }).parse(req.body);
    return voteStage2(ctx.db, req.user!.id, id, order);
  });
}
