import { contributeToProject, copaOverview, copaReview, projectsOverview } from '@nd/core';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/**
 * Copa Nacional de Inteligência (doc 31) e projetos nacionais (doc 32).
 * A prova da Copa usa o motor de atividades (`/activities/copa.prova/sessions`).
 */
export async function copaRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  const idOf = (req: { params: unknown }) => z.object({ id: z.uuid() }).parse(req.params).id;

  app.get('/copa', citizen, async (req) => copaOverview(ctx.db, req.user!.id));
  app.get('/copa/:id/review', citizen, async (req) => copaReview(ctx.db, req.user!.id, idOf(req)));

  app.get('/projects', citizen, async (req) =>
    projectsOverview(ctx.db, req.user!.id, ctx.tz, req.user!.roles.includes('admin')),
  );
  app.post('/projects/:id/contribute', citizen, async (req) =>
    contributeToProject(ctx.db, req.user!.id, idOf(req), ctx.tz),
  );
}
