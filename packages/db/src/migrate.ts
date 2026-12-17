import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { fileURLToPath } from 'node:url';
import { createDb } from './client.js';

/** Chave do advisory lock: API e worker podem subir juntos; só um aplica as migrations por vez. */
const MIGRATION_LOCK = 727_001;

export async function runMigrations(databaseUrl: string) {
  // Pool de 1 conexão: o lock e as migrations ficam na mesma sessão.
  const { db, pool } = createDb(databaseUrl, { max: 1 });
  try {
    await pool.query('select pg_advisory_lock($1)', [MIGRATION_LOCK]);
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    await pool.query('select pg_advisory_unlock($1)', [MIGRATION_LOCK]);
  } finally {
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL não definida');
  await runMigrations(url);
  console.log('Migrations aplicadas.');
}
