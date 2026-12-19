import { econEvents, type Db } from '@nd/db';
import { and, gt, lte } from 'drizzle-orm';
import type { ProductId } from '@nd/shared';
import type { Tx } from './ledger.js';

/** Soma dos efeitos (bps) dos eventos econômicos ativos agora, por produto. */
export async function activeEventEffects(
  db: Db | Tx,
  now: Date = new Date(),
): Promise<Partial<Record<ProductId, number>>> {
  const rows = await db
    .select({ product: econEvents.product, effectBps: econEvents.effectBps })
    .from(econEvents)
    .where(and(lte(econEvents.startsAt, now), gt(econEvents.endsAt, now)));
  const out: Partial<Record<ProductId, number>> = {};
  for (const r of rows) out[r.product] = (out[r.product] ?? 0) + r.effectBps;
  return out;
}
