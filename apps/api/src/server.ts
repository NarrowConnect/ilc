import { createDb, getStatus, runMigrations, seedDefaults } from '@nd/db';
import { apiEnv, EnvError, loadEnv } from '@nd/shared';
import { sql } from 'drizzle-orm';
import { buildApp } from './app.js';

const VERSION = process.env.APP_VERSION ?? '2.0.0-dev';

try {
  const env = loadEnv(apiEnv);
  if (process.env.MIGRATE_ON_START !== 'false') {
    await runMigrations(env.DATABASE_URL);
  }
  const { db, pool } = createDb(env.DATABASE_URL);
  await seedDefaults(db);

  const app = await buildApp({
    logger: true,
    version: VERSION,
    checkDb: async () => {
      await db.execute(sql`select 1`);
      return true;
    },
    workerHeartbeat: async () => (await getStatus(db, 'worker.heartbeat'))?.updatedAt ?? null,
    security: { corsOrigins: env.CORS_ORIGINS, rateLimitPerMinute: env.RATE_LIMIT_PER_MINUTE },
  });

  const close = async () => {
    await app.close();
    await pool.end();
    process.exit(0);
  };
  process.on('SIGTERM', close);
  process.on('SIGINT', close);

  await app.listen({ port: env.PORT, host: env.HOST });
} catch (err) {
  if (err instanceof EnvError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}
