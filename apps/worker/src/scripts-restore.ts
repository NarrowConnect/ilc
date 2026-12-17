/**
 * Descriptografa um backup baixado do R2:
 *   pnpm --filter @nd/worker exec tsx src/scripts-restore.ts arquivo.dump.enc saida.dump
 * Depois: pg_restore --clean --no-owner -d "$DATABASE_URL" saida.dump
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { decrypt } from './crypto.js';

const [input, output] = process.argv.slice(2);
const pass = process.env.BACKUP_PASSPHRASE;
if (!input || !output || !pass) {
  console.error('Uso: BACKUP_PASSPHRASE=... tsx src/scripts-restore.ts <entrada.enc> <saida.dump>');
  process.exit(1);
}
writeFileSync(output, decrypt(readFileSync(input), pass));
console.log(`ok: ${output}`);
