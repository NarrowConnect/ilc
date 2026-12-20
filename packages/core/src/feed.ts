import { auditLog, feedComments, feedLikes, feedPosts, feedReports, profiles, users, type Db } from '@nd/db';
import { and, asc, desc, eq, inArray, lt, or, sql } from 'drizzle-orm';
import { openCase } from './civic.js';
import { DomainError } from './errors.js';
import { getNumber } from './settings.js';

/**
 * Feed dos cidadãos (Fase 3, doc 28).
 * - Qualquer cidadão com cadastro completo publica texto (até 500 caracteres) e uma imagem opcional.
 * - Curtidas e popularidade NÃO mexem em ILC, PMC, XP nem em Đ (regra da Fase 3).
 * - Conteúdo nunca é apagado: a moderação muda o status. Denúncias confirmadas podem abrir um caso no SARC
 *   (o julgamento e as advertências seguem as regras do doc 24).
 * - Uma publicação com denúncias abertas de N pessoas diferentes (`feed.reports_to_hide`) some do feed até
 *   a decisão, menos para o autor.
 */

const DAY = 86_400_000;
export const POST_MAX = 500;
export const COMMENT_MAX = 300;

const clean = (v: string, max: number, what: string) => {
  const t = v.replace(/\r\n/g, '\n').trim();
  if (!t) throw new DomainError('TEXT_REQUIRED', `Escreva o texto ${what}`, 422);
  if (t.length > max)
    throw new DomainError('TEXT_TOO_LONG', `O texto ${what} passa de ${max} caracteres`, 422);
  return t;
};

async function requireProfile(db: Db, userId: string) {
  const [p] = await db.select({ id: profiles.userId }).from(profiles).where(eq(profiles.userId, userId));
  if (!p) throw new DomainError('PROFILE_REQUIRED', 'Conclua o cadastro para participar do Feed', 403);
}

const startOfDay = (now: Date) => new Date(now.getTime() - DAY);

export async function createPost(db: Db, userId: string, body: string, now = new Date()) {
  const text = clean(body, POST_MAX, 'da publicação');
  await requireProfile(db, userId);
  const max = await getNumber(db, 'feed.max_posts_per_day');
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'feed:' + userId}))`);
    const [{ n } = { n: 0 }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(feedPosts)
      .where(and(eq(feedPosts.authorId, userId), sql`${feedPosts.createdAt} > ${startOfDay(now)}`));
    if (n >= max) throw new DomainError('POST_LIMIT', `Limite de ${max} publicações por dia atingido`, 429);
    const [row] = await tx
      .insert(feedPosts)
      .values({ authorId: userId, body: text, createdAt: now })
      .returning();
    return { id: row!.id };
  });
}

/** Anexa a imagem (uma só, só o autor, só antes de qualquer outra). */
export async function setPostImage(db: Db, userId: string, postId: string, key: string) {
  const [p] = await db.select().from(feedPosts).where(eq(feedPosts.id, postId));
  if (!p || p.authorId !== userId) throw new DomainError('NOT_FOUND', 'Publicação não encontrada', 404);
  if (p.imageKey) throw new DomainError('IMAGE_EXISTS', 'A publicação já tem imagem', 409);
  await db.update(feedPosts).set({ imageKey: key }).where(eq(feedPosts.id, postId));
}

export async function postImageKey(db: Db, postId: string): Promise<string | null> {
  const [p] = await db
    .select({ key: feedPosts.imageKey, status: feedPosts.status })
    .from(feedPosts)
    .where(eq(feedPosts.id, postId));
  return p && p.status === 'publicado' ? p.key : null;
}

/** O autor retira a própria publicação. */
export async function removeOwnPost(db: Db, userId: string, postId: string) {
  const r = await db
    .update(feedPosts)
    .set({ status: 'removido', removedReason: 'Retirada pelo autor' })
    .where(and(eq(feedPosts.id, postId), eq(feedPosts.authorId, userId), eq(feedPosts.status, 'publicado')))
    .returning({ id: feedPosts.id });
  if (!r.length) throw new DomainError('NOT_FOUND', 'Publicação não encontrada', 404);
  return { ok: true };
}

export interface FeedPost {
  id: string;
  body: string;
  hasImage: boolean;
  createdAt: string;
  author: { userId: string; nickname: string; citizenNo: string; hasAvatar: boolean };
  likes: number;
  comments: number;
  likedByMe: boolean;
  mine: boolean;
}

/** Feed em ordem cronológica inversa, paginado por cursor (`createdAt|id`). */
export async function listFeed(
  db: Db,
  viewerId: string,
  opts: { cursor?: string | undefined; limit?: number; authorId?: string | undefined } = {},
): Promise<{ items: FeedPost[]; nextCursor: string | null }> {
  const limit = Math.min(Math.max(opts.limit ?? 15, 1), 50);
  const hideAt = await getNumber(db, 'feed.reports_to_hide');
  const conds = [eq(feedPosts.status, 'publicado')];
  if (opts.authorId) conds.push(eq(feedPosts.authorId, opts.authorId));
  if (opts.cursor) {
    const [ts, id] = opts.cursor.split('|');
    const d = new Date(ts ?? '');
    if (Number.isNaN(d.getTime()) || !id) throw new DomainError('BAD_CURSOR', 'Cursor inválido', 400);
    conds.push(or(lt(feedPosts.createdAt, d), and(eq(feedPosts.createdAt, d), lt(feedPosts.id, id)))!);
  }
  // Oculta o que tem denúncias abertas demais (o autor ainda vê o próprio post).
  conds.push(
    or(
      eq(feedPosts.authorId, viewerId),
      sql`(select count(*) from ${feedReports} r where r.target_type = 'post' and r.target_id = ${feedPosts.id} and r.status = 'aberta') < ${hideAt}`,
    )!,
  );
  const rows = await db
    .select({
      p: feedPosts,
      nickname: profiles.nickname,
      citizenNo: profiles.citizenNo,
      avatarKey: profiles.avatarKey,
    })
    .from(feedPosts)
    .innerJoin(profiles, eq(profiles.userId, feedPosts.authorId))
    .where(and(...conds))
    .orderBy(desc(feedPosts.createdAt), desc(feedPosts.id))
    .limit(limit + 1);
  const page = rows.slice(0, limit);
  const ids = page.map((r) => r.p.id);
  const likeRows = ids.length
    ? await db
        .select({
          postId: feedLikes.postId,
          n: sql<number>`count(*)::int`,
          mine: sql<number>`count(*) filter (where ${feedLikes.userId} = ${viewerId})::int`,
        })
        .from(feedLikes)
        .where(inArray(feedLikes.postId, ids))
        .groupBy(feedLikes.postId)
    : [];
  const comRows = ids.length
    ? await db
        .select({ postId: feedComments.postId, n: sql<number>`count(*)::int` })
        .from(feedComments)
        .where(and(inArray(feedComments.postId, ids), eq(feedComments.status, 'publicado')))
        .groupBy(feedComments.postId)
    : [];
  const likes = new Map(likeRows.map((r) => [r.postId, r]));
  const coms = new Map(comRows.map((r) => [r.postId, r.n]));
  const items: FeedPost[] = page.map((r) => ({
    id: r.p.id,
    body: r.p.body,
    hasImage: !!r.p.imageKey,
    createdAt: r.p.createdAt.toISOString(),
    author: { userId: r.p.authorId, nickname: r.nickname, citizenNo: r.citizenNo, hasAvatar: !!r.avatarKey },
    likes: likes.get(r.p.id)?.n ?? 0,
    comments: coms.get(r.p.id) ?? 0,
    likedByMe: (likes.get(r.p.id)?.mine ?? 0) > 0,
    mine: r.p.authorId === viewerId,
  }));
  const last = page[page.length - 1];
  return {
    items,
    nextCursor: rows.length > limit && last ? `${last.p.createdAt.toISOString()}|${last.p.id}` : null,
  };
}

async function visiblePost(db: Db, postId: string) {
  const [p] = await db.select().from(feedPosts).where(eq(feedPosts.id, postId));
  if (!p || p.status !== 'publicado') throw new DomainError('NOT_FOUND', 'Publicação não encontrada', 404);
  return p;
}

/** Curtir/descurtir (alterna). Só dá em publicação visível. */
export async function toggleLike(db: Db, userId: string, postId: string) {
  await visiblePost(db, postId);
  const del = await db
    .delete(feedLikes)
    .where(and(eq(feedLikes.postId, postId), eq(feedLikes.userId, userId)))
    .returning({ p: feedLikes.postId });
  let liked = false;
  if (!del.length) {
    await db.insert(feedLikes).values({ postId, userId }).onConflictDoNothing();
    liked = true;
  }
  const [{ n } = { n: 0 }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(feedLikes)
    .where(eq(feedLikes.postId, postId));
  return { liked, likes: n };
}

export async function addComment(db: Db, userId: string, postId: string, body: string, now = new Date()) {
  const text = clean(body, COMMENT_MAX, 'do comentário');
  await requireProfile(db, userId);
  await visiblePost(db, postId);
  const max = await getNumber(db, 'feed.max_comments_per_day');
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'feedc:' + userId}))`);
    const [{ n } = { n: 0 }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(feedComments)
      .where(and(eq(feedComments.authorId, userId), sql`${feedComments.createdAt} > ${startOfDay(now)}`));
    if (n >= max)
      throw new DomainError('COMMENT_LIMIT', `Limite de ${max} comentários por dia atingido`, 429);
    const [row] = await tx
      .insert(feedComments)
      .values({ postId, authorId: userId, body: text, createdAt: now })
      .returning({ id: feedComments.id });
    return { id: row!.id };
  });
}

export async function listComments(db: Db, viewerId: string, postId: string) {
  await visiblePost(db, postId);
  const rows = await db
    .select({ c: feedComments, nickname: profiles.nickname, citizenNo: profiles.citizenNo })
    .from(feedComments)
    .innerJoin(profiles, eq(profiles.userId, feedComments.authorId))
    .where(and(eq(feedComments.postId, postId), eq(feedComments.status, 'publicado')))
    .orderBy(asc(feedComments.createdAt))
    .limit(200);
  return rows.map((r) => ({
    id: r.c.id,
    body: r.c.body,
    createdAt: r.c.createdAt.toISOString(),
    author: { nickname: r.nickname, citizenNo: r.citizenNo },
    mine: r.c.authorId === viewerId,
  }));
}

export async function removeOwnComment(db: Db, userId: string, commentId: string) {
  const r = await db
    .update(feedComments)
    .set({ status: 'removido' })
    .where(
      and(
        eq(feedComments.id, commentId),
        eq(feedComments.authorId, userId),
        eq(feedComments.status, 'publicado'),
      ),
    )
    .returning({ id: feedComments.id });
  if (!r.length) throw new DomainError('NOT_FOUND', 'Comentário não encontrado', 404);
  return { ok: true };
}

export async function reportContent(
  db: Db,
  userId: string,
  input: { targetType: 'post' | 'comment'; targetId: string; reason: string },
) {
  const reason = clean(input.reason, 300, 'do motivo');
  let authorId: string;
  if (input.targetType === 'post') authorId = (await visiblePost(db, input.targetId)).authorId;
  else {
    const [c] = await db.select().from(feedComments).where(eq(feedComments.id, input.targetId));
    if (!c || c.status !== 'publicado') throw new DomainError('NOT_FOUND', 'Comentário não encontrado', 404);
    authorId = c.authorId;
  }
  if (authorId === userId)
    throw new DomainError('SELF_REPORT', 'Você não pode denunciar o próprio conteúdo', 422);
  const r = await db
    .insert(feedReports)
    .values({ targetType: input.targetType, targetId: input.targetId, reporterId: userId, reason })
    .onConflictDoNothing()
    .returning({ id: feedReports.id });
  if (!r.length) throw new DomainError('ALREADY_REPORTED', 'Você já denunciou este conteúdo', 409);
  return { ok: true };
}

/** Fila de moderação (admin): um item por alvo, com todas as denúncias abertas. */
export async function moderationQueue(db: Db) {
  const open = await db
    .select()
    .from(feedReports)
    .where(eq(feedReports.status, 'aberta'))
    .orderBy(asc(feedReports.createdAt));
  const groups = new Map<string, typeof open>();
  for (const r of open) {
    const k = `${r.targetType}:${r.targetId}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const out = [];
  for (const rs of groups.values()) {
    const first = rs[0]!;
    let content: { body: string; authorId: string; hasImage: boolean; status: string } | null = null;
    if (first.targetType === 'post') {
      const [p] = await db.select().from(feedPosts).where(eq(feedPosts.id, first.targetId));
      if (p) content = { body: p.body, authorId: p.authorId, hasImage: !!p.imageKey, status: p.status };
    } else {
      const [c] = await db.select().from(feedComments).where(eq(feedComments.id, first.targetId));
      if (c) content = { body: c.body, authorId: c.authorId, hasImage: false, status: c.status };
    }
    if (!content) continue;
    const [a] = await db
      .select({ nickname: profiles.nickname, citizenNo: profiles.citizenNo, email: users.email })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.userId))
      .where(eq(profiles.userId, content.authorId));
    out.push({
      targetType: first.targetType,
      targetId: first.targetId,
      content,
      author: a ?? null,
      reports: rs.map((r) => ({ id: r.id, reason: r.reason, createdAt: r.createdAt.toISOString() })),
      since: first.createdAt.toISOString(),
    });
  }
  return out;
}

/**
 * Decide todas as denúncias abertas de um alvo. Procedente: remove o conteúdo e, se informado um tipo do
 * catálogo, abre caso no SARC contra o autor (defesa e recurso seguem o doc 24). O admin não decide o que o
 * próprio autor denunciou nem o próprio conteúdo.
 */
export async function decideReports(
  db: Db,
  adminId: string,
  input: {
    targetType: 'post' | 'comment';
    targetId: string;
    decision: 'procedente' | 'improcedente';
    note: string;
    infractionTypeId?: string | undefined;
  },
  now = new Date(),
) {
  const note = clean(input.note, 500, 'da decisão');
  const decided = await db.transaction(async (tx) => {
    const open = await tx
      .select()
      .from(feedReports)
      .where(
        and(
          eq(feedReports.targetType, input.targetType),
          eq(feedReports.targetId, input.targetId),
          eq(feedReports.status, 'aberta'),
        ),
      )
      .for('update');
    if (!open.length) throw new DomainError('NOT_FOUND', 'Nenhuma denúncia aberta para este conteúdo', 404);
    let authorId: string;
    let body: string;
    if (input.targetType === 'post') {
      const [p] = await tx.select().from(feedPosts).where(eq(feedPosts.id, input.targetId));
      authorId = p!.authorId;
      body = p!.body;
    } else {
      const [c] = await tx.select().from(feedComments).where(eq(feedComments.id, input.targetId));
      authorId = c!.authorId;
      body = c!.body;
    }
    if (authorId === adminId)
      throw new DomainError(
        'CONFLICT_OF_INTEREST',
        'Você não pode decidir sobre o seu próprio conteúdo',
        422,
      );
    if (open.some((r) => r.reporterId === adminId))
      throw new DomainError('CONFLICT_OF_INTEREST', 'Quem denunciou não pode decidir a denúncia', 422);
    await tx
      .update(feedReports)
      .set({ status: input.decision, decidedBy: adminId, decidedAt: now, note })
      .where(
        inArray(
          feedReports.id,
          open.map((r) => r.id),
        ),
      );
    if (input.decision === 'procedente') {
      if (input.targetType === 'post')
        await tx
          .update(feedPosts)
          .set({ status: 'removido', removedReason: note })
          .where(eq(feedPosts.id, input.targetId));
      else
        await tx.update(feedComments).set({ status: 'removido' }).where(eq(feedComments.id, input.targetId));
    }
    await tx.insert(auditLog).values({
      actorId: adminId,
      actorKind: 'user',
      action: 'feed.report_decided',
      entity: 'feed',
      entityId: input.targetId,
      oldData: null,
      newData: { targetType: input.targetType, decision: input.decision, note, reports: open.length },
    });
    return { authorId, body, reportIds: open.map((r) => r.id) };
  });

  let caseId: string | null = null;
  if (input.decision === 'procedente' && input.infractionTypeId) {
    const [u] = await db.select({ email: users.email }).from(users).where(eq(users.id, decided.authorId));
    const c = await openCase(
      db,
      adminId,
      {
        userEmail: u!.email,
        typeId: input.infractionTypeId,
        evidence: `Conteúdo do Feed removido por denúncia procedente: "${decided.body.slice(0, 200)}". ${note}`,
      },
      now,
    );
    caseId = c.id;
    await db.update(feedReports).set({ caseId }).where(inArray(feedReports.id, decided.reportIds));
  }
  return { ok: true, caseId };
}
