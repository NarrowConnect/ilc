import { sql } from 'drizzle-orm';
import type { Db } from './client.js';
import { systemStatus } from './schema.js';

/** Aceita também a transação de quem precisa gravar junto com outra coisa. */
export async function setStatus(db: Pick<Db, 'insert'>, key: string, value: unknown) {
  await db
    .insert(systemStatus)
    .values({ key, value })
    .onConflictDoUpdate({ target: systemStatus.key, set: { value, updatedAt: sql`now()` } });
}

export async function getStatus(db: Db, key: string): Promise<{ value: unknown; updatedAt: Date } | null> {
  const rows = await db
    .select()
    .from(systemStatus)
    .where(sql`${systemStatus.key} = ${key}`);
  const r = rows[0];
  return r ? { value: r.value, updatedAt: r.updatedAt } : null;
}
