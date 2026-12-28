import { users } from '@nd/db';
import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { AuthGuards } from '../plugins/auth.js';
import { findByPhone, parseIdentifier } from '../auth/identifiers.js';
import {
  clearHandoffCookie,
  clearRefreshCookie,
  findOrCreateByEmail,
  HANDOFF_COOKIE,
  HANDOFF_SECONDS,
  REFRESH_COOKIE,
  setHandoffCookie,
  setRefreshCookie,
  startSession,
} from '../auth/session.js';
import {
  ACCESS_TTL_SECONDS,
  issueRefresh,
  revokeRefreshToken,
  revokeUnused,
  rotateRefresh,
} from '../auth/tokens.js';
import type { DomainContext } from '../context.js';
import { ApiError } from '../errors.js';

/** Rotas de cookie exigem um cabeçalho próprio: força preflight de CORS e bloqueia CSRF por formulário. */
function requireClientHeader(req: FastifyRequest) {
  if (!req.headers['x-nd-client'])
    throw new ApiError(400, 'CLIENT_HEADER_REQUIRED', 'Cabeçalho X-ND-Client ausente');
}

function ignoreDenied(e: unknown): null {
  if (e instanceof ApiError && e.status === 401) return null;
  throw e;
}

export async function authRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const { guards } = ctx;
  const strict = { config: { rateLimit: { max: ctx.authRateLimitPerMinute ?? 10, timeWindow: '1 minute' } } };
  app.post('/otp/request', strict, async (req) => {
    const body = z.object({ identifier: z.string().min(3).max(254) }).parse(req.body);
    const id = parseIdentifier(body.identifier);
    if (!id) throw new ApiError(400, 'INVALID_IDENTIFIER', 'Informe um e-mail ou celular válido');
    const r = await ctx.otp.request(id);
    return { sent: true, channel: r.channel, to: r.to };
  });

  app.post('/otp/verify', strict, async (req, reply) => {
    const body = z
      .object({ identifier: z.string().min(3).max(254), code: z.string().trim() })
      .parse(req.body);
    const id = parseIdentifier(body.identifier);
    if (!id) throw new ApiError(400, 'INVALID_IDENTIFIER', 'Informe um e-mail ou celular válido');
    const sentTo = await ctx.otp.verify(id, body.code);
    let user;
    if (id.kind === 'email') {
      user = await findOrCreateByEmail(ctx, id.value);
    } else {
      user = await findByPhone(ctx.db, id.value);
      if (!user || user.id !== sentTo) throw new ApiError(400, 'OTP_INVALID', 'Código inválido ou expirado');
    }
    return startSession(ctx, req, reply, user);
  });

  app.post('/google', strict, async (req, reply) => {
    if (!ctx.google) throw new ApiError(503, 'GOOGLE_UNAVAILABLE', 'Login com Google não configurado');
    const body = z.object({ idToken: z.string().min(20) }).parse(req.body);
    const g = await ctx.google(body.idToken);
    let [user] = await ctx.db.select().from(users).where(eq(users.googleSub, g.sub));
    if (!user) {
      const byEmail = await findOrCreateByEmail(ctx, g.email);
      if (byEmail.googleSub && byEmail.googleSub !== g.sub) {
        throw new ApiError(409, 'GOOGLE_ACCOUNT_MISMATCH', 'Este e-mail já está ligado a outra conta Google');
      }
      [user] = await ctx.db
        .update(users)
        .set({
          googleSub: g.sub,
          googlePicture: g.picture ?? null,
          emailVerifiedAt: sql`coalesce(email_verified_at, now())`,
        })
        .where(eq(users.id, byEmail.id))
        .returning();
    } else if (g.picture && g.picture !== user.googlePicture) {
      [user] = await ctx.db
        .update(users)
        .set({ googlePicture: g.picture })
        .where(eq(users.id, user.id))
        .returning();
    }
    return startSession(ctx, req, reply, user!);
  });

  app.post('/refresh', strict, async (req, reply) => {
    requireClientHeader(req);
    const meta = { userAgent: req.headers['user-agent'], ip: req.ip };
    // Só o jogo aberto pelo ícone usa a sessão separada, e uma vez. Se ela já não vale, segue a comum.
    const handoff = req.headers['x-nd-client'] === 'icone' ? req.cookies[HANDOFF_COOKIE] : undefined;
    if (handoff) clearHandoffCookie(reply);
    const own = handoff ? await rotateRefresh(ctx.db, handoff, meta).catch(ignoreDenied) : null;
    const token = req.cookies[REFRESH_COOKIE];
    if (!own && !token) throw new ApiError(401, 'NO_SESSION', 'Entre para continuar');
    const r = own ?? (await rotateRefresh(ctx.db, token!, meta));
    const [u] = await ctx.db.select().from(users).where(eq(users.id, r.userId));
    if (!u || u.status === 'blocked') {
      clearRefreshCookie(reply);
      throw new ApiError(403, 'ACCOUNT_BLOCKED', 'Conta bloqueada', { reason: u?.blockedReason });
    }
    setRefreshCookie(ctx, reply, r.token);
    return {
      accessToken: await ctx.tokens.signAccess({ sub: u.id, tv: u.tokenVersion }),
      expiresIn: ACCESS_TTL_SECONDS,
      onboarded: !!u.onboardedAt,
    };
  });

  // Quem abre o passo a passo de instalar já conectado entra no ícone sem digitar nada.
  app.post('/handoff', { ...strict, preHandler: guards.authenticate }, async (req, reply) => {
    requireClientHeader(req);
    const last = req.cookies[HANDOFF_COOKIE];
    if (last) await revokeUnused(ctx.db, last);
    const { token } = await issueRefresh(ctx.db, req.user!.id, {
      userAgent: req.headers['user-agent'],
      ip: req.ip,
      ttlSeconds: HANDOFF_SECONDS,
    });
    setHandoffCookie(ctx, reply, token);
    return { ok: true };
  });

  app.post('/logout', async (req, reply) => {
    requireClientHeader(req);
    const token = req.cookies[REFRESH_COOKIE];
    if (token) await revokeRefreshToken(ctx.db, token);
    clearRefreshCookie(reply);
    const handoff = req.cookies[HANDOFF_COOKIE];
    if (handoff) await revokeUnused(ctx.db, handoff);
    clearHandoffCookie(reply);
    return { ok: true };
  });
}
