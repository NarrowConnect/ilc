import { auditLog, meritAwards, meritNominations, users, type Db } from '@nd/db';
import { MERIT_AREA_LABEL, certificateCode, meritGrade, type MeritArea } from '@nd/shared';
import { and, desc, eq, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { getNumber, getSettings } from './settings.js';

/**
 * SRMC, Sistema de Reconhecimento de Mérito Cívico (Fase 4b, doc 26).
 * - O PMC é a soma de `merit_awards` (só inserção): começa em zero, não tem teto, não se perde, não se
 *   compra, vende, transfere nem converte em Đ, e não concede imunidade nem autoridade.
 * - Só nasce de uma indicação **homologada** por um admin que não é o indicado. Nunca automático.
 * - Cada concessão tem um certificado (código `MC-000001`) e vai para a auditoria.
 */

type Conn = Db | Tx;

/** Concede o PMC de uma indicação homologada. Idempotente pela chave de origem. */
export async function grantAward(
  tx: Conn,
  input: {
    userId: string;
    area: MeritArea;
    category: number;
    title: string;
    sourceKey: string;
    grantedBy: string;
    /** PMC já fixado e anunciado (prêmio da Copa). Padrão: a tabela por categoria. */
    pmc?: number;
  },
) {
  if (!Number.isInteger(input.category) || input.category < 1 || input.category > 5)
    throw new DomainError('BAD_CATEGORY', 'Escolha a categoria do mérito (I a V)', 422);
  const table = (await getSettings(tx, ['merit.pmc_by_category']))['merit.pmc_by_category'] as Record<
    string,
    number
  >;
  const pmc = input.pmc ?? table[['I', 'II', 'III', 'IV', 'V'][input.category - 1]!] ?? 0;
  const [row] = await tx
    .insert(meritAwards)
    .values({
      userId: input.userId,
      area: input.area,
      category: input.category,
      pmc,
      title: input.title,
      sourceKey: input.sourceKey,
      grantedBy: input.grantedBy,
    })
    .onConflictDoNothing()
    .returning();
  if (row)
    await tx.insert(auditLog).values({
      actorId: input.grantedBy,
      actorKind: 'user',
      action: 'merit.awarded',
      entity: 'merit',
      entityId: String(row.id),
      oldData: null,
      newData: {
        userId: input.userId,
        area: input.area,
        category: input.category,
        pmc,
        certificate: certificateCode(row.id),
      },
    });
  return row ? { id: row.id, pmc } : null;
}

/** Um cidadão indica um mérito (para si ou para outro). Fica pendente na Homologação. */
export async function nominateMerit(
  db: Db,
  nominatorId: string,
  input: { nomineeEmail?: string; area: MeritArea; category: number; justification: string },
) {
  const why = input.justification.trim();
  if (why.length < 30)
    throw new DomainError(
      'TEXT_REQUIRED',
      'Descreva a contribuição com comprovação (mínimo de 30 caracteres)',
      422,
    );
  if (!Number.isInteger(input.category) || input.category < 1 || input.category > 5)
    throw new DomainError('BAD_CATEGORY', 'Escolha a categoria sugerida (I a V)', 422);
  const max = await getNumber(db, 'merit.max_pending_nominations');
  return db.transaction(async (tx) => {
    let nomineeId = nominatorId;
    if (input.nomineeEmail?.trim()) {
      const [u] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, input.nomineeEmail.trim().toLowerCase()));
      if (!u) throw new DomainError('USER_NOT_FOUND', 'Cidadão não encontrado', 404);
      nomineeId = u.id;
    }
    const [{ n } = { n: 0 }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(meritNominations)
      .where(and(eq(meritNominations.nominatorId, nominatorId), eq(meritNominations.status, 'pendente')));
    if (n >= max) throw new DomainError('TOO_MANY', `Você já tem ${max} indicações aguardando decisão`, 409);
    const [row] = await tx
      .insert(meritNominations)
      .values({
        nomineeId,
        nominatorId,
        area: input.area,
        suggestedCategory: input.category,
        justification: why,
        status: 'pendente',
      })
      .returning();
    await tx.insert(auditLog).values({
      actorId: nominatorId,
      actorKind: 'user',
      action: 'merit.nominated',
      entity: 'merit',
      entityId: row!.id,
      oldData: null,
      newData: { nomineeId, area: input.area, category: input.category },
    });
    return { id: row!.id };
  });
}

/** Homologa ou rejeita uma indicação de cidadão. Aprovar concede o PMC. */
export async function decideMeritNomination(
  db: Db,
  actorId: string,
  id: string,
  approve: boolean,
  note: string,
  category: number | undefined,
  now = new Date(),
) {
  const n = note.trim();
  if (n.length < 5) throw new DomainError('NOTE_REQUIRED', 'Escreva o motivo da decisão', 422);
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(meritNominations).where(eq(meritNominations.id, id)).for('update');
    if (!row) throw new DomainError('NOMINATION_NOT_FOUND', 'Indicação não encontrada', 404);
    if (row.status !== 'pendente')
      throw new DomainError('NOMINATION_DECIDED', 'Esta indicação já foi decidida', 409);
    if (row.nomineeId === actorId || row.nominatorId === actorId)
      throw new DomainError('SELF_NOMINATION', 'Quem indicou ou foi indicado não homologa o mérito', 403);
    const status = approve ? 'homologada' : 'rejeitada';
    await tx
      .update(meritNominations)
      .set({ status, decidedBy: actorId, decidedAt: now, note: n })
      .where(eq(meritNominations.id, id));
    if (approve)
      await grantAward(tx, {
        userId: row.nomineeId,
        area: row.area,
        category: category ?? row.suggestedCategory,
        title: `Mérito ${MERIT_AREA_LABEL[row.area]}`,
        sourceKey: `nomination:${id}`,
        grantedBy: actorId,
      });
    await tx.insert(auditLog).values({
      actorId,
      actorKind: 'user',
      action: approve ? 'homologation.merit_approved' : 'homologation.merit_rejected',
      entity: 'homologation',
      entityId: id,
      oldData: { status: 'pendente' },
      newData: { status, note: n },
    });
    return { status };
  });
}

/** O mérito do próprio cidadão: PMC, grau e certificados. Privado por padrão. */
export async function meritSummary(db: Db, userId: string) {
  const th = (await getSettings(db, ['merit.grade_thresholds']))['merit.grade_thresholds'] as number[];
  const awards = await db
    .select()
    .from(meritAwards)
    .where(eq(meritAwards.userId, userId))
    .orderBy(desc(meritAwards.id));
  const pmc = awards.reduce((s, a) => s + a.pmc, 0);
  const grade = meritGrade(pmc, th);
  const pending = await db
    .select({ id: meritNominations.id, area: meritNominations.area, status: meritNominations.status })
    .from(meritNominations)
    .where(eq(meritNominations.nominatorId, userId))
    .orderBy(desc(meritNominations.createdAt))
    .limit(10);
  return {
    pmc,
    grade,
    nextGrade: grade < th.length ? { grade: grade + 1, pmc: th[grade]! } : null,
    awards: awards.map((a) => ({
      id: a.id,
      certificate: certificateCode(a.id),
      area: a.area,
      category: a.category,
      pmc: a.pmc,
      title: a.title,
      createdAt: a.createdAt,
    })),
    nominations: pending,
  };
}
