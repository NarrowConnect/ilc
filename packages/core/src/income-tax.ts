import {
  accounts,
  incomeTaxStatements,
  ledgerEntries,
  rewardGrants,
  type Db,
  type RewardSource,
} from '@nd/db';
import { DEFAULT_IR_BRACKETS, progressiveTax, taxPeriodAt, taxPeriodOf, type TaxBracket } from '@nd/shared';
import { and, between, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import { balanceOf, citizenAccountId, systemAccountId, transfer } from './ledger.js';
import { taxClock } from './property-tax.js';
import { getSettings } from './settings.js';
import { gameDate } from './time.js';

/**
 * IR — Imposto sobre a Renda (doc 40, etapa 2). Progressivo, sobre a renda profissional de cada período
 * fiscal: salário da carreira, missões, contratos e atividades de pesquisa. Ficam de fora o saldo inicial, a renda garantida
 * (PRBC), os mini jogos, os quizzes e os prêmios. Sem saldo, cobra-se o que houver: a carteira nunca
 * fica negativa e não há penalidade.
 */
const TAXABLE: RewardSource[] = ['mission', 'contract', 'research'];
const CATCH_UP = 3;

/** Salários de carreira creditados no período. `refId` é o dia do jogo a que o salário se refere. */
const salariesIn = (start: string, end: string) =>
  and(eq(ledgerEntries.reason, 'career_salary'), between(ledgerEntries.refId, start, end));

const brackets = async (db: Db) =>
  ((await getSettings(db, ['tax.ir_brackets']))['tax.ir_brackets'] as TaxBracket[]) ?? DEFAULT_IR_BRACKETS;

/** Fecha os períodos encerrados: um demonstrativo por cidadão com renda profissional. */
export async function closeIncomeTaxPeriods(db: Db, opts: { tz: string; now?: Date }): Promise<number> {
  const clock = await taxClock(db);
  const last = taxPeriodOf(gameDate(opts.now ?? new Date(), opts.tz), clock.anchor, clock.days).index - 1;
  if (last < 0) return 0;
  const table = await brackets(db);
  let written = 0;
  for (let i = Math.max(0, last - CATCH_UP + 1); i <= last; i++) {
    const p = taxPeriodAt(i, clock.anchor, clock.days);
    const rows = (
      await db.execute<{ userId: string; income: string }>(sql`
        select t.user_id as "userId", sum(t.cents)::bigint as income from (
          select ${rewardGrants.userId} as user_id, ${rewardGrants.grantedCents} as cents from ${rewardGrants}
            where ${and(
              inArray(rewardGrants.source, TAXABLE),
              between(rewardGrants.day, p.start, p.end),
              gt(rewardGrants.grantedCents, 0),
            )}
          union all
          select ${accounts.ownerUserId}, ${ledgerEntries.amountCents} from ${ledgerEntries}
            join ${accounts} on ${accounts.id} = ${ledgerEntries.creditAccountId}
            where ${salariesIn(p.start, p.end)}
        ) t
        where not exists (select 1 from income_tax_statements s
          where s.user_id = t.user_id and s.period_start = ${p.start}::date)
        group by t.user_id`)
    ).rows;
    for (const r of rows) {
      const income = Number(r.income);
      const done = await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'ir:' + r.userId}))`);
        const [exists] = await tx
          .select({ id: incomeTaxStatements.id })
          .from(incomeTaxStatements)
          .where(and(eq(incomeTaxStatements.userId, r.userId), eq(incomeTaxStatements.periodStart, p.start)));
        if (exists) return false;
        const due = progressiveTax(income, table);
        const account = await citizenAccountId(tx, r.userId);
        const paid = account ? Math.min(due, await balanceOf(tx, account)) : 0;
        let entryId: number | null = null;
        if (account && paid > 0)
          entryId = (
            await transfer(tx, {
              from: account,
              to: await systemAccountId(tx, 'treasury'),
              amountCents: paid,
              reason: 'tax',
              description: `IR de ${p.start} a ${p.end}`,
              idempotencyKey: `ir:${r.userId}:${p.start}`,
              refType: 'user',
              refId: r.userId,
              meta: { tax: 'IR', baseCents: income, periodStart: p.start, periodEnd: p.end },
            })
          ).entryId;
        await tx.insert(incomeTaxStatements).values({
          userId: r.userId,
          periodStart: p.start,
          periodEnd: p.end,
          incomeCents: income,
          dueCents: due,
          paidCents: paid,
          ledgerEntryId: entryId,
        });
        return true;
      });
      if (done) written++;
    }
  }
  return written;
}

export interface IncomeTaxView {
  period: { start: string; end: string };
  incomeCents: number;
  dueCents: number;
  statements: { start: string; end: string; incomeCents: number; dueCents: number; paidCents: number }[];
}

/** Renda profissional do período em curso, o IR que ela gera e os últimos demonstrativos. */
export async function myIncomeTax(
  db: Db,
  userId: string,
  tz: string,
  now = new Date(),
): Promise<IncomeTaxView> {
  const clock = await taxClock(db);
  const p = taxPeriodOf(gameDate(now, tz), clock.anchor, clock.days);
  const [r] = await db
    .select({ n: sql<number>`coalesce(sum(${rewardGrants.grantedCents}), 0)::bigint` })
    .from(rewardGrants)
    .where(
      and(
        eq(rewardGrants.userId, userId),
        inArray(rewardGrants.source, TAXABLE),
        between(rewardGrants.day, p.start, p.end),
      ),
    );
  const account = await citizenAccountId(db, userId);
  const [pay] = account
    ? await db
        .select({ n: sql<number>`coalesce(sum(${ledgerEntries.amountCents}), 0)::bigint` })
        .from(ledgerEntries)
        .where(and(eq(ledgerEntries.creditAccountId, account), salariesIn(p.start, p.end)))
    : [];
  const income = Number(r?.n ?? 0) + Number(pay?.n ?? 0);
  const rows = await db
    .select()
    .from(incomeTaxStatements)
    .where(eq(incomeTaxStatements.userId, userId))
    .orderBy(desc(incomeTaxStatements.periodStart))
    .limit(12);
  return {
    period: { start: p.start, end: p.end },
    incomeCents: income,
    dueCents: progressiveTax(income, await brackets(db)),
    statements: rows.map((s) => ({
      start: s.periodStart,
      end: s.periodEnd,
      incomeCents: s.incomeCents,
      dueCents: s.dueCents,
      paidCents: s.paidCents,
    })),
  };
}
