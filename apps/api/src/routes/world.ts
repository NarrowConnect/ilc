import { listWorld, loadStarterWorld, placeObject, removeObject, updateObject } from '@nd/core';
import { WORLD_KIND_IDS, WORLD_SIZE } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

const coord = z
  .number()
  .int()
  .min(0)
  .max(WORLD_SIZE - 1);
const rot = z.number().int().min(0).max(3);
const label = z.string().trim().max(60).nullable();

/** Mundo piloto: todos os cidadãos veem; só admins modelam. */
export async function worldRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  app.get('/world', { preHandler: ctx.guards.citizen }, async () => ({
    size: WORLD_SIZE,
    objects: await listWorld(ctx.db),
  }));

  const admin = { preHandler: ctx.guards.admin };

  app.post('/admin/world/objects', admin, async (req) => {
    const body = z
      .object({
        kind: z.enum(WORLD_KIND_IDS),
        x: coord,
        y: coord,
        rot: rot.default(0),
        label: label.optional(),
      })
      .parse(req.body);
    return placeObject(ctx.db, req.user!.id, body);
  });

  app.patch('/admin/world/objects/:id', admin, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const body = z
      .object({ x: coord.optional(), y: coord.optional(), rot: rot.optional(), label: label.optional() })
      .parse(req.body);
    return updateObject(ctx.db, req.user!.id, id, body);
  });

  app.delete('/admin/world/objects/:id', admin, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    await removeObject(ctx.db, req.user!.id, id);
    return { ok: true };
  });

  app.post('/admin/world/template', admin, async (req) => {
    const { replace } = z.object({ replace: z.boolean().default(false) }).parse(req.body ?? {});
    return { added: await loadStarterWorld(ctx.db, req.user!.id, { replace }) };
  });
}
