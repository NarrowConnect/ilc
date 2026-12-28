import {
  auditLog,
  careerMembers,
  militaryServices,
  militarySkills,
  warBattles,
  warEvents,
  warOrders,
  warState,
  type Db,
} from '@nd/db';
import {
  attackOf,
  buildConvoyRound,
  buildMessageRounds,
  buildRouteRound,
  buildTouch,
  careerById,
  CHALLENGE_NAME,
  CHALLENGE_OF,
  CHALLENGE_SECONDS,
  CONVOY_ACTIVITY,
  CONVOY_CARGO,
  CONVOY_ROUNDS,
  CONVOY_SECONDS,
  convoyRight,
  type ConvoyRound,
  declareWar,
  defenseOf,
  divisionSpecsSchema,
  HOME_NATION,
  incomePerCycle,
  initialWarState,
  makeTruce,
  nationById,
  NATIONS,
  laborPool,
  neighborsOf,
  ORDER_MESSAGES,
  orderFortify,
  orderMarch,
  orderRetreat,
  orderTrain,
  PROVINCES,
  provincesWithin,
  relation,
  ROUTE_ACTIVITY,
  QUIZ_READ_SECONDS,
  ROUTE_ROUNDS,
  ROUTE_SECONDS,
  serviceById,
  SERVICES,
  servicesSchema,
  STAFF_RANK,
  suppliedProvinces,
  syncHomeReserve,
  warCycle,
  warRulesSchema,
  type DivisionKind,
  type FinishedBattle,
  type OrderProblem,
  type RouteRound,
  type Support,
  type WarConfig,
  type WarEvent,
  type WarState,
  medalsOf,
  MESSAGE_ACTIVITY,
  MESSAGE_ROUNDS,
  MESSAGE_SECONDS,
  type MessageRound,
  TOUCH_ACTIVITY,
  TOUCH_PASS,
  TOUCH_ROUNDS,
  TOUCH_SECONDS,
  TOUCHES,
  touchRight,
  touchXp,
  type Gesture,
  progressRulesSchema,
  serviceTerms,
  SKILL_MESSAGES,
  skillById,
  skillEffects,
  skillPoints,
  skillProblem,
  streakOf,
} from '@nd/shared';
import { randomBytes, randomInt } from 'node:crypto';
import { and, desc, eq, gt, inArray, lt, sql } from 'drizzle-orm';
import { FINISH_GRACE_MS, rngFromSeed, type ActivityDefinition, type Rng } from './activities.js';
import { careerPromotion, grantXp, xpTotal } from './careers.js';
import { militaryStats } from './achievements.js';
import { latestPopulation } from './companies.js';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { getNumber, getSettings } from './settings.js';
import { gameDate } from './time.js';

/**
 * Conflito (Fase 7, doc 33). O estado da guerra é uma linha só, lida com trava; quem resolve é o motor
 * puro de `@nd/shared`. Nada aqui move Đ: material bélico e efetivo são recursos da nação, não da pessoa.
 */
type Conn = Db | Tx;
const MIN = 60_000;
const H = 60 * MIN;
const CAREER = 'militar';
/** Ciclos atrasados resolvidos por chamada: o resto fica para a próxima, sem travar o banco. */
const MAX_CATCH_UP = 96;

export async function warConfig(db: Conn): Promise<WarConfig> {
  const s = await getSettings(db, [
    'war.rules',
    'war.divisions',
    'war.bot_aggression',
    'war.manpower_pct',
    'pop.size',
    'pop.active_share_pct',
  ]);
  const workers = laborPool(
    await latestPopulation(db, Number(s['pop.size'])),
    Number(s['pop.active_share_pct']),
  );
  return {
    rules: warRulesSchema.parse(s['war.rules']),
    specs: divisionSpecsSchema.parse(s['war.divisions']),
    botAggression: Number(s['war.bot_aggression']),
    homeCapacity: Math.floor((workers * Number(s['war.manpower_pct'])) / 100),
  };
}

/** Lê o estado com trava, criando o mundo inicial na primeira vez. */
async function lockWar(tx: Tx, cfg: WarConfig, now: Date) {
  await tx
    .insert(warState)
    .values({
      id: 1,
      state: initialWarState(cfg, now.getTime()),
      seed: randomBytes(16).toString('hex'),
      lastCycleAt: now,
    })
    .onConflictDoNothing();
  const [row] = await tx.select().from(warState).for('update');
  return row!;
}

async function record(tx: Tx, events: WarEvent[], finished: FinishedBattle[], at: Date) {
  if (events.length) await tx.insert(warEvents).values(events.map((e) => ({ ...e, at })));
  if (finished.length)
    await tx.insert(warBattles).values(finished.map((report) => ({ report, endedAt: at })));
}

/** Resolve os ciclos vencidos. Cada um vale pelo horário em que deveria ter rodado, então atraso não muda nada. */
export async function warTick(db: Db, now = new Date()) {
  await expireRoutes(db, now);
  return db.transaction(async (tx) => {
    const cfg = await warConfig(tx);
    const row = await lockWar(tx, cfg, now);
    const step = cfg.rules.cycleMinutes * MIN;
    let last = row.lastCycleAt.getTime();
    let cycles = 0;
    while (last + step <= now.getTime() && cycles < MAX_CATCH_UP) {
      last += step;
      cycles++;
      const r = warCycle(row.state, cfg, last, rngFromSeed(`${row.seed}:${row.state.cycle}`));
      await record(tx, r.events, r.finished, new Date(last));
    }
    if (cycles)
      await tx
        .update(warState)
        .set({ state: row.state, lastCycleAt: new Date(last) })
        .where(eq(warState.id, 1));
    return { cycles };
  });
}

// ───────────── Visão ─────────────

async function soldier(db: Conn, userId: string) {
  const [m] = await db
    .select()
    .from(careerMembers)
    .where(
      and(
        eq(careerMembers.userId, userId),
        eq(careerMembers.career, CAREER),
        eq(careerMembers.status, 'ativo'),
      ),
    );
  return m ?? null;
}

async function skillsOf(db: Conn, userId: string): Promise<string[]> {
  const rows = await db.select().from(militarySkills).where(eq(militarySkills.userId, userId));
  return rows.map((r) => r.skill);
}
async function progressRules(db: Conn) {
  return progressRulesSchema.parse((await getSettings(db, ['war.progress']))['war.progress']);
}
/** Alcance da visão e divisões que a pessoa pode comandar: patente mais habilidades. */
function reachOf(cfg: WarConfig, rank: number | null, isAdmin: boolean, skills: string[]) {
  const e = skillEffects(rank === null ? [] : skills);
  const slots = rank === null ? 0 : cfg.rules.commandSlots[rank]!;
  return {
    vision: isAdmin ? 99 : cfg.rules.vision[rank === null ? 0 : rank + 1]! + e.vision,
    // A habilidade soma a quem já comanda; não antecipa o Sargento.
    slots: slots ? slots + e.slots : 0,
    marchPct: e.marchPct,
  };
}

/** O que a pessoa enxerga: a distância da patente e a vizinhança das divisões que comanda. */
function visibleTo(s: WarState, userId: string, vision: number) {
  const seen = provincesWithin(nationById(HOME_NATION).capital, vision);
  for (const d of s.divisions)
    if (d.commander === userId) for (const p of [d.at, ...neighborsOf(d.at)]) seen.add(p);
  return seen;
}

/** Visão do Conflito. O que está fora do alcance da patente nem sai do servidor. */
export async function warOverview(db: Db, userId: string, isAdmin: boolean, tz: string, now = new Date()) {
  await expireRoutes(db, now, userId);
  const cfg = await warConfig(db);
  let [row] = await db.select().from(warState);
  if (!row) row = await db.transaction((tx) => lockWar(tx, cfg, now));
  const s = row.state;
  syncHomeReserve(s, cfg);
  const m = await soldier(db, userId);
  const rank = m?.rank ?? null;
  const skills = await skillsOf(db, userId);
  const reach = reachOf(cfg, rank, isAdmin, skills);
  const seen = visibleTo(s, userId, reach.vision);
  const fed = Object.fromEntries(NATIONS.map((n) => [n.id, suppliedProvinces(s, n.id)]));
  const [events, reports, career] = await Promise.all([
    db.select().from(warEvents).orderBy(desc(warEvents.id)).limit(30),
    db.select().from(warBattles).orderBy(desc(warBattles.id)).limit(15),
    careerView(db, userId, rank, skills, tz, now),
  ]);
  const home = s.nations[HOME_NATION]!;
  return {
    cycle: s.cycle,
    now: now.toISOString(),
    nextCycleAt: new Date(row.lastCycleAt.getTime() + cfg.rules.cycleMinutes * MIN).toISOString(),
    config: { rules: cfg.rules, specs: cfg.specs },
    relations: NATIONS.flatMap((a, i) =>
      NATIONS.slice(i + 1).flatMap((b) => {
        const r = relation(s, a.id, b.id);
        return r.status === 'paz' ? [] : [{ a: a.id, b: b.id, ...r }];
      }),
    ),
    // Dono e batalha em curso são públicos (sairiam no jornal); forças, só no alcance.
    provinces: PROVINCES.map((p) => {
      const st = s.provinces[p.id]!;
      const visible = seen.has(p.id);
      return {
        id: p.id,
        owner: st.owner,
        supplied: fed[st.owner]!.has(p.id),
        details: visible
          ? {
              garrison: Math.round(st.garrison),
              fort: st.fort,
              fortReadyAt: st.fortReadyAt,
              defense: Math.round(defenseOf(s, cfg, p.id).total * 10) / 10,
            }
          : null,
      };
    }),
    divisions: s.divisions
      .filter((d) => d.nation === HOME_NATION || d.status !== 'treinando')
      .filter((d) => seen.has(d.at) || (!!d.to && seen.has(d.to)))
      .map(({ commander, ...d }) => ({
        ...d,
        mine: commander === userId,
        commanded: !!commander,
        attack: Math.round(attackOf(s, cfg, [d as never]).total * 10) / 10,
      })),
    battles: s.battles.map((b) => ({ ...b, rounds: seen.has(b.province) ? b.rounds : [] })),
    home: { ...home, ...incomePerCycle(s, cfg, HOME_NATION), capacity: cfg.homeCapacity ?? 0 },
    me: {
      soldier: !!m,
      rank,
      rankName: rank === null ? null : careerById(CAREER)!.ranks[rank]!,
      commandSlots: reach.slots,
      marchPct: reach.marchPct,
      commanding: s.divisions.filter((d) => d.commander === userId).length,
      vision: reach.vision,
      canStaff: isAdmin || (rank !== null && rank >= STAFF_RANK),
      highCommand: isAdmin,
    },
    ...career,
    events: events.map((e) => ({ ...e, at: e.at.toISOString() })),
    reports: reports.map((r) => ({
      ...r.report,
      rounds: seen.has(r.report.province) ? r.report.rounds : [],
      endedAt: r.endedAt.toISOString(),
    })),
  };
}
export type WarOverview = Awaited<ReturnType<typeof warOverview>>;

// ───────────── Ordens ─────────────

export type WarOrder =
  | { action: 'assumir' | 'liberar' | 'recuar'; division: string }
  | { action: 'marchar'; division: string; to: string }
  | { action: 'formar'; kind: DivisionKind; supports: Support[] }
  | { action: 'fortificar'; province: string }
  | { action: 'guerra' | 'tregua'; nation: string };

const STATUS: Partial<Record<OrderProblem, number>> = { DIVISION_NOT_FOUND: 404, NOT_OWNER: 403 };
const refuse = (p: OrderProblem | null) => {
  if (p) throw new DomainError(p, ORDER_MESSAGES[p], STATUS[p] ?? 409);
};

/** Única porta das ordens de pessoas. A patente é conferida no servidor, na hora da ordem. */
export async function warOrder(db: Db, userId: string, isAdmin: boolean, order: WarOrder, now = new Date()) {
  return db.transaction(async (tx) => {
    const cfg = await warConfig(tx);
    const row = await lockWar(tx, cfg, now);
    const s = row.state;
    const m = await soldier(tx, userId);
    const t = now.getTime();
    const events: WarEvent[] = [];
    const finished: FinishedBattle[] = [];
    const reach = reachOf(cfg, m?.rank ?? null, isAdmin, await skillsOf(tx, userId));
    const seen = visibleTo(s, userId, reach.vision);

    if ('division' in order) {
      const { slots } = reach;
      const d = s.divisions.find((x) => x.id === order.division && x.nation === HOME_NATION);
      // Fora do alcance da patente, a divisão "não existe" para quem pergunta.
      if (!d || !seen.has(d.at))
        throw new DomainError('DIVISION_NOT_FOUND', ORDER_MESSAGES.DIVISION_NOT_FOUND, 404);
      if (order.action === 'assumir') {
        if (!slots) throw new DomainError('RANK_TOO_LOW', 'O comando de divisões começa no Sargento', 403);
        if (d.commander) throw new DomainError('DIVISION_TAKEN', 'Outra pessoa já comanda esta divisão', 409);
        if (s.divisions.filter((x) => x.commander === userId).length >= slots)
          throw new DomainError('COMMAND_FULL', `Sua patente comanda até ${slots} divisão(ões)`, 409);
        if (d.status === 'treinando')
          throw new DomainError('DIVISION_BUSY', 'A divisão ainda está em treinamento', 409);
        d.commander = userId;
        d.orderedAt = t;
      } else {
        if (d.commander !== userId)
          throw new DomainError('NOT_COMMANDER', 'Você não comanda esta divisão', 403);
        if (order.action === 'liberar') d.commander = null;
        else {
          // Quem saiu da carreira perde o comando na hora de usar.
          if (!slots) throw new DomainError('RANK_TOO_LOW', 'O comando de divisões começa no Sargento', 403);
          refuse(
            order.action === 'marchar' ? orderMarch(s, cfg, d.id, order.to, t) : orderRetreat(s, d.id, t),
          );
          if (order.action === 'marchar')
            d.arriveAt = Math.round(t + (d.arriveAt! - t) * (1 - reach.marchPct / 100));
        }
      }
    } else if (order.action === 'formar' || order.action === 'fortificar') {
      if (!isAdmin && (!m || m.rank < STAFF_RANK))
        throw new DomainError('RANK_TOO_LOW', 'Só o Estado-Maior (Capitão ou acima) decide isso', 403);
      if (order.action === 'formar') refuse(orderTrain(s, cfg, HOME_NATION, order.kind, order.supports, t));
      else refuse(orderFortify(s, cfg, HOME_NATION, order.province, t));
    } else {
      if (!isAdmin)
        throw new DomainError('HIGH_COMMAND_ONLY', 'Guerra e trégua são decisões do Alto Comando', 403);
      const before = relation(s, HOME_NATION, order.nation).status;
      refuse(
        order.action === 'guerra'
          ? declareWar(s, cfg, HOME_NATION, order.nation, t, events)
          : makeTruce(s, cfg, HOME_NATION, order.nation, t, events, finished),
      );
      await tx.insert(auditLog).values({
        actorId: userId,
        actorKind: 'user',
        action: `war.${order.action}`,
        entity: 'war',
        entityId: order.nation,
        oldData: { status: before },
        newData: { status: relation(s, HOME_NATION, order.nation).status },
      });
    }
    await tx.update(warState).set({ state: s }).where(eq(warState.id, 1));
    await tx.insert(warOrders).values({ userId, action: order.action, detail: order, at: now });
    await record(tx, events, finished, now);
    return { ok: true };
  });
}

// ───────────── Serviços militares ─────────────

type Run = typeof militaryServices.$inferSelect;
const OPEN = ['andamento', 'rota'] as const;
/** Os três desafios cabem no mesmo prazo. */
const CHALLENGE_MS = CHALLENGE_SECONDS * 1000;
/** Sobra para a pessoa ler se acertou cada rodada, antes de o desafio contar como abandonado. */
const CHALLENGE_READ_MS = Math.max(ROUTE_ROUNDS, CONVOY_ROUNDS, MESSAGE_ROUNDS) * QUIZ_READ_SECONDS * 1000;

async function payTable(db: Conn) {
  return servicesSchema.parse((await getSettings(db, ['war.services']))['war.services']);
}
async function openRun(db: Conn, userId: string): Promise<Run | null> {
  const [r] = await db
    .select()
    .from(militaryServices)
    .where(and(eq(militaryServices.userId, userId), inArray(militaryServices.status, [...OPEN])));
  return r ?? null;
}
async function hospital(db: Conn, userId: string, now: Date): Promise<Date | null> {
  const [r] = await db
    .select({ until: militaryServices.hospitalUntil })
    .from(militaryServices)
    .where(and(eq(militaryServices.userId, userId), gt(militaryServices.hospitalUntil, now)))
    .orderBy(desc(militaryServices.hospitalUntil))
    .limit(1);
  return r?.until ?? null;
}

async function serviceDays(db: Conn, userId: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ day: militaryServices.day })
    .from(militaryServices)
    .where(and(eq(militaryServices.userId, userId), eq(militaryServices.status, 'sucesso')));
  return rows.flatMap((r) => (r.day ? [r.day] : []));
}
/** Serviços cumpridos por todos na semana do dia de jogo informado (de segunda a domingo). */
async function weeklyServices(db: Conn, day: string): Promise<number> {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(militaryServices)
    .where(
      and(
        eq(militaryServices.status, 'sucesso'),
        sql`date_trunc('week', ${militaryServices.day}) = date_trunc('week', ${day}::date)`,
      ),
    );
  return r?.n ?? 0;
}

/** A vida militar da pessoa: serviços, evolução, medalhas e a operação da semana. */
async function careerView(
  db: Conn,
  userId: string,
  rank: number | null,
  skills: string[],
  tz: string,
  now: Date,
) {
  const [pay, run, until, rules, xp, days, weekly, stats, promotion, touchPct] = await Promise.all([
    payTable(db),
    openRun(db, userId),
    hospital(db, userId, now),
    progressRules(db),
    xpTotal(db, userId, CAREER),
    serviceDays(db, userId),
    weeklyServices(db, gameDate(now, tz)),
    militaryStats(db, userId),
    careerPromotion(db, userId, CAREER, now),
    getNumber(db, 'war.touch_xp_pct'),
  ]);
  const streak = streakOf(days, gameDate(now, tz));
  return {
    services: {
      items: SERVICES.map((s) => ({
        ...s,
        ...serviceTerms(pay[s.id]!, s.risk, skills, streak, rules),
        locked: rank === null || rank < s.minRank,
      })),
      hospitalUntil: until?.toISOString() ?? null,
      touchPct,
      current: run
        ? {
            id: run.id,
            service: run.service,
            status: run.status,
            endsAt: run.endsAt.toISOString(),
            routeStarted: !!run.routeAt,
            startedAt: run.startedAt.toISOString(),
            touch: run.terms.touch ?? null,
            xp: run.terms.xp,
          }
        : null,
    },
    progress: {
      rules,
      xp,
      skills,
      points: skillPoints(xp, skills, rules),
      streak,
      servedToday: days.includes(gameDate(now, tz)),
      weekly: { done: weekly, goal: rules.weeklyGoal, material: rules.weeklyMaterial },
      promotion: rank === null ? null : promotion,
      medals: medalsOf(stats),
    },
  };
}

/** Aprende uma habilidade. O XP não é gasto: os pontos são contados a partir dele. */
export async function learnSkill(db: Db, userId: string, skill: string, now = new Date()) {
  if (!skillById(skill)) throw new DomainError('SKILL_NOT_FOUND', 'Habilidade não encontrada', 404);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'skill:' + userId}))`);
    if (!(await soldier(tx, userId)))
      throw new DomainError('NOT_SOLDIER', 'As habilidades são da carreira militar', 403);
    const owned = await skillsOf(tx, userId);
    const p = skillProblem(skill, owned, await xpTotal(tx, userId, CAREER), await progressRules(tx));
    if (p) throw new DomainError(p, SKILL_MESSAGES[p], 409);
    await tx.insert(militarySkills).values({ userId, skill, at: now });
    return { skill };
  });
}

export async function startService(db: Db, userId: string, serviceId: string, tz: string, now = new Date()) {
  const def = serviceById(serviceId);
  if (!def) throw new DomainError('SERVICE_NOT_FOUND', 'Serviço não encontrado', 404);
  await expireRoutes(db, now, userId);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'service:' + userId}))`);
    const m = await soldier(tx, userId);
    if (!m) throw new DomainError('NOT_SOLDIER', 'Entre na carreira militar para prestar serviços', 403);
    if (m.rank < def.minRank)
      throw new DomainError(
        'RANK_TOO_LOW',
        `Este serviço começa na patente ${careerById(CAREER)!.ranks[def.minRank]}`,
        403,
      );
    if (await openRun(tx, userId)) throw new DomainError('SERVICE_OPEN', 'Você já está em um serviço', 409);
    if (await hospital(tx, userId, now))
      throw new DomainError('IN_HOSPITAL', 'Você está no hospital. Aguarde a alta', 409);
    const streak = streakOf(await serviceDays(tx, userId), gameDate(now, tz));
    // As condições ficam gravadas: aprender ou mudar a Configuração no meio não altera o combinado.
    const terms = serviceTerms(
      (await payTable(tx))[serviceId]!,
      def.risk,
      await skillsOf(tx, userId),
      streak,
      await progressRules(tx),
    );
    const [r] = await tx
      .insert(militaryServices)
      .values({
        userId,
        service: serviceId,
        terms,
        startedAt: now,
        endsAt: new Date(now.getTime() + terms.minutes * MIN),
      })
      .returning();
    return { id: r!.id, endsAt: r!.endsAt.toISOString() };
  });
}

async function succeed(tx: Tx, run: Run, day: string, now: Date) {
  const def = serviceById(run.service)!;
  const xp = await grantXp(tx, {
    userId: run.userId,
    career: CAREER,
    source: 'militar',
    xp: run.terms.xp,
    day,
    key: `xp:militar:${run.id}`,
    description: def.name,
  });
  await tx
    .update(militaryServices)
    .set({ status: 'sucesso', finishedAt: now, day, xpGranted: xp })
    .where(eq(militaryServices.id, run.id));
  // O trabalho da pessoa abastece a nação.
  const row = await lockWar(tx, await warConfig(tx), now);
  const n = row.state.nations[HOME_NATION]!;
  let material = run.terms.material;
  // Com a guerra travada, só um serviço completa a meta da semana.
  const rules = await progressRules(tx);
  if ((await weeklyServices(tx, day)) === rules.weeklyGoal) {
    material += rules.weeklyMaterial;
    const text = `Operação da semana cumprida: ${rules.weeklyGoal} serviços e +${rules.weeklyMaterial} de material para a nação.`;
    await record(tx, [{ kind: 'obra', text, province: null }], [], now);
  }
  n.material = Math.round((n.material + material) * 10) / 10;
  await tx.update(warState).set({ state: row.state }).where(eq(warState.id, 1));
  return xp;
}
async function fail(tx: Tx, run: Run, at: Date) {
  const until = new Date(at.getTime() + run.terms.hospitalHours * H);
  await tx
    .update(militaryServices)
    .set({ status: 'falha', finishedAt: at, hospitalUntil: until })
    .where(eq(militaryServices.id, run.id));
  return until;
}

/** Fim do tempo: o serviço suave conclui; o de risco passa pelo sorteio e abre o desafio final. */
export async function finishService(db: Db, userId: string, tz: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const [run] = await tx
      .select()
      .from(militaryServices)
      .where(and(eq(militaryServices.userId, userId), eq(militaryServices.status, 'andamento')))
      .for('update');
    if (!run) throw new DomainError('NO_SERVICE', 'Nenhum serviço em andamento', 409);
    if (now < run.endsAt) throw new DomainError('SERVICE_RUNNING', 'O serviço ainda não terminou', 409);
    if (!serviceById(run.service)!.risk)
      return { result: 'sucesso' as const, xp: await succeed(tx, run, gameDate(now, tz), now) };
    if (randomInt(10_000) >= run.terms.chancePct * 100)
      return { result: 'falha' as const, hospitalUntil: (await fail(tx, run, now)).toISOString() };
    await tx.update(militaryServices).set({ status: 'rota' }).where(eq(militaryServices.id, run.id));
    return { result: 'rota' as const };
  });
}

/** Desafio final abandonado conta como falha: sem isso, bastaria recarregar até vir um fácil. */
async function expireRoutes(db: Db, now: Date, userId?: string) {
  await db.transaction(async (tx) => {
    const late = await tx
      .select()
      .from(militaryServices)
      .where(
        and(
          eq(militaryServices.status, 'rota'),
          lt(
            militaryServices.routeAt,
            new Date(now.getTime() - CHALLENGE_MS - CHALLENGE_READ_MS - FINISH_GRACE_MS),
          ),
          userId ? eq(militaryServices.userId, userId) : undefined,
        ),
      )
      .for('update', { skipLocked: true });
    for (const r of late) await fail(tx, r, new Date(r.routeAt!.getTime() + CHALLENGE_MS));
  });
}

interface ChallengePublic<R> {
  secondsPerRound: number;
  rounds: R[];
}
interface ChallengeSecret<R> {
  best: number[];
  rounds: R[];
}

/** Desafio final de um serviço de risco: uma resposta por rodada, uma chance só. */
function challenge<R>(o: {
  code: string;
  title: string;
  seconds: number;
  build: (rng: Rng) => { round: R; best: number }[];
  /** Respostas possíveis: do menor ao maior número. */
  range: [number, number];
  right: (round: R, best: number, answer: number) => boolean;
}): ActivityDefinition<ChallengePublic<R>, ChallengeSecret<R>> {
  const services = Object.keys(CHALLENGE_OF).filter((id) => CHALLENGE_OF[id] === o.code);
  return {
    code: o.code,
    title: o.title,
    source: 'mission',
    passScore: 60,
    instantFeedback: true,
    checkRound(secret, round, answer) {
      const [min, max] = o.range;
      if (answer !== null && (answer < min || answer > max))
        throw new DomainError('BAD_SUBMISSION', 'Resposta inválida', 400);
      const best = secret.best[round]!;
      // A frase de cada desafio é da tela, que tem o mapa, a carga ou a cifra da rodada.
      return {
        correct: best,
        right: answer !== null && o.right(secret.rounds[round]!, best, answer),
        explanation: '',
      };
    },
    minSeconds: 5,
    maxSeconds: CHALLENGE_SECONDS,
    async start(rng, { db, userId, now }) {
      const r = await db
        .update(militaryServices)
        .set({ routeAt: now })
        .where(
          and(
            eq(militaryServices.userId, userId),
            eq(militaryServices.status, 'rota'),
            inArray(militaryServices.service, services),
            sql`${militaryServices.routeAt} is null`,
          ),
        )
        .returning({ id: militaryServices.id });
      if (!r.length) throw new DomainError('NO_ROUTE', 'Nenhum desafio esperando por você', 409);
      const built = o.build(rng);
      const rounds = built.map((b) => b.round);
      return {
        public: { secondsPerRound: o.seconds, rounds },
        secret: { best: built.map((b) => b.best), rounds },
      };
    },
    grade(secret, submission) {
      const list = (submission as { answers?: unknown } | null)?.answers;
      const [min, max] = o.range;
      if (
        !Array.isArray(list) ||
        list.length !== secret.best.length ||
        !list.every((v) => v === null || (Number.isInteger(v) && v >= min && v <= max))
      )
        throw new DomainError('BAD_SUBMISSION', 'Resposta inválida', 400);
      const feedback = secret.best.map((b, i) => {
        const chosen = list[i] as number | null;
        // Partida aberta antes desta versão não guardou as rodadas.
        const round = secret.rounds?.[i];
        return {
          chosen,
          correct: b,
          right: chosen !== null && (round ? o.right(round, b, chosen) : chosen === b),
        };
      });
      const hits = feedback.filter((f) => f.right).length;
      return { score: Math.round((hits / feedback.length) * 100), feedback, hits };
    },
    rewardCents: () => 0,
    async onFinish(tx, info) {
      const [run] = await tx
        .select()
        .from(militaryServices)
        .where(
          and(
            eq(militaryServices.userId, info.userId),
            eq(militaryServices.status, 'rota'),
            inArray(militaryServices.service, services),
          ),
        )
        .for('update');
      if (!run) return;
      if (info.passed) await succeed(tx, run, info.day, info.now);
      else await fail(tx, run, info.now);
    },
  };
}

/** Escolher, entre três, o caminho de menor risco. */
export const routeActivity = challenge<RouteRound>({
  code: ROUTE_ACTIVITY,
  title: 'Desafio de rota',
  seconds: ROUTE_SECONDS,
  build: (rng) => Array.from({ length: ROUTE_ROUNDS }, () => buildRouteRound(rng)),
  range: [0, 2],
  right: (_, best, answer) => answer === best,
});
/** Encher o caminhão com a carga de maior valor que o peso permite. */
export const convoyActivity = challenge<ConvoyRound>({
  code: CONVOY_ACTIVITY,
  title: 'Carga do comboio',
  seconds: CONVOY_SECONDS,
  build: (rng) => Array.from({ length: CONVOY_ROUNDS }, () => buildConvoyRound(rng)),
  range: [0, (1 << CONVOY_CARGO.length) - 1],
  right: convoyRight,
});
/** Girar o disco até a palavra aparecer. */
export const messageActivity = challenge<MessageRound>({
  code: MESSAGE_ACTIVITY,
  title: 'Mensagem cifrada',
  seconds: MESSAGE_SECONDS,
  build: (rng) => buildMessageRounds(rng).map(({ round, shift }) => ({ round, best: shift })),
  range: [0, 25],
  right: (_, best, answer) => answer === best,
});

/** Ajuda na cena (doc 49): uma vez por serviço, enquanto ele corre. Só soma XP, nunca tira. */
export const touchActivity: ActivityDefinition<
  { service: string; gesture: Gesture; targets: number[] },
  { service: string; gesture: Gesture; targets: number[] }
> = {
  code: TOUCH_ACTIVITY,
  title: 'Ajuda no serviço',
  source: 'mission',
  passScore: TOUCH_PASS,
  minSeconds: 1,
  maxSeconds: TOUCH_ROUNDS * TOUCH_SECONDS + 10,
  async start(rng, { db, userId }) {
    const [r] = await db
      .update(militaryServices)
      .set({ terms: sql`${militaryServices.terms} || '{"touch":"feito"}'::jsonb` })
      .where(
        and(
          eq(militaryServices.userId, userId),
          eq(militaryServices.status, 'andamento'),
          sql`${militaryServices.terms}->>'touch' is null`,
        ),
      )
      .returning({ service: militaryServices.service });
    if (!r) throw new DomainError('NO_TOUCH', 'A ajuda deste serviço já foi usada', 409);
    const gesture = TOUCHES[r.service]!.gesture;
    const game = { service: r.service, gesture, targets: buildTouch(gesture, rng) };
    return { public: game, secret: game };
  },
  grade(secret, submission) {
    const list = (submission as { answers?: unknown } | null)?.answers;
    if (
      !Array.isArray(list) ||
      list.length !== secret.targets.length ||
      !list.every((v) => v === null || (typeof v === 'number' && v >= 0 && v <= 100))
    )
      throw new DomainError('BAD_SUBMISSION', 'Resposta inválida', 400);
    const feedback = secret.targets.map((t, i) => touchRight(secret.gesture, t, list[i] as number | null));
    const hits = feedback.filter(Boolean).length;
    return { score: Math.round((hits / feedback.length) * 100), feedback, hits };
  },
  rewardCents: () => 0,
  async onFinish(tx, info) {
    if (!info.passed) return;
    const [run] = await tx
      .select()
      .from(militaryServices)
      .where(
        and(
          eq(militaryServices.userId, info.userId),
          inArray(militaryServices.status, [...OPEN]),
          sql`${militaryServices.terms}->>'touch' = 'feito'`,
        ),
      )
      .for('update');
    if (!run) return;
    const pct = await getNumber(tx, 'war.touch_xp_pct');
    await tx
      .update(militaryServices)
      .set({ terms: { ...run.terms, xp: touchXp(run.terms.xp, pct), touch: 'acertou' } })
      .where(eq(militaryServices.id, run.id));
  },
};

/** Serviço esperando a pessoa (para "Para você hoje"). */
export async function serviceWaiting(db: Conn, userId: string, now: Date) {
  const r = await openRun(db, userId);
  if (!r || r.routeAt || now < r.endsAt) return null;
  return {
    id: r.id,
    name: serviceById(r.service)!.name,
    route: r.status === 'rota' ? CHALLENGE_NAME[CHALLENGE_OF[r.service]!]! : null,
  };
}
