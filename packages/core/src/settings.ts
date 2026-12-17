import { settings, type Db } from '@nd/db';
import { DEFAULT_SETTINGS } from '@nd/shared';
import { inArray } from 'drizzle-orm';
import type { Tx } from './ledger.js';

type Conn = Db | Tx;

const defaults = new Map(DEFAULT_SETTINGS.map((d) => [d.key, d.value]));

/** Lê parâmetros do banco; se ainda não existirem, usa o catálogo padrão. */
export async function getSettings<K extends string>(
  db: Conn,
  keys: readonly K[],
): Promise<Record<K, unknown>> {
  const rows = await db
    .select()
    .from(settings)
    .where(inArray(settings.key, [...keys]));
  const found = new Map(rows.map((r) => [r.key, r.value]));
  const out = {} as Record<K, unknown>;
  for (const k of keys) {
    if (found.has(k)) out[k] = found.get(k);
    else if (defaults.has(k)) out[k] = defaults.get(k);
    else throw new Error(`Parâmetro desconhecido: ${k}`);
  }
  return out;
}

export async function getNumber(db: Conn, key: string): Promise<number> {
  const v = (await getSettings(db, [key]))[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`Parâmetro ${key} não é numérico`);
  return v;
}
