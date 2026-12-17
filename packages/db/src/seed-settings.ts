import { DEFAULT_SETTINGS } from '@nd/shared';
import { sql } from 'drizzle-orm';
import type { Db } from './client.js';
import { featureFlags, settings } from './schema.js';

export const DEFAULT_FLAGS = [
  {
    key: 'require_phone_otp',
    enabled: false,
    description: 'Exigir telefone no cadastro (hoje opcional: decisão de 17/12/2026)',
  },
  { key: 'bots_enabled', enabled: false, description: 'Liga os assistentes/NPCs do worker (Fase 8)' },
] as const;

/** Insere os parâmetros padrão sem sobrescrever valores já editados pela Configuração. */
export async function seedDefaults(db: Db): Promise<{ settings: number; flags: number }> {
  const s = await db
    .insert(settings)
    .values(
      DEFAULT_SETTINGS.map((d) => ({
        key: d.key,
        value: d.value,
        description: d.description,
        status: d.status,
        ref: d.ref,
      })),
    )
    .onConflictDoNothing()
    .returning({ key: settings.key });
  const f = await db
    .insert(featureFlags)
    .values([...DEFAULT_FLAGS])
    .onConflictDoNothing()
    .returning({ key: featureFlags.key });
  await db.execute(sql`select 1`);
  return { settings: s.length, flags: f.length };
}
