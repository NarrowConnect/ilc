import { fileAppeal, myCivic, submitDefense } from '@nd/core';
import { APPEAL_KINDS } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/** Justiça cívica (doc 24): o cidadão vê o próprio registro, se defende e recorre. É privado. */
export async function civicRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  app.get('/civic', { preHandler: ctx.guards.citizen }, async (req) => myCivic(ctx.db, req.user!.id));

  app.post('/civic/cases/:id/defense', { preHandler: ctx.guards.citizen }, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { defense } = z.object({ defense: z.string().trim().max(2000) }).parse(req.body);
    return submitDefense(ctx.db, req.user!.id, id, defense);
  });

  app.post('/civic/cases/:id/appeal', { preHandler: ctx.guards.citizen }, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const body = z.object({ kind: z.enum(APPEAL_KINDS), text: z.string().trim().max(2000) }).parse(req.body);
    return fileAppeal(ctx.db, req.user!.id, id, body);
  });
}
