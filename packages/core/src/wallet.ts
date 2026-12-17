import { accounts, ledgerEntries, plots, worldObjects, type Db } from '@nd/db';
import { and, desc, eq, lt, or, sql } from 'drizzle-orm';
import { balanceOf, citizenAccountId } from './ledger.js';
import { gameDate, weekStart } from './time.js';

export interface StatementItem {
  id: number;
  direction: 'in' | 'out';
  amountCents: number;
  reason: string;
  description: string;
  counterparty: string;
  createdAt: string;
}

/** Extrato paginado por cursor (id decrescente). */
export async function statement(
  db: Db,
  accountId: string,
  opts: { cursor?: number; limit?: number } = {},
): Promise<{ items: StatementItem[]; nextCursor: number | null }> {
  const limit = Math.min(Math.max(opts.limit ?? 30, 1), 100);
  const mine = or(eq(ledgerEntries.debitAccountId, accountId), eq(ledgerEntries.creditAccountId, accountId));
  const rows = await db
    .select({
      id: ledgerEntries.id,
      debit: ledgerEntries.debitAccountId,
      amount: ledgerEntries.amountCents,
      reason: ledgerEntries.reason,
      description: ledgerEntries.description,
      createdAt: ledgerEntries.createdAt,
      counterparty: sql<string>`(select name from ${accounts} a where a.id = case when ${ledgerEntries.debitAccountId} = ${accountId} then ${ledgerEntries.creditAccountId} else ${ledgerEntries.debitAccountId} end)`,
    })
    .from(ledgerEntries)
    .where(opts.cursor ? and(mine, lt(ledgerEntries.id, opts.cursor)) : mine)
    .orderBy(desc(ledgerEntries.id))
    .limit(limit + 1);
  const page = rows.slice(0, limit);
  return {
    items: page.map((r) => ({
      id: r.id,
      direction: r.debit === accountId ? 'out' : 'in',
      amountCents: r.amount,
      reason: r.reason,
      description: r.description,
      counterparty: r.counterparty,
      createdAt: r.createdAt.toISOString(),
    })),
    nextCursor: rows.length > limit ? page[page.length - 1]!.id : null,
  };
}

export interface WalletSummary {
  accountId: string;
  balanceCents: number;
  /** Renda cidadã e recompensas recebidas hoje. */
  todayIncomeCents: number;
  guaranteedTodayPaid: boolean;
  /** Dias da semana (seg–dom) em que a renda garantida caiu. Meta flexível: perder um dia não zera nada. */
  weekIncomeDays: number;
  weekIncomeCents: number;
  monthInCents: number;
  monthOutCents: number;
  /** Terrenos do CNP; x/y nulos enquanto o cidadão não escolheu o lote no Mundo. */
  plots: { cnp: string; status: string; x: number | null; y: number | null }[];
}

export async function walletSummary(
  db: Db,
  userId: string,
  tz: string,
  now = new Date(),
): Promise<WalletSummary | null> {
  const accountId = await citizenAccountId(db, userId);
  if (!accountId) return null;
  const today = gameDate(now, tz);
  const monday = weekStart(today);
  const r = await db.execute<{ today: string; week: string; days: string; gpaid: boolean | null }>(sql`
    select
      coalesce(sum(amount_cents) filter (where (created_at at time zone ${tz})::date = ${today}::date), 0) as today,
      coalesce(sum(amount_cents) filter (where (created_at at time zone ${tz})::date >= ${monday}::date), 0) as week,
      count(distinct ref_id) filter (where reason = 'prbc_guaranteed' and ref_id >= ${monday}) as days,
      bool_or(reason = 'prbc_guaranteed' and ref_id = ${today}) as gpaid
    from ledger_entries
    where credit_account_id = ${accountId}
      and reason in ('prbc_guaranteed', 'prbc_complementary', 'reward')
      and created_at >= (${monday}::date - interval '1 day')`);
  const month = `${today.slice(0, 7)}-01`;
  const m = await db.execute<{ inc: string; out: string }>(sql`
    select
      coalesce(sum(amount_cents) filter (where credit_account_id = ${accountId}), 0) as inc,
      coalesce(sum(amount_cents) filter (where debit_account_id = ${accountId}), 0) as out
    from ledger_entries
    where (credit_account_id = ${accountId} or debit_account_id = ${accountId})
      and (created_at at time zone ${tz})::date >= ${month}::date`);
  const owned = await db
    .select({ cnp: plots.cnp, status: plots.status, x: worldObjects.x, y: worldObjects.y })
    .from(plots)
    .leftJoin(worldObjects, eq(worldObjects.id, plots.worldObjectId))
    .where(eq(plots.ownerUserId, userId));
  return {
    accountId,
    balanceCents: await balanceOf(db, accountId),
    todayIncomeCents: Number(r.rows[0]?.today ?? 0),
    guaranteedTodayPaid: r.rows[0]?.gpaid === true,
    weekIncomeCents: Number(r.rows[0]?.week ?? 0),
    weekIncomeDays: Number(r.rows[0]?.days ?? 0),
    monthInCents: Number(m.rows[0]?.inc ?? 0),
    monthOutCents: Number(m.rows[0]?.out ?? 0),
    plots: owned,
  };
}
