import {
  auditLog,
  feedComments,
  feedFollows,
  feedLikes,
  feedNotifications,
  feedPosts,
  feedReports,
  feedStories,
  feedStoryViews,
  profiles,
  users,
  type Db,
} from '@nd/db';
import {
  achievementById,
  autoPostOf,
  FEED_ASPECTS,
  hasBlockedTerm,
  mentionCandidates,
  MENTIONS_MAX,
  MINISTRIES,
  ministryTitle,
  type FeedAspect,
  type FeedMention,
  type FeedOverlay,
  type MediaAspect,
  STORY_ASPECT,
  type StoryBg,
  type StoryPoll,
} from '@nd/shared';
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { openCase } from './civic.js';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { getNumber, getSettings } from './settings.js';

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

/** Filtro automático: recusa textos com termo da lista `feed.blocked_words`. */
export async function assertAllowedText(db: Db, text: string) {
  const list = (await getSettings(db, ['feed.blocked_words']))['feed.blocked_words'];
  if (hasBlockedTerm(text, list))
    throw new DomainError('CONTENT_BLOCKED', 'O texto contém um termo que não é permitido no jogo', 422);
}

/** Acha as pessoas citadas com @. Vale o apelido mais longo que existir, sem diferença de maiúsculas. */
async function resolveMentions(db: Db, texts: string[]): Promise<FeedMention[]> {
  const spots = texts.flatMap(mentionCandidates).slice(0, MENTIONS_MAX * 2);
  if (!spots.length) return [];
  const lower = [...new Set(spots.flat().map((c) => c.toLowerCase()))];
  const rows = await db
    .select({ userId: profiles.userId, key: sql<string>`lower(${profiles.nickname})` })
    .from(profiles)
    .where(inArray(sql`lower(${profiles.nickname})`, lower));
  const byNick = new Map(rows.map((r) => [r.key, r.userId]));
  const out = new Map<string, FeedMention>();
  for (const options of spots) {
    const name = options.find((c) => byNick.has(c.toLowerCase()));
    if (name && out.size < MENTIONS_MAX) out.set(name, { userId: byNick.get(name.toLowerCase())!, name });
  }
  return [...out.values()];
}
/** Filtro de termos em tudo que a pessoa escreveu e, depois, as menções. */
async function checkTexts(db: Db, texts: string[]) {
  const all = texts.filter(Boolean);
  if (all.length) await assertAllowedText(db, all.join('\n'));
  return resolveMentions(db, all);
}
/** Um aviso por pessoa citada, menos para quem escreveu e para quem já é avisado de outro jeito. */
async function notifyMentions(
  tx: Tx,
  actorId: string,
  mentions: FeedMention[],
  where: { postId: string } | { storyId: string },
  skip?: string,
) {
  const who = new Set(mentions.map((m) => m.userId));
  who.delete(actorId);
  if (skip) who.delete(skip);
  if (who.size)
    await tx
      .insert(feedNotifications)
      .values([...who].map((userId) => ({ userId, kind: 'mencao' as const, actorId, ...where })));
}

/** Sugestões ao digitar @: quem a pessoa segue e, para os demais, só o apelido exato. */
export async function mentionPeople(db: Db, userId: string, query: string) {
  const q = query.trim().toLowerCase();
  const nick = sql`lower(${profiles.nickname})`;
  const followed = sql<boolean>`exists (select 1 from ${feedFollows} f where f.follower_id = ${userId} and f.followed_id = ${profiles.userId})`;
  const rows = await db
    .select({
      userId: profiles.userId,
      nickname: profiles.nickname,
      avatarKey: profiles.avatarKey,
      googlePicture: users.googlePicture,
      followed,
    })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(
      and(
        ne(profiles.userId, userId),
        or(and(followed, sql`starts_with(${nick}, ${q})`), sql`${nick} = ${q}`),
      ),
    )
    .orderBy(sql`${nick} <> ${q}`, asc(nick))
    .limit(8);
  return rows.map(({ avatarKey, googlePicture, ...r }) => ({
    ...r,
    hasAvatar: !!(avatarKey || googlePicture),
  }));
}

const startOfDay = (now: Date) => new Date(now.getTime() - DAY);

export async function createPost(
  db: Db,
  userId: string,
  body: string,
  now = new Date(),
  aspect: FeedAspect = '1:1',
  /** A foto virá logo depois: a legenda passa a ser opcional (estilo Instagram). */
  withImage = false,
  /** `medal` já vem conferida por `shareMedal`: nunca do cliente. */
  extra: { medal?: string; overlays?: FeedOverlay[] } = {},
) {
  if (!FEED_ASPECTS.includes(aspect)) throw new DomainError('BAD_ASPECT', 'Proporção inválida', 422);
  const text = withImage && !body.trim() ? '' : clean(body, POST_MAX, 'da publicação');
  await requireProfile(db, userId);
  const overlays = withImage ? (extra.overlays ?? []) : [];
  const mentions = await checkTexts(db, [text, ...overlays.map((o) => o.text)]);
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
      .values({
        authorId: userId,
        body: text,
        createdAt: now,
        aspect,
        medal: extra.medal ?? null,
        mentions,
        overlays,
      })
      .onConflictDoNothing()
      .returning();
    if (!row) throw new DomainError('MEDAL_SHARED', 'Você já mostrou esta medalha no Feed', 409);
    await notifyMentions(tx, userId, mentions, { postId: row.id });
    return { id: row.id };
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

/**
 * O autor muda a legenda. A foto e os elementos não mudam depois de publicados. Com denúncia aberta, a
 * edição espera a decisão, e o texto anterior fica na auditoria: editar não apaga a prova.
 */
export async function editPost(db: Db, userId: string, postId: string, body: string, now = new Date()) {
  const [first] = await db.select().from(feedPosts).where(eq(feedPosts.id, postId));
  if (!first || first.authorId !== userId || first.status !== 'publicado')
    throw new DomainError('NOT_FOUND', 'Publicação não encontrada', 404);
  if (first.ministry) throw new DomainError('OFFICIAL_POST', 'Publicação oficial não pode ser editada', 422);
  // A legenda só pode ficar vazia quando há foto ou medalha para mostrar.
  const text = (first.imageKey || first.medal) && !body.trim() ? '' : clean(body, POST_MAX, 'da publicação');
  const mentions = await checkTexts(db, [text, ...first.overlays.map((o) => o.text)]);
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(feedPosts).where(eq(feedPosts.id, postId)).for('update');
    if (!p || p.status !== 'publicado') throw new DomainError('NOT_FOUND', 'Publicação não encontrada', 404);
    const [reported] = await tx
      .select({ id: feedReports.id })
      .from(feedReports)
      .where(
        and(
          eq(feedReports.targetType, 'post'),
          eq(feedReports.targetId, postId),
          eq(feedReports.status, 'aberta'),
        ),
      )
      .limit(1);
    if (reported)
      throw new DomainError(
        'UNDER_REVIEW',
        'A moderação está analisando esta publicação. Edite depois.',
        409,
      );
    if (text === p.body) return { body: p.body, mentions: p.mentions, edited: !!p.editedAt };
    await tx.update(feedPosts).set({ body: text, mentions, editedAt: now }).where(eq(feedPosts.id, postId));
    const already = new Set(p.mentions.map((m) => m.userId));
    await notifyMentions(
      tx,
      userId,
      mentions.filter((m) => !already.has(m.userId)),
      { postId },
    );
    await tx.insert(auditLog).values({
      actorId: userId,
      actorKind: 'user',
      action: 'feed.post_edited',
      entity: 'feed',
      entityId: postId,
      oldData: { body: p.body },
      newData: { body: text },
    });
    return { body: text, mentions, edited: true };
  });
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

const medalOf = (id: string | null) => {
  const m = id ? achievementById(id) : null;
  return m ? { id: m.id, name: m.name, icon: m.icon, description: m.description } : null;
};

export interface FeedPost {
  id: string;
  body: string;
  hasImage: boolean;
  aspect: FeedAspect;
  edited: boolean;
  createdAt: string;
  /** Na publicação automática, `userId` vem vazio e o nome é o do ministério. */
  author: { userId: string; nickname: string; citizenNo: string; hasAvatar: boolean };
  /** Publicação automática do governo: a foto do aplicativo e o lugar no mapa. */
  auto: { art: string; route: string } | null;
  /** Nome do ministério quando é publicação oficial. */
  ministry: string | null;
  mentions: FeedMention[];
  overlays: FeedOverlay[];
  medal: { id: string; name: string; icon: string; description: string } | null;
  likes: number;
  comments: number;
  likedByMe: boolean;
  mine: boolean;
}

/** Feed em ordem cronológica inversa, paginado por cursor (`createdAt|id`). */
export async function listFeed(
  db: Db,
  viewerId: string,
  opts: {
    cursor?: string | undefined;
    limit?: number;
    authorId?: string | undefined;
    following?: boolean;
  } = {},
): Promise<{ items: FeedPost[]; nextCursor: string | null }> {
  const limit = Math.min(Math.max(opts.limit ?? 15, 1), 50);
  const hideAt = await getNumber(db, 'feed.reports_to_hide');
  // Publicação sem legenda e sem imagem (foto que falhou no envio) não aparece.
  const conds = [
    eq(feedPosts.status, 'publicado'),
    or(ne(feedPosts.body, ''), isNotNull(feedPosts.imageKey))!,
  ];
  if (opts.authorId) conds.push(eq(feedPosts.authorId, opts.authorId));
  // Aba Seguindo: quem a pessoa segue e ela mesma. Post oficial é do ministério, não do admin que o publicou.
  if (opts.following)
    conds.push(
      isNull(feedPosts.ministry),
      or(
        eq(feedPosts.authorId, viewerId),
        sql`exists (select 1 from ${feedFollows} f where f.follower_id = ${viewerId} and f.followed_id = ${feedPosts.authorId})`,
      )!,
    );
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
      googlePicture: users.googlePicture,
    })
    .from(feedPosts)
    .leftJoin(profiles, eq(profiles.userId, feedPosts.authorId))
    .leftJoin(users, eq(users.id, feedPosts.authorId))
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
    aspect: r.p.aspect as FeedAspect,
    edited: !!r.p.editedAt,
    createdAt: r.p.createdAt.toISOString(),
    author: {
      userId: r.p.authorId ?? '',
      nickname: r.nickname ?? ministryTitle(r.p.ministry ?? ''),
      citizenNo: r.citizenNo ?? '',
      hasAvatar: !!(r.avatarKey || r.googlePicture),
    },
    auto: r.p.autoKey ? autoPostOf(r.p.autoKey) : null,
    ministry: r.p.ministry ? (MINISTRIES.find((m) => m.id === r.p.ministry)?.name ?? r.p.ministry) : null,
    mentions: r.p.mentions,
    overlays: r.p.overlays,
    medal: medalOf(r.p.medal),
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
  const post = await visiblePost(db, postId);
  const del = await db
    .delete(feedLikes)
    .where(and(eq(feedLikes.postId, postId), eq(feedLikes.userId, userId)))
    .returning({ p: feedLikes.postId });
  let liked = false;
  if (!del.length) {
    await db.insert(feedLikes).values({ postId, userId }).onConflictDoNothing();
    liked = true;
    if (post.authorId && post.authorId !== userId)
      await db
        .insert(feedNotifications)
        .values({ userId: post.authorId, kind: 'curtida', postId, actorId: userId })
        .onConflictDoNothing();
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
  const mentions = await checkTexts(db, [text]);
  const post = await visiblePost(db, postId);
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
      .values({ postId, authorId: userId, body: text, createdAt: now, mentions })
      .returning({ id: feedComments.id });
    await notifyMentions(tx, userId, mentions, { postId }, post.authorId ?? undefined);
    if (post.authorId && post.authorId !== userId)
      await tx
        .insert(feedNotifications)
        .values({ userId: post.authorId, kind: 'comentario', postId, actorId: userId });
    return { id: row!.id };
  });
}

export async function listComments(db: Db, viewerId: string, postId: string) {
  await visiblePost(db, postId);
  const rows = await db
    .select({
      c: feedComments,
      nickname: profiles.nickname,
      citizenNo: profiles.citizenNo,
      avatarKey: profiles.avatarKey,
      googlePicture: users.googlePicture,
    })
    .from(feedComments)
    .innerJoin(profiles, eq(profiles.userId, feedComments.authorId))
    .innerJoin(users, eq(users.id, feedComments.authorId))
    .where(and(eq(feedComments.postId, postId), eq(feedComments.status, 'publicado')))
    .orderBy(asc(feedComments.createdAt))
    .limit(200);
  return rows.map((r) => ({
    id: r.c.id,
    body: r.c.body,
    createdAt: r.c.createdAt.toISOString(),
    mentions: r.c.mentions,
    author: {
      userId: r.c.authorId,
      nickname: r.nickname,
      citizenNo: r.citizenNo,
      hasAvatar: !!(r.avatarKey || r.googlePicture),
    },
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
  input: { targetType: 'post' | 'comment' | 'story'; targetId: string; reason: string },
) {
  const reason = clean(input.reason, 300, 'do motivo');
  let authorId: string | null;
  if (input.targetType === 'post') authorId = (await visiblePost(db, input.targetId)).authorId;
  else if (input.targetType === 'story') {
    const [st] = await db.select().from(feedStories).where(eq(feedStories.id, input.targetId));
    if (!st || st.status !== 'publicado') throw new DomainError('NOT_FOUND', 'Story não encontrado', 404);
    authorId = st.authorId;
  } else {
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

/** Tudo que foi escrito, inclusive por cima da mídia: é o que a moderação lê. */
const written = (c: { body: string; overlays: FeedOverlay[]; poll?: StoryPoll | null }) =>
  [c.body, ...c.overlays.map((o) => o.text), ...pollTexts(c.poll)].filter(Boolean).join('\n');
const pollTexts = (p?: StoryPoll | null) => (p ? [p.question, ...p.options] : []);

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
    let content: { body: string; authorId: string | null; hasImage: boolean; status: string } | null = null;
    if (first.targetType === 'post') {
      const [p] = await db.select().from(feedPosts).where(eq(feedPosts.id, first.targetId));
      if (p) content = { body: written(p), authorId: p.authorId, hasImage: !!p.imageKey, status: p.status };
    } else if (first.targetType === 'story') {
      const [st] = await db.select().from(feedStories).where(eq(feedStories.id, first.targetId));
      if (st)
        content = { body: written(st), authorId: st.authorId, hasImage: !!st.imageKey, status: st.status };
    } else {
      const [c] = await db.select().from(feedComments).where(eq(feedComments.id, first.targetId));
      if (c) content = { body: c.body, authorId: c.authorId, hasImage: false, status: c.status };
    }
    if (!content) continue;
    const [a] = content.authorId
      ? await db
          .select({ nickname: profiles.nickname, citizenNo: profiles.citizenNo, email: users.email })
          .from(profiles)
          .innerJoin(users, eq(users.id, profiles.userId))
          .where(eq(profiles.userId, content.authorId))
      : [];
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
    targetType: 'post' | 'comment' | 'story';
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
    let authorId: string | null;
    let body: string;
    if (input.targetType === 'post') {
      const [p] = await tx.select().from(feedPosts).where(eq(feedPosts.id, input.targetId));
      authorId = p!.authorId;
      body = written(p!);
    } else if (input.targetType === 'story') {
      const [st] = await tx.select().from(feedStories).where(eq(feedStories.id, input.targetId));
      authorId = st!.authorId;
      body = written(st!);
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
      else if (input.targetType === 'story')
        await tx.update(feedStories).set({ status: 'removido' }).where(eq(feedStories.id, input.targetId));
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
  // Publicação automática não tem autor para responder.
  if (input.decision === 'procedente' && input.infractionTypeId && decided.authorId) {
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

// ───────────────────────────── Publicações oficiais ─────────────────────────────

/** Administrador publica em nome de um ministério (aparece com selo "Oficial" e não conta no limite diário). */
export async function createOfficialPost(db: Db, adminId: string, ministryId: string, body: string) {
  const ministry = MINISTRIES.find((m) => m.id === ministryId);
  if (!ministry) throw new DomainError('MINISTRY_NOT_FOUND', 'Ministério não encontrado', 404);
  const text = clean(body, POST_MAX, 'da publicação');
  await requireProfile(db, adminId);
  const mentions = await resolveMentions(db, [text]);
  const [row] = await db
    .insert(feedPosts)
    .values({ authorId: adminId, body: text, ministry: ministry.id, mentions })
    .returning({ id: feedPosts.id });
  await db.insert(auditLog).values({
    actorId: adminId,
    actorKind: 'user',
    action: 'feed.official_post',
    entity: 'feed',
    entityId: row!.id,
    oldData: null,
    newData: { ministry: ministry.id },
  });
  return { id: row!.id };
}

// ───────────────────────────── Stories (24 h) ─────────────────────────────

export async function createStory(
  db: Db,
  userId: string,
  body: string,
  now = new Date(),
  overlays: FeedOverlay[] = [],
  extra: { bg?: StoryBg | undefined; poll?: StoryPoll | undefined } = {},
) {
  const text = body.trim();
  if (text.length > 150)
    throw new DomainError('TEXT_TOO_LONG', 'O texto do story passa de 150 caracteres', 422);
  await requireProfile(db, userId);
  const mentions = await checkTexts(db, [text, ...overlays.map((o) => o.text), ...pollTexts(extra.poll)]);
  const [hours, max] = await Promise.all([
    getNumber(db, 'feed.story_hours'),
    getNumber(db, 'feed.max_stories_per_day'),
  ]);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'feeds:' + userId}))`);
    const [{ n } = { n: 0 }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(feedStories)
      .where(and(eq(feedStories.authorId, userId), sql`${feedStories.createdAt} > ${startOfDay(now)}`));
    if (n >= max) throw new DomainError('STORY_LIMIT', `Limite de ${max} stories por dia atingido`, 429);
    const [row] = await tx
      .insert(feedStories)
      .values({
        authorId: userId,
        body: text,
        mentions,
        overlays,
        aspect: STORY_ASPECT,
        bg: extra.bg ?? null,
        poll: extra.poll ?? null,
        createdAt: now,
        expiresAt: new Date(now.getTime() + hours * 3_600_000),
      })
      .returning({ id: feedStories.id });
    await notifyMentions(tx, userId, mentions, { storyId: row!.id });
    return { id: row!.id };
  });
}

/** Anexa a imagem; um story precisa de texto ou imagem (checado ao listar: vazios não aparecem). */
export async function setStoryImage(db: Db, userId: string, storyId: string, key: string) {
  const [st] = await db.select().from(feedStories).where(eq(feedStories.id, storyId));
  if (!st || st.authorId !== userId) throw new DomainError('NOT_FOUND', 'Story não encontrado', 404);
  if (st.imageKey) throw new DomainError('IMAGE_EXISTS', 'O story já tem imagem', 409);
  await db.update(feedStories).set({ imageKey: key }).where(eq(feedStories.id, storyId));
}

export async function storyImageKey(db: Db, storyId: string, now = new Date()): Promise<string | null> {
  const [st] = await db.select().from(feedStories).where(eq(feedStories.id, storyId));
  return st && st.status === 'publicado' && st.expiresAt > now ? st.imageKey : null;
}

export async function removeOwnStory(db: Db, userId: string, storyId: string) {
  const r = await db
    .update(feedStories)
    .set({ status: 'removido' })
    .where(
      and(eq(feedStories.id, storyId), eq(feedStories.authorId, userId), eq(feedStories.status, 'publicado')),
    )
    .returning({ id: feedStories.id });
  if (!r.length) throw new DomainError('NOT_FOUND', 'Story não encontrado', 404);
  return { ok: true };
}

/** Story no ar para esta pessoa: publicado, dentro do prazo e não escondido por denúncias. */
async function liveStory(db: Db | Tx, viewerId: string, storyId: string, now: Date) {
  const hideAt = await getNumber(db, 'feed.reports_to_hide');
  const [st] = await db
    .select()
    .from(feedStories)
    .where(and(eq(feedStories.id, storyId), storyVisible(viewerId, hideAt, now)));
  if (!st) throw new DomainError('NOT_FOUND', 'Este story não está mais no ar', 404);
  return st;
}
const storyVisible = (viewerId: string, hideAt: number, now: Date) =>
  and(
    eq(feedStories.status, 'publicado'),
    gt(feedStories.expiresAt, now),
    or(
      eq(feedStories.authorId, viewerId),
      sql`(select count(*) from ${feedReports} r where r.target_type = 'story' and r.target_id = ${feedStories.id} and r.status = 'aberta') < ${hideAt}`,
    ),
  );

/** Marca o story como visto. O próprio autor não conta. */
export async function viewStory(db: Db, userId: string, storyId: string, now = new Date()) {
  const st = await liveStory(db, userId, storyId, now);
  if (st.authorId !== userId)
    await db.insert(feedStoryViews).values({ storyId, userId, createdAt: now }).onConflictDoNothing();
  return { ok: true };
}

/** Curte ou descurte um story. Só o autor fica sabendo, na lista de quem viu. */
export async function likeStory(db: Db, userId: string, storyId: string, liked: boolean, now = new Date()) {
  const st = await liveStory(db, userId, storyId, now);
  if (st.authorId === userId) throw new DomainError('OWN_STORY', 'Este story é seu', 422);
  await db
    .insert(feedStoryViews)
    .values({ storyId, userId, liked, createdAt: now })
    .onConflictDoUpdate({ target: [feedStoryViews.storyId, feedStoryViews.userId], set: { liked } });
  return { liked };
}

async function pollResult(db: Db, storyId: string): Promise<[number, number]> {
  const rows = await db
    .select({ vote: feedStoryViews.vote, n: sql<number>`count(*)::int` })
    .from(feedStoryViews)
    .where(and(eq(feedStoryViews.storyId, storyId), isNotNull(feedStoryViews.vote)))
    .groupBy(feedStoryViews.vote);
  const of = (v: number) => rows.find((r) => r.vote === v)?.n ?? 0;
  return [of(0), of(1)];
}

/** Responde a enquete: uma vez por pessoa, sem trocar. */
export async function voteStory(db: Db, userId: string, storyId: string, option: 0 | 1, now = new Date()) {
  const st = await liveStory(db, userId, storyId, now);
  if (!st.poll) throw new DomainError('NO_POLL', 'Este story não tem enquete', 422);
  if (st.authorId === userId) throw new DomainError('OWN_STORY', 'Você não vota na própria enquete', 422);
  const r = await db
    .insert(feedStoryViews)
    .values({ storyId, userId, vote: option, createdAt: now })
    .onConflictDoUpdate({
      target: [feedStoryViews.storyId, feedStoryViews.userId],
      set: { vote: option },
      setWhere: isNull(feedStoryViews.vote),
    })
    .returning({ vote: feedStoryViews.vote });
  if (!r.length) throw new DomainError('ALREADY_VOTED', 'Você já respondeu a esta enquete', 409);
  return { vote: option, votes: await pollResult(db, storyId) };
}

/** Quem viu o story: só o autor consulta. O voto na enquete não aparece por pessoa. */
export async function storyViewers(db: Db, userId: string, storyId: string) {
  const [st] = await db.select().from(feedStories).where(eq(feedStories.id, storyId));
  if (!st || st.authorId !== userId || st.status !== 'publicado')
    throw new DomainError('NOT_FOUND', 'Story não encontrado', 404);
  const rows = await db
    .select({
      userId: profiles.userId,
      nickname: profiles.nickname,
      avatarKey: profiles.avatarKey,
      googlePicture: users.googlePicture,
      liked: feedStoryViews.liked,
    })
    .from(feedStoryViews)
    .innerJoin(profiles, eq(profiles.userId, feedStoryViews.userId))
    .innerJoin(users, eq(users.id, feedStoryViews.userId))
    .where(eq(feedStoryViews.storyId, storyId))
    .orderBy(desc(feedStoryViews.liked), desc(feedStoryViews.createdAt))
    .limit(200);
  return rows.map(({ avatarKey, googlePicture, ...r }) => ({
    ...r,
    hasAvatar: !!(avatarKey || googlePicture),
  }));
}

/** Stories ativos por autor: o seu primeiro, depois quem tem novidade. Sem story vazio. */
export async function listStories(db: Db, viewerId: string, now = new Date()) {
  const hideAt = await getNumber(db, 'feed.reports_to_hide');
  const rows = await db
    .select({
      s: feedStories,
      nickname: profiles.nickname,
      avatarKey: profiles.avatarKey,
      googlePicture: users.googlePicture,
    })
    .from(feedStories)
    .innerJoin(profiles, eq(profiles.userId, feedStories.authorId))
    .innerJoin(users, eq(users.id, feedStories.authorId))
    .where(storyVisible(viewerId, hideAt, now))
    .orderBy(asc(feedStories.createdAt));
  const ids = rows.map((r) => r.s.id);
  const [mineViews, counts] = ids.length
    ? await Promise.all([
        db
          .select()
          .from(feedStoryViews)
          .where(and(eq(feedStoryViews.userId, viewerId), inArray(feedStoryViews.storyId, ids))),
        db
          .select({
            id: feedStoryViews.storyId,
            views: sql<number>`count(*)::int`,
            a: sql<number>`(count(*) filter (where ${feedStoryViews.vote} = 0))::int`,
            b: sql<number>`(count(*) filter (where ${feedStoryViews.vote} = 1))::int`,
          })
          .from(feedStoryViews)
          .where(inArray(feedStoryViews.storyId, ids))
          .groupBy(feedStoryViews.storyId),
      ])
    : [[], []];
  const seenBy = new Map(mineViews.map((v) => [v.storyId, v]));
  const countOf = new Map(counts.map((c) => [c.id, c]));
  const groups = new Map<
    string,
    {
      userId: string;
      nickname: string;
      hasAvatar: boolean;
      mine: boolean;
      /** Já viu todos os stories desta pessoa. */
      seen: boolean;
      items: {
        id: string;
        body: string;
        mentions: FeedMention[];
        overlays: FeedOverlay[];
        hasImage: boolean;
        aspect: MediaAspect;
        bg: StoryBg | null;
        /** `votes` só vem para quem já votou e para o autor. */
        poll: (StoryPoll & { myVote: number | null; votes: [number, number] | null }) | null;
        seen: boolean;
        liked: boolean;
        /** Só o autor recebe. */
        views: number | null;
        createdAt: string;
        mine: boolean;
      }[];
    }
  >();
  for (const r of rows) {
    if (!r.s.body && !r.s.imageKey && !r.s.overlays.length && !r.s.poll) continue;
    const own = r.s.authorId === viewerId;
    const v = seenBy.get(r.s.id);
    const c = countOf.get(r.s.id);
    const g = groups.get(r.s.authorId) ?? {
      userId: r.s.authorId,
      nickname: r.nickname,
      hasAvatar: !!(r.avatarKey || r.googlePicture),
      mine: own,
      seen: true,
      items: [],
    };
    if (!own && !v) g.seen = false;
    g.items.push({
      id: r.s.id,
      body: r.s.body,
      mentions: r.s.mentions,
      overlays: r.s.overlays,
      hasImage: !!r.s.imageKey,
      aspect: r.s.aspect as MediaAspect,
      bg: r.s.bg as StoryBg | null,
      poll: r.s.poll
        ? {
            ...r.s.poll,
            myVote: v?.vote ?? null,
            votes: own || v?.vote != null ? [c?.a ?? 0, c?.b ?? 0] : null,
          }
        : null,
      seen: own || !!v,
      liked: v?.liked ?? false,
      views: own ? (c?.views ?? 0) : null,
      createdAt: r.s.createdAt.toISOString(),
      mine: own,
    });
    groups.set(r.s.authorId, g);
  }
  return [...groups.values()].sort(
    (a, b) => Number(b.mine) - Number(a.mine) || Number(a.seen) - Number(b.seen),
  );
}

// ───────────────────────────── Notificações ─────────────────────────────

/** Aviso de algo que saiu do ar (apagado, moderado ou foto que falhou no envio) não aparece nem conta. */
const stillThere = sql`(${feedNotifications.postId} is null or exists (
    select 1 from ${feedPosts} p where p.id = ${feedNotifications.postId} and p.status = 'publicado'))
  and (${feedNotifications.storyId} is null or exists (
    select 1 from ${feedStories} s where s.id = ${feedNotifications.storyId} and s.status = 'publicado'))`;

export async function feedNotificationCount(db: Db, userId: string) {
  const [{ n } = { n: 0 }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(feedNotifications)
    .where(and(eq(feedNotifications.userId, userId), isNull(feedNotifications.readAt), stillThere));
  return n;
}

export async function listFeedNotifications(db: Db, userId: string) {
  const rows = await db
    .select({
      n: feedNotifications,
      nickname: profiles.nickname,
      avatarKey: profiles.avatarKey,
      googlePicture: users.googlePicture,
      body: feedPosts.body,
    })
    .from(feedNotifications)
    .innerJoin(profiles, eq(profiles.userId, feedNotifications.actorId))
    .innerJoin(users, eq(users.id, feedNotifications.actorId))
    .leftJoin(feedPosts, eq(feedPosts.id, feedNotifications.postId))
    .where(and(eq(feedNotifications.userId, userId), stillThere))
    .orderBy(desc(feedNotifications.createdAt))
    .limit(50);
  return rows.map((r) => ({
    id: r.n.id,
    kind: r.n.kind,
    postId: r.n.postId,
    story: !!r.n.storyId,
    actorId: r.n.actorId,
    actor: r.nickname,
    hasAvatar: !!(r.avatarKey || r.googlePicture),
    excerpt: (r.body ?? '').slice(0, 80),
    createdAt: r.n.createdAt.toISOString(),
    read: !!r.n.readAt,
  }));
}

export async function markFeedNotificationsRead(db: Db, userId: string) {
  await db
    .update(feedNotifications)
    .set({ readAt: sql`now()` })
    .where(and(eq(feedNotifications.userId, userId), isNull(feedNotifications.readAt)));
  return { ok: true };
}

// ───────────────────────────── Seguir ─────────────────────────────

/** Segue ou deixa de seguir. Repetir não muda nada, e o aviso de novo seguidor sai uma vez só por pessoa. */
export async function setFollow(db: Db, userId: string, targetId: string, follow: boolean) {
  if (userId === targetId) throw new DomainError('SELF_FOLLOW', 'Você não pode seguir a si mesmo', 422);
  await requireProfile(db, userId);
  const [target] = await db
    .select({ id: profiles.userId })
    .from(profiles)
    .where(eq(profiles.userId, targetId));
  if (!target) throw new DomainError('NOT_FOUND', 'Cidadão não encontrado', 404);
  await db.transaction(async (tx) => {
    if (!follow) {
      await tx
        .delete(feedFollows)
        .where(and(eq(feedFollows.followerId, userId), eq(feedFollows.followedId, targetId)));
      return;
    }
    const r = await tx
      .insert(feedFollows)
      .values({ followerId: userId, followedId: targetId })
      .onConflictDoNothing()
      .returning({ id: feedFollows.followedId });
    if (r.length)
      await tx
        .insert(feedNotifications)
        .values({ userId: targetId, kind: 'seguidor', actorId: userId })
        .onConflictDoNothing();
  });
  return { following: follow };
}

// ───────────────────────────── Perfil público ─────────────────────────────

/** Perfil público mínimo: apelido, número de cidadão quantas publicações e seguidores. O resto segue a privacidade do perfil. */
export async function publicProfile(db: Db, viewerId: string, userId: string) {
  const [row] = await db
    .select({ p: profiles, googlePicture: users.googlePicture })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(eq(profiles.userId, userId));
  if (!row) throw new DomainError('NOT_FOUND', 'Cidadão não encontrado', 404);
  const { p, googlePicture } = row;
  const [{ n } = { n: 0 }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(feedPosts)
    .where(and(eq(feedPosts.authorId, userId), eq(feedPosts.status, 'publicado')));
  const [f] = await db
    .select({
      followers: sql<number>`count(*) filter (where ${feedFollows.followedId} = ${userId})::int`,
      following: sql<number>`count(*) filter (where ${feedFollows.followerId} = ${userId})::int`,
      mine: sql<number>`count(*) filter (where ${feedFollows.followerId} = ${viewerId} and ${feedFollows.followedId} = ${userId})::int`,
    })
    .from(feedFollows)
    .where(or(eq(feedFollows.followedId, userId), eq(feedFollows.followerId, userId)));
  return {
    /** Só os números: a lista de quem segue quem não é pública. */
    followers: f?.followers ?? 0,
    following: f?.following ?? 0,
    followedByMe: (f?.mine ?? 0) > 0,
    me: viewerId === userId,
    userId,
    nickname: p.nickname,
    citizenNo: p.citizenNo,
    hasAvatar: !!(p.avatarKey || googlePicture),
    posts: n,
    since: p.createdAt.toISOString(),
    /** Só com a permissão da pessoa (Perfil → privacidade); ela mesma sempre vê. */
    showMedals: viewerId === userId || !!(p.privacy as { showMerits?: boolean } | null)?.showMerits,
    medalsPublic: !!(p.privacy as { showMerits?: boolean } | null)?.showMerits,
  };
}
