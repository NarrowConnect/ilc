import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance } from 'fastify';
import { DomainError } from '@nd/core';
import { ZodError } from 'zod';
import { ApiError } from '../errors.js';

export interface SecurityOptions {
  corsOrigins: string[];
  rateLimitPerMinute: number;
}

/**
 * Corrige as falhas do app antigo: CORS só para origens listadas, rate limit e cabeçalhos de segurança.
 * O app Android (Capacitor) usa a origem https://localhost; incluir em CORS_ORIGINS quando o APK existir.
 */
export async function registerSecurity(app: FastifyInstance, opts: SecurityOptions) {
  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin || opts.corsOrigins.includes(origin)) return cb(null, true);
      cb(new ApiError(403, 'CORS_ORIGIN_DENIED', 'Origem não permitida'), false);
    },
    credentials: true,
  });
  await app.register(rateLimit, {
    max: opts.rateLimitPerMinute,
    timeWindow: '1 minute',
    errorResponseBuilder: (_req, ctx) => ({
      statusCode: 429,
      code: 'RATE_LIMITED',
      message: `Muitas requisições. Tente de novo em ${Math.ceil(ctx.ttl / 1000)} s.`,
    }),
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ApiError) {
      return reply.status(err.status).send({ code: err.code, message: err.message, details: err.details });
    }
    if (err instanceof DomainError) {
      return reply.status(err.status).send({ code: err.code, message: err.message, details: err.details });
    }
    if (err instanceof ZodError) {
      return reply
        .status(400)
        .send({ code: 'VALIDATION_ERROR', message: 'Dados inválidos', details: err.issues });
    }
    const e = err as { statusCode?: number; code?: string; message?: string };
    if (e.statusCode === 429) return reply.status(429).send({ code: 'RATE_LIMITED', message: e.message });
    if (e.statusCode && e.statusCode < 500) {
      return reply.status(e.statusCode).send({ code: e.code ?? 'BAD_REQUEST', message: e.message });
    }
    req.log.error(err);
    return reply.status(500).send({ code: 'INTERNAL_ERROR', message: 'Erro interno' });
  });

  app.setNotFoundHandler((_req, reply) =>
    reply.status(404).send({ code: 'NOT_FOUND', message: 'Rota não encontrada' }),
  );
}
