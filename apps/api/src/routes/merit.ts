import { meritSummary, nominateMerit } from '@nd/core';
import { MERIT_AREA_IDS } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/** SRMC (doc 26): o cidadão vê o próprio mérito e indica méritos; quem concede é a Homologação. */
export async function meritRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  app.get('/merit', { preHandler: ctx.guards.citizen }, async (req) => meritSummary(ctx.db, req.user!.id));

  app.post('/merit/nominate', { preHandler: ctx.guards.citizen }, async (req) => {
    const body = z
      .object({
        nomineeEmail: z.string().trim().email().optional().or(z.literal('')),
        area: z.enum(MERIT_AREA_IDS),
        category: z.number().int().min(1).max(5),
        justification: z.string().trim().max(2000),
      })
      .parse(req.body);
    return nominateMerit(ctx.db, req.user!.id, body);
  });
}
