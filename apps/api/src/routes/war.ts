import { finishService, learnSkill, startService, warOrder, warOverview } from '@nd/core';
import { DIVISION_KINDS, NATIONS, PROVINCES, SERVICE_IDS, SKILL_IDS, SUPPORT_IDS } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

const division = z.string().regex(/^d\d+$/);
const nation = z.enum(NATIONS.map((n) => n.id) as [string, ...string[]]);
const province = z.enum(PROVINCES.map((p) => p.id) as [string, ...string[]]);
const orderSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('assumir'), division }),
  z.object({ action: z.literal('liberar'), division }),
  z.object({ action: z.literal('recuar'), division }),
  z.object({ action: z.literal('marchar'), division, to: province }),
  z.object({
    action: z.literal('formar'),
    kind: z.enum(DIVISION_KINDS),
    supports: z.array(z.enum(SUPPORT_IDS)).max(2).default([]),
  }),
  z.object({ action: z.literal('fortificar'), province }),
  z.object({ action: z.literal('guerra'), nation }),
  z.object({ action: z.literal('tregua'), nation }),
]);

/** Conflito (doc 33). O desafio de rota usa o motor de atividades (`/activities/militar.rota/sessions`). */
export async function warRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  const admin = (req: { user?: { roles: string[] } | null }) => !!req.user?.roles.includes('admin');

  app.get('/war', citizen, async (req) => warOverview(ctx.db, req.user!.id, admin(req), ctx.tz));
  app.post('/war/orders', citizen, async (req) =>
    warOrder(ctx.db, req.user!.id, admin(req), orderSchema.parse(req.body)),
  );
  app.post('/war/services', citizen, async (req) => {
    const { service } = z.object({ service: z.enum(SERVICE_IDS) }).parse(req.body);
    return startService(ctx.db, req.user!.id, service, ctx.tz);
  });
  app.post('/war/skills', citizen, async (req) => {
    const { skill } = z.object({ skill: z.enum(SKILL_IDS) }).parse(req.body);
    return learnSkill(ctx.db, req.user!.id, skill);
  });
  app.post('/war/services/finish', citizen, async (req) => finishService(ctx.db, req.user!.id, ctx.tz));
}
