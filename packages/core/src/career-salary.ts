import { accounts, careerChanges, careerMembers, ledgerEntries, userDays, users, type Db } from '@nd/db';
import { careerById, ENDED_CAREERS, salariesSchema, salaryFor, type Salaries } from '@nd/shared';
import { and, asc, eq, exists, gt, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import { systemAccountId, transfer } from './ledger.js';
import type { PayoutReport } from './prbc.js';
import { getNumber, getSettings } from './settings.js';

/**
 * Salário das carreiras (doc 21): Tesouro → cidadão, uma vez por dia, pela patente atual, sem precisar
 * jogar. Quem tem mais de uma carreira recebe só o maior. Licença não recebe. Fica fora do teto diário
 * de recompensas e entra no IR. Quem servia numa carreira encerrada guarda o salário daquele dia até a
 * nova patente pagar mais (doc 57).
 */
export async function careerSalaries(db: Db): Promise<Salaries> {
  return salariesSchema.parse((await getSettings(db, ['careers.salaries']))['careers.salaries']);
}

/** O maior salário entre as carreiras ativas. Empate: a carreira mais antiga. */
export function bestSalary(table: Salaries, members: { career: string; rank: number }[]) {
  let best: { career: string; rank: number; amountCents: number } | null = null;
  for (const m of members) {
    const amountCents = salaryFor(table, m.career, m.rank);
    if (amountCents > (best?.amountCents ?? 0)) best = { career: m.career, rank: m.rank, amountCents };
  }
  return best;
}

type Kept = Pick<typeof careerChanges.$inferSelect, 'fromCareer' | 'rank' | 'keepCents' | 'toCareer'>;
/** O salário guardado de uma carreira encerrada. Depois da escolha, só vale com a nova carreira ativa. */
function keptSalary(rows: Kept[], active: string[]) {
  return rows
    .filter((r) => r.keepCents > 0 && (!r.toCareer || active.includes(r.toCareer)))
    .reduce<Kept | null>((a, r) => (a && a.keepCents >= r.keepCents ? a : r), null);
}

/** O que a pessoa recebe hoje e de qual carreira, para a tela de Carreiras. */
export async function mySalary(db: Db, userId: string) {
  const [table, idleDays, members, changes] = await Promise.all([
    careerSalaries(db),
    getNumber(db, 'careers.salary_idle_days'),
    db
      .select({ career: careerMembers.career, rank: careerMembers.rank })
      .from(careerMembers)
      .where(and(eq(careerMembers.userId, userId), eq(careerMembers.status, 'ativo')))
      .orderBy(asc(careerMembers.joinedAt)),
    db.select().from(careerChanges).where(eq(careerChanges.userId, userId)),
  ]);
  const best = bestSalary(table, members);
  const kept = keptSalary(
    changes,
    members.map((m) => m.career),
  );
  const keeps = kept && kept.keepCents > (best?.amountCents ?? 0) ? kept : null;
  return {
    table,
    idleDays,
    career: keeps ? keeps.toCareer : (best?.career ?? null),
    /** Salário garantido em vigor, em centavos (null: a patente atual já paga igual ou mais). */
    keptCents: keeps?.keepCents ?? null,
  };
}

/**
 * Paga o salário do dia a todos. Chave `salario:{user}:{data}`: rodar de novo não paga em dobro, mesmo
 * que a pessoa mude de patente ou de carreira no meio. Se o Tesouro acabar, para e informa.
 */
export async function payCareerSalaries(db: Db, date: string, batchSize = 500): Promise<PayoutReport> {
  const report: PayoutReport = { date, paid: 0, alreadyPaid: 0, failed: 0 };
  const table = await careerSalaries(db);
  const idleDays = await getNumber(db, 'careers.salary_idle_days');
  const treasury = await systemAccountId(db, 'treasury');
  const active = (col: typeof users.id) =>
    or(
      exists(
        db
          .select({ one: sql`1` })
          .from(careerMembers)
          .where(and(eq(careerMembers.userId, col), eq(careerMembers.status, 'ativo'))),
      ),
      exists(
        db
          .select({ one: sql`1` })
          .from(careerChanges)
          .where(
            and(
              eq(careerChanges.userId, col),
              isNull(careerChanges.toCareer),
              gt(careerChanges.keepCents, 0),
            ),
          ),
      ),
    );
  let cursor = '00000000-0000-0000-0000-000000000000';
  for (;;) {
    const batch = await db
      .select({ userId: users.id, accountId: accounts.id })
      .from(users)
      .innerJoin(accounts, and(eq(accounts.ownerUserId, users.id), eq(accounts.kind, 'citizen')))
      .where(
        and(
          eq(users.status, 'active'),
          isNotNull(users.onboardedAt),
          gt(users.id, cursor),
          active(users.id),
          // Conta parada não acumula: volta a receber no dia seguinte ao que a pessoa abrir o jogo.
          idleDays > 0
            ? exists(
                db
                  .select({ one: sql`1` })
                  .from(userDays)
                  .where(
                    and(
                      eq(userDays.userId, users.id),
                      sql`${userDays.day} >= ${date}::date - ${idleDays}::int`,
                    ),
                  ),
              )
            : undefined,
        ),
      )
      .orderBy(users.id)
      .limit(batchSize);
    if (!batch.length) return report;
    const ids = batch.map((b) => b.userId);
    const changes = await db.select().from(careerChanges).where(inArray(careerChanges.userId, ids));
    const members = await db
      .select({ userId: careerMembers.userId, career: careerMembers.career, rank: careerMembers.rank })
      .from(careerMembers)
      .where(and(inArray(careerMembers.userId, ids), eq(careerMembers.status, 'ativo')))
      .orderBy(asc(careerMembers.joinedAt));
    for (const c of batch) {
      const key = `salario:${c.userId}:${date}`;
      const mine = members.filter((m) => m.userId === c.userId);
      const best = bestSalary(table, mine);
      const kept = keptSalary(
        changes.filter((r) => r.userId === c.userId),
        mine.map((m) => m.career),
      );
      const pay =
        kept && kept.keepCents > (best?.amountCents ?? 0)
          ? {
              career: kept.fromCareer,
              rank: kept.rank,
              amountCents: kept.keepCents,
              text: `Salário mantido de ${ENDED_CAREERS.find((x) => x.id === kept.fromCareer)!.ranks[kept.rank]}`,
            }
          : best && { ...best, text: `Salário de ${careerById(best.career)!.ranks[best.rank]}` };
      if (!pay) continue;
      try {
        const created = await db.transaction(async (tx) => {
          await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${key}))`);
          const [done] = await tx
            .select({ id: ledgerEntries.id })
            .from(ledgerEntries)
            .where(eq(ledgerEntries.idempotencyKey, key));
          if (done) return false;
          const r = await transfer(tx, {
            from: treasury,
            to: c.accountId,
            amountCents: pay.amountCents,
            reason: 'career_salary',
            description: pay.text,
            idempotencyKey: key,
            refType: 'career_salary',
            refId: date,
            meta: { career: pay.career, rank: pay.rank },
          });
          return r.created;
        });
        if (created) report.paid++;
        else report.alreadyPaid++;
      } catch (e) {
        report.failed++;
        if (e instanceof DomainError && e.code === 'INSUFFICIENT_FUNDS') {
          report.stoppedReason = 'Tesouro sem saldo para os salários das carreiras';
          return report;
        }
      }
    }
    cursor = batch[batch.length - 1]!.userId;
  }
}
