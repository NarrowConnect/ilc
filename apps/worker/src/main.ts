import { createDb, setStatus } from '@nd/db';
import { EnvError, loadEnv, optionalEnv, r2Env, workerEnv } from '@nd/shared';
import { PgBoss } from 'pg-boss';
import { runBackup } from './backup.js';

export const QUEUES = { heartbeat: 'system.heartbeat', backup: 'system.backup' } as const;

try {
  const env = loadEnv(workerEnv);
  const r2 = optionalEnv(r2Env);
  if (env.BACKUP_ENABLED && !r2) throw new EnvError('BACKUP_ENABLED=true exige as variáveis R2_*');

  const { db, pool } = createDb(env.DATABASE_URL, { max: 2 });
  const boss = new PgBoss({ connectionString: env.DATABASE_URL, schema: 'pgboss' });
  boss.on('error', (e) => console.error('[pg-boss]', e));
  await boss.start();

  await boss.createQueue(QUEUES.heartbeat);
  await boss.schedule(QUEUES.heartbeat, '* * * * *', null, { tz: env.TZ_GAME });
  await boss.work(QUEUES.heartbeat, async () => {
    await setStatus(db, 'worker.heartbeat', { at: new Date().toISOString(), backup: env.BACKUP_ENABLED });
  });
  await setStatus(db, 'worker.heartbeat', { at: new Date().toISOString(), backup: env.BACKUP_ENABLED });

  if (env.BACKUP_ENABLED && r2 && env.BACKUP_PASSPHRASE) {
    const passphrase = env.BACKUP_PASSPHRASE;
    await boss.createQueue(QUEUES.backup, { retryLimit: 3, retryDelay: 600 });
    await boss.schedule(QUEUES.backup, env.BACKUP_CRON, null, { tz: env.TZ_GAME });
    await boss.work(QUEUES.backup, async () => {
      const out = await runBackup({ databaseUrl: env.DATABASE_URL, passphrase, r2 });
      await setStatus(db, 'worker.last_backup', { ...out, at: new Date().toISOString() });
      console.log(`[backup] ${out.key} (${out.bytes} bytes)`);
    });
    console.log(`[worker] backup agendado: "${env.BACKUP_CRON}" (${env.TZ_GAME})`);
  } else {
    console.log('[worker] backup desligado (BACKUP_ENABLED=false)');
  }

  console.log('[worker] pronto');
  const stop = async () => {
    await boss.stop({ graceful: true });
    await pool.end();
    process.exit(0);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
} catch (err) {
  if (err instanceof EnvError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}
