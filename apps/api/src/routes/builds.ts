import {
  acceleratorBalance,
  acceleratorHistory,
  accelerateBuild,
  buildLevels,
  myBuilds,
  startBuild,
} from '@nd/core';
import { ACCELERATOR_KINDS } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/** Inventário de aceleradores e obras no terreno (Fase 5). O servidor calcula custo, prazo e redução. */
export async function buildRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  const limited = { ...citizen, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } };

  app.get('/accelerators', citizen, async (req) => ({
    balance: await acceleratorBalance(ctx.db, req.user!.id),
    history: await acceleratorHistory(ctx.db, req.user!.id),
  }));

  app.get('/builds', citizen, async (req) => ({
    levels: await buildLevels(ctx.db),
    plots: await myBuilds(ctx.db, req.user!.id),
    accelerators: await acceleratorBalance(ctx.db, req.user!.id),
  }));

  app.post('/builds', limited, async (req) => {
    const { plotId } = z.object({ plotId: z.uuid() }).parse(req.body ?? {});
    return startBuild(ctx.db, req.user!.id, plotId);
  });

  app.post('/builds/:id/accelerate', limited, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { kind, units } = z
      .object({ kind: z.enum(ACCELERATOR_KINDS), units: z.number().int().min(1).max(15) })
      .parse(req.body ?? {});
    return accelerateBuild(ctx.db, req.user!.id, id, kind, units);
  });
}
