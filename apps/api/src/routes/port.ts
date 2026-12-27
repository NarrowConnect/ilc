import {
  airportOverview,
  buyImport,
  loadShip,
  makeFurniture,
  ornamentsOverview,
  placeImport,
  portOverview,
  sendFlight,
  setTrain,
} from '@nd/core';
import { FURNITURE_IDS, IMPORT_IDS, ORNAMENT_IDS, TRAIN_KEEP_OPTIONS } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/** Porto, trem, enfeites de fora e aeroporto (doc 53, etapas 6 e 7). O preço é sempre o do servidor. */
export async function portRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  const limited = { ...citizen, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } };
  const itemOf = (req: { params: unknown }) => z.object({ item: z.enum(IMPORT_IDS) }).parse(req.params).item;

  app.get('/port', citizen, async (req) => portOverview(ctx.db, req.user!.id, { tz: ctx.tz }));

  app.post('/port/ships/:id/load', limited, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const body = z
      .object({ companyId: z.uuid(), qty: z.number().int().min(1).max(1_000_000), key: z.uuid() })
      .parse(req.body);
    return loadShip(ctx.db, req.user!.id, id, body, { tz: ctx.tz });
  });

  app.get('/airport', citizen, async (req) => airportOverview(ctx.db, req.user!.id, { tz: ctx.tz }));

  app.post('/airport/flights/:id/send', limited, async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const body = z.object({ companyId: z.uuid(), key: z.uuid() }).parse(req.body);
    return sendFlight(ctx.db, req.user!.id, id, body, { tz: ctx.tz });
  });

  app.post('/port/train', limited, async (req) => {
    const body = z
      .object({
        companyId: z.uuid(),
        hours: z.array(z.number().int().min(0).max(23)).max(6),
        keepQty: z.union(TRAIN_KEEP_OPTIONS.map((n) => z.literal(n))),
      })
      .parse(req.body);
    return setTrain(ctx.db, req.user!.id, body);
  });

  app.post('/port/imports/:item/buy', limited, async (req) => buyImport(ctx.db, req.user!.id, itemOf(req)));

  app.post('/port/imports/:item/place', limited, async (req) => {
    const { plotId } = z.object({ plotId: z.uuid().nullable() }).parse(req.body);
    return placeImport(ctx.db, req.user!.id, itemOf(req), plotId);
  });

  /** Enfeites do terreno: os de fora e os feitos com móveis (doc 53, etapa 8). Não dependem do porto. */
  app.get('/ornaments', citizen, async (req) => ornamentsOverview(ctx.db, req.user!.id));

  app.post('/ornaments/:item/make', limited, async (req) => {
    const { item } = z.object({ item: z.enum(FURNITURE_IDS) }).parse(req.params);
    const { companyId } = z.object({ companyId: z.uuid() }).parse(req.body);
    return makeFurniture(ctx.db, req.user!.id, item, companyId);
  });

  app.post('/ornaments/:item/place', limited, async (req) => {
    const { item } = z.object({ item: z.enum(ORNAMENT_IDS) }).parse(req.params);
    const { plotId } = z.object({ plotId: z.uuid().nullable() }).parse(req.body);
    return placeImport(ctx.db, req.user!.id, item, plotId);
  });
}
