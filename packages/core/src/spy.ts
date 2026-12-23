import { getStatus, profiles, spyTickets, users, type Db } from '@nd/db';
import { ROOMS_BEAT_MS, SPY_TICKET_MS } from '@nd/shared';
import { and, eq, gt, isNotNull, lte } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { DomainError } from './errors.js';

/** Jogo dos espiões (doc 39): a API entrega o bilhete e o serviço de salas o consome. */
export const ROOMS_STATUS = 'rooms.heartbeat';
const hashOf = (ticket: string) => createHash('sha256').update(ticket).digest('hex');

export async function roomsOnline(db: Db, now = new Date()): Promise<boolean> {
  const at = (await getStatus(db, ROOMS_STATUS))?.updatedAt;
  return !!at && now.getTime() - at.getTime() < 3 * ROOMS_BEAT_MS;
}

export async function createSpyTicket(db: Db, userId: string, now = new Date()) {
  if (!(await roomsOnline(db, now)))
    throw new DomainError('ROOMS_OFFLINE', 'As salas estão fechadas agora. Tente mais tarde', 503);
  await db.delete(spyTickets).where(lte(spyTickets.expiresAt, now));
  const ticket = randomBytes(32).toString('base64url');
  await db
    .insert(spyTickets)
    .values({ hash: hashOf(ticket), userId, expiresAt: new Date(now.getTime() + SPY_TICKET_MS) });
  return { ticket };
}

/** Consome o bilhete. Apagar e ler na mesma instrução garante que ele valha uma vez só. */
export async function takeSpyTicket(db: Db, ticket: string, now = new Date()) {
  const [t] = await db
    .delete(spyTickets)
    .where(and(eq(spyTickets.hash, hashOf(ticket)), gt(spyTickets.expiresAt, now)))
    .returning({ userId: spyTickets.userId });
  if (!t) return null;
  const [p] = await db
    .select({ userId: users.id, nickname: profiles.nickname })
    .from(users)
    .innerJoin(profiles, eq(profiles.userId, users.id))
    .where(and(eq(users.id, t.userId), eq(users.status, 'active'), isNotNull(users.onboardedAt)));
  return p ?? null;
}
