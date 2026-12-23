import {
  callEvent,
  cancelEvent,
  createEvent,
  eventPeople,
  eventsOverview,
  setEventEnrollment,
  updateEvent,
} from '@nd/core';
import { eventCallSchema, eventInputSchema } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/** Eventos da Democracia (doc 37). Inscrever-se é do cidadão; criar e convocar é da administração. */
export async function eventRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  const admin = { preHandler: ctx.guards.admin };
  const id = (req: { params: unknown }) => z.object({ id: z.uuid() }).parse(req.params).id;

  app.get('/events', citizen, async (req) => {
    const isAdmin = req.user!.roles.includes('admin');
    return {
      ...(await eventsOverview(ctx.db, req.user!.id, isAdmin)),
      ...(isAdmin ? { group: !!ctx.messenger.group } : {}),
    };
  });
  app.put('/events/:id/enrollment', citizen, async (req) =>
    setEventEnrollment(ctx.db, req.user!.id, id(req), z.object({ going: z.boolean() }).parse(req.body).going),
  );

  app.post('/admin/events', admin, async (req) =>
    createEvent(ctx.db, req.user!.id, eventInputSchema.parse(req.body)),
  );
  app.put('/admin/events/:id', admin, async (req) =>
    updateEvent(ctx.db, req.user!.id, id(req), eventInputSchema.parse(req.body)),
  );
  app.post('/admin/events/:id/cancel', admin, async (req) =>
    cancelEvent(
      ctx.db,
      req.user!.id,
      id(req),
      z.object({ reason: z.string().trim().min(3).max(300) }).parse(req.body).reason,
    ),
  );
  app.get('/admin/events/:id/people', admin, async (req) => eventPeople(ctx.db, id(req)));
  app.post('/admin/events/:id/call', admin, async (req) => {
    const group = ctx.messenger.group ?? null;
    return callEvent(
      ctx.db,
      req.user!.id,
      id(req),
      eventCallSchema.parse(req.body),
      group &&
        ((text) =>
          group(text).catch((e: unknown) => {
            req.log.warn({ err: e }, 'convocação no grupo falhou');
            throw e;
          })),
    );
  });
}
