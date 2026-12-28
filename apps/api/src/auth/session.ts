import { auditLog, users } from '@nd/db';
import { eq, sql } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { DomainContext } from '../context.js';
import { ApiError } from '../errors.js';
import { ACCESS_TTL_SECONDS, issueRefresh, REFRESH_TTL_DAYS } from './tokens.js';

export const REFRESH_COOKIE = 'nd_rt';
/**
 * Sessão separada para o ícone do iPhone (doc 05, seção 5). O iPhone copia os cookies do Safari uma vez,
 * ao instalar; com a mesma sessão nos dois lados, a segunda troca pareceria roubo e tiraria a pessoa dos dois.
 */
export const HANDOFF_COOKIE = 'nd_icone';
export const HANDOFF_SECONDS = 60 * 60;
export const REFRESH_PATH = '/api/v1/auth';

type UserRow = typeof users.$inferSelect;

/** Papel admin vem de ADMIN_EMAILS e é sincronizado a cada login (entra e sai da lista). */
export async function syncRoles(ctx: DomainContext, u: UserRow): Promise<UserRow> {
  const isAdmin = ctx.adminEmails.map((e) => e.toLowerCase()).includes(u.email.toLowerCase());
  const has = u.roles.includes('admin');
  if (isAdmin === has) return u;
  const roles = isAdmin ? [...u.roles, 'admin'] : u.roles.filter((r) => r !== 'admin');
  const [next] = await ctx.db.update(users).set({ roles }).where(eq(users.id, u.id)).returning();
  await ctx.db.insert(auditLog).values({
    actorKind: 'system',
    action: isAdmin ? 'role.granted' : 'role.revoked',
    entity: 'user',
    entityId: u.id,
    newData: { role: 'admin' },
    reason: 'ADMIN_EMAILS',
  });
  return next!;
}

/** Busca por e-mail ou cria a conta (o e-mail já está verificado por OTP ou pelo Google). */
export async function findOrCreateByEmail(ctx: DomainContext, email: string): Promise<UserRow> {
  const [found] = await ctx.db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${email.toLowerCase()}`);
  if (found) {
    if (!found.emailVerifiedAt) {
      const [u] = await ctx.db
        .update(users)
        .set({ emailVerifiedAt: sql`now()` })
        .where(eq(users.id, found.id))
        .returning();
      return u!;
    }
    return found;
  }
  const [created] = await ctx.db
    .insert(users)
    .values({ email: email.toLowerCase(), emailVerifiedAt: sql`now()` })
    .onConflictDoNothing()
    .returning();
  if (created) return created;
  const [again] = await ctx.db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${email.toLowerCase()}`);
  return again!;
}

/** Abre a sessão: confere bloqueio, sincroniza papéis, grava o refresh em cookie httpOnly e devolve o access token. */
export async function startSession(
  ctx: DomainContext,
  req: FastifyRequest,
  reply: FastifyReply,
  user: UserRow,
) {
  if (user.status === 'blocked')
    throw new ApiError(403, 'ACCOUNT_BLOCKED', 'Conta bloqueada', { reason: user.blockedReason });
  const u = await syncRoles(ctx, user);
  await ctx.db
    .update(users)
    .set({ lastLoginAt: sql`now()` })
    .where(eq(users.id, u.id));
  const refresh = await issueRefresh(ctx.db, u.id, { userAgent: req.headers['user-agent'], ip: req.ip });
  setRefreshCookie(ctx, reply, refresh.token);
  return {
    accessToken: await ctx.tokens.signAccess({ sub: u.id, tv: u.tokenVersion }),
    expiresIn: ACCESS_TTL_SECONDS,
    onboarded: !!u.onboardedAt,
  };
}

export function setRefreshCookie(ctx: DomainContext, reply: FastifyReply, token: string) {
  reply.setCookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: ctx.secureCookies,
    sameSite: 'strict',
    path: REFRESH_PATH,
    maxAge: REFRESH_TTL_DAYS * 86_400,
  });
}

export function clearRefreshCookie(reply: FastifyReply) {
  reply.clearCookie(REFRESH_COOKIE, { path: REFRESH_PATH });
}

export function setHandoffCookie(ctx: DomainContext, reply: FastifyReply, token: string) {
  reply.setCookie(HANDOFF_COOKIE, token, {
    httpOnly: true,
    secure: ctx.secureCookies,
    sameSite: 'strict',
    path: REFRESH_PATH,
    maxAge: HANDOFF_SECONDS,
  });
}

export function clearHandoffCookie(reply: FastifyReply) {
  reply.clearCookie(HANDOFF_COOKIE, { path: REFRESH_PATH });
}
