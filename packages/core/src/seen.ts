import { activitySessions, type Db } from '@nd/db';
import { and, desc, eq } from 'drizzle-orm';
import type { Rng } from './activities.js';

/** Quantas partidas passadas contam para saber o que a pessoa já viu. */
const PAST = 60;
/** Parte do banco que fica de fora por ter saído há pouco: com o resto ainda há sorteio de verdade. */
const REST = 0.7;

/** Perguntas (ou pedidos) que a pessoa já viu nesta atividade, da mais recente para a mais antiga. */
export async function seenTexts(db: Pick<Db, 'select'>, userId: string, code: string): Promise<string[]> {
  const rows = await db
    .select({ state: activitySessions.publicState })
    .from(activitySessions)
    .where(and(eq(activitySessions.userId, userId), eq(activitySessions.activity, code)))
    .orderBy(desc(activitySessions.startedAt))
    .limit(PAST);
  const out = new Set<string>();
  for (const { state } of rows) {
    const s = state as { rounds?: { question?: string }[]; cases?: { title?: string }[] } | null;
    for (const r of s?.rounds ?? []) if (r.question) out.add(r.question);
    for (const c of s?.cases ?? []) if (c.title) out.add(c.title);
  }
  return [...out];
}

export function shuffle<T>(rng: Rng, list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Sorteia `n`, deixando de fora o que a pessoa viu há pouco, enquanto sobrar o bastante no banco. */
export function drawFresh<T>(
  rng: Rng,
  rows: readonly T[],
  n: number,
  textOf: (r: T) => string,
  seen: readonly string[],
): T[] {
  const has = new Set(rows.map(textOf));
  const out = Math.min(Math.floor(rows.length * REST), Math.max(0, rows.length - n));
  const rest = new Set(seen.filter((t) => has.has(t)).slice(0, out));
  return shuffle(
    rng,
    rows.filter((r) => !rest.has(textOf(r))),
  ).slice(0, n);
}
