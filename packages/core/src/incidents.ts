import {
  activitySessions,
  careerMembers,
  pushDevices,
  pushOutbox,
  townIncidents,
  townWorks,
  worldObjects,
  type Db,
} from '@nd/db';
import {
  arcade,
  CAREER_IDS,
  careerById,
  INCIDENT_WORKS,
  incidentActivity,
  incidentDef,
  incidentPoints,
  INCIDENTS,
  incidentRulesSchema,
  MINIGAME_PASS_SCORE,
  worldKind,
  type IncidentDef,
  type IncidentRules,
} from '@nd/shared';
import { and, asc, desc, eq, gt, inArray, lte, sql } from 'drizzle-orm';
import type { ActivityDefinition, ActivityRegistry, Rng } from './activities.js';
import { arcadeBoard, arcadeGrade, type ArcadePublic, type ArcadeSecret } from './arcade.js';
import { perksOf } from './career-skills.js';
import { grantXp } from './careers.js';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { getSettings } from './settings.js';
import { gameDate } from './time.js';

/**
 * Ocorrências do bairro (doc 53, etapa 3): chamados curtos para polícia e bombeiros. Resolver rende XP
 * e um ponto de Segurança até o fim do dia. Nada aqui lê nem muda casa, empresa, produção ou saldo, e
 * nenhum chamado aponta para um jogador.
 */
type Conn = Db | Tx;
type Career = IncidentDef['career'];
const MIN = 60_000;
const CAREERS_ON_CALL = CAREER_IDS.filter((c): c is Career => c in INCIDENT_WORKS);

async function incidentConfig(db: Conn): Promise<{ open: boolean; rules: IncidentRules }> {
  const s = await getSettings(db, ['town.open', 'town.incidents_open', 'town.incidents']);
  return {
    open: s['town.open'] === 1 && s['town.incidents_open'] === 1,
    rules: incidentRulesSchema.parse(s['town.incidents']),
  };
}

/** Carreiras com o prédio pronto: sem ele, não há de onde sair. */
async function careersReady(db: Conn): Promise<Record<Career, boolean>> {
  const rows = await db
    .select({ work: townWorks.work })
    .from(townWorks)
    .where(eq(townWorks.status, 'concluida'));
  const has = (c: Career) => rows.some((r) => INCIDENT_WORKS[c].includes(r.work));
  return { policia: has('policia'), bombeiro: has('bombeiro') };
}

const solvedOn = (db: Conn, day: string) =>
  db.$count(townIncidents, and(eq(townIncidents.status, 'resolvida'), eq(townIncidents.solvedDay, day)));

/** Pontos de Segurança que os chamados resolvidos no dia já valem. */
export async function incidentPointsOn(db: Conn, day: string) {
  const { open, rules } = await incidentConfig(db);
  const solved = open ? await solvedOn(db, day) : 0;
  return { open, solved, points: incidentPoints(solved, rules), rules };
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
  const ready = await careersReady(tx);
  for (const career of CAREERS_ON_CALL) {
    if (!ready[career]) continue;
    const past = await tx
      .select()
      .from(townIncidents)
      .where(eq(townIncidents.career, career))
      .orderBy(desc(townIncidents.createdAt))
      .limit(12);
    if (past[0] && now.getTime() - past[0].createdAt.getTime() < rules.everyMinutes * MIN) continue;
    // Um aberto de cada tipo, e nunca o mesmo duas vezes seguidas.
    const busy = new Set(past.filter((p) => p.status === 'aberta').map((p) => p.kind));
    const can = INCIDENTS.filter((i) => i.career === career && !busy.has(i.id));
    const fresh = can.filter((i) => i.id !== past[0]?.kind);
    const def = (fresh.length ? fresh : can)[Math.floor(rng() * (fresh.length || can.length))];
    const at = def && (await pickPlace(tx, def, rng));
    if (!def || !at) continue;
    const minutes = rules.minMinutes + Math.floor(rng() * (rules.maxMinutes - rules.minMinutes + 1));
    await tx.insert(townIncidents).values({
      kind: def.id,
      career,
      ...at,
      createdAt: now,
      endsAt: new Date(now.getTime() + minutes * MIN),
    });
    out.opened++;
  }
  return out;
}

// ───────────── Atender ─────────────

const activeCareers = async (db: Conn, userId: string) =>
  (
    await db
      .select({ career: careerMembers.career })
      .from(careerMembers)
      .where(and(eq(careerMembers.userId, userId), eq(careerMembers.status, 'ativo')))
  )
    .map((r) => r.career)
    .filter((c): c is Career => c in INCIDENT_WORKS);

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
    // Atender rende XP e Segurança para o bairro, nunca Đ.
    rewardCents: () => 0,
    minSeconds: g.minSeconds,
    maxSeconds: g.maxSeconds + arcade.ARCADE_SLACK_SECONDS,
    async start(rng, { db, userId, now }) {
      if (!(await activeCareers(db, userId)).includes(def.career))
        throw new DomainError(
          'CAREER_NOT_MEMBER',
          `Só quem está na carreira ${careerById(def.career)!.name} atende este chamado`,
          403,
        );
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
        throw new DomainError('INCIDENT_CLOSED', 'Esta ocorrência já foi resolvida ou terminou', 409);
      const b = await arcadeBoard(db, userId, g, rng, def.theme);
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
      // Duas pessoas podem atender juntas: a primeira resolve, e quem já tinha começado também ganha XP.
      if (i.status === 'aberta')
        await tx
          .update(townIncidents)
          .set({ status: 'resolvida', solvedBy: info.userId, solvedAt: info.now, solvedDay: info.day })
          .where(eq(townIncidents.id, id));
      const { rules } = await incidentConfig(tx);
      const { callXpPct } = await perksOf(tx, info.userId);
      await grantXp(tx, {
        userId: info.userId,
        career: def.career,
        source: 'trabalho',
        xp: Math.round(rules.xp * (1 + callXpPct / 100)),
        day: info.day,
        key: `xp:ocorrencia:${id}:${info.userId}`,
        description: `Ocorrência: ${def.title}`,
      });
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
    career: i.career as Career,
    title: d?.title ?? i.kind,
    about: d?.about ?? '',
    game: d?.game ?? '',
    x: i.x,
    y: i.y,
    place: i.place,
  };
};

/** Tela "Ocorrências": o que está aberto, o que já foi resolvido hoje e quanto isso soma. */
export async function incidentsOverview(db: Db, userId: string, tz: string, now = new Date()) {
  const day = gameDate(now, tz);
  const t = await incidentPointsOn(db, day);
  const [mine, ready, perks] = [
    await activeCareers(db, userId),
    await careersReady(db),
    await perksOf(db, userId),
  ];
  const open = t.open ? await openIncidents(db, now) : [];
  const solved = await db
    .select()
    .from(townIncidents)
    .where(and(eq(townIncidents.status, 'resolvida'), eq(townIncidents.solvedDay, day)))
    .orderBy(desc(townIncidents.solvedAt))
    .limit(10);
  return {
    open: t.open,
    /** Carreiras de atendimento em que a pessoa está ativa, e as que já têm prédio. */
    mine,
    ready,
    items: open.map((i) => ({
      ...view(i),
      endsAt: i.endsAt.toISOString(),
      mine: mine.includes(i.career as Career),
    })),
    xp: Math.round(t.rules.xp * (1 + perks.callXpPct / 100)),
    today: { solved: t.solved, points: t.points, maxPoints: t.rules.maxPoints, perCall: t.rules.points },
    /** Sem o nome de quem atendeu: só a própria pessoa se reconhece. */
    solved: solved.map((i) => ({ ...view(i), at: i.solvedAt!.toISOString(), mine: i.solvedBy === userId })),
  };
}

/** Para o mapa: os chamados abertos e quais equipes já têm prédio. */
export async function mapIncidents(db: Db, now = new Date()) {
  if (!(await incidentConfig(db)).open) return { teams: { policia: false, bombeiro: false }, calls: [] };
  return {
    teams: await careersReady(db),
    calls: (await openIncidents(db, now)).map((i) => ({ ...view(i), endsAt: i.endsAt.toISOString() })),
  };
}

/** Chamado aberto para quem é da carreira e ainda não atendeu nenhum hoje. */
export async function incidentTodo(db: Db, userId: string, tz: string, now = new Date()) {
  if (!(await incidentConfig(db)).open) return null;
  const mine = await activeCareers(db, userId);
  if (!mine.length) return null;
  const open = (await openIncidents(db, now)).filter((i) => mine.includes(i.career as Career));
  if (!open.length) return null;
  const day = gameDate(now, tz);
  const free: Row[] = [];
  for (const c of mine)
    if (!(await answered(db, userId, c, day))) free.push(...open.filter((i) => i.career === c));
  const i = free[0];
  return i ? { ...view(i), endsAt: i.endsAt, more: free.length - 1 } : null;
}

/** Quantos chamados da carreira a pessoa resolveu no dia de jogo, ou desde um momento. */
export async function answered(
  db: Conn,
  userId: string,
  career: string,
  since: string | Date,
): Promise<number> {
  const codes = INCIDENTS.filter((i) => i.career === career).map((i) => incidentActivity(i.id));
  if (!codes.length) return 0;
  return db.$count(
    activitySessions,
    and(
      eq(activitySessions.userId, userId),
      typeof since === 'string' ? eq(activitySessions.day, since) : gt(activitySessions.finishedAt, since),
      eq(activitySessions.status, 'completed'),
      sql`${activitySessions.score} >= ${MINIGAME_PASS_SCORE}`,
      inArray(activitySessions.activity, codes),
    ),
  );
}

/** Horas entre dois avisos de ocorrência para a mesma pessoa. */
const QUIET_HOURS = 4;
/**
 * Avisos no celular (doc 36): só para policiais e bombeiros ativos que não atenderam nas últimas 12
 * horas, e no máximo um a cada quatro horas. O aviso de um chamado que já fechou é descartado no envio.
 */
export async function incidentNews(db: Db, since: Date, now: Date) {
  const out: { userId: string; key: string; title: string; body: string; route: string; at: Date }[] = [];
  if (!(await incidentConfig(db)).open) return out;
  const open = (await openIncidents(db, now)).filter((i) => i.createdAt > since);
  if (!open.length) return out;
  const people = await db
    .select({ userId: careerMembers.userId, career: careerMembers.career })
    .from(careerMembers)
    .where(
      and(
        eq(careerMembers.status, 'ativo'),
        inArray(careerMembers.career, [...CAREERS_ON_CALL]),
        sql`exists (select 1 from ${pushDevices} where ${pushDevices.userId} = ${careerMembers.userId})`,
      ),
    );
  const told = new Set<string>();
  for (const p of people) {
    const i = open.filter((x) => x.career === p.career).at(-1);
    if (!i || told.has(p.userId)) continue;
    const recent = await db.$count(
      pushOutbox,
      and(
        eq(pushOutbox.userId, p.userId),
        eq(pushOutbox.topic, 'ocorrencias'),
        gt(pushOutbox.at, new Date(now.getTime() - QUIET_HOURS * 60 * MIN)),
      ),
    );
    if (recent || (await answered(db, p.userId, p.career, new Date(now.getTime() - 12 * 60 * MIN)))) continue;
    told.add(p.userId);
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

/** Por que a missão de ocorrência não dá para cumprir agora; null quando dá. */
export async function incidentBlocked(db: Conn, career: string, now = new Date()): Promise<string | null> {
  const c = career as Career;
  if (!(await incidentConfig(db)).open || !(await careersReady(db))[c])
    return c === 'policia'
      ? 'As ocorrências chegam quando o Posto do xerife ficar pronto no bairro. Os jogos da carreira também cumprem a missão.'
      : 'As ocorrências chegam quando o Corpo de Bombeiros ficar pronto no bairro. Os jogos da carreira também cumprem a missão.';
  return (await openIncidents(db, now)).some((i) => i.career === c)
    ? null
    : 'Nenhuma ocorrência aberta agora: elas chegam ao longo do dia. Os jogos da carreira também cumprem a missão.';
}
