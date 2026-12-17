import type { FastifyInstance } from 'fastify';

export interface HealthDeps {
  checkDb: () => Promise<boolean>;
  /** Data do último batimento do worker (null se nunca rodou). */
  workerHeartbeat?: () => Promise<Date | null>;
  version: string;
}

/** O worker bate a cada minuto; acima de 3 min sem batida, é considerado parado. */
export const WORKER_STALE_MS = 3 * 60_000;

export async function healthRoutes(app: FastifyInstance, deps: HealthDeps) {
  app.get('/health', async (_req, reply) => {
    let db: boolean;
    try {
      db = await deps.checkDb();
    } catch {
      db = false;
    }
    let worker: 'ok' | 'parado' | 'desconhecido' = 'desconhecido';
    let workerSeenAt: string | null = null;
    if (db && deps.workerHeartbeat) {
      try {
        const at = await deps.workerHeartbeat();
        workerSeenAt = at?.toISOString() ?? null;
        worker = at && Date.now() - at.getTime() < WORKER_STALE_MS ? 'ok' : 'parado';
      } catch {
        worker = 'desconhecido';
      }
    }
    // O código HTTP depende só da API e do banco (é o healthcheck do container).
    return reply.status(db ? 200 : 503).send({
      status: db ? 'ok' : 'degraded',
      db,
      worker,
      workerSeenAt,
      version: deps.version,
      time: new Date().toISOString(),
    });
  });
}
