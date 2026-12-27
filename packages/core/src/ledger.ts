import {
  accountBalances,
  accounts,
  issuanceActs,
  ledgerEntries,
  type AccountKind,
  type Db,
  type LedgerReason,
} from '@nd/db';
import { assertCents } from '@nd/shared';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';

/** Transação do Drizzle (mesma API de Db). */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type Conn = Db | Tx;

export const SYSTEM_ACCOUNTS = {
  bcd_issuance: { kind: 'bcd_issuance', name: 'BCD — Emissão', allowNegative: true },
  bcd_reserve: { kind: 'bcd_reserve', name: 'BCD — Reserva', allowNegative: false },
  treasury: { kind: 'treasury', name: 'Tesouro Nacional', allowNegative: false },
  trade_fund: { kind: 'trade_fund', name: 'Fundo de comércio exterior', allowNegative: false },
  npc_fund: { kind: 'npc_fund', name: 'Fundo do Mercado Nacional', allowNegative: false },
} as const satisfies Record<string, { kind: AccountKind; name: string; allowNegative: boolean }>;
export type SystemAccount = keyof typeof SYSTEM_ACCOUNTS;

/** Cria as contas de sistema se faltarem. Idempotente. */
export async function ensureSystemAccounts(db: Conn): Promise<void> {
  for (const [code, def] of Object.entries(SYSTEM_ACCOUNTS)) {
    const [row] = await db
      .insert(accounts)
      .values({ kind: def.kind, code, name: def.name })
      .onConflictDoNothing({ target: accounts.code })
      .returning({ id: accounts.id });
    if (row) {
      await db.insert(accountBalances).values({ accountId: row.id, allowNegative: def.allowNegative });
    }
  }
}

export async function systemAccountId(db: Conn, code: SystemAccount): Promise<string> {
  const [row] = await db.select({ id: accounts.id }).from(accounts).where(eq(accounts.code, code));
  if (!row) throw new Error(`Conta de sistema ausente: ${code}`);
  return row.id;
}

export async function openAccount(
  db: Conn,
  input: { kind: AccountKind; name: string; ownerUserId?: string },
): Promise<string> {
  const [row] = await db
    .insert(accounts)
    .values({ kind: input.kind, name: input.name, ownerUserId: input.ownerUserId })
    .returning({ id: accounts.id });
  await db.insert(accountBalances).values({ accountId: row!.id });
  return row!.id;
}

export interface TransferInput {
  from: string;
  to: string;
  amountCents: number;
  reason: LedgerReason;
  description: string;
  idempotencyKey: string;
  refType?: string;
  refId?: string;
  meta?: Record<string, unknown>;
}

export interface TransferResult {
  entryId: number;
  /** false quando a chave de idempotência já existia (nada foi lançado de novo). */
  created: boolean;
}

/**
 * Único caminho para mover Democratas. Deve rodar dentro de uma transação:
 * trava as duas contas em ordem fixa (evita deadlock), confere saldo, grava o lançamento e atualiza o cache.
 * A mesma chave de idempotência com dados diferentes é recusada.
 */
export async function transfer(tx: Tx, input: TransferInput): Promise<TransferResult> {
  assertCents(input.amountCents);
  if (input.amountCents <= 0) throw new DomainError('INVALID_AMOUNT', 'Valor deve ser positivo');
  if (input.from === input.to) throw new DomainError('SAME_ACCOUNT', 'Contas de origem e destino iguais');

  const ids = [input.from, input.to].sort();
  const locked = await tx
    .select()
    .from(accountBalances)
    .where(inArray(accountBalances.accountId, ids))
    .orderBy(accountBalances.accountId)
    .for('update');
  if (locked.length !== 2) throw new DomainError('ACCOUNT_NOT_FOUND', 'Conta inexistente', 404);

  const [existing] = await tx
    .select()
    .from(ledgerEntries)
    .where(eq(ledgerEntries.idempotencyKey, input.idempotencyKey));
  if (existing) {
    const same =
      existing.debitAccountId === input.from &&
      existing.creditAccountId === input.to &&
      existing.amountCents === input.amountCents &&
      existing.reason === input.reason;
    if (!same)
      throw new DomainError('IDEMPOTENCY_CONFLICT', 'Chave de idempotência já usada com outros dados', 409);
    return { entryId: existing.id, created: false };
  }

  const from = locked.find((b) => b.accountId === input.from)!;
  if (!from.allowNegative && from.balanceCents < input.amountCents) {
    throw new DomainError('INSUFFICIENT_FUNDS', 'Saldo insuficiente', 422, {
      balanceCents: from.balanceCents,
      amountCents: input.amountCents,
    });
  }

  const [entry] = await tx
    .insert(ledgerEntries)
    .values({
      debitAccountId: input.from,
      creditAccountId: input.to,
      amountCents: input.amountCents,
      reason: input.reason,
      description: input.description,
      idempotencyKey: input.idempotencyKey,
      refType: input.refType,
      refId: input.refId,
      meta: input.meta,
    })
    .returning({ id: ledgerEntries.id });

  await tx
    .update(accountBalances)
    .set({ balanceCents: sql`${accountBalances.balanceCents} - ${input.amountCents}`, updatedAt: sql`now()` })
    .where(eq(accountBalances.accountId, input.from));
  await tx
    .update(accountBalances)
    .set({ balanceCents: sql`${accountBalances.balanceCents} + ${input.amountCents}`, updatedAt: sql`now()` })
    .where(eq(accountBalances.accountId, input.to));

  return { entryId: entry!.id, created: true };
}

/** Ato de emissão: só a conta de emissão do BCD cria Đ, sempre para o Tesouro, com justificativa registrada. */
export async function issue(
  db: Db,
  input: { amountCents: number; justification: string; authorizedBy?: string; idempotencyKey: string },
): Promise<TransferResult> {
  if (input.justification.trim().length < 10) {
    throw new DomainError('JUSTIFICATION_REQUIRED', 'Justificativa do ato de emissão é obrigatória');
  }
  return db.transaction(async (tx) => {
    const from = await systemAccountId(tx, 'bcd_issuance');
    const to = await systemAccountId(tx, 'treasury');
    const res = await transfer(tx, {
      from,
      to,
      amountCents: input.amountCents,
      reason: 'issuance',
      description: `Ato de emissão: ${input.justification}`,
      idempotencyKey: input.idempotencyKey,
      refType: 'issuance_act',
    });
    if (res.created) {
      await tx.insert(issuanceActs).values({
        amountCents: input.amountCents,
        justification: input.justification,
        authorizedBy: input.authorizedBy,
        ledgerEntryId: res.entryId,
      });
    }
    return res;
  });
}

export async function balanceOf(db: Conn, accountId: string): Promise<number> {
  const [row] = await db
    .select({ b: accountBalances.balanceCents })
    .from(accountBalances)
    .where(eq(accountBalances.accountId, accountId));
  if (!row) throw new DomainError('ACCOUNT_NOT_FOUND', 'Conta inexistente', 404);
  return row.b;
}

export async function citizenAccountId(db: Conn, userId: string): Promise<string | null> {
  const [row] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(and(eq(accounts.ownerUserId, userId), eq(accounts.kind, 'citizen')));
  return row?.id ?? null;
}

export interface LedgerCheck {
  ok: boolean;
  /** Total emitido (= saldo negativo da conta de emissão, em módulo). */
  issuedCents: number;
  /** Soma dos saldos de todas as outras contas. */
  circulatingCents: number;
  /** Contas cujo cache diverge da soma dos lançamentos. */
  mismatchedAccounts: string[];
}

/**
 * Invariantes do ledger:
 * 1) a soma de todos os saldos é zero (partidas dobradas), então o que circula = o que foi emitido;
 * 2) o cache `account_balances` bate com a soma dos lançamentos de cada conta.
 */
export async function checkLedger(db: Conn): Promise<LedgerCheck> {
  const r = await db.execute<{ issued: string; circulating: string }>(sql`
    select
      coalesce(-sum(b.balance_cents) filter (where a.kind = 'bcd_issuance'), 0)::bigint as issued,
      coalesce(sum(b.balance_cents) filter (where a.kind <> 'bcd_issuance'), 0)::bigint as circulating
    from account_balances b join accounts a on a.id = b.account_id`);
  const mism = await db.execute<{ account_id: string }>(sql`
    with flows as (
      select credit_account_id as account_id, amount_cents as v from ledger_entries
      union all
      select debit_account_id, -amount_cents from ledger_entries
    )
    select b.account_id
    from account_balances b
    left join (select account_id, sum(v) as s from flows group by account_id) f on f.account_id = b.account_id
    where b.balance_cents <> coalesce(f.s, 0)`);
  const issued = Number(r.rows[0]?.issued ?? 0);
  const circulating = Number(r.rows[0]?.circulating ?? 0);
  const mismatched = mism.rows.map((x) => x.account_id);
  return {
    ok: issued === circulating && mismatched.length === 0,
    issuedCents: issued,
    circulatingCents: circulating,
    mismatchedAccounts: mismatched,
  };
}
