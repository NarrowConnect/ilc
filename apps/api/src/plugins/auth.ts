import { users } from '@nd/db';
import { eq } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AuthUser, DomainContext } from '../context.js';
import { ApiError } from '../errors.js';

/**
 * Autenticação por requisição: valida o access token e consulta o usuário no banco.
 * Bloqueio ou troca de `token_version` derrubam a sessão na hora, sem esperar o token expirar.
 */
export function authGuards(ctx: DomainContext) {
  async function requireUser(req: FastifyRequest): Promise<AuthUser> {
    const h = req.headers.authorization;
    if (!h?.startsWith('Bearer ')) throw new ApiError(401, 'UNAUTHENTICATED', 'Entre para continuar');
    const claims = await ctx.tokens.verifyAccess(h.slice(7));
    const [u] = await ctx.db.select().from(users).where(eq(users.id, claims.sub));
    if (!u) throw new ApiError(401, 'INVALID_TOKEN', 'Sessão inválida');
    if (u.status === 'blocked')
      throw new ApiError(403, 'ACCOUNT_BLOCKED', 'Conta bloqueada', { reason: u.blockedReason });
    if (u.tokenVersion !== claims.tv)
      throw new ApiError(401, 'SESSION_REVOKED', 'Sessão encerrada; entre novamente');
    req.user = { id: u.id, email: u.email, roles: u.roles, onboarded: !!u.onboardedAt };
    return req.user;
  }
  return {
    /** Quem está pedindo, sem exigir cadastro nem papel. */
    identify: requireUser,
    authenticate: async (req: FastifyRequest, _reply: FastifyReply) => {
      await requireUser(req);
    },
    citizen: async (req: FastifyRequest, _reply: FastifyReply) => {
      const u = await requireUser(req);
      if (!u.onboarded) throw new ApiError(403, 'ONBOARDING_REQUIRED', 'Conclua o cadastro de cidadania');
    },
    admin: async (req: FastifyRequest, _reply: FastifyReply) => {
      const u = await requireUser(req);
      if (!u.roles.includes('admin')) throw new ApiError(403, 'FORBIDDEN', 'Acesso restrito à administração');
    },
  };
}
export type AuthGuards = ReturnType<typeof authGuards>;
