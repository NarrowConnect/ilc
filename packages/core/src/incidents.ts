import {
  activitySessions,
  pushDevices,
  pushOutbox,
  pushPrefs,
  townIncidents,
  townWorks,
  worldObjects,
  type Db,
} from '@nd/db';
import {
  arcade,
  CALL_SERVICE_IDS,
  CALL_SERVICES,
  incidentActivity,
  incidentCap,
  incidentDef,
  incidentPoints,
  INCIDENTS,
  incidentRulesSchema,
  MINIGAME_PASS_SCORE,
  PUSH_OFF_BY_DEFAULT,
  worldKind,
  type CallService,
  type IncidentDef,
  type IncidentRules,
  type TownService,
} from '@nd/shared';
import { and, asc, desc, eq, gt, inArray, lte, sql } from 'drizzle-orm';
import { paidSessionsLeft, type ActivityDefinition, type ActivityRegistry, type Rng } from './activities.js';
import { arcadeBoard, arcadeGrade, type ArcadePublic, type ArcadeSecret } from './arcade.js';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { getNumber, getSettings } from './settings.js';
import { gameDate } from './time.js';

/**
 * Chamados da cidade (docs 53, etapa 3, e 57): qualquer cidadão atende. Resolver vale um ponto no índice do
 * serviço até o fim do dia e paga como uma partida de mini jogo, dentro das partidas pagas do dia. Nada
 * aqui lê nem muda casa, empresa ou produção, e nenhum chamado aponta para um jogador.
 */
type Conn = Db | Tx;
const MIN = 60_000;

async function incidentConfig(db: Conn): Promise<{ open: boolean; rules: IncidentRules }> {
  const s = await getSettings(db, ['town.open', 'town.incidents_open', 'town.incidents']);
  return {
    open: s['town.open'] === 1 && s['town.incidents_open'] === 1,
    rules: incidentRulesSchema.parse(s['town.incidents']),
  };
}

/** Serviços com o prédio pronto: sem ele, não há de onde sair. */
async function servicesReady(db: Conn): Promise<Record<CallService, boolean>> {
  const rows = await db
    .select({ work: townWorks.work })
    .from(townWorks)
    .where(eq(townWorks.status, 'concluida'));
  return Object.fromEntries(
    CALL_SERVICE_IDS.map((id) => [
      id,
      rows.some((r) => (CALL_SERVICES[id].works as readonly string[]).includes(r.work)),
    ]),
  ) as Record<CallService, boolean>;
}

export interface CallDay {
  solved: number;
  points: number;
  max: number;
}
/** O que os chamados resolvidos no dia já valem em cada índice. */
export async function incidentPointsOn(db: Conn, day: string) {
  const { open, rules } = await incidentConfig(db);
  const by: Partial<Record<TownService, CallDay>> = {};
  if (!open) return { open, rules, by };
  const rows = await db
    .select({ service: townIncidents.service, n: sql<number>`count(*)::int` })
    .from(townIncidents)
    .where(and(eq(townIncidents.status, 'resolvida'), eq(townIncidents.solvedDay, day)))
    .groupBy(townIncidents.service);
  for (const id of CALL_SERVICE_IDS) {
    const { index } = CALL_SERVICES[id];
    const solved = (by[index]?.solved ?? 0) + (rows.find((r) => r.service === id)?.n ?? 0);
    by[index] = { solved, points: incidentPoints(solved, index, rules), max: incidentCap(index, rules) };
  }
  return { open, rules, by };
}

// ───────────── Criar e vencer (worker) ─────────────

/** Onde o chamado aparece: perto de um prédio do bairro; sem nenhum, numa rua. */
async function pickPlace(tx: Tx, def: IncidentDef, rng: Rng) {
  const all = await tx
    .select({ kind: worldObjects.kind, x: worldObjects.x, y: worldObjects.y })
    .from(worldObjects)
    .orderBy(asc(worldObjects.id));
  const of = (kinds: readonly string[]) => all.filter((o) => kinds.includes(o.kind));
  const near = of(def.near);
  const pool = near.length ? near : of(['rua']);
  const at = pool[Math.floor(rng() * pool.length)];
  if (!at) return null;
  const marks = all
    .filter((o) => ['instituicao', 'lazer'].includes(worldKind(o.kind)?.category ?? ''))
    .sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y));
  return { x: at.x, y: at.y, place: worldKind(marks[0]?.kind ?? '')?.name ?? 'Centro' };
}

/** Fecha os chamados vencidos e abre os que faltam. Roda dentro do `town.tick`. */
export async function incidentTick(tx: Tx, now: Date, rng: Rng = Math.random) {
  const out = { opened: 0, expired: 0 };
  const { open, rules } = await incidentConfig(tx);
  out.expired = (
    await tx
      .update(townIncidents)
      .set({ status: 'vencida' })
      .where(and(eq(townIncidents.status, 'aberta'), lte(townIncidents.endsAt, now)))
      .returning({ id: townIncidents.id })
  ).length;
  if (!open) return out;
  const ready = await servicesReady(tx);
  const last = await tx
    .select({ service: townIncidents.service, at: sql<string>`max(${townIncidents.createdAt})` })
    .from(townIncidents)
    .groupBy(townIncidents.service);
  const lastOf = (id: string) => {
    const l = last.find((r) => r.service === id);
    return l ? Date.parse(l.at) : 0;
  };
  let room = rules.maxOpen - (await tx.$count(townIncidents, eq(townIncidents.status, 'aberta')));
  // Quem está há mais tempo sem chamar vai primeiro: o limite de abertos não cala nenhum serviço.
  for (const service of CALL_SERVICE_IDS.filter((c) => ready[c]).sort((a, b) => lastOf(a) - lastOf(b))) {
    if (room <= 0) break;
    const past = await tx
      .select()
      .from(townIncidents)
      .where(eq(townIncidents.service, service))
      .orderBy(desc(townIncidents.createdAt))
      .limit(12);
    if (past[0] && now.getTime() - past[0].createdAt.getTime() < rules.everyMinutes * MIN) continue;
    // Um aberto de cada tipo, e nunca o mesmo duas vezes seguidas.
    const busy = new Set(past.filter((p) => p.status === 'aberta').map((p) => p.kind));
    const can = INCIDENTS.filter((i) => i.service === service && !busy.has(i.id));
    const fresh = can.filter((i) => i.id !== past[0]?.kind);
    const def = (fresh.length ? fresh : can)[Math.floor(rng() * (fresh.length || can.length))];
    const at = def && (await pickPlace(tx, def, rng));
    if (!def || !at) continue;
    const minutes = rules.minMinutes + Math.floor(rng() * (rules.maxMinutes - rules.minMinutes + 1));
    await tx.insert(townIncidents).values({
      kind: def.id,
      service,
      ...at,
      createdAt: now,
      endsAt: new Date(now.getTime() + minutes * MIN),
    });
    out.opened++;
    room--;
  }
  return out;
}

// ───────────── Atender ─────────────

interface CallPublic extends ArcadePublic {
  incidentId: string;
}

function incidentActivityDef(def: IncidentDef): ActivityDefinition<CallPublic, ArcadeSecret> {
  const g = arcade.arcadeGame(def.game)!;
  return {
    code: incidentActivity(def.id),
    title: def.title,
    source: 'minigame',
    passScore: MINIGAME_PASS_SCORE,
    // As mesmas partidas pagas dos mini jogos: chamado não emite Đ a mais por dia. Depois delas, o ponto vale.
    dailyLimitSetting: 'limits.minigames_per_day',
    dailyLimitScope: 'source',
    minSeconds: g.minSeconds,
    maxSeconds: g.maxSeconds + arcade.ARCADE_SLACK_SECONDS,
    async start(rng, { db, userId, now }) {
      const [i] = await db
        .select()
        .from(townIncidents)
        .where(
          and(
            eq(townIncidents.kind, def.id),
            eq(townIncidents.status, 'aberta'),
            gt(townIncidents.endsAt, now),
          ),
        );
      if (!i || !(await incidentConfig(db)).open)
        throw new DomainError('INCIDENT_CLOSED', 'Este chamado já foi resolvido ou terminou', 409);
      const b = await arcadeBoard(db, userId, g, rng, {
        most: arcade.ARCADE_CALL_LEVEL,
        ...(def.theme ? { theme: def.theme } : {}),
      });
      return { public: { ...b.public, incidentId: i.id }, secret: b.secret };
    },
    grade: (secret, submission) => arcadeGrade(g, secret, submission),
    async onFinish(tx, info) {
      if (!info.passed) return;
      const [s] = await tx
        .select({ state: activitySessions.publicState })
        .from(activitySessions)
        .where(eq(activitySessions.id, info.sessionId));
      const id = (s!.state as CallPublic).incidentId;
      const [i] = await tx.select().from(townIncidents).where(eq(townIncidents.id, id)).for('update');
      if (!i) return;
      // Duas pessoas podem atender juntas: a primeira resolve, e o ponto é um só.
      if (i.status === 'aberta')
        await tx
          .update(townIncidents)
          .set({ status: 'resolvida', solvedBy: info.userId, solvedAt: info.now, solvedDay: info.day })
          .where(eq(townIncidents.id, id));
    },
  };
}
export function registerIncidents(registry: ActivityRegistry): ActivityRegistry {
  for (const d of INCIDENTS) registry.register(incidentActivityDef(d));
  return registry;
}

// ───────────── Telas ─────────────

const openIncidents = (db: Conn, now: Date) =>
  db
    .select()
    .from(townIncidents)
    .where(and(eq(townIncidents.status, 'aberta'), gt(townIncidents.endsAt, now)))
    .orderBy(asc(townIncidents.endsAt));
type Row = typeof townIncidents.$inferSelect;
const view = (i: Row) => {
  const d = incidentDef(i.kind);
  return {
    id: i.id,
    kind: i.kind,
    service: i.service as CallService,
    title: d?.title ?? i.kind,
    about: d?.about ?? '',
    game: d?.game ?? '',
    x: i.x,
    y: i.y,
    place: i.place,
  };
};

/** Tela "Chamados": o que está aberto, o que já foi resolvido hoje e quanto isso soma. */
export async function incidentsOverview(db: Db, userId: string, tz: string, now = new Date()) {
  const day = gameDate(now, tz);
  const t = await incidentPointsOn(db, day);
  const ready = await servicesReady(db);
  const open = t.open ? await openIncidents(db, now) : [];
  const solved = await db
    .select()
    .from(townIncidents)
    .where(and(eq(townIncidents.status, 'resolvida'), eq(townIncidents.solvedDay, day)))
    .orderBy(desc(townIncidents.solvedAt))
    .limit(10);
  return {
    open: t.open,
    /** Serviços que já têm prédio. */
    ready,
    items: open.map((i) => ({ ...view(i), endsAt: i.endsAt.toISOString() })),
    /** Quanto paga a nota cheia e quantas partidas pagas ainda cabem hoje. */
    rewardCents: await getNumber(db, 'rewards.minigame'),
    paidLeft: await paidSessionsLeft(db, incidentActivityDef(INCIDENTS[0]), userId, day),
    perCall: t.rules.points,
    today: CALL_SERVICE_IDS.filter((id) => ready[id]).flatMap((id, k, list) => {
      const { index } = CALL_SERVICES[id];
      const d = t.by[index];
      return d && list.findIndex((x) => CALL_SERVICES[x].index === index) === k ? [{ index, ...d }] : [];
    }),
    /** Sem o nome de quem atendeu: só a própria pessoa se reconhece. */
    solved: solved.map((i) => ({ ...view(i), at: i.solvedAt!.toISOString(), mine: i.solvedBy === userId })),
  };
}

/** Para o mapa: os chamados abertos e quais serviços já têm prédio. */
export async function mapIncidents(db: Db, now = new Date()) {
  const { open } = await incidentConfig(db);
  const ready = await servicesReady(db);
  return {
    teams: open
      ? ready
      : (Object.fromEntries(CALL_SERVICE_IDS.map((id) => [id, false])) as Record<CallService, boolean>),
    calls: open
      ? (await openIncidents(db, now)).map((i) => ({ ...view(i), endsAt: i.endsAt.toISOString() }))
      : [],
  };
}

/** O chamado que vence primeiro, para quem ainda não atendeu nenhum hoje. */
export async function incidentTodo(db: Db, userId: string, tz: string, now = new Date()) {
  if (!(await incidentConfig(db)).open) return null;
  const [i, ...more] = await openIncidents(db, now);
  if (!i || (await answered(db, userId, gameDate(now, tz)))) return null;
  return { ...view(i), endsAt: i.endsAt, more: more.length };
}

/** Quantos chamados a pessoa resolveu no dia de jogo, ou desde um momento. */
async function answered(db: Conn, userId: string, since: string | Date): Promise<number> {
  return db.$count(
    activitySessions,
    and(
      eq(activitySessions.userId, userId),
      typeof since === 'string' ? eq(activitySessions.day, since) : gt(activitySessions.finishedAt, since),
      eq(activitySessions.status, 'completed'),
      sql`${activitySessions.score} >= ${MINIGAME_PASS_SCORE}`,
      inArray(
        activitySessions.activity,
        INCIDENTS.map((i) => incidentActivity(i.id)),
      ),
    ),
  );
}

/** Horas entre dois avisos de chamado para a mesma pessoa. */
const QUIET_HOURS = 4;
/**
 * Avisos no celular (doc 36): só para quem ligou o assunto e não atendeu nas últimas 12 horas, e no máximo
 * um a cada quatro horas. O aviso de um chamado que já fechou é descartado no envio.
 */
export async function incidentNews(db: Db, since: Date, now: Date) {
  const out: { userId: string; key: string; title: string; body: string; route: string; at: Date }[] = [];
  if (!(await incidentConfig(db)).open) return out;
  const i = (await openIncidents(db, now))
    .filter((x) => x.createdAt > since)
    .sort((a, b) => +b.createdAt - +a.createdAt)[0];
  if (!i) return out;
  const people = await db
    .selectDistinct({ userId: pushDevices.userId, off: pushPrefs.off })
    .from(pushDevices)
    .leftJoin(pushPrefs, eq(pushPrefs.userId, pushDevices.userId));
  for (const p of people) {
    if ((p.off ?? PUSH_OFF_BY_DEFAULT).includes('ocorrencias')) continue;
    const recent = await db.$count(
      pushOutbox,
      and(
        eq(pushOutbox.userId, p.userId),
        eq(pushOutbox.topic, 'ocorrencias'),
        gt(pushOutbox.at, new Date(now.getTime() - QUIET_HOURS * 60 * MIN)),
      ),
    );
    if (recent || (await answered(db, p.userId, new Date(now.getTime() - 12 * 60 * MIN)))) continue;
    const d = view(i);
    out.push({
      userId: p.userId,
      key: `ocorrencia:${i.id}`,
      title: d.title,
      body: `Perto de: ${d.place}. ${d.about}`,
      route: `/ocorrencias#${i.id}`,
      at: i.createdAt,
    });
  }
  return out;
}
/** Tira da fila o aviso de chamado que já foi resolvido ou venceu. */
export async function dropClosedIncidentPush(db: Db, now: Date) {
  await db
    .update(pushOutbox)
    .set({ status: 'descartado' })
    .where(
      and(
        eq(pushOutbox.topic, 'ocorrencias'),
        eq(pushOutbox.status, 'pendente'),
        sql`not exists (select 1 from ${townIncidents} where 'ocorrencia:' || ${townIncidents.id} = ${pushOutbox.key}
          and ${townIncidents.status} = 'aberta' and ${townIncidents.endsAt} > ${now.toISOString()}::timestamptz)`,
      ),
    );
}
