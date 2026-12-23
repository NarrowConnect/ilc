import {
  auditLog,
  getStatus,
  profiles,
  rewardGrants,
  spyAbuse,
  spyLooks,
  spyMatches,
  spyPlayers,
  spyReports,
  spyTestLinks,
  spyTickets,
  users,
  type Db,
} from '@nd/db';
import {
  ROOM_MIN_PLAYERS,
  ROOMS_BEAT_MS,
  SPY_TICKET_MS,
  wholeLook,
  type SpyLook,
  type SpyMatchRecord,
  type SpyPrize,
  type Tester,
  type TestReport,
  type TestReportContext,
} from '@nd/shared';
import { and, count, desc, eq, gt, inArray, isNotNull, isNull, lte, sql } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { grantAccelerator } from './accelerators.js';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { grantReward, lockUserRewards } from './rewards.js';
import { getNumber } from './settings.js';
import { gameDate, weekStart } from './time.js';

/** Partidas que valem para medalhas, plano do dia e aparência: as que dariam prêmio, mesmo no limite do dia. */
export const SPY_COUNTS = sql`(note is null or note = 'limite')`;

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

/** Aparência guardada, já no formato de hoje. */
export const storedLook = (l?: typeof spyLooks.$inferSelect): SpyLook =>
  wholeLook(l && { uniform: l.uniform, ...(l.items ?? { accessory: l.accessory }) });

/** As tabelas que a entrada usa existem? Falha quando as salas subiram antes das migrations da API. */
export async function checkSpyEntry(db: Db) {
  await Promise.all(
    [spyTickets, spyLooks, spyAbuse].map((t) =>
      db
        .select({ n: sql`1` })
        .from(t)
        .limit(1),
    ),
  );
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
  const [look] = await db.select().from(spyLooks).where(eq(spyLooks.userId, p.userId));
  const days = await getNumber(db, 'spy.text_block_days');
  const guilty = await db.$count(
    spyAbuse,
    and(
      eq(spyAbuse.targetId, p.userId),
      eq(spyAbuse.status, 'procedente'),
      gt(spyAbuse.decidedAt, new Date(now.getTime() - days * 86_400_000)),
    ),
  );
  return {
    userId: p.userId,
    nickname: p.nickname,
    test: false,
    tools: p.roles.includes('admin'),
    look: look && storedLook(look),
    wants: look?.seat ?? null,
    phrasesOnly: guilty > 0,
  };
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

// ─── Fim de partida (doc 39, seção 6) ───

/**
 * Grava a partida e paga o prêmio de cada cidadão, uma vez só: repetir o mesmo registro devolve o que já
 * foi decidido. Quem decide valores e tetos é a Configuração; o serviço de salas só conta o que houve.
 */
export async function settleSpyMatch(db: Db, r: SpyMatchRecord, tz: string) {
  const day = gameDate(r.endedAt, tz);
  return db.transaction(async (tx) => {
    const isNew = await tx
      .insert(spyMatches)
      .values({
        id: r.id,
        startedAt: r.startedAt,
        endedAt: r.endedAt,
        winner: r.winner,
        why: r.why,
        people: r.people,
        test: r.test,
      })
      .onConflictDoNothing()
      .returning({ id: spyMatches.id });
    const out = new Map<string, SpyPrize>();
    if (!isNew.length) {
      const rows = await tx.select().from(spyPlayers).where(eq(spyPlayers.matchId, r.id));
      for (const p of rows)
        out.set(p.userId, {
          accelerators: p.accelerators,
          cents: p.grantedCents,
          note: p.note as SpyPrize['note'],
        });
      return out;
    }
    const repeated = await repeatedGroup(tx, r, day);
    const minSeconds = await getNumber(tx, 'spy.min_match_seconds');
    const short = r.endedAt.getTime() - r.startedAt.getTime() < minSeconds * 1000;
    // Sempre na mesma ordem: duas partidas que acabam juntas não travam uma à outra.
    for (const p of [...r.players].sort((a, b) => a.userId.localeCompare(b.userId))) {
      const no = r.test
        ? 'teste'
        : r.people < ROOM_MIN_PLAYERS
          ? 'poucos'
          : short
            ? 'curta'
            : !p.active || !p.stayed
              ? 'parado'
              : repeated(p.userId)
                ? 'repetido'
                : null;
      const prize = no ? { accelerators: 0, cents: 0, note: no } : await paySpyPrize(tx, p.userId, r.id, day);
      await tx.insert(spyPlayers).values({
        matchId: r.id,
        userId: p.userId,
        day,
        role: p.role,
        won: p.role === r.winner,
        accelerators: prize.accelerators,
        grantedCents: prize.cents,
        note: prize.note,
      });
      out.set(p.userId, prize as SpyPrize);
    }
    return out;
  });
}

/**
 * Regra de abuso: o mesmo grupo jogando muitas vezes no dia deixa de contar. "Mesmo grupo" é ter ao menos
 * metade das outras pessoas desta partida.
 */
async function repeatedGroup(tx: Tx, r: SpyMatchRecord, day: string) {
  const limit = await getNumber(tx, 'spy.same_group_daily');
  const ids = r.players.map((p) => p.userId);
  if (!limit || ids.length < 2) return () => false;
  const rows = await tx
    .select({ match: spyPlayers.matchId, user: spyPlayers.userId })
    .from(spyPlayers)
    .where(and(inArray(spyPlayers.userId, ids), eq(spyPlayers.day, day), SPY_COUNTS));
  const today = new Map<string, Set<string>>();
  for (const x of rows) today.set(x.match, (today.get(x.match) ?? new Set()).add(x.user));
  const half = Math.ceil((ids.length - 1) / 2);
  return (id: string) =>
    [...today.values()].filter((who) => who.has(id) && who.size - 1 >= half).length >= limit;
}

async function paySpyPrize(tx: Tx, userId: string, matchId: string, day: string): Promise<SpyPrize> {
  await lockUserRewards(tx, userId);
  const [units, unitsCap, perMatch, dailyCap, weeklyCap] = await Promise.all(
    [
      'spy.accelerators_per_match',
      'spy.accelerators_daily_cap',
      'spy.reward_per_match',
      'spy.reward_daily_cap',
      'spy.reward_weekly_cap',
    ].map((k) => getNumber(tx, k)),
  );
  const [got] = await tx
    .select({ n: sql<number>`coalesce(sum(${spyPlayers.accelerators}), 0)::int` })
    .from(spyPlayers)
    .where(and(eq(spyPlayers.userId, userId), eq(spyPlayers.day, day)));
  const accelerators = Math.max(0, Math.min(units!, unitsCap! - got!.n));
  if (accelerators)
    await grantAccelerator(tx, {
      userId,
      kind: 'universal',
      units: accelerators,
      reason: 'mission',
      description: 'Partida de Infiltrados',
      idempotencyKey: `spy:${matchId}:${userId}`,
      refType: 'spy',
      refId: matchId,
    });

  // Enquanto o dono não definir os dois tetos, o jogo não paga Đ.
  const pays = perMatch! > 0 && dailyCap! > 0 && weeklyCap! > 0;
  let cents = 0;
  if (pays) {
    const [week] = await tx
      .select({ n: sql<string>`coalesce(sum(${rewardGrants.grantedCents}), 0)` })
      .from(rewardGrants)
      .where(
        and(
          eq(rewardGrants.userId, userId),
          eq(rewardGrants.source, 'spy'),
          sql`${rewardGrants.day} between ${weekStart(day)}::date and ${day}::date`,
        ),
      );
    const g = await grantReward(tx, {
      userId,
      day,
      source: 'spy',
      requestedCents: Math.max(0, Math.min(perMatch!, weeklyCap! - Number(week!.n))),
      description: 'partida terminada',
      key: `spy:${matchId}:${userId}`,
    });
    cents = g.grantedCents;
  }
  const limited = accelerators < units! || (pays && cents < perMatch!);
  return { accelerators, cents, note: limited ? 'limite' : null };
}

/** O que a tela de entrada mostra do prêmio. `cents` fica em zero enquanto os tetos não estão definidos. */
export async function spyPrizeRules(db: Db, userId: string, tz: string, now = new Date()) {
  const [units, cap, perMatch, dailyCap, weeklyCap] = await Promise.all(
    [
      'spy.accelerators_per_match',
      'spy.accelerators_daily_cap',
      'spy.reward_per_match',
      'spy.reward_daily_cap',
      'spy.reward_weekly_cap',
    ].map((k) => getNumber(db, k)),
  );
  const [got] = await db
    .select({ n: sql<number>`coalesce(sum(${spyPlayers.accelerators}), 0)::int` })
    .from(spyPlayers)
    .where(and(eq(spyPlayers.userId, userId), eq(spyPlayers.day, gameDate(now, tz))));
  return {
    units: units!,
    cap: cap!,
    today: got!.n,
    cents: dailyCap! > 0 && weeklyCap! > 0 ? perMatch! : 0,
  };
}
