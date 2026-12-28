import {
  addComment,
  createOfficialPost,
  createStory,
  editPost,
  likeStory,
  storyViewers,
  viewStory,
  voteStory,
  listFeedNotifications,
  listStories,
  markFeedNotificationsRead,
  achievements,
  mentionPeople,
  publicMedals,
  publicProfile,
  shareMedal,
  setFollow,
  removeOwnStory,
  setStoryImage,
  storyImageKey,
  decideReports,
  listComments,
  listFeed,
  moderationQueue,
  postImageKey,
  createPost,
  removeOwnComment,
  removeGovPost,
  removeOwnPost,
  reportContent,
  setPostImage,
  toggleLike,
} from '@nd/core';
import { ACHIEVEMENT_IDS, FEED_ASPECTS, overlaysSchema, pollSchema, STORY_BG_IDS } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import { ApiError } from '../errors.js';
import { ImageRejected } from '../integrations/r2.js';
import type { AuthGuards } from '../plugins/auth.js';

/** Feed dos cidadãos (doc 28). */
export async function feedRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  const id = (req: { params: unknown }) => z.object({ id: z.uuid() }).parse(req.params).id;

  app.get('/feed', citizen, async (req) => {
    const q = z
      .object({
        cursor: z.string().max(80).optional(),
        author: z.uuid().optional(),
        following: z.literal('1').optional(),
        limit: z.coerce.number().int().min(1).max(50).optional(),
      })
      .parse(req.query);
    return listFeed(ctx.db, req.user!.id, {
      cursor: q.cursor,
      authorId: q.author,
      following: q.following === '1',
      limit: q.limit ?? 15,
    });
  });

  app.post(
    '/feed/posts',
    { ...citizen, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (req) => {
      const b = z
        .object({
          body: z.string().max(2000),
          aspect: z.enum(FEED_ASPECTS).default('1:1'),
          withImage: z.boolean().default(false),
          overlays: overlaysSchema.default([]),
        })
        .parse(req.body);
      return createPost(ctx.db, req.user!.id, b.body, new Date(), b.aspect, b.withImage, {
        overlays: b.overlays,
      });
    },
  );

  app.post(
    '/feed/posts/:id/image',
    { ...citizen, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req) => {
      if (!ctx.r2) throw new ApiError(503, 'STORAGE_UNAVAILABLE', 'Envio de imagens indisponível');
      const postId = id(req);
      const file = await req.file();
      if (!file) throw new ApiError(400, 'FILE_REQUIRED', 'Envie uma imagem');
      const buf = await file.toBuffer();
      try {
        const img = await ctx.r2.putImage(`feed/${req.user!.id}`, buf);
        await setPostImage(ctx.db, req.user!.id, postId, img.key);
        return { ok: true };
      } catch (e) {
        if (e instanceof ImageRejected) throw new ApiError(400, 'IMAGE_REJECTED', e.message);
        throw e;
      }
    },
  );

  app.get('/media/feed/:id', async (req, reply) => {
    const key = await postImageKey(ctx.db, id(req));
    if (!key || !ctx.r2) throw new ApiError(404, 'NOT_FOUND', 'Sem imagem');
    reply.header('Cache-Control', 'private, max-age=240');
    return reply.redirect(ctx.r2.publicUrl(key) ?? (await ctx.r2.signedGetUrl(key, 300)));
  });

  app.patch(
    '/feed/posts/:id',
    { ...citizen, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (req) => {
      const { body } = z.object({ body: z.string().max(2000) }).parse(req.body);
      return editPost(ctx.db, req.user!.id, id(req), body);
    },
  );
  app.delete('/feed/posts/:id', citizen, async (req) => removeOwnPost(ctx.db, req.user!.id, id(req)));
  app.post('/feed/posts/:id/like', citizen, async (req) => toggleLike(ctx.db, req.user!.id, id(req)));
  app.get('/feed/posts/:id/comments', citizen, async (req) => ({
    items: await listComments(ctx.db, req.user!.id, id(req)),
  }));
  app.post(
    '/feed/posts/:id/comments',
    { ...citizen, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (req) => {
      const { body } = z.object({ body: z.string() }).parse(req.body);
      return addComment(ctx.db, req.user!.id, id(req), body);
    },
  );
  app.delete('/feed/comments/:id', citizen, async (req) => removeOwnComment(ctx.db, req.user!.id, id(req)));

  app.post(
    '/feed/report',
    { ...citizen, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (req) =>
      reportContent(
        ctx.db,
        req.user!.id,
        z
          .object({
            targetType: z.enum(['post', 'comment', 'story']),
            targetId: z.uuid(),
            reason: z.string(),
          })
          .parse(req.body),
      ),
  );

  // Stories de 24 h
  app.get('/feed/stories', citizen, async (req) => ({ items: await listStories(ctx.db, req.user!.id) }));
  app.post(
    '/feed/stories',
    { ...citizen, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (req) => {
      const b = z
        .object({
          body: z.string().max(400).default(''),
          overlays: overlaysSchema.default([]),
          bg: z.enum(STORY_BG_IDS).optional(),
          poll: pollSchema.optional(),
        })
        .parse(req.body ?? {});
      return createStory(ctx.db, req.user!.id, b.body, new Date(), b.overlays, { bg: b.bg, poll: b.poll });
    },
  );
  app.post(
    '/feed/stories/:id/image',
    { ...citizen, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req) => {
      if (!ctx.r2) throw new ApiError(503, 'STORAGE_UNAVAILABLE', 'Envio de imagens indisponível');
      const storyId = id(req);
      const file = await req.file();
      if (!file) throw new ApiError(400, 'FILE_REQUIRED', 'Envie uma imagem');
      const buf = await file.toBuffer();
      try {
        const img = await ctx.r2.putImage(`stories/${req.user!.id}`, buf);
        await setStoryImage(ctx.db, req.user!.id, storyId, img.key);
        return { ok: true };
      } catch (e) {
        if (e instanceof ImageRejected) throw new ApiError(400, 'IMAGE_REJECTED', e.message);
        throw e;
      }
    },
  );
  app.get('/media/story/:id', async (req, reply) => {
    const key = await storyImageKey(ctx.db, id(req));
    if (!key || !ctx.r2) throw new ApiError(404, 'NOT_FOUND', 'Sem imagem');
    reply.header('Cache-Control', 'private, max-age=240');
    return reply.redirect(ctx.r2.publicUrl(key) ?? (await ctx.r2.signedGetUrl(key, 300)));
  });
  app.post('/feed/stories/:id/view', citizen, async (req) => viewStory(ctx.db, req.user!.id, id(req)));
  app.put('/feed/stories/:id/like', citizen, async (req) => {
    const { liked } = z.object({ liked: z.boolean() }).parse(req.body);
    return likeStory(ctx.db, req.user!.id, id(req), liked);
  });
  app.post('/feed/stories/:id/vote', citizen, async (req) => {
    const { option } = z.object({ option: z.union([z.literal(0), z.literal(1)]) }).parse(req.body);
    return voteStory(ctx.db, req.user!.id, id(req), option);
  });
  app.get('/feed/stories/:id/viewers', citizen, async (req) => ({
    items: await storyViewers(ctx.db, req.user!.id, id(req)),
  }));
  app.delete('/feed/stories/:id', citizen, async (req) => removeOwnStory(ctx.db, req.user!.id, id(req)));

  // Sugestões de @
  app.get(
    '/feed/people',
    { ...citizen, config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (req) => {
      const { q } = z.object({ q: z.string().max(30).default('') }).parse(req.query);
      return { items: await mentionPeople(ctx.db, req.user!.id, q) };
    },
  );

  // Notificações e perfil público
  app.get('/feed/notifications', citizen, async (req) => ({
    items: await listFeedNotifications(ctx.db, req.user!.id),
  }));
  app.post('/feed/notifications/read', citizen, async (req) =>
    markFeedNotificationsRead(ctx.db, req.user!.id),
  );
  app.get('/feed/profile/:id', citizen, async (req) => {
    const { showMedals, ...p } = await publicProfile(ctx.db, req.user!.id, id(req));
    return { ...p, medals: showMedals ? await publicMedals(ctx.db, p.userId) : null };
  });
  app.get('/medals', citizen, async (req) => ({ items: await achievements(ctx.db, req.user!.id) }));
  app.post(
    '/medals/share',
    { ...citizen, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req) => {
      const { medal } = z.object({ medal: z.enum(ACHIEVEMENT_IDS) }).parse(req.body);
      return shareMedal(ctx.db, req.user!.id, medal);
    },
  );
  app.put('/feed/follow/:id', citizen, async (req) => setFollow(ctx.db, req.user!.id, id(req), true));
  app.delete('/feed/follow/:id', citizen, async (req) => setFollow(ctx.db, req.user!.id, id(req), false));

  // Moderação (admin)
  app.post('/admin/feed/official', { preHandler: ctx.guards.admin }, async (req) => {
    const b = z.object({ ministry: z.string().max(40), body: z.string() }).parse(req.body);
    return createOfficialPost(ctx.db, req.user!.id, b.ministry, b.body);
  });
  app.delete('/admin/feed/auto/:id', { preHandler: ctx.guards.admin }, async (req) =>
    removeGovPost(ctx.db, req.user!.id, id(req)),
  );
  app.get('/admin/feed/reports', { preHandler: ctx.guards.admin }, async () => ({
    items: await moderationQueue(ctx.db),
  }));
  app.post('/admin/feed/reports/decide', { preHandler: ctx.guards.admin }, async (req) =>
    decideReports(
      ctx.db,
      req.user!.id,
      z
        .object({
          targetType: z.enum(['post', 'comment', 'story']),
          targetId: z.uuid(),
          decision: z.enum(['procedente', 'improcedente']),
          note: z.string(),
          infractionTypeId: z.string().max(80).optional(),
        })
        .parse(req.body),
    ),
  );
}
