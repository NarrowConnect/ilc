import { acceleratorEntries, type Db } from '@nd/db';
import { ACCELERATOR_KINDS, kindFitsArea, type AccelerableArea, type AcceleratorKind } from '@nd/shared';
import { and, eq, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';

type Conn = Db | Tx;

/**
 * Inventário de aceleradores (doc 12, cap. 04). Mesmo desenho do ledger:
 * somente inserção, chave de idempotência e saldo que nunca fica negativo
 * (o uso trava o inventário do cidadão antes de conferir o saldo).
 */

export type AcceleratorBalance = Record<AcceleratorKind, number>;

/** Trava o inventário do cidadão até o fim da transação. */
async function lockInventory(tx: Tx, userId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'accelerators:' + userId}))`);
}

export async function acceleratorBalance(db: Conn, userId: string): Promise<AcceleratorBalance> {
  const rows = await db
    .select({
      kind: acceleratorEntries.kind,
      units: sql<number>`coalesce(sum(${acceleratorEntries.units}), 0)::int`,
    })
    .from(acceleratorEntries)
    .where(eq(acceleratorEntries.userId, userId))
    .groupBy(acceleratorEntries.kind);
  const out = Object.fromEntries(ACCELERATOR_KINDS.map((k) => [k, 0])) as AcceleratorBalance;
  for (const r of rows) out[r.kind] = r.units;
  return out;
}

export interface GrantAcceleratorInput {
  userId: string;
  kind: AcceleratorKind;
  units: number;
  reason: 'quiz' | 'mission' | 'adjustment';
  description: string;
  idempotencyKey: string;
  refType?: string;
  refId?: string;
}

/** Dá parcelas ao cidadão. Repetir a mesma chave não duplica. Devolve true se gravou. */
export async function grantAccelerator(tx: Tx, input: GrantAcceleratorInput): Promise<boolean> {
  if (!Number.isInteger(input.units) || input.units <= 0) throw new Error('units inválido');
  const r = await tx
    .insert(acceleratorEntries)
    .values({
      userId: input.userId,
      kind: input.kind,
      units: input.units,
      reason: input.reason,
      description: input.description,
      idempotencyKey: input.idempotencyKey,
      refType: input.refType,
      refId: input.refId,
    })
    .onConflictDoNothing({ target: acceleratorEntries.idempotencyKey })
    .returning({ id: acceleratorEntries.id });
  return r.length > 0;
}

export interface UseAcceleratorInput {
  userId: string;
  /** Tipo escolhido pelo cidadão; precisa servir para a área (o universal serve para todas). */
  kind: AcceleratorKind;
  area: AccelerableArea;
  units: number;
  description: string;
  idempotencyKey: string;
  refType: string;
  refId: string;
}

/** Gasta parcelas. Falha sem gravar nada se o tipo não serve para a área ou se o saldo não cobre. */
export async function useAccelerator(tx: Tx, input: UseAcceleratorInput): Promise<void> {
  if (!Number.isInteger(input.units) || input.units <= 0)
    throw new DomainError('BAD_UNITS', 'Quantidade de parcelas inválida', 400);
  if (!kindFitsArea(input.kind, input.area))
    throw new DomainError('ACCELERATOR_WRONG_AREA', 'Este acelerador não serve para esta atividade', 422);
  await lockInventory(tx, input.userId);
  const [row] = await tx
    .select({ units: sql<number>`coalesce(sum(${acceleratorEntries.units}), 0)::int` })
    .from(acceleratorEntries)
    .where(and(eq(acceleratorEntries.userId, input.userId), eq(acceleratorEntries.kind, input.kind)));
  if ((row?.units ?? 0) < input.units)
    throw new DomainError(
      'ACCELERATOR_INSUFFICIENT',
      'Você não tem parcelas suficientes deste acelerador',
      422,
    );
  await tx.insert(acceleratorEntries).values({
    userId: input.userId,
    kind: input.kind,
    units: -input.units,
    reason: 'use',
    description: input.description,
    idempotencyKey: input.idempotencyKey,
    refType: input.refType,
    refId: input.refId,
  });
}

export interface AcceleratorEntryView {
  id: number;
  kind: AcceleratorKind;
  units: number;
  reason: string;
  description: string;
  createdAt: string;
}

/** Extrato do inventário (mais recentes primeiro). */
export async function acceleratorHistory(
  db: Conn,
  userId: string,
  limit = 50,
): Promise<AcceleratorEntryView[]> {
  const rows = await db
    .select()
    .from(acceleratorEntries)
    .where(eq(acceleratorEntries.userId, userId))
    .orderBy(sql`${acceleratorEntries.id} desc`)
    .limit(limit);
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    units: r.units,
    reason: r.reason,
    description: r.description,
    createdAt: r.createdAt.toISOString(),
  }));
}
