import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { spawn } from 'node:child_process';
import { encrypt } from './crypto.js';

export interface BackupConfig {
  databaseUrl: string;
  passphrase: string;
  r2: { R2_ACCOUNT_ID: string; R2_ACCESS_KEY: string; R2_SECRET: string; R2_BUCKET: string };
}

/** Executa pg_dump em formato custom e devolve o conteúdo. */
export function pgDump(databaseUrl: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const p = spawn('pg_dump', ['--format=custom', '--no-owner', '--no-privileges', databaseUrl], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    p.stdout.on('data', (b: Buffer) => out.push(b));
    p.stderr.on('data', (b: Buffer) => err.push(b));
    p.on('error', reject);
    p.on('close', (code) =>
      code === 0
        ? resolve(Buffer.concat(out))
        : reject(new Error(`pg_dump saiu com ${code}: ${Buffer.concat(err).toString()}`)),
    );
  });
}

/** Dump → criptografia → R2 em backups/AAAA/MM/nd-<timestamp>.dump.enc. Restauração: docs/04_FASE0_SETUP.md. */
export async function runBackup(
  cfg: BackupConfig,
  now = new Date(),
): Promise<{ key: string; bytes: number }> {
  const dump = await pgDump(cfg.databaseUrl);
  const blob = encrypt(dump, cfg.passphrase);
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const key = `backups/${stamp.slice(0, 4)}/${stamp.slice(5, 7)}/nd-${stamp}.dump.enc`;
  const s3 = new S3Client({
    region: 'auto',
    endpoint: `https://${cfg.r2.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: cfg.r2.R2_ACCESS_KEY, secretAccessKey: cfg.r2.R2_SECRET },
  });
  await s3.send(
    new PutObjectCommand({
      Bucket: cfg.r2.R2_BUCKET,
      Key: key,
      Body: blob,
      ContentType: 'application/octet-stream',
    }),
  );
  return { key, bytes: blob.byteLength };
}
