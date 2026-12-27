import {
  accountBalances,
  accounts,
  auditLog,
  budgetAllocations,
  companies,
  publicExpenses,
  townWorkGifts,
  type Db,
} from '@nd/db';
import { MINISTRIES, MINISTRY_IDS, ministryName, splitAllocation, type MinistryId } from '@nd/shared';
import { desc, eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DomainError } from './errors.js';
import { balanceOf, systemAccountId, transfer, type Tx } from './ledger.js';
import { getSettings } from './settings.js';

/**
 * Orçamento público — SNOP (doc 16, F5-10; doc 01 §14.4 e §16).
 * - Cada ministério tem uma conta institucional (`ministry:<id>`).
 * - O admin distribui parte do saldo do Tesouro pelas dotações (`budget.allocation_bps`).
 * - A despesa paga uma empresa contratada; nunca uma conta pessoal. Acima de
 *   `budget.large_expense_cents`, outro administrador (não o autor) precisa aprovar.
 * - Não há emissão para cobrir déficit: se o Tesouro ou o ministério não têm saldo, a operação falha.
 * - O Portal da Transparência mostra só valores agregados e fornecedores, sem dados pessoais.
 */

const isMinistry = (id: string): id is MinistryId => (MINISTRY_IDS as string[]).includes(id);

export async function ministryAccountId(db: Db | Tx, id: MinistryId): Promise<string> {
  const code = `ministry:${id}`;
  const [row] = await db.select({ id: accounts.id }).from(accounts).where(eq(accounts.code, code));
  if (row) return row.id;
  const [made] = await db
    .insert(accounts)
    .values({ kind: 'institution', code, name: `Ministério — ${ministryName(id)}` })
    .onConflictDoNothing({ target: accounts.code })
    .returning({ id: accounts.id });
  if (made) {
    await db.insert(accountBalances).values({ accountId: made.id });
    return made.id;
  }
  const [again] = await db.select({ id: accounts.id }).from(accounts).where(eq(accounts.code, code));
  return again!.id;
}

const audit = (
  tx: Db | Tx,
  actorId: string,
  action: string,
  entityId: string,
  oldData: unknown,
  newData: unknown,
) =>
  tx.insert(auditLog).values({
    actorId,
    actorKind: 'user',
    action,
    entity: 'budget',
    entityId,
    oldData: oldData ?? null,
    newData,
  });

/** Distribui `amountCents` do Tesouro pelos ministérios. Idempotente pela chave. */
export async function distributeBudget(
  db: Db,
  actorId: string,
  input: { amountCents: number; note?: string; key: string },
): Promise<{ created: boolean; batchId: string; parts: Record<string, number> }> {
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0)
    throw new DomainError('INVALID_AMOUNT', 'Informe um valor positivo para distribuir', 400);
  const bps = (await getSettings(db, ['budget.allocation_bps']))['budget.allocation_bps'] as Record<
    string,
    number
  >;
  const parts = splitAllocation(input.amountCents, bps);
  return db.transaction(async (tx) => {
    const treasury = await systemAccountId(tx, 'treasury');
    const batchId = randomUUID();
    let created = false;
    for (const id of MINISTRY_IDS) {
      const amount = parts[id];
      if (amount <= 0) continue;
      const r = await transfer(tx, {
        from: treasury,
        to: await ministryAccountId(tx, id),
        amountCents: amount,
        reason: 'budget_allocation',
        description: `Dotação — ${ministryName(id)}`,
        idempotencyKey: `budget:${input.key}:${id}`,
        meta: { ministry: id, bps: bps[id] },
      });
      if (!r.created) continue;
      created = true;
      await tx.insert(budgetAllocations).values({
        batchId,
        ministry: id,
        amountCents: amount,
        bps: bps[id] ?? 0,
        ledgerEntryId: r.entryId,
        note: input.note ?? '',
        actorId,
      });
    }
    if (created)
      await audit(tx, actorId, 'budget.distributed', batchId, null, {
        amountCents: input.amountCents,
        parts,
        note: input.note ?? '',
      });
    return { created, batchId, parts };
  });
}

async function payExpense(tx: Tx, e: typeof publicExpenses.$inferSelect, supplierAccount: string) {
  const r = await transfer(tx, {
    from: await ministryAccountId(tx, e.ministry as MinistryId),
    to: supplierAccount,
    amountCents: e.amountCents,
    reason: 'public_expense',
    description: `${ministryName(e.ministry)}: ${e.description}`,
    idempotencyKey: `expense:${e.id}`,
    refType: 'public_expense',
    refId: e.id,
  }).catch((err: unknown) => {
    if ((err as { code?: string }).code === 'INSUFFICIENT_FUNDS')
      throw new DomainError('MINISTRY_FUNDS', 'O orçamento do ministério não cobre esta despesa', 422);
    throw err;
  });
  return r.entryId;
}

export async function requestExpense(
  db: Db,
  actorId: string,
  input: {
    ministry: string;
    supplierCompanyId: string;
    amountCents: number;
    category: string;
    description: string;
  },
) {
  if (!isMinistry(input.ministry)) throw new DomainError('BAD_MINISTRY', 'Ministério inválido', 400);
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0)
    throw new DomainError('INVALID_AMOUNT', 'Informe um valor positivo', 400);
  const category = input.category.trim().slice(0, 60);
  const description = input.description.trim().slice(0, 300);
  if (!category || !description) throw new DomainError('BAD_EXPENSE', 'Informe categoria e descrição', 400);
  const large = (await getSettings(db, ['budget.large_expense_cents']))[
    'budget.large_expense_cents'
  ] as number;

  return db.transaction(async (tx) => {
    const [co] = await tx.select().from(companies).where(eq(companies.id, input.supplierCompanyId));
    if (!co || co.status === 'encerrada')
      throw new DomainError('SUPPLIER_NOT_FOUND', 'Empresa contratada não encontrada', 404);
    const pay = input.amountCents <= large;
    const [row] = await tx
      .insert(publicExpenses)
      .values({
        ministry: input.ministry,
        supplierCompanyId: co.id,
        amountCents: input.amountCents,
        category,
        description,
        status: pay ? 'paga' : 'pendente',
        requestedBy: actorId,
        decidedBy: pay ? actorId : null,
        decidedAt: pay ? new Date() : null,
      })
      .returning();
    if (pay) {
      const entryId = await payExpense(tx, row!, co.accountId);
      await tx.update(publicExpenses).set({ ledgerEntryId: entryId }).where(eq(publicExpenses.id, row!.id));
    }
    await audit(tx, actorId, pay ? 'budget.expense_paid' : 'budget.expense_requested', row!.id, null, {
      ministry: input.ministry,
      supplier: co.cne,
      amountCents: input.amountCents,
      category,
      description,
    });
    return { id: row!.id, status: row!.status };
  });
}

/** Aprova (paga) ou rejeita uma despesa grande. Quem pediu não pode decidir. */
export async function decideExpense(db: Db, actorId: string, id: string, approve: boolean) {
  return db.transaction(async (tx) => {
    const [e] = await tx.select().from(publicExpenses).where(eq(publicExpenses.id, id)).for('update');
    if (!e) throw new DomainError('EXPENSE_NOT_FOUND', 'Despesa não encontrada', 404);
    if (e.status !== 'pendente')
      throw new DomainError('EXPENSE_DECIDED', 'Esta despesa já foi decidida', 409);
    if (e.requestedBy === actorId)
      throw new DomainError('SAME_APPROVER', 'Outro administrador precisa decidir esta despesa', 403);
    let entryId: number | null = null;
    if (approve) {
      const [co] = await tx.select().from(companies).where(eq(companies.id, e.supplierCompanyId));
      if (!co || co.status === 'encerrada')
        throw new DomainError('SUPPLIER_NOT_FOUND', 'A empresa contratada não existe mais', 422);
      entryId = await payExpense(tx, e, co.accountId);
    }
    await tx
      .update(publicExpenses)
      .set({
        status: approve ? 'paga' : 'rejeitada',
        decidedBy: actorId,
        decidedAt: new Date(),
        ledgerEntryId: entryId,
      })
      .where(eq(publicExpenses.id, id));
    await audit(
      tx,
      actorId,
      approve ? 'budget.expense_paid' : 'budget.expense_rejected',
      id,
      { status: 'pendente' },
      { status: approve ? 'paga' : 'rejeitada' },
    );
    return { status: approve ? ('paga' as const) : ('rejeitada' as const) };
  });
}

export async function pendingExpenses(db: Db) {
  const rows = await db
    .select({ e: publicExpenses, supplier: companies.name, cne: companies.cne })
    .from(publicExpenses)
    .innerJoin(companies, eq(companies.id, publicExpenses.supplierCompanyId))
    .where(eq(publicExpenses.status, 'pendente'))
    .orderBy(desc(publicExpenses.createdAt));
  return rows.map(({ e, supplier, cne }) => ({
    id: e.id,
    ministry: e.ministry,
    ministryName: ministryName(e.ministry),
    amountCents: e.amountCents,
    category: e.category,
    description: e.description,
    supplier,
    cne,
    requestedBy: e.requestedBy,
    createdAt: e.createdAt.toISOString(),
  }));
}

/** Portal da Transparência: agregados e despesas pagas, sem dados pessoais. */
export async function budgetPortal(db: Db) {
  const treasuryCents = await balanceOf(db, await systemAccountId(db, 'treasury'));
  const reserveCents = await balanceOf(db, await systemAccountId(db, 'bcd_reserve'));
  const npcFundCents = await balanceOf(db, await systemAccountId(db, 'npc_fund'));
  const alloc = await db
    .select({
      ministry: budgetAllocations.ministry,
      total: sql<number>`sum(${budgetAllocations.amountCents})::bigint`,
    })
    .from(budgetAllocations)
    .groupBy(budgetAllocations.ministry);
  const spent = await db
    .select({
      ministry: publicExpenses.ministry,
      total: sql<number>`sum(${publicExpenses.amountCents})::bigint`,
    })
    .from(publicExpenses)
    .where(eq(publicExpenses.status, 'paga'))
    .groupBy(publicExpenses.ministry);
  // Material pago nas obras do bairro (doc 53): sai da verba do Ministério da Infraestrutura.
  const [works] = await db
    .select({ total: sql<number>`coalesce(sum(${townWorkGifts.totalCents}), 0)::bigint` })
    .from(townWorkGifts);
  const pending = await db
    .select({ ministry: publicExpenses.ministry, n: sql<number>`count(*)::int` })
    .from(publicExpenses)
    .where(eq(publicExpenses.status, 'pendente'))
    .groupBy(publicExpenses.ministry);
  const num = (v: unknown) => Number(v ?? 0);
  const ministries = [];
  for (const m of MINISTRIES) {
    const [acc] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(eq(accounts.code, `ministry:${m.id}`));
    ministries.push({
      id: m.id,
      name: m.name,
      allocatedCents: num(alloc.find((a) => a.ministry === m.id)?.total),
      spentCents:
        num(spent.find((a) => a.ministry === m.id)?.total) +
        (m.id === 'infraestrutura' ? num(works?.total) : 0),
      balanceCents: acc ? await balanceOf(db, acc.id) : 0,
      pending: pending.find((p) => p.ministry === m.id)?.n ?? 0,
    });
  }
  const recent = await db
    .select({ e: publicExpenses, supplier: companies.name, cne: companies.cne })
    .from(publicExpenses)
    .innerJoin(companies, eq(companies.id, publicExpenses.supplierCompanyId))
    .where(eq(publicExpenses.status, 'paga'))
    .orderBy(desc(publicExpenses.decidedAt))
    .limit(20);
  return {
    treasuryCents,
    reserveCents,
    npcFundCents,
    allocatedCents: ministries.reduce((s, m) => s + m.allocatedCents, 0),
    spentCents: ministries.reduce((s, m) => s + m.spentCents, 0),
    ministries,
    expenses: recent.map(({ e, supplier, cne }) => ({
      id: e.id,
      ministry: e.ministry,
      ministryName: ministryName(e.ministry),
      category: e.category,
      description: e.description,
      amountCents: e.amountCents,
      supplier,
      cne,
      paidAt: e.decidedAt?.toISOString() ?? e.createdAt.toISOString(),
    })),
  };
}
