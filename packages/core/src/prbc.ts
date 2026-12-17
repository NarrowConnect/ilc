import { accounts, users, type Db } from '@nd/db';
import { and, eq, gt, isNotNull, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import { systemAccountId, transfer } from './ledger.js';
import { getNumber } from './settings.js';

export interface PayoutReport {
  date: string;
  paid: number;
  alreadyPaid: number;
  failed: number;
  stoppedReason?: string;
}

/**
 * PRBC — renda garantida diária (Tesouro → cidadão), paga mesmo a quem está desconectado.
 * Chave `prbc:g:{user}:{data}`: rodar de novo no mesmo dia não paga em dobro.
 * Cada cidadão tem a própria transação; se o Tesouro acabar, para e informa.
 */
export async function payGuaranteedIncome(db: Db, date: string, batchSize = 500): Promise<PayoutReport> {
  const amount = await getNumber(db, 'prbc.guaranteed_daily');
  const report: PayoutReport = { date, paid: 0, alreadyPaid: 0, failed: 0 };
  if (amount <= 0) return report;
  const treasury = await systemAccountId(db, 'treasury');

  let cursor = '00000000-0000-0000-0000-000000000000';
  for (;;) {
    const batch = await db
      .select({ userId: users.id, accountId: accounts.id })
      .from(users)
      .innerJoin(accounts, and(eq(accounts.ownerUserId, users.id), eq(accounts.kind, 'citizen')))
      .where(and(eq(users.status, 'active'), isNotNull(users.onboardedAt), gt(users.id, cursor)))
      .orderBy(users.id)
      .limit(batchSize);
    if (batch.length === 0) break;

    for (const c of batch) {
      try {
        const r = await db.transaction((tx) =>
          transfer(tx, {
            from: treasury,
            to: c.accountId,
            amountCents: amount,
            reason: 'prbc_guaranteed',
            description: 'Renda garantida (PRBC)',
            idempotencyKey: `prbc:g:${c.userId}:${date}`,
            refType: 'prbc',
            refId: date,
          }),
        );
        if (r.created) report.paid++;
        else report.alreadyPaid++;
      } catch (e) {
        report.failed++;
        if (e instanceof DomainError && e.code === 'INSUFFICIENT_FUNDS') {
          report.stoppedReason = 'Tesouro sem saldo para a renda garantida';
          return report;
        }
      }
    }
    cursor = batch[batch.length - 1]!.userId;
  }
  return report;
}

/** Total de cidadãos ativos (para painéis). */
export async function activeCitizens(db: Db): Promise<number> {
  const r = await db.execute<{ n: string }>(
    sql`select count(*) as n from users where status = 'active' and onboarded_at is not null`,
  );
  return Number(r.rows[0]?.n ?? 0);
}
