import { todayForYou } from '@nd/core';
import type { FastifyInstance } from 'fastify';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/** "Para você hoje" e contadores do menu: só leitura, só do próprio cidadão. */
export async function todayRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  app.get('/today', { preHandler: ctx.guards.citizen }, async (req) =>
    todayForYou(ctx.db, req.user!.id, req.user!.roles.includes('admin'), ctx.tz),
  );
}
