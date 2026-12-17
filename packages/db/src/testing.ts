import pg from 'pg';
import { runMigrations } from './migrate.js';

/**
 * Cria (do zero) um banco de teste exclusivo, derivado de TEST_DATABASE_URL, e aplica as migrations.
 * Cada pacote usa um sufixo próprio porque o pnpm roda os testes dos pacotes em paralelo.
 */
export async function prepareTestDatabase(baseUrl: string, suffix: string): Promise<string> {
  const base = new URL(baseUrl);
  const name = `${base.pathname.slice(1)}_${suffix}`.replace(/[^a-z0-9_]/gi, '_');
  const admin = new pg.Client({ connectionString: baseUrl });
  await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${name}"`);
  } finally {
    await admin.end();
  }
  const url = new URL(baseUrl);
  url.pathname = `/${name}`;
  await runMigrations(url.toString());
  return url.toString();
}
