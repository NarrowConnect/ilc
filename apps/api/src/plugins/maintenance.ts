import { getMaintenance, setMaintenance, type Maintenance } from '@nd/core';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import { ApiError } from '../errors.js';
import type { AuthGuards } from './auth.js';

/** Por quanto tempo a resposta do banco vale, para não consultar a cada pedido. */
const FRESH_MS = 2000;
/** Continuam abertas: entrar na conta (o admin precisa), a configuração pública e a própria consulta. */
const OPEN = /^\/api\/v1\/(auth\/|config$|maintenance$)/;

/** Modo de manutenção (doc 51): só a administração usa o jogo; os demais recebem 503 `MAINTENANCE`. */
export function maintenance(ctx: DomainContext & { guards: AuthGuards }) {
  let known: { value: Maintenance; until: number } | null = null;
  const read = async () => {
    if (!known || Date.now() > known.until)
      known = { value: await getMaintenance(ctx.db), until: Date.now() + FRESH_MS };
    return known.value;
  };

  /** Token vencido responde 401 como sempre: o app renova e volta, e assim o admin não fica de fora. */
  const gate = async (req: FastifyRequest) => {
    if (OPEN.test(req.routeOptions.url ?? '')) return;
    const m = await read();
    if (!m.on) return;
    if (req.headers.authorization && (await ctx.guards.identify(req)).roles.includes('admin')) return;
    throw new ApiError(503, 'MAINTENANCE', 'O jogo está em manutenção. Volte daqui a pouco.', {
      message: m.message,
    });
  };

  const routes = async (app: FastifyInstance) => {
    app.get('/maintenance', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
      return read();
    });
    app.put('/admin/maintenance', { preHandler: ctx.guards.admin }, async (req) => {
      const body = z.object({ on: z.boolean(), message: z.string().trim().max(140) }).parse(req.body);
      const value = await setMaintenance(ctx.db, req.user!.id, body, req.ip);
      known = { value, until: Date.now() + FRESH_MS };
      return value;
    });
  };
  return { gate, routes };
}
