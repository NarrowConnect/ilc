import {
  incidentsOverview,
  cancelTownWork,
  createBanner,
  endBanner,
  openBanners,
  giveMaterial,
  giveWorkDay,
  townOverview,
  voteTown,
} from '@nd/core';
import { BANNER, TOWN_MATERIALS, TOWN_WORK_IDS } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/** Bairro vivo (doc 53): atributos, votação da próxima obra e ajuda na obra em andamento. */
export async function townRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  const idOf = (req: { params: unknown }) => z.object({ id: z.uuid() }).parse(req.params).id;

  app.get('/town', citizen, async (req) =>
    townOverview(ctx.db, req.user!.id, ctx.tz, req.user!.roles.includes('admin')),
  );
  app.get('/town/incidents', citizen, async (req) => incidentsOverview(ctx.db, req.user!.id, ctx.tz));
  app.post('/town/polls/:id/vote', citizen, async (req) => {
    const { work } = z.object({ work: z.enum(TOWN_WORK_IDS) }).parse(req.body);
    return voteTown(ctx.db, req.user!.id, idOf(req), work, ctx.tz);
  });
  app.post('/town/works/:id/material', citizen, async (req) => {
    const body = z
      .object({
        companyId: z.uuid(),
        product: z.enum(TOWN_MATERIALS),
        qty: z.number().int().min(1).max(1_000_000),
        key: z.uuid(),
      })
      .parse(req.body);
    return giveMaterial(ctx.db, req.user!.id, idOf(req), body, { tz: ctx.tz });
  });
  app.post('/town/works/:id/work', citizen, async (req) =>
    giveWorkDay(ctx.db, req.user!.id, idOf(req), ctx.tz),
  );
  app.post('/admin/town/works/:id/cancel', { preHandler: ctx.guards.admin }, async (req) =>
    cancelTownWork(ctx.db, req.user!.id, idOf(req)),
  );

  // Recados nas faixas dos aviões (etapa 4).
  const admin = { preHandler: ctx.guards.admin };
  app.get('/admin/town/banners', admin, async () => ({ items: await openBanners(ctx.db) }));
  app.post('/admin/town/banners', admin, async (req) => {
    const body = z
      .object({
        text: z.string().max(200),
        hours: z.number().int().min(BANNER.minHours).max(BANNER.maxHours),
      })
      .parse(req.body);
    return createBanner(ctx.db, req.user!.id, body);
  });
  app.post('/admin/town/banners/:id/end', admin, async (req) => endBanner(ctx.db, req.user!.id, idOf(req)));
}
