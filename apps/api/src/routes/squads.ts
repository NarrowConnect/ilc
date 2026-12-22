import {
  claimSquadReward,
  createSquad,
  joinSquad,
  leaveSquad,
  removeMember,
  renameSquad,
  setSquadOpen,
  squadOverview,
} from '@nd/core';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

const name = z.string().max(60);

/** Esquadrões (doc 34, seção 10). */
export async function squadRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  // Criar e tentar códigos em série não serve a ninguém de boa-fé.
  const slow = { ...citizen, config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } };
  const id = (req: { params: unknown }) => z.object({ id: z.uuid() }).parse(req.params).id;

  app.get('/squads', citizen, async (req) =>
    squadOverview(ctx.db, req.user!.id, req.user!.roles.includes('admin'), ctx.tz),
  );
  app.post('/squads', slow, async (req) => {
    const b = z.object({ name, open: z.boolean() }).parse(req.body);
    return createSquad(ctx.db, req.user!.id, b.name, b.open);
  });
  app.post('/squads/join', slow, async (req) =>
    joinSquad(
      ctx.db,
      req.user!.id,
      z
        .union([z.object({ id: z.uuid() }), z.object({ code: z.string().trim().min(1).max(12) })])
        .parse(req.body),
    ),
  );
  app.post('/squads/leave', citizen, async (req) => leaveSquad(ctx.db, req.user!.id));
  app.post('/squads/open', citizen, async (req) =>
    setSquadOpen(ctx.db, req.user!.id, z.object({ open: z.boolean() }).parse(req.body).open),
  );
  app.delete('/squads/members/:id', citizen, async (req) => removeMember(ctx.db, req.user!.id, id(req)));
  app.post('/squads/claim', citizen, async (req) => claimSquadReward(ctx.db, req.user!.id, ctx.tz));
  app.put('/admin/squads/:id/name', { preHandler: ctx.guards.admin }, async (req) =>
    renameSquad(ctx.db, req.user!.id, id(req), z.object({ name }).parse(req.body).name),
  );
}
