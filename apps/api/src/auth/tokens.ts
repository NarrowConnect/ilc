import { refreshTokens, type Db } from '@nd/db';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { jwtVerify, SignJWT } from 'jose';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { ApiError } from '../errors.js';

export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_DAYS = 30;

export interface AccessClaims {
  sub: string;
  tv: number;
}

export function createTokenService(secret: string) {
  const key = new TextEncoder().encode(secret);
  return {
    async signAccess(c: AccessClaims): Promise<string> {
      return new SignJWT({ tv: c.tv })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(c.sub)
        .setIssuedAt()
        .setIssuer('nacao-digital')
        .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
        .sign(key);
    },
    async verifyAccess(token: string): Promise<AccessClaims> {
      try {
        const { payload } = await jwtVerify(token, key, { issuer: 'nacao-digital', algorithms: ['HS256'] });
        if (typeof payload.sub !== 'string' || typeof payload.tv !== 'number') throw new Error('claims');
        return { sub: payload.sub, tv: payload.tv };
      } catch {
        throw new ApiError(401, 'INVALID_TOKEN', 'Sessão inválida ou expirada');
      }
    },
  };
}
export type TokenService = ReturnType<typeof createTokenService>;

const hash = (t: string) => createHash('sha256').update(t).digest('hex');

/** Cria um refresh token opaco (só o hash fica no banco). */
export async function issueRefresh(
  db: Db,
  userId: string,
  meta: { familyId?: string; userAgent?: string; ip?: string; ttlSeconds?: number } = {},
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + (meta.ttlSeconds ?? REFRESH_TTL_DAYS * 86_400) * 1000);
  await db.insert(refreshTokens).values({
    userId,
    familyId: meta.familyId ?? randomUUID(),
    tokenHash: hash(token),
    expiresAt,
    userAgent: meta.userAgent?.slice(0, 300),
    ip: meta.ip,
  });
  return { token, expiresAt };
}

/**
 * Troca o refresh token por um novo (rotação). Reuso de um token já trocado indica roubo:
 * a família inteira é revogada.
 */
export async function rotateRefresh(
  db: Db,
  token: string,
  meta: { userAgent?: string; ip?: string } = {},
): Promise<{ userId: string; token: string; expiresAt: Date }> {
  const [row] = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.tokenHash, hash(token)));
  if (!row || row.revokedAt || row.expiresAt < new Date()) {
    throw new ApiError(401, 'INVALID_REFRESH', 'Sessão expirada; entre novamente');
  }
  if (row.replacedAt) {
    await revokeFamily(db, row.familyId);
    throw new ApiError(401, 'REFRESH_REUSED', 'Sessão encerrada por segurança; entre novamente');
  }
  const marked = await db
    .update(refreshTokens)
    .set({ replacedAt: sql`now()` })
    .where(and(eq(refreshTokens.id, row.id), isNull(refreshTokens.replacedAt)))
    .returning({ id: refreshTokens.id });
  if (marked.length === 0) {
    await revokeFamily(db, row.familyId);
    throw new ApiError(401, 'REFRESH_REUSED', 'Sessão encerrada por segurança; entre novamente');
  }
  const next = await issueRefresh(db, row.userId, { familyId: row.familyId, ...meta });
  return { userId: row.userId, ...next };
}

export async function revokeFamily(db: Db, familyId: string) {
  await db
    .update(refreshTokens)
    .set({ revokedAt: sql`now()` })
    .where(and(eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)));
}

export async function revokeRefreshToken(db: Db, token: string) {
  const [row] = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.tokenHash, hash(token)));
  if (row) await revokeFamily(db, row.familyId);
}

/** Encerra só um token que ninguém usou; o que já virou sessão em outro lugar continua. */
export async function revokeUnused(db: Db, token: string) {
  await db
    .update(refreshTokens)
    .set({ revokedAt: sql`now()` })
    .where(
      and(
        eq(refreshTokens.tokenHash, hash(token)),
        isNull(refreshTokens.replacedAt),
        isNull(refreshTokens.revokedAt),
      ),
    );
}

export async function revokeAllForUser(db: Db, userId: string) {
  await db
    .update(refreshTokens)
    .set({ revokedAt: sql`now()` })
    .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
}
