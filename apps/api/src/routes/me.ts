import { civicScore, completeOnboarding, DEFAULT_PRIVACY, getSettings, type Privacy } from '@nd/core';
import { auditLog, meritAwards, profiles, TRAJECTORIES, users, xpEvents } from '@nd/db';
import { and, eq, isNotNull, ne, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { parseIdentifier } from '../auth/identifiers.js';
import type { DomainContext } from '../context.js';
import { ApiError } from '../errors.js';
import { ImageRejected } from '../integrations/r2.js';
import type { AuthGuards } from '../plugins/auth.js';

const text = (max: number) => z.string().trim().max(max);
const profileFields = {
  name: text(80).min(2),
  nickname: text(30)
    .min(2)
    .regex(/^[\p{L}\p{N}_.\- ]+$/u, 'Use letras, números, ponto, hífen ou _'),
  bio: text(280).default(''),
  interests: z.array(text(30).min(1)).max(10).default([]),
};
const privacySchema = z.object({
  showProfile: z.boolean(),
  showBalance: z.boolean(),
  showIlc: z.boolean(),
  showIcf: z.boolean(),
  showMerits: z.boolean(),
  showNameOnPlot: z.boolean(),
});

type ClassBand = { cls: string; min: number; label: string };
function classify(score: number, bands: ClassBand[]) {
  const b = [...bands].sort((x, y) => y.min - x.min).find((x) => score >= x.min);
  return b ? { cls: b.cls, label: b.label } : null;
}

export async function meRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const { guards } = ctx;

  async function avatarUrl(userId: string, key: string | null, google: string | null) {
    // Cada foto tem chave nova. Com ela no endereço, o aparelho não mostra a anterior que guardou.
    if (key && ctx.r2)
      return ctx.r2.publicUrl(key) ?? `/api/v1/media/avatar/${userId}?v=${key.split('/').pop()!.slice(0, 8)}`;
    return google;
  }

  app.get('/me', { preHandler: guards.authenticate }, async (req) => {
    const [u] = await ctx.db.select().from(users).where(eq(users.id, req.user!.id));
    const [p] = await ctx.db.select().from(profiles).where(eq(profiles.userId, u!.id));
    const uid = u!.id;
    const [s, ilc, icf, [merit], [xp]] = await Promise.all([
      getSettings(ctx.db, ['civic.classes']),
      civicScore(ctx.db, uid),
      civicScore(ctx.db, uid, 'sift'),
      ctx.db
        .select({ n: sql<number>`coalesce(sum(${meritAwards.pmc}), 0)::int` })
        .from(meritAwards)
        .where(eq(meritAwards.userId, uid)),
      ctx.db
        .select({ n: sql<number>`coalesce(sum(${xpEvents.xp}), 0)::int` })
        .from(xpEvents)
        .where(and(eq(xpEvents.userId, uid), ne(xpEvents.source, 'troca'))),
    ]);
    return {
      user: {
        id: u!.id,
        email: u!.email,
        phone: u!.phoneVerifiedAt ? u!.phone : null,
        roles: u!.roles,
        createdAt: u!.createdAt.toISOString(),
      },
      onboarded: !!u!.onboardedAt,
      profile: p
        ? {
            citizenNo: p.citizenNo,
            name: p.name,
            nickname: p.nickname,
            bio: p.bio,
            interests: p.interests,
            trajectory: p.trajectory,
            nationality: p.nationality,
            privacy: { ...DEFAULT_PRIVACY, ...(p.privacy as Partial<Privacy>) },
            avatarUrl: await avatarUrl(u!.id, p.avatarKey, u!.googlePicture),
            issuedAt: p.createdAt.toISOString(),
          }
        : null,
      avatarHint: u!.googlePicture,
      // Os mesmos números de Justiça e Carreiras; o XP soma todas as carreiras, sem contar de novo o que mudou de carreira.
      indicators: {
        ilc: { score: ilc.score, ...classify(ilc.score, s['civic.classes'] as ClassBand[]) },
        icf: { score: icf.score },
        pmc: merit!.n,
        xp: xp!.n,
      },
    };
  });

  app.post('/me/onboarding', { preHandler: guards.authenticate }, async (req) => {
    const body = z
      .object({
        ...profileFields,
        trajectory: z.enum(TRAJECTORIES),
        birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        acceptTerms: z.literal(true, { error: 'É preciso aceitar os termos' }),
      })
      .parse(req.body);
    const taken = await ctx.db
      .select({ id: profiles.userId })
      .from(profiles)
      .where(
        and(
          sql`lower(${profiles.nickname}) = ${body.nickname.toLowerCase()}`,
          ne(profiles.userId, req.user!.id),
        ),
      );
    if (taken.length) throw new ApiError(409, 'NICKNAME_TAKEN', 'Apelido já em uso');
    const r = await completeOnboarding(ctx.db, req.user!.id, body, { tz: ctx.tz });
    return r;
  });

  app.patch('/me/profile', { preHandler: guards.citizen }, async (req) => {
    const body = z.object(profileFields).partial().parse(req.body);
    if (body.nickname) {
      const taken = await ctx.db
        .select({ id: profiles.userId })
        .from(profiles)
        .where(
          and(
            sql`lower(${profiles.nickname}) = ${body.nickname.toLowerCase()}`,
            ne(profiles.userId, req.user!.id),
          ),
        );
      if (taken.length) throw new ApiError(409, 'NICKNAME_TAKEN', 'Apelido já em uso');
    }
    await ctx.db
      .update(profiles)
      .set({ ...body, updatedAt: sql`now()` })
      .where(eq(profiles.userId, req.user!.id));
    return { ok: true };
  });

  app.put('/me/privacy', { preHandler: guards.citizen }, async (req) => {
    const privacy = privacySchema.parse({ ...DEFAULT_PRIVACY, ...(req.body as object) });
    await ctx.db
      .update(profiles)
      .set({ privacy, updatedAt: sql`now()` })
      .where(eq(profiles.userId, req.user!.id));
    return { privacy };
  });

  // Telefone opcional: verificado por código no WhatsApp; a partir daí, os códigos de login vão por lá.
  app.post(
    '/me/phone',
    {
      preHandler: guards.authenticate,
      config: { rateLimit: { max: ctx.authRateLimitPerMinute ?? 5, timeWindow: '1 minute' } },
    },
    async (req) => {
      const body = z.object({ phone: z.string().min(8).max(25) }).parse(req.body);
      const id = parseIdentifier(body.phone);
      if (!id || id.kind !== 'phone') throw new ApiError(400, 'INVALID_PHONE', 'Celular inválido');
      const used = await ctx.db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.phone, id.value), isNotNull(users.phoneVerifiedAt), ne(users.id, req.user!.id)));
      if (used.length) throw new ApiError(409, 'PHONE_IN_USE', 'Este número já está em outra conta');
      const r = await ctx.otp.request(id, { purpose: 'phone_verify', userId: req.user!.id });
      return { sent: true, channel: r.channel, to: r.to };
    },
  );

  app.post(
    '/me/phone/verify',
    {
      preHandler: guards.authenticate,
      config: { rateLimit: { max: ctx.authRateLimitPerMinute ?? 10, timeWindow: '1 minute' } },
    },
    async (req) => {
      const body = z.object({ phone: z.string().min(8).max(25), code: z.string().trim() }).parse(req.body);
      const id = parseIdentifier(body.phone);
      if (!id || id.kind !== 'phone') throw new ApiError(400, 'INVALID_PHONE', 'Celular inválido');
      await ctx.otp.verify(id, body.code, { purpose: 'phone_verify', userId: req.user!.id });
      try {
        await ctx.db
          .update(users)
          .set({ phone: id.value, phoneVerifiedAt: sql`now()` })
          .where(eq(users.id, req.user!.id));
      } catch {
        throw new ApiError(409, 'PHONE_IN_USE', 'Este número já está em outra conta');
      }
      await ctx.db.insert(auditLog).values({
        actorId: req.user!.id,
        actorKind: 'user',
        action: 'phone.verified',
        entity: 'user',
        entityId: req.user!.id,
      });
      return { phone: id.value };
    },
  );

  app.delete('/me/phone', { preHandler: guards.authenticate }, async (req) => {
    await ctx.db.update(users).set({ phone: null, phoneVerifiedAt: null }).where(eq(users.id, req.user!.id));
    return { ok: true };
  });

  app.post(
    '/me/avatar',
    { preHandler: guards.citizen, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req) => {
      if (!ctx.r2) throw new ApiError(503, 'STORAGE_UNAVAILABLE', 'Envio de imagens indisponível');
      const file = await req.file();
      if (!file) throw new ApiError(400, 'FILE_REQUIRED', 'Envie uma imagem');
      const buf = await file.toBuffer();
      try {
        const img = await ctx.r2.putImage(`avatars/${req.user!.id}`, buf);
        await ctx.db
          .update(profiles)
          .set({ avatarKey: img.key, updatedAt: sql`now()` })
          .where(eq(profiles.userId, req.user!.id));
        return { avatarUrl: await avatarUrl(req.user!.id, img.key, null) };
      } catch (e) {
        if (e instanceof ImageRejected) throw new ApiError(400, 'IMAGE_REJECTED', e.message);
        throw e;
      }
    },
  );

  app.get('/media/avatar/:userId', async (req, reply) => {
    const { userId } = z.object({ userId: z.uuid() }).parse(req.params);
    const [p] = await ctx.db
      .select({ key: profiles.avatarKey, googlePicture: users.googlePicture })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.userId))
      .where(eq(profiles.userId, userId));
    const url =
      p?.key && ctx.r2
        ? (ctx.r2.publicUrl(p.key) ?? (await ctx.r2.signedGetUrl(p.key, 300)))
        : p?.googlePicture;
    if (!url) throw new ApiError(404, 'NOT_FOUND', 'Sem avatar');
    reply.header('Cache-Control', 'private, max-age=240');
    return reply.redirect(url);
  });
}
