import {
  auditLog,
  civicAppeals,
  meritNominations,
  researchNominations,
  technologies,
  users,
  type Db,
} from '@nd/db';
import { MERIT_AREA_LABEL } from '@nd/shared';
import { and, asc, eq } from 'drizzle-orm';
import { decideExpense, pendingExpenses } from './budget.js';
import { decideCopa, pendingCopas } from './copa.js';
import { DomainError } from './errors.js';
import { decideMeritNomination, grantAward } from './merit.js';

/**
 * Homologação (Fase 4a, doc 25): a fila única do que precisa de uma decisão humana.
 * Hoje reúne: grandes despesas públicas, indicações de mérito (SRMC) e o aviso dos recursos da
 * justiça cívica (que continuam sendo julgados em /justica). Promoções são automáticas por regra
 * e não passam por aqui. Homologar uma indicação de mérito é o que concede o PMC (SRMC, doc 26).
 */
export type HomologationKind = 'despesa' | 'indicacao' | 'merito' | 'copa';

export interface HomologationItem {
  kind: HomologationKind | 'recurso';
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
  const merits = await db
    .select({ n: meritNominations, email: users.email })
    .from(meritNominations)
    .innerJoin(users, eq(users.id, meritNominations.nomineeId))
    .where(eq(meritNominations.status, 'pendente'))
    .orderBy(asc(meritNominations.createdAt));
  for (const { n, email } of merits)
    items.push({
      kind: 'merito',
      id: n.id,
      title: `Mérito ${MERIT_AREA_LABEL[n.area]}: ${email}`,
      detail: `Categoria sugerida ${n.suggestedCategory}. ${n.justification}`,
      createdAt: n.createdAt.toISOString(),
      link: null,
    });
  for (const c of await pendingCopas(db))
    items.push({
      kind: 'copa',
      id: c.id,
      title: `Resultado da ${c.number}ª Copa Nacional de Inteligência`,
      detail: c.winners
        .map(
          (w) =>
            `${w.rank}º ${w.email}: ${w.hits} acertos em ${Math.round((w.durationMs ?? 0) / 1000)} s, prêmio de ${(w.cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} Đ e ${w.pmc} PMC`,
        )
        .join(' · '),
      createdAt: c.closedAt.toISOString(),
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
  category?: number,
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
    if (approve && !category)
      throw new DomainError('BAD_CATEGORY', 'Escolha a categoria do mérito (I a V) para homologar', 422);
    const status = approve ? 'homologada' : 'rejeitada';
    await tx
      .update(researchNominations)
      .set({ status, decidedBy: actorId, decidedAt: now, note: n })
      .where(and(eq(researchNominations.id, id), eq(researchNominations.status, 'pendente')));
    if (approve)
      await grantAward(tx, {
        userId: row.userId,
        area: 'cientifico',
        category: category!,
        title: 'Contribuição científica a uma pesquisa nacional',
        sourceKey: `research-nomination:${id}`,
        grantedBy: actorId,
      });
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
  category?: number,
) {
  if (kind === 'despesa') return decideExpense(db, actorId, id, approve);
  if (kind === 'copa') return decideCopa(db, actorId, id, approve, note);
  if (kind === 'merito') return decideMeritNomination(db, actorId, id, approve, note, category);
  return decideNomination(db, actorId, id, approve, note, category);
}
