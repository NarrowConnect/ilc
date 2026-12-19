import { auditLog, civicAppeals, researchNominations, technologies, users, type Db } from '@nd/db';
import { and, asc, eq } from 'drizzle-orm';
import { decideExpense, pendingExpenses } from './budget.js';
import { DomainError } from './errors.js';

/**
 * Homologação (Fase 4a, doc 25): a fila única do que precisa de uma decisão humana.
 * Hoje reúne: grandes despesas públicas, indicações de mérito (SRMC) e o aviso dos recursos da
 * justiça cívica (que continuam sendo julgados em /justica). Promoções são automáticas por regra
 * e não passam por aqui. Homologar não concede PMC: o SRMC (ainda não construído) é quem concede.
 */
export type HomologationKind = 'despesa' | 'indicacao';

export interface HomologationItem {
  kind: 'despesa' | 'indicacao' | 'recurso';
  id: string;
  title: string;
  detail: string;
  createdAt: string;
  /** Rota onde o item é decidido, quando não é nesta fila. */
  link: string | null;
}

export async function homologationQueue(db: Db): Promise<HomologationItem[]> {
  const items: HomologationItem[] = [];
  for (const e of await pendingExpenses(db))
    items.push({
      kind: 'despesa',
      id: e.id,
      title: `Despesa de ${e.ministryName}`,
      detail: `${e.description || e.category} · fornecedor ${e.supplier} (${e.cne}) · ${(e.amountCents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} Đ`,
      createdAt: e.createdAt,
      link: null,
    });
  const noms = await db
    .select({ n: researchNominations, tech: technologies.name, email: users.email })
    .from(researchNominations)
    .innerJoin(technologies, eq(technologies.id, researchNominations.technologyId))
    .innerJoin(users, eq(users.id, researchNominations.userId))
    .where(eq(researchNominations.status, 'pendente'))
    .orderBy(asc(researchNominations.createdAt), asc(researchNominations.rank));
  for (const { n, tech, email } of noms)
    items.push({
      kind: 'indicacao',
      id: n.id,
      title: `Indicação ao SRMC: ${email}`,
      detail: `${n.rank}º maior contribuinte da pesquisa "${tech}" (${Math.round(n.contributionPpMilli / 1000)} PP ativo)`,
      createdAt: n.createdAt.toISOString(),
      link: null,
    });
  const appeals = await db
    .select({ id: civicAppeals.id, createdAt: civicAppeals.createdAt })
    .from(civicAppeals)
    .where(eq(civicAppeals.status, 'aberto'))
    .orderBy(asc(civicAppeals.createdAt));
  for (const a of appeals)
    items.push({
      kind: 'recurso',
      id: a.id,
      title: 'Recurso ao SRR aguardando julgamento',
      detail: 'Julgado na Justiça cívica, por um administrador que não tenha aberto nem decidido o caso.',
      createdAt: a.createdAt.toISOString(),
      link: '/justica',
    });
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Homologa ou rejeita uma indicação de mérito. A decisão precisa de nota e vai para a auditoria. */
export async function decideNomination(
  db: Db,
  actorId: string,
  id: string,
  approve: boolean,
  note: string,
  now = new Date(),
) {
  const n = note.trim();
  if (n.length < 5) throw new DomainError('NOTE_REQUIRED', 'Escreva o motivo da decisão', 422);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(researchNominations)
      .where(eq(researchNominations.id, id))
      .for('update');
    if (!row) throw new DomainError('NOMINATION_NOT_FOUND', 'Indicação não encontrada', 404);
    if (row.status !== 'pendente')
      throw new DomainError('NOMINATION_DECIDED', 'Esta indicação já foi decidida', 409);
    if (row.userId === actorId)
      throw new DomainError('SELF_NOMINATION', 'Você não pode homologar o seu próprio mérito', 403);
    const status = approve ? 'homologada' : 'rejeitada';
    await tx
      .update(researchNominations)
      .set({ status, decidedBy: actorId, decidedAt: now, note: n })
      .where(and(eq(researchNominations.id, id), eq(researchNominations.status, 'pendente')));
    await tx.insert(auditLog).values({
      actorId,
      actorKind: 'user',
      action: approve ? 'homologation.nomination_approved' : 'homologation.nomination_rejected',
      entity: 'homologation',
      entityId: id,
      oldData: { status: 'pendente' },
      newData: { status, note: n },
    });
    return { status };
  });
}

export async function decideHomologation(
  db: Db,
  actorId: string,
  kind: HomologationKind,
  id: string,
  approve: boolean,
  note = '',
) {
  if (kind === 'despesa') return decideExpense(db, actorId, id, approve);
  return decideNomination(db, actorId, id, approve, note);
}
