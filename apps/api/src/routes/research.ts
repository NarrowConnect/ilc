import {
  accelerateResearch,
  acceleratorBalance,
  activePpToday,
  contributeResearch,
  gameDate,
  researchOverview,
} from '@nd/core';
import { ACCELERATOR_KINDS } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/** Pesquisa (doc 20): leitura para todos os cidadãos e aceleradores. Iniciar e editar é do admin. */
export async function researchRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  app.get('/research', { preHandler: ctx.guards.citizen }, async (req) => ({
    ...(await researchOverview(ctx.db)),
    accelerators: await acceleratorBalance(ctx.db, req.user!.id),
  }));

  app.post('/research/projects/:id/accelerate', { preHandler: ctx.guards.citizen }, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const body = z
      .object({ kind: z.enum(ACCELERATOR_KINDS), units: z.number().int().min(1).max(5) })
      .parse(req.body);
    return accelerateResearch(ctx.db, req.user!.id, id, body.kind, body.units);
  });

  /** PP ativo: quanto o cidadão ainda pode contribuir hoje. */
  app.get('/research/active', { preHandler: ctx.guards.citizen }, async (req) =>
    activePpToday(ctx.db, req.user!.id, gameDate(new Date(), ctx.tz)),
  );

  /** Encerra a Análise de Dados; PP e Đ são decididos no servidor pela nota. */
  app.post('/research/sessions/:id/finish', { preHandler: ctx.guards.citizen }, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { submission, projectId } = z
      .object({ submission: z.unknown(), projectId: z.uuid() })
      .parse(req.body ?? {});
    return contributeResearch(
      ctx.db,
      ctx.activities,
      req.user!.id,
      id,
      submission,
      projectId,
      gameDate(new Date(), ctx.tz),
    );
  });
}
