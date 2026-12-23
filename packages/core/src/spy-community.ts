import {
  auditLog,
  careerMembers,
  getStatus,
  profiles,
  spyAbuse,
  spyLooks,
  spyMatches,
  spyPlayers,
  users,
  type Db,
} from '@nd/db';
import {
  lookProblem,
  SPY_ABUSE_REASONS,
  type OpenRoom,
  type SpyAbuse,
  type SpyLookChoice,
  type SpyStats,
} from '@nd/shared';
import { and, asc, count, eq, gte, inArray, isNull, or, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { measureSome } from './achievements.js';
import { openCase } from './civic.js';
import { DomainError } from './errors.js';
import { getNumber } from './settings.js';
import { roomsOnline, storedLook } from './spy.js';

/** Infiltrados fora da partida (doc 39, etapas 5 e 6): aparência, denúncias, painel, salas abertas e convite. */

// ─── Aparência ───

export async function spyStats(db: Db, userId: string): Promise<SpyStats> {
  const [r] = await db
    .select({
      matches: count(),
      wins: sql<number>`count(*) filter (where ${spyPlayers.won})::int`,
      spyWins: sql<number>`count(*) filter (where ${spyPlayers.won} and ${spyPlayers.role} = 'infiltrado')::int`,
    })
    .from(spyPlayers)
    .where(and(eq(spyPlayers.userId, userId), or(isNull(spyPlayers.note), eq(spyPlayers.note, 'limite'))));
  const [careers, rest] = await Promise.all([
    db.$count(careerMembers, eq(careerMembers.userId, userId)),
    measureSome(db, userId, ['services', 'planDays', 'quizzes', 'builds']),
  ]);
  return { ...r!, careers, ...rest };
}
export async function mySpyLook(db: Db, userId: string) {
  const [stats, [l]] = await Promise.all([
    spyStats(db, userId),
    db.select().from(spyLooks).where(eq(spyLooks.userId, userId)),
  ]);
  const look: SpyLookChoice = { ...storedLook(l), seat: l?.seat ?? null };
  return { look, stats };
}
export async function saveSpyLook(db: Db, userId: string, look: SpyLookChoice) {
  const problem = lookProblem(look, await spyStats(db, userId));
  if (problem) throw new DomainError('LOOK_LOCKED', problem, 409);
  const { uniform, seat, ...items } = look;
  await db
    .insert(spyLooks)
    .values({ userId, uniform, seat, items })
    .onConflictDoUpdate({ target: spyLooks.userId, set: { uniform, seat, items, updatedAt: sql`now()` } });
  return { ok: true };
}

// ─── Denúncias ───

const REPORTS_PER_DAY = 10;

/** Chega do serviço de salas, que já conferiu quem estava na sala. Repetir a mesma denúncia não cria outra. */
export async function createSpyAbuse(db: Db, a: SpyAbuse, now = new Date()) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`spy-abuse:${a.reporterId}`}))`);
    const day = await tx
      .select({ targetId: spyAbuse.targetId, matchId: spyAbuse.matchId })
      .from(spyAbuse)
      .where(
        and(
          eq(spyAbuse.reporterId, a.reporterId),
          gte(spyAbuse.createdAt, new Date(now.getTime() - 86_400_000)),
        ),
      );
    if (day.some((x) => x.targetId === a.targetId && x.matchId === a.matchId)) return;
    if (day.length >= REPORTS_PER_DAY)
      throw new DomainError('REPORT_LIMIT', 'Você já fez muitas denúncias hoje', 429);
    await tx.insert(spyAbuse).values({ ...a, createdAt: now });
  });
}

export async function spyAbuseQueue(db: Db) {
  const rows = await db
    .select({ a: spyAbuse, nickname: profiles.nickname, citizenNo: profiles.citizenNo })
    .from(spyAbuse)
    .innerJoin(profiles, eq(profiles.userId, spyAbuse.targetId))
    .where(eq(spyAbuse.status, 'aberta'))
    .orderBy(asc(spyAbuse.createdAt))
    .limit(100);
  return rows.map(({ a, nickname, citizenNo }) => ({
    id: a.id,
    reason: SPY_ABUSE_REASONS.find((r) => r.id === a.reason)?.name ?? a.reason,
    excerpt: a.excerpt,
    createdAt: a.createdAt.toISOString(),
    target: { nickname, citizenNo },
  }));
}

/** Procedente: a pessoa fica um tempo só com frases prontas e, se indicado, abre caso no SARC. */
export async function decideSpyAbuse(
  db: Db,
  adminId: string,
  id: string,
  input: { decision: 'procedente' | 'improcedente'; note: string; infractionTypeId?: string | undefined },
  now = new Date(),
) {
  const r = await db.transaction(async (tx) => {
    const [a] = await tx.select().from(spyAbuse).where(eq(spyAbuse.id, id)).for('update');
    if (!a || a.status !== 'aberta') throw new DomainError('NOT_FOUND', 'Denúncia não encontrada', 404);
    if (a.targetId === adminId || a.reporterId === adminId)
      throw new DomainError('CONFLICT_OF_INTEREST', 'Você faz parte desta denúncia e não pode decidir', 422);
    await tx
      .update(spyAbuse)
      .set({ status: input.decision, decidedBy: adminId, decidedAt: now, note: input.note })
      .where(eq(spyAbuse.id, id));
    await tx.insert(auditLog).values({
      actorId: adminId,
      actorKind: 'user',
      action: 'spy.abuse_decided',
      entity: 'spy_abuse',
      entityId: id,
      oldData: { status: 'aberta' },
      newData: { status: input.decision, note: input.note },
    });
    return a;
  });
  if (input.decision !== 'procedente' || !input.infractionTypeId) return { ok: true, caseId: null };
  const [u] = await db.select({ email: users.email }).from(users).where(eq(users.id, r.targetId));
  const said = r.excerpt
    .filter((l) => l.target)
    .map((l) => `"${l.text}"`)
    .join(' ');
  const c = await openCase(
    db,
    adminId,
    {
      userEmail: u!.email,
      typeId: input.infractionTypeId,
      evidence: `Denúncia procedente numa partida de Infiltrados. ${said.slice(0, 400)} ${input.note}`,
    },
    now,
  );
  await db.update(spyAbuse).set({ caseId: c.id }).where(eq(spyAbuse.id, id));
  return { ok: true, caseId: c.id };
}

// ─── Painel da administração ───

export const SPY_PANEL_DAYS = 14;
export async function spyPanel(db: Db, now = new Date()) {
  const since = new Date(now.getTime() - SPY_PANEL_DAYS * 86_400_000);
  const real = and(gte(spyMatches.endedAt, since), eq(spyMatches.test, false));
  const [sizes, whys, [paid], [open]] = await Promise.all([
    db
      .select({
        people: spyMatches.people,
        matches: count(),
        guards: sql<number>`count(*) filter (where ${spyMatches.winner} = 'guarda')::int`,
        minutes: sql<number>`(avg(extract(epoch from ${spyMatches.endedAt} - ${spyMatches.startedAt})) / 60)::float8`,
      })
      .from(spyMatches)
      .where(real)
      .groupBy(spyMatches.people)
      .orderBy(asc(spyMatches.people)),
    db.select({ why: spyMatches.why, n: count() }).from(spyMatches).where(real).groupBy(spyMatches.why),
    db
      .select({
        people: sql<number>`count(distinct ${spyPlayers.userId})::int`,
        accelerators: sql<number>`coalesce(sum(${spyPlayers.accelerators}), 0)::int`,
        cents: sql<number>`coalesce(sum(${spyPlayers.grantedCents}), 0)::float8`,
        unpaid: sql<number>`count(*) filter (where ${inArray(spyPlayers.note, ['poucos', 'curta', 'parado', 'repetido'])})::int`,
      })
      .from(spyPlayers)
      .innerJoin(spyMatches, eq(spyMatches.id, spyPlayers.matchId))
      .where(real),
    db.select({ n: count() }).from(spyAbuse).where(eq(spyAbuse.status, 'aberta')),
  ]);
  return { days: SPY_PANEL_DAYS, sizes, whys, ...paid!, reports: open!.n };
}

// ─── Salas abertas e convocação no grupo ───

/** O serviço de salas publica aqui a lista de salas à espera que aceitam qualquer cidadão. */
export const ROOMS_OPEN = 'rooms.open';
export async function openSpyRooms(db: Db): Promise<OpenRoom[]> {
  if (!(await roomsOnline(db))) return [];
  return ((await getStatus(db, ROOMS_OPEN))?.value as OpenRoom[] | undefined) ?? [];
}

/** Mensagem no grupo oficial chamando para uma sala. Só a administração, com o mesmo intervalo dos eventos. */
export async function callSpyGroup(
  db: Db,
  adminId: string,
  text: string,
  sendGroup: ((text: string) => Promise<void>) | null,
  now = new Date(),
) {
  if (!sendGroup)
    throw new DomainError('GROUP_OFF', 'O grupo do WhatsApp ainda não está configurado no servidor', 409);
  const wait = await getNumber(db, 'events.call_interval_minutes');
  const id = randomUUID();
  const log = (action: string) => ({
    actorId: adminId,
    actorKind: 'user' as const,
    action,
    entity: 'spy_call',
    entityId: id,
    oldData: null,
    newData: { text },
    createdAt: now,
  });
  // Gravada antes do envio, para dois toques seguidos não mandarem duas mensagens.
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('spy-call'))`);
    const recent = await tx
      .select({ action: auditLog.action, id: auditLog.entityId })
      .from(auditLog)
      .where(
        and(
          eq(auditLog.entity, 'spy_call'),
          gte(auditLog.createdAt, new Date(now.getTime() - wait * 60_000)),
        ),
      );
    const failed = new Set(recent.filter((r) => r.action === 'spy.call_failed').map((r) => r.id));
    if (recent.some((r) => r.action === 'spy.called' && !failed.has(r.id)))
      throw new DomainError('CALL_TOO_SOON', `Espere ${wait} minutos entre duas convocações`, 429);
    await tx.insert(auditLog).values(log('spy.called'));
  });
  try {
    await sendGroup(text);
  } catch {
    await db.insert(auditLog).values(log('spy.call_failed'));
    throw new DomainError(
      'GROUP_FAILED',
      'O WhatsApp não confirmou o envio. Confira o grupo antes de tentar de novo',
      502,
    );
  }
  return { ok: true };
}
