import {
  callSpyGroup,
  createSpyTicket,
  decideSpyAbuse,
  mySpyLook,
  openSpyRooms,
  roomsOnline,
  saveSpyLook,
  spyAbuseQueue,
  spyPanel,
  spyPrizeRules,
} from '@nd/core';
import { spyCallSchema, spyDecisionSchema, spyLookSchema } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/** Jogo dos espiões (doc 39). A partida corre no serviço de salas; aqui fica o que é de antes e de depois dela. */
export async function spyRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  const admin = { preHandler: ctx.guards.admin };
  app.get('/spy', citizen, async (req) => {
    const [online, prize, rooms] = await Promise.all([
      roomsOnline(ctx.db),
      spyPrizeRules(ctx.db, req.user!.id, ctx.tz),
      openSpyRooms(ctx.db),
    ]);
    return { online, prize, rooms };
  });
  app.post(
    '/spy/ticket',
    { ...citizen, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (req) => createSpyTicket(ctx.db, { userId: req.user!.id }),
  );
  app.get('/spy/look', citizen, async (req) => mySpyLook(ctx.db, req.user!.id));
  app.put('/spy/look', citizen, async (req) =>
    saveSpyLook(ctx.db, req.user!.id, spyLookSchema.parse(req.body)),
  );

  app.get('/admin/spy', admin, async () => spyPanel(ctx.db));
  app.get('/admin/spy/reports', admin, async () => ({ items: await spyAbuseQueue(ctx.db) }));
  app.post('/admin/spy/reports/:id/decide', admin, async (req) =>
    decideSpyAbuse(
      ctx.db,
      req.user!.id,
      z.object({ id: z.uuid() }).parse(req.params).id,
      spyDecisionSchema.parse(req.body),
    ),
  );
  app.post('/admin/spy/call', admin, async (req) => {
    const group = ctx.messenger.group ?? null;
    return callSpyGroup(
      ctx.db,
      req.user!.id,
      spyCallSchema.parse(req.body).text,
      group &&
        ((text) =>
          group(text).catch((e: unknown) => {
            req.log.warn({ err: e }, 'convocação no grupo falhou');
            throw e;
          })),
    );
  });
}
