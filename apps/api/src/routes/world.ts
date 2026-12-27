import {
  claimLot,
  growthState,
  growWorld,
  listWorld,
  loadStarterWorld,
  lotStats,
  mapCompanies,
  mapPlots,
  moveLot,
  myPlots,
  placeObject,
  previewGrowth,
  removeObject,
  updateObject,
  mapTechs,
  mapPort,
  mapTown,
  planeFeed,
} from '@nd/core';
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
  app.get('/world', { preHandler: ctx.guards.citizen }, async (req) => {
    const me = req.user!;
    const stats = await lotStats(ctx.db);
    const growth = await growthState(ctx.db);
    const isAdmin = me.roles.includes('admin');
    return {
      size: WORLD_SIZE,
      objects: await listWorld(ctx.db),
      // Terrenos já no mapa (nome do dono só com permissão dele) e os do próprio cidadão.
      plots: await mapPlots(ctx.db, me.id),
      // Empresas no mapa (dados públicos: nome, atividade, nível, se está produzindo).
      companies: await mapCompanies(ctx.db, me.id),
      myPlots: await myPlots(ctx.db, me.id),
      freeLots: stats.freeLots,
      // Quantos terrenos esperam lote: só a administração vê.
      waitingPlots: isAdmin ? stats.waitingPlots : null,
      // Obras do bairro (doc 53): prédio pronto ou canteiro, e as tampas da rede de esgoto.
      town: await mapTown(ctx.db, ctx.tz),
      port: await mapPort(ctx.db),
      // Pesquisas que mudam o bairro e as faixas dos aviões (doc 53, etapa 4).
      techs: await mapTechs(ctx.db),
      planes: await planeFeed(ctx.db),
      grownAt: growth.grownAt,
      canGrow: isAdmin && growth.canGrow,
    };
  });

  /** O cidadão escolhe um lote livre para o terreno reservado (sem objectId: o sistema escolhe). */
  app.post('/world/plots/claim', { preHandler: ctx.guards.citizen }, async (req) => {
    const { objectId } = z.object({ objectId: z.uuid().nullable().default(null) }).parse(req.body ?? {});
    return claimLot(ctx.db, req.user!.id, objectId);
  });

  /** O dono muda o terreno ou a empresa para um lote livre: uma vez grátis. */
  app.post('/world/plots/move', { preHandler: ctx.guards.citizen }, async (req) => {
    const { cnp, objectId } = z.object({ cnp: z.string().max(20), objectId: z.uuid() }).parse(req.body);
    return moveLot(ctx.db, req.user!.id, cnp, objectId);
  });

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

  /** Conferência da troca do mapa: diz o que fica, o que muda de lugar e o que entra. */
  app.get('/admin/world/growth', admin, async () => previewGrowth(ctx.db));
  app.post('/admin/world/growth', admin, async (req) => growWorld(ctx.db, req.user!.id));

  app.post('/admin/world/template', admin, async (req) => {
    const { replace } = z.object({ replace: z.boolean().default(false) }).parse(req.body ?? {});
    return { added: await loadStarterWorld(ctx.db, req.user!.id, { replace }) };
  });
}
