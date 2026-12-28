import { auditLog, feedPosts, technologies, townWorks, unlockedTechnologies, type Db } from '@nd/db';
import { summaryPost, townWork, type MinistryId } from '@nd/shared';
import { and, asc, eq, isNotNull, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { getNumber } from './settings.js';

/**
 * Publicações automáticas do governo (doc 57, etapa 1). Saem na mesma transação que conclui a pesquisa ou
 * a obra, uma vez por assunto, e nunca avisam no celular: o aviso da obra e da pesquisa já existe.
 */
export async function publishGovPost(
  tx: Tx,
  p: { key: string; ministry: MinistryId; body: string },
  now = new Date(),
): Promise<boolean> {
  if (!(await getNumber(tx, 'feed.auto_posts'))) return false;
  const rows = await tx
    .insert(feedPosts)
    .values({ autoKey: p.key, ministry: p.ministry, body: p.body, aspect: '4:3', createdAt: now })
    .onConflictDoNothing()
    .returning({ id: feedPosts.id });
  return rows.length > 0;
}

/**
 * Ao ligar o worker: conta uma vez o que já estava pronto antes de as publicações automáticas existirem.
 * Depois da primeira publicação automática, nunca mais.
 */
export async function publishCitySummary(db: Db, now = new Date()): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('feed:resumo'))`);
    if (await tx.$count(feedPosts, isNotNull(feedPosts.autoKey))) return false;
    const works = await tx
      .select({ work: townWorks.work })
      .from(townWorks)
      .where(eq(townWorks.status, 'concluida'))
      .orderBy(asc(townWorks.closedAt));
    const techs = await tx
      .select({ name: technologies.name })
      .from(unlockedTechnologies)
      .innerJoin(technologies, eq(technologies.id, unlockedTechnologies.technologyId))
      .orderBy(asc(unlockedTechnologies.unlockedAt));
    if (!works.length && !techs.length) return false;
    const body = summaryPost(
      works.map((w) => townWork(w.work)?.name ?? w.work),
      techs.map((t) => t.name),
    );
    return publishGovPost(tx, { key: 'resumo', ministry: 'infraestrutura', body }, now);
  });
}

/** O admin tira do ar uma publicação automática. A chave fica: ela não volta. */
export async function removeGovPost(db: Db, adminId: string, postId: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(feedPosts)
      .set({ status: 'removido', removedReason: 'Retirada pela administração' })
      .where(and(eq(feedPosts.id, postId), isNotNull(feedPosts.autoKey), eq(feedPosts.status, 'publicado')))
      .returning({ key: feedPosts.autoKey });
    if (!row) throw new DomainError('NOT_FOUND', 'Publicação não encontrada', 404);
    await tx.insert(auditLog).values({
      actorId: adminId,
      actorKind: 'user',
      action: 'feed.auto_post_removed',
      entity: 'feed',
      entityId: postId,
      oldData: { key: row.key, status: 'publicado' },
      newData: { status: 'removido' },
    });
    return { ok: true };
  });
}
