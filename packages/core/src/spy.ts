import { auditLog, getStatus, profiles, spyReports, spyTestLinks, spyTickets, users, type Db } from '@nd/db';
import {
  ROOMS_BEAT_MS,
  SPY_TICKET_MS,
  type Tester,
  type TestReport,
  type TestReportContext,
} from '@nd/shared';
import { and, count, desc, eq, gt, isNotNull, isNull, lte } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { DomainError } from './errors.js';

/** Jogo dos espiões (doc 39): a API entrega o bilhete e o serviço de salas o consome. */
export const ROOMS_STATUS = 'rooms.heartbeat';
const hashOf = (ticket: string) => createHash('sha256').update(ticket).digest('hex');

export async function roomsOnline(db: Db, now = new Date()): Promise<boolean> {
  const at = (await getStatus(db, ROOMS_STATUS))?.updatedAt;
  return !!at && now.getTime() - at.getTime() < 3 * ROOMS_BEAT_MS;
}

export async function createSpyTicket(
  db: Db,
  who: { userId: string } | { guestId: string; guestName: string },
  now = new Date(),
) {
  if (!(await roomsOnline(db, now)))
    throw new DomainError('ROOMS_OFFLINE', 'As salas estão fechadas agora. Tente mais tarde', 503);
  await db.delete(spyTickets).where(lte(spyTickets.expiresAt, now));
  const ticket = randomBytes(32).toString('base64url');
  await db
    .insert(spyTickets)
    .values({ hash: hashOf(ticket), ...who, expiresAt: new Date(now.getTime() + SPY_TICKET_MS) });
  return { ticket };
}

/** Consome o bilhete. Apagar e ler na mesma instrução garante que ele valha uma vez só. */
export async function takeSpyTicket(db: Db, ticket: string, now = new Date()) {
  const [t] = await db
    .delete(spyTickets)
    .where(and(eq(spyTickets.hash, hashOf(ticket)), gt(spyTickets.expiresAt, now)))
    .returning();
  if (!t) return null;
  if (!t.userId) return { userId: t.guestId!, nickname: t.guestName!, test: true, tools: true };
  const [p] = await db
    .select({ userId: users.id, nickname: profiles.nickname, roles: users.roles })
    .from(users)
    .innerJoin(profiles, eq(profiles.userId, users.id))
    .where(and(eq(users.id, t.userId), eq(users.status, 'active'), isNotNull(users.onboardedAt)));
  if (!p) return null;
  return { userId: p.userId, nickname: p.nickname, test: false, tools: p.roles.includes('admin') };
}

// ─── Teste do jogo (doc 39, seção 0.1) ───

const audit = (
  db: Pick<Db, 'insert'>,
  actorId: string,
  action: string,
  id: string,
  data: [unknown, unknown],
) =>
  db.insert(auditLog).values({
    actorId,
    actorKind: 'user',
    action,
    entity: 'spy_test',
    entityId: id,
    oldData: data[0],
    newData: data[1],
  });

/** O endereço completo só existe nesta resposta: depois, nem a administração o vê de novo. */
export async function createTestLink(db: Db, adminId: string, label: string, days: number, now = new Date()) {
  const token = randomBytes(24).toString('base64url');
  const expiresAt = new Date(now.getTime() + days * 86_400_000);
  return db.transaction(async (tx) => {
    const [l] = await tx
      .insert(spyTestLinks)
      .values({ hash: hashOf(token), label, createdBy: adminId, expiresAt })
      .returning({ id: spyTestLinks.id });
    await audit(tx, adminId, 'spy_test.link_created', l!.id, [null, { label, expiresAt }]);
    return { id: l!.id, token, label, expiresAt };
  });
}

export async function revokeTestLink(db: Db, adminId: string, id: string) {
  await db.transaction(async (tx) => {
    const [l] = await tx
      .update(spyTestLinks)
      .set({ revokedAt: new Date() })
      .where(and(eq(spyTestLinks.id, id), isNull(spyTestLinks.revokedAt)))
      .returning();
    if (!l) throw new DomainError('TEST_LINK_NOT_FOUND', 'Link não encontrado', 404);
    await audit(tx, adminId, 'spy_test.link_revoked', id, [{ revokedAt: null }, { revokedAt: l.revokedAt }]);
  });
}

export async function openTestLink(db: Db, token: string, now = new Date()) {
  const [l] = await db
    .select({ id: spyTestLinks.id, label: spyTestLinks.label })
    .from(spyTestLinks)
    .where(
      and(
        eq(spyTestLinks.hash, hashOf(token)),
        isNull(spyTestLinks.revokedAt),
        gt(spyTestLinks.expiresAt, now),
      ),
    );
  if (!l) throw new DomainError('TEST_LINK_INVALID', 'Este link de teste venceu ou foi cancelado', 404);
  return l;
}

export async function createTesterTicket(db: Db, t: Tester, now = new Date()) {
  const link = await openTestLink(db, t.token, now);
  return createSpyTicket(db, { guestId: `teste:${link.id}:${t.device}`, guestName: t.name }, now);
}

/** Relatos por link de teste: quem tem o link não pode encher o banco. */
export const MAX_REPORTS_PER_LINK = 200;

export async function sendTestReport(
  db: Db,
  who: { userId: string } | { token: string; name: string },
  r: TestReport,
) {
  if ('userId' in who) {
    const [p] = await db
      .select({ nickname: profiles.nickname })
      .from(profiles)
      .where(eq(profiles.userId, who.userId));
    await db.insert(spyReports).values({ userId: who.userId, author: p?.nickname ?? 'cidadão', ...r });
    return;
  }
  const link = await openTestLink(db, who.token);
  const [n] = await db.select({ n: count() }).from(spyReports).where(eq(spyReports.linkId, link.id));
  if (n!.n >= MAX_REPORTS_PER_LINK)
    throw new DomainError('TEST_REPORTS_FULL', 'Este link já recebeu relatos demais. Peça outro', 409);
  await db.insert(spyReports).values({ linkId: link.id, author: who.name, ...r });
}

export async function spyTestOverview(db: Db, now = new Date()) {
  const [online, links, reports] = await Promise.all([
    roomsOnline(db, now),
    db
      .select({ id: spyTestLinks.id, label: spyTestLinks.label, expiresAt: spyTestLinks.expiresAt })
      .from(spyTestLinks)
      .where(and(isNull(spyTestLinks.revokedAt), gt(spyTestLinks.expiresAt, now)))
      .orderBy(desc(spyTestLinks.createdAt)),
    db
      .select({
        id: spyReports.id,
        author: spyReports.author,
        guest: isNotNull(spyReports.linkId).mapWith(Boolean),
        kind: spyReports.kind,
        text: spyReports.text,
        context: spyReports.context,
        doneAt: spyReports.doneAt,
        createdAt: spyReports.createdAt,
      })
      .from(spyReports)
      .orderBy(desc(spyReports.createdAt))
      .limit(200),
  ]);
  return {
    online,
    links,
    reports: reports.map((r) => ({
      ...r,
      kind: r.kind as TestReport['kind'],
      context: r.context as TestReportContext,
    })),
  };
}

export async function setTestReportDone(db: Db, adminId: string, id: string, done: boolean) {
  await db.transaction(async (tx) => {
    const [old] = await tx.select().from(spyReports).where(eq(spyReports.id, id)).for('update');
    if (!old) throw new DomainError('TEST_REPORT_NOT_FOUND', 'Relato não encontrado', 404);
    const doneAt = done ? new Date() : null;
    await tx.update(spyReports).set({ doneAt }).where(eq(spyReports.id, id));
    await audit(tx, adminId, 'spy_test.report_done', id, [{ doneAt: old.doneAt }, { doneAt }]);
  });
}
