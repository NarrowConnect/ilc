import { auditLog, profiles, squadDays, squadMembers, squads, users, type Db } from '@nd/db';
import {
  addDays,
  SQUAD_CODE_ALPHABET,
  SQUAD_CODE_SIZE,
  squadNameSchema,
  squadRulesSchema,
  type SquadRules,
} from '@nd/shared';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { randomInt } from 'node:crypto';
import { grantAccelerator } from './accelerators.js';
import { DomainError } from './errors.js';
import { assertAllowedText } from './feed.js';
import type { Tx } from './ledger.js';
import { getSettings } from './settings.js';
import { gameDate, weekStart } from './time.js';

/**
 * Esquadrões (doc 34, seção 10). Uma pessoa está em no máximo um. Cada dia do plano fechado vira uma
 * contribuição para o esquadrão daquele momento e fica com ele, mesmo que a pessoa saia depois.
 * Toda mudança de membros trava a linha do esquadrão, então o limite de pessoas nunca é furado.
 */
type Conn = Db | Tx;

const rulesOf = async (db: Conn): Promise<SquadRules> =>
  squadRulesSchema.parse((await getSettings(db, ['squads.rules']))['squads.rules']);
const rewardKey = (userId: string, week: string) => `squad:${userId}:${week}`;
const newCode = () =>
  Array.from(
    { length: SQUAD_CODE_SIZE },
    () => SQUAD_CODE_ALPHABET[randomInt(SQUAD_CODE_ALPHABET.length)],
  ).join('');
const notFound = () => new DomainError('SQUAD_NOT_FOUND', 'Esquadrão não encontrado', 404);

async function membership(db: Conn, userId: string) {
  const [m] = await db.select().from(squadMembers).where(eq(squadMembers.userId, userId));
  return m ?? null;
}
async function lockSquad(tx: Tx, id: string) {
  const [s] = await tx
    .select()
    .from(squads)
    .where(and(eq(squads.id, id), isNull(squads.dissolvedAt)))
    .for('update');
  if (!s) throw notFound();
  return s;
}
/** Trava o esquadrão da pessoa e confere, já com a trava, que ela continua nele. */
async function lockMine(tx: Tx, userId: string, asLeader = false) {
  const m = await membership(tx, userId);
  if (!m) throw new DomainError('NO_SQUAD', 'Você não está em um esquadrão', 409);
  const s = await lockSquad(tx, m.squadId);
  if ((await membership(tx, userId))?.squadId !== s.id)
    throw new DomainError('NO_SQUAD', 'Você não está em um esquadrão', 409);
  if (asLeader && s.leaderId !== userId)
    throw new DomainError('NOT_LEADER', 'Só quem lidera o esquadrão pode fazer isso', 403);
  return s;
}

async function checkName(db: Db, raw: string) {
  const r = squadNameSchema.safeParse(raw);
  if (!r.success)
    throw new DomainError('BAD_NAME', 'Use de 3 a 24 letras, números, espaços, pontos ou hífens', 422);
  await assertAllowedText(db, r.data);
  return r.data.replace(/\s+/g, ' ');
}
/** Nome repetido é barrado pelo índice único, sem corrida entre dois pedidos. */
async function uniqueName<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    const c = ((e as { cause?: unknown }).cause ?? e) as { constraint?: string };
    if (c.constraint === 'squads_name_uq')
      throw new DomainError('NAME_TAKEN', 'Já existe um esquadrão com este nome', 409);
    throw e;
  }
}

async function enter(tx: Tx, squadId: string, userId: string, now: Date) {
  const r = await tx
    .insert(squadMembers)
    .values({ squadId, userId, joinedAt: now })
    .onConflictDoNothing()
    .returning({ id: squadMembers.userId });
  if (!r.length) throw new DomainError('ALREADY_IN_SQUAD', 'Você já está em um esquadrão', 409);
}

export async function createSquad(db: Db, userId: string, name: string, open: boolean, now = new Date()) {
  const clean = await checkName(db, name);
  return uniqueName(() =>
    db.transaction(async (tx) => {
      const [s] = await tx
        .insert(squads)
        .values({ name: clean, open, code: newCode(), leaderId: userId, createdAt: now })
        .returning();
      await enter(tx, s!.id, userId, now);
      return { id: s!.id };
    }),
  );
}

/** Entra pela lista (só esquadrão aberto) ou pelo código, que vale para qualquer um. */
export async function joinSquad(
  db: Db,
  userId: string,
  by: { id: string } | { code: string },
  now = new Date(),
) {
  return db.transaction(async (tx) => {
    const [found] = await tx
      .select({ id: squads.id })
      .from(squads)
      .where(
        and(
          isNull(squads.dissolvedAt),
          'id' in by
            ? and(eq(squads.id, by.id), eq(squads.open, true))
            : eq(squads.code, by.code.toUpperCase()),
        ),
      );
    if (!found)
      throw 'id' in by ? notFound() : new DomainError('BAD_CODE', 'Código de convite não encontrado', 404);
    const s = await lockSquad(tx, found.id);
    // O líder pode ter fechado o esquadrão ou trocado o código enquanto a trava era esperada.
    if ('id' in by ? !s.open : s.code !== by.code.toUpperCase()) throw notFound();
    const { maxMembers } = await rulesOf(tx);
    if ((await tx.$count(squadMembers, eq(squadMembers.squadId, s.id))) >= maxMembers)
      throw new DomainError('SQUAD_FULL', `O esquadrão já tem ${maxMembers} pessoas`, 409);
    await enter(tx, s.id, userId, now);
    return { id: s.id };
  });
}

/** Sai do esquadrão. A liderança passa a quem está há mais tempo; sem ninguém, o esquadrão se encerra. */
export async function leaveSquad(db: Db, userId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const s = await lockMine(tx, userId);
    await tx.delete(squadMembers).where(eq(squadMembers.userId, userId));
    if (s.leaderId === userId) {
      const [next] = await tx
        .select()
        .from(squadMembers)
        .where(eq(squadMembers.squadId, s.id))
        .orderBy(asc(squadMembers.joinedAt), asc(squadMembers.userId))
        .limit(1);
      await tx
        .update(squads)
        .set(next ? { leaderId: next.userId } : { dissolvedAt: now })
        .where(eq(squads.id, s.id));
    }
    return { ok: true };
  });
}

/** O líder retira alguém. O código muda junto, senão a pessoa voltaria com o antigo. */
export async function removeMember(db: Db, userId: string, memberId: string) {
  return db.transaction(async (tx) => {
    const s = await lockMine(tx, userId, true);
    if (memberId === userId) throw new DomainError('SELF_REMOVE', 'Para sair, use Sair do esquadrão', 409);
    const r = await tx
      .delete(squadMembers)
      .where(and(eq(squadMembers.userId, memberId), eq(squadMembers.squadId, s.id)))
      .returning({ id: squadMembers.userId });
    if (!r.length) throw new DomainError('MEMBER_NOT_FOUND', 'Esta pessoa não está no esquadrão', 404);
    await tx.update(squads).set({ code: newCode() }).where(eq(squads.id, s.id));
    return { ok: true };
  });
}

export async function setSquadOpen(db: Db, userId: string, open: boolean) {
  return db.transaction(async (tx) => {
    const s = await lockMine(tx, userId, true);
    await tx.update(squads).set({ open }).where(eq(squads.id, s.id));
    return { open };
  });
}

/** Moderação do nome, que aparece para todos na lista. */
export async function renameSquad(db: Db, adminId: string, squadId: string, name: string) {
  const clean = await checkName(db, name);
  return uniqueName(() =>
    db.transaction(async (tx) => {
      const s = await lockSquad(tx, squadId);
      await tx.update(squads).set({ name: clean }).where(eq(squads.id, s.id));
      await tx.insert(auditLog).values({
        actorId: adminId,
        actorKind: 'user',
        action: 'squad.rename',
        entity: 'squad',
        entityId: s.id,
        oldData: { name: s.name },
        newData: { name: clean },
      });
      return { ok: true };
    }),
  );
}

/** Chamado ao fechar o plano do dia: o dia conta para o esquadrão em que a pessoa está agora. */
export async function contributeDay(tx: Tx, userId: string, day: string) {
  const m = await membership(tx, userId);
  if (m) await tx.insert(squadDays).values({ userId, day, squadId: m.squadId }).onConflictDoNothing();
}

/** Prêmio a receber desta semana ou da anterior: meta cumprida e contribuição própria suficiente. */
export async function squadReward(db: Conn, userId: string, tz: string, now = new Date()) {
  const rules = await rulesOf(db);
  const week = weekStart(gameDate(now, tz));
  for (const w of [addDays(week, -7), week]) {
    const end = addDays(w, 7);
    const r = await db.execute<{ name: string }>(sql`
      select s.name from squads s
      where (select count(*) from squad_days d where d.squad_id = s.id and d.user_id = ${userId}::uuid
          and d.day >= ${w}::date and d.day < ${end}::date) >= ${rules.minOwnDays}
        and (select count(*) from squad_days d where d.squad_id = s.id
          and d.day >= ${w}::date and d.day < ${end}::date) >= ${rules.weeklyGoal}
        and not exists (select 1 from accelerator_entries where idempotency_key = ${rewardKey(userId, w)})
      limit 1`);
    if (r.rows[0]) return { week: w, squad: r.rows[0].name, units: rules.rewardUnits };
  }
  return null;
}

/** Uma vez por pessoa e por semana, mesmo que ela tenha passado por dois esquadrões. */
export async function claimSquadReward(db: Db, userId: string, tz: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const due = await squadReward(tx, userId, tz, now);
    if (!due) throw new DomainError('NO_REWARD', 'Nenhum prêmio de esquadrão para receber', 409);
    const ok = await grantAccelerator(tx, {
      userId,
      kind: 'universal',
      units: due.units,
      reason: 'mission',
      description: 'Meta do esquadrão',
      idempotencyKey: rewardKey(userId, due.week),
      refType: 'squad',
    });
    if (!ok) throw new DomainError('ALREADY_CLAIMED', 'Este prêmio já foi recebido', 409);
    return { units: due.units };
  });
}

export async function squadOverview(db: Db, userId: string, isAdmin: boolean, tz: string, now = new Date()) {
  const [rules, m, reward] = await Promise.all([
    rulesOf(db),
    membership(db, userId),
    squadReward(db, userId, tz, now),
  ]);
  const week = weekStart(gameDate(now, tz));
  const inWeek = sql`d.day >= ${week}::date and d.day < ${addDays(week, 7)}::date`;
  let mine = null;
  if (m) {
    const [[s], members, total] = await Promise.all([
      db.select().from(squads).where(eq(squads.id, m.squadId)),
      db
        .select({
          userId: squadMembers.userId,
          nickname: profiles.nickname,
          citizenNo: profiles.citizenNo,
          avatarKey: profiles.avatarKey,
          googlePicture: users.googlePicture,
          days: sql<number>`(select count(*) from squad_days d where d.user_id = ${squadMembers.userId}
            and d.squad_id = ${m.squadId} and ${inWeek})::int`,
        })
        .from(squadMembers)
        .innerJoin(profiles, eq(profiles.userId, squadMembers.userId))
        .innerJoin(users, eq(users.id, squadMembers.userId))
        .where(eq(squadMembers.squadId, m.squadId))
        .orderBy(asc(squadMembers.joinedAt), asc(squadMembers.userId)),
      db.execute<{ n: number }>(
        sql`select count(*)::int as n from squad_days d where d.squad_id = ${m.squadId} and ${inWeek}`,
      ),
    ]);
    mine = {
      id: s!.id,
      name: s!.name,
      open: s!.open,
      code: s!.code,
      leading: s!.leaderId === userId,
      days: total.rows[0]!.n,
      members: members.map(({ avatarKey, googlePicture, ...p }) => ({
        ...p,
        hasAvatar: !!(avatarKey || googlePicture),
        leader: p.userId === s!.leaderId,
        me: p.userId === userId,
      })),
    };
  }
  // A lista só mostra nome e números: quem está dentro, só os membros veem.
  const list =
    m && !isAdmin
      ? []
      : (
          await db.execute<{ id: string; name: string; members: number; days: number }>(sql`
            select * from (select s.id, s.name,
              (select count(*) from squad_members x where x.squad_id = s.id)::int as members,
              (select count(*) from squad_days d where d.squad_id = s.id and ${inWeek})::int as days
              from squads s where s.open and s.dissolved_at is null) t
            order by (members >= ${rules.maxMembers}), days desc, members desc, name limit 50`)
        ).rows;
  return { rules, week, endsOn: addDays(week, 6), mine, reward, open: list };
}
export type SquadOverview = Awaited<ReturnType<typeof squadOverview>>;
