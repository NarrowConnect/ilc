import {
  auditLog,
  democracyEventCalls,
  democracyEventParticipants,
  democracyEvents,
  profiles,
  users,
  type Db,
} from '@nd/db';
import { eventPhase, eventWhen, type EventInput } from '@nd/shared';
import { and, asc, desc, eq, gte, isNull, lt, ne, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { getNumber } from './settings.js';

/**
 * Eventos da Democracia (doc 37).
 * - Só a administração cria, muda, cancela e convoca. No app antigo, qualquer pessoa mandava
 *   mensagem livre no grupo oficial.
 * - A inscrição respeita o limite de vagas mesmo com pedidos ao mesmo tempo.
 * - A lista de nomes é só da administração; os outros veem a quantidade.
 */
type Row = typeof democracyEvents.$inferSelect;
const MIN = 60_000;
const DAY = 86_400_000;

const audit = (
  tx: Db | Tx,
  actorId: string,
  action: string,
  id: string,
  oldData: unknown,
  newData: unknown,
) =>
  tx.insert(auditLog).values({
    actorId,
    actorKind: 'user',
    action,
    entity: 'democracy_event',
    entityId: id,
    oldData,
    newData,
  });

async function load(tx: Tx, id: string): Promise<Row> {
  const [e] = await tx.select().from(democracyEvents).where(eq(democracyEvents.id, id)).for('update');
  if (!e) throw new DomainError('EVENT_NOT_FOUND', 'Evento não encontrado', 404);
  return e;
}
const enrolled = (tx: Db | Tx, id: string) =>
  tx.$count(democracyEventParticipants, eq(democracyEventParticipants.eventId, id));

export async function eventsOverview(db: Db, userId: string, isAdmin: boolean, now = new Date()) {
  const count = sql<number>`(select count(*)::int from democracy_event_participants p where p.event_id = ${democracyEvents}.id)`;
  const mine = sql<boolean>`exists (select 1 from democracy_event_participants p where p.event_id = ${democracyEvents}.id and p.user_id = ${userId})`;
  const pick = { e: democracyEvents, count, mine };
  const over = sql`(${democracyEvents.startsAt} + ${democracyEvents.durationMinutes} * interval '1 minute')`;
  const at = now.toISOString();
  const [next, past] = await Promise.all([
    db
      .select(pick)
      .from(democracyEvents)
      .where(sql`${over} > ${at}::timestamptz`)
      .orderBy(asc(democracyEvents.startsAt))
      .limit(100),
    db
      .select(pick)
      .from(democracyEvents)
      .where(sql`${over} <= ${at}::timestamptz`)
      .orderBy(desc(democracyEvents.startsAt))
      .limit(20),
  ]);
  const calls = isAdmin
    ? await db
        .select({
          eventId: democracyEventCalls.eventId,
          at: sql<string>`max(${democracyEventCalls.createdAt})`,
        })
        .from(democracyEventCalls)
        .where(eq(democracyEventCalls.status, 'enviada'))
        .groupBy(democracyEventCalls.eventId)
    : [];
  const view = ({ e, count, mine }: (typeof next)[number]) => ({
    id: e.id,
    title: e.title,
    description: e.description,
    location: e.location,
    category: e.category,
    startsAt: e.startsAt.toISOString(),
    durationMinutes: e.durationMinutes,
    maxParticipants: e.maxParticipants,
    url: e.url,
    phase: eventPhase(e, now),
    cancelReason: e.cancelReason,
    count,
    mine,
    ...(isAdmin
      ? {
          lastCallAt: calls.find((c) => c.eventId === e.id)
            ? new Date(calls.find((c) => c.eventId === e.id)!.at).toISOString()
            : null,
        }
      : {}),
  });
  return { next: next.map(view), past: past.map(view) };
}

const values = (i: EventInput) => ({ ...i, startsAt: new Date(i.startsAt) });

export async function createEvent(db: Db, actorId: string, input: EventInput, now = new Date()) {
  const v = values(input);
  if (v.startsAt <= now) throw new DomainError('EVENT_PAST', 'Escolha uma data no futuro', 422);
  return db.transaction(async (tx) => {
    const [e] = await tx
      .insert(democracyEvents)
      .values({ ...v, createdBy: actorId, createdAt: now })
      .returning({ id: democracyEvents.id });
    await audit(tx, actorId, 'event.created', e!.id, null, input);
    return { id: e!.id };
  });
}

export async function updateEvent(db: Db, actorId: string, id: string, input: EventInput, now = new Date()) {
  const v = values(input);
  return db.transaction(async (tx) => {
    const e = await load(tx, id);
    if (eventPhase(e, now) !== 'agendado')
      throw new DomainError('EVENT_LOCKED', 'Só dá para mudar um evento que ainda não começou', 409);
    if (v.startsAt <= now) throw new DomainError('EVENT_PAST', 'Escolha uma data no futuro', 422);
    if (v.maxParticipants && v.maxParticipants < (await enrolled(tx, id)))
      throw new DomainError('EVENT_CAPACITY', 'Já há mais inscritos do que esse número de vagas', 409);
    const moved = v.startsAt.getTime() !== e.startsAt.getTime() || v.location !== e.location;
    await tx
      .update(democracyEvents)
      .set({ ...v, ...(moved ? { movedAt: now } : {}) })
      .where(eq(democracyEvents.id, id));
    await audit(tx, actorId, 'event.updated', id, e, input);
    return { id };
  });
}

export async function cancelEvent(db: Db, actorId: string, id: string, reason: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const e = await load(tx, id);
    if (!['agendado', 'acontecendo'].includes(eventPhase(e, now)))
      throw new DomainError('EVENT_LOCKED', 'Este evento já terminou ou foi cancelado', 409);
    await tx
      .update(democracyEvents)
      .set({ cancelledAt: now, cancelReason: reason })
      .where(eq(democracyEvents.id, id));
    await audit(tx, actorId, 'event.cancelled', id, null, { reason });
    return { id };
  });
}

/** Inscrever-se ou desistir, até a hora do começo. Repetir o pedido não muda nada. */
export async function setEventEnrollment(
  db: Db,
  userId: string,
  id: string,
  going: boolean,
  now = new Date(),
) {
  return db.transaction(async (tx) => {
    const e = await load(tx, id);
    if (eventPhase(e, now) !== 'agendado')
      throw new DomainError('EVENT_CLOSED', 'As inscrições deste evento já fecharam', 409);
    const me = and(eq(democracyEventParticipants.eventId, id), eq(democracyEventParticipants.userId, userId));
    if (!going) await tx.delete(democracyEventParticipants).where(me);
    else if ((await tx.$count(democracyEventParticipants, me)) === 0) {
      if (e.maxParticipants && (await enrolled(tx, id)) >= e.maxParticipants)
        throw new DomainError('EVENT_FULL', 'As vagas acabaram', 409);
      await tx.insert(democracyEventParticipants).values({ eventId: id, userId, createdAt: now });
    }
    return { going, count: await enrolled(tx, id) };
  });
}

/** Lista de inscritos e convocações: só para a administração. */
export async function eventPeople(db: Db, id: string) {
  const [people, calls] = await Promise.all([
    db
      .select({
        userId: profiles.userId,
        name: profiles.name,
        nickname: profiles.nickname,
        at: democracyEventParticipants.createdAt,
      })
      .from(democracyEventParticipants)
      .innerJoin(profiles, eq(profiles.userId, democracyEventParticipants.userId))
      .where(eq(democracyEventParticipants.eventId, id))
      .orderBy(asc(democracyEventParticipants.createdAt)),
    db
      .select({
        id: democracyEventCalls.id,
        text: democracyEventCalls.text,
        toGroup: democracyEventCalls.toGroup,
        status: democracyEventCalls.status,
        at: democracyEventCalls.createdAt,
        by: profiles.nickname,
      })
      .from(democracyEventCalls)
      .leftJoin(profiles, eq(profiles.userId, democracyEventCalls.createdBy))
      .where(eq(democracyEventCalls.eventId, id))
      .orderBy(desc(democracyEventCalls.createdAt))
      .limit(20),
  ]);
  return { people, calls };
}

/**
 * Convoca: mensagem no grupo (quando pedida) e aviso no celular dos inscritos.
 * A convocação é gravada antes do envio, para dois toques seguidos não mandarem duas mensagens.
 */
export async function callEvent(
  db: Db,
  actorId: string,
  id: string,
  input: { text: string; group: boolean },
  sendGroup: ((text: string) => Promise<void>) | null,
  now = new Date(),
) {
  if (input.group && !sendGroup)
    throw new DomainError('GROUP_OFF', 'O grupo do WhatsApp ainda não está configurado no servidor', 409);
  const wait = await getNumber(db, 'events.call_interval_minutes');
  const { callId, people } = await db.transaction(async (tx) => {
    const e = await load(tx, id);
    if (!['agendado', 'acontecendo'].includes(eventPhase(e, now)))
      throw new DomainError('EVENT_LOCKED', 'Este evento já terminou ou foi cancelado', 409);
    const recent = await tx.$count(
      democracyEventCalls,
      and(
        eq(democracyEventCalls.eventId, id),
        ne(democracyEventCalls.status, 'falhou'),
        gte(democracyEventCalls.createdAt, new Date(now.getTime() - wait * MIN)),
      ),
    );
    if (recent > 0)
      throw new DomainError('CALL_TOO_SOON', `Espere ${wait} minutos entre duas convocações do evento`, 429);
    const [c] = await tx
      .insert(democracyEventCalls)
      .values({
        eventId: id,
        text: input.text,
        toGroup: input.group,
        status: input.group ? 'enviando' : 'enviada',
        createdBy: actorId,
        createdAt: now,
      })
      .returning({ id: democracyEventCalls.id });
    await audit(tx, actorId, 'event.called', id, null, input);
    return { callId: c!.id, people: await enrolled(tx, id) };
  });
  if (input.group) {
    const done = (status: 'enviada' | 'falhou') =>
      db.update(democracyEventCalls).set({ status }).where(eq(democracyEventCalls.id, callId));
    try {
      await sendGroup!(input.text);
    } catch {
      await done('falhou');
      throw new DomainError(
        'GROUP_FAILED',
        'O WhatsApp não confirmou o envio. Confira o grupo antes de tentar de novo',
        502,
      );
    }
    await done('enviada');
  }
  return { people, group: input.group };
}

/** Eventos do cidadão que começam nas próximas 24 horas ("Para você hoje"). */
export async function eventsSoonFor(db: Db, userId: string, now: Date) {
  return db
    .select({
      id: democracyEvents.id,
      title: democracyEvents.title,
      location: democracyEvents.location,
      startsAt: democracyEvents.startsAt,
    })
    .from(democracyEvents)
    .innerJoin(democracyEventParticipants, eq(democracyEventParticipants.eventId, democracyEvents.id))
    .where(
      and(
        eq(democracyEventParticipants.userId, userId),
        isNull(democracyEvents.cancelledAt),
        gte(democracyEvents.startsAt, now),
        lt(democracyEvents.startsAt, new Date(now.getTime() + DAY)),
      ),
    )
    .orderBy(asc(democracyEvents.startsAt));
}

export interface EventNews {
  userId: string | null;
  key: string;
  title: string;
  body: string;
  at: Date;
}
/** O que os avisos no celular contam sobre eventos (doc 36). */
export async function eventNews(db: Db, since: Date, now: Date): Promise<EventNews[]> {
  const out: EventNews[] = [];
  const recent = (d: Date | null): d is Date => !!d && d > since && d <= now;
  const remind = (await getNumber(db, 'events.remind_hours')) * 60 * MIN;
  const events = await db
    .select()
    .from(democracyEvents)
    .where(gte(democracyEvents.startsAt, new Date(since.getTime() - 7 * DAY)));
  for (const e of events) {
    const phase = eventPhase(e, now);
    const info = [eventWhen(e.startsAt), e.location].filter(Boolean).join(', ');
    if (phase === 'agendado' && recent(e.createdAt))
      out.push({
        userId: null,
        key: `evento:${e.id}`,
        title: `Novo evento: ${e.title}`,
        body: `${info}. Inscreva-se.`,
        at: e.createdAt,
      });
    const remindAt = new Date(e.startsAt.getTime() - remind);
    const live = phase === 'agendado' || phase === 'acontecendo';
    const calls = live
      ? await db
          .select()
          .from(democracyEventCalls)
          .where(
            and(
              eq(democracyEventCalls.eventId, e.id),
              eq(democracyEventCalls.status, 'enviada'),
              gte(democracyEventCalls.createdAt, since),
            ),
          )
      : [];
    const cancelled = recent(e.cancelledAt);
    const moved = phase === 'agendado' && recent(e.movedAt);
    const soon = phase === 'agendado' && recent(remindAt);
    if (!cancelled && !moved && !soon && calls.length === 0) continue;
    const people = await db
      .select({ userId: democracyEventParticipants.userId, at: democracyEventParticipants.createdAt })
      .from(democracyEventParticipants)
      .innerJoin(users, eq(users.id, democracyEventParticipants.userId))
      .where(eq(democracyEventParticipants.eventId, e.id));
    for (const p of people) {
      // Quem se inscreveu depois do fato já viu a informação atual.
      const add = (key: string, title: string, body: string, at: Date) => {
        if (p.at <= at)
          out.push({ userId: p.userId, key: `${key}:${e.id}:${at.getTime()}`, title, body, at });
      };
      if (cancelled)
        add('evento-cancelado', `Evento cancelado: ${e.title}`, 'Veja o motivo.', e.cancelledAt!);
      if (moved) add('evento-mudou', `Evento mudou: ${e.title}`, `Agora: ${info}.`, e.movedAt!);
      if (soon) add('evento-lembrete', `Lembrete: ${e.title}`, `${info}.`, remindAt);
      for (const c of calls) add('evento-chamada', `Convocação: ${e.title}`, `${info}.`, c.createdAt);
    }
  }
  return out;
}
