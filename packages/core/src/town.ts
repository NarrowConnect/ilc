import {
  accountBalances,
  accounts,
  activitySessions,
  auditLog,
  careerMembers,
  companies,
  profiles,
  projectContributions,
  townDays,
  townPolls,
  townPollVoters,
  townVotes,
  townWorkDays,
  townWorkGifts,
  townWorks,
  unlockedTechnologies,
  worldObjects,
  worldVersions,
  type Db,
} from '@nd/db';
import {
  buybackPrice,
  careerName,
  countsForPhase,
  footprint,
  placementProblem,
  PRODUCTS,
  quizPoints,
  reservedSite,
  sellTotal,
  SERVICE_ATTRIBUTE,
  starterWorld,
  taxOn,
  TOWN_MATERIALS,
  TOWN_WORKS,
  townAttributes,
  townBonusPct,
  townNeeds,
  townPhase,
  townProgress,
  townRulesSchema,
  townIndex,
  townSiteStage,
  townSources,
  townWork,
  workBefore,
  WORLD_SIZE,
  worldKind,
  type TownMaterial,
  type TownRules,
  type TownAttributeId,
  type TownService,
  type TownWorkDef,
  type TownWorkSpec,
  type WorldPlacement,
  WORK_MINISTRY,
  workPost,
  type TownWorkId,
} from '@nd/shared';
import { and, asc, desc, eq, gte, inArray, isNull, lte, ne, sql } from 'drizzle-orm';
import { ministryAccountId } from './budget.js';
import { grantXp } from './careers.js';
import { incidentPointsOn, incidentTick, mapIncidents, type CallDay } from './incidents.js';
import { companyConfig, latestPopulation, lockCompany, moveStock, ownCompany, stockOf } from './companies.js';
import { DomainError } from './errors.js';
import { publishGovPost } from './gov-posts.js';
import { balanceOf, systemAccountId, transfer, type Tx } from './ledger.js';
import { lockWorkDay, readyCareers } from './projects.js';
import { techEffect } from './research.js';
import { getNumber, getSettings } from './settings.js';
import { gameDate } from './time.js';
import { lockWorld } from './world.js';

/**
 * Bairro vivo (docs 52 e 53): atributos, votação da próxima obra e obra coletiva.
 * - Uma votação ou uma obra por vez. O voto é secreto, como no SNPP: participação e cédula separadas.
 * - O governo paga o material: a verba sai do Ministério da Infraestrutura para uma conta da obra
 *   quando ela abre, e de lá para cada empresa que entrega. Sem verba, a obra não abre.
 * - O trabalho é o dia de carreira do doc 32: cada pessoa escolhe entre a obra e o projeto nacional.
 * - Ordem das travas: mapa, empresa, obra.
 */

type Conn = Db | Tx;
type WorkRow = typeof townWorks.$inferSelect;
const DAY = 24 * 3_600_000;
const QUIZZES = ['quiz', 'quiz_diario'];
/** Sai do caminho quando o prédio chega. */
const GREEN = new Set(['arvore', 'pinheiro', 'flores']);

const audit = (tx: Conn, actorId: string | null, action: string, id: string, newData: unknown) =>
  tx.insert(auditLog).values({
    actorId,
    actorKind: actorId ? 'user' : 'system',
    action,
    entity: 'town',
    entityId: id,
    oldData: null,
    newData,
  });

// ───────────── Leitura ─────────────

interface TownConfig {
  open: boolean;
  rules: TownRules;
  specs: Record<string, TownWorkSpec>;
  voteDays: number;
}
async function townConfig(db: Conn): Promise<TownConfig> {
  const s = await getSettings(db, ['town.open', 'town.attributes', 'town.works', 'town.vote_days']);
  return {
    open: s['town.open'] === 1,
    rules: townRulesSchema.parse(s['town.attributes']),
    specs: s['town.works'] as Record<string, TownWorkSpec>,
    voteDays: s['town.vote_days'] as number,
  };
}

/** Habitantes a mais atendidos, por conta, só com as obras prontas. */
async function servedNow(db: Conn): Promise<Partial<Record<TownService, number>>> {
  const rows = await db
    .select({ work: townWorks.work, people: townWorks.people })
    .from(townWorks)
    .where(eq(townWorks.status, 'concluida'));
  const out: Partial<Record<TownService, number>> = {};
  for (const r of rows) {
    const s = townWork(r.work)?.service;
    if (s) out[s] = (out[s] ?? 0) + r.people;
  }
  return out;
}

/** Quizzes terminados no dia por todos os cidadãos. */
async function quizzesOn(db: Conn, day: string): Promise<number> {
  return db.$count(
    activitySessions,
    and(
      eq(activitySessions.day, day),
      eq(activitySessions.status, 'completed'),
      inArray(activitySessions.activity, QUIZZES),
    ),
  );
}

/** Os seis índices de agora e de onde vem cada ponto. O mapa e a tela do bairro mostram a mesma conta. */
async function townDetail(db: Conn, rules: TownRules, day: string) {
  const t = await townNow(db, rules, day);
  const works = await db
    .select({ work: townWorks.work, people: townWorks.people })
    .from(townWorks)
    .where(eq(townWorks.status, 'concluida'))
    .orderBy(asc(townWorks.closedAt));
  const sources = townSources({ population: t.population, works, points: t.points }, rules);
  /** O que uma obra soma: já pronta, a parte dela no índice; ainda não, quanto o índice subiria hoje. */
  const gives = (id: string, people: number, done: boolean) => {
    const def = townWork(id);
    if (!def?.service) return null;
    const attribute = SERVICE_ATTRIBUTE[def.service];
    const now = t.attributes.find((a) => a.id === attribute)!;
    if (done)
      return {
        attribute: now.name,
        points: sources[attribute].find((s) => s.id === id)?.points ?? 0,
        people,
      };
    const served = { ...t.served, [def.service]: (t.served[def.service] ?? 0) + people };
    const after = townAttributes({ population: t.population, served, points: t.points }, rules);
    return {
      attribute: now.name,
      points: after.find((a) => a.id === attribute)!.value - now.value,
      people,
    };
  };
  return {
    ...t,
    index: townIndex(t.attributes),
    attributes: t.attributes.map((a) => ({ ...a, sources: sources[a.id].filter((s) => s.points > 0) })),
    gives,
  };
}

const bandsOf = (r: TownRules) => ({
  low: r.low,
  high: r.high,
  highPct: r.highPct,
  lowPct: r.lowPct,
  maxBonusPct: r.maxBonusPct,
  maxPenaltyPct: r.maxPenaltyPct,
});

async function townNow(db: Conn, rules: TownRules, day: string) {
  const population = await latestPopulation(db, await getNumber(db, 'pop.size'));
  const served = await servedNow(db);
  const quizzes = await quizzesOn(db, day);
  const calls = await incidentPointsOn(db, day);
  const points: Partial<Record<TownService, number>> = {
    saude: await techEffect(db, 'health_index_pts'),
    educacao: quizPoints(quizzes, rules),
  };
  for (const [service, c] of Object.entries(calls.by) as [TownService, CallDay][])
    points[service] = (points[service] ?? 0) + c.points;
  const attributes = townAttributes({ population, served, points }, rules);
  return {
    population,
    served,
    points,
    quizzes,
    calls,
    attributes,
    bonusPct: townBonusPct(attributes, rules),
  };
}

/** Quanto o bairro soma ou tira da produção de um ciclo que comece agora. Zero com o bairro desligado. */
export async function townProductionPct(db: Conn, day: string): Promise<number> {
  const cfg = await townConfig(db);
  return cfg.open ? (await townNow(db, cfg.rules, day)).bonusPct : 0;
}

/** Quem jogou alguma partida nos últimos 7 dias: o tamanho do bairro para o pedido da obra. */
async function activesOfWeek(db: Conn, now: Date): Promise<number> {
  const [r] = await db
    .select({ n: sql<number>`count(distinct ${activitySessions.userId})::int` })
    .from(activitySessions)
    .where(
      and(
        gte(activitySessions.startedAt, new Date(now.getTime() - 7 * DAY)),
        lte(activitySessions.startedAt, now),
      ),
    );
  return r?.n ?? 0;
}

const doneOf = (w: WorkRow) => ({ tabua: w.doneTabua, aco: w.doneAco, work: w.doneWork });
const needsOf = (w: WorkRow) => ({ tabua: w.needTabua, aco: w.needAco, work: w.needWork });
const full = (w: WorkRow) => w.doneTabua >= w.needTabua && w.doneAco >= w.needAco && w.doneWork >= w.needWork;
const unitCents = (w: WorkRow, p: TownMaterial) =>
  (p === 'tabua' ? w.priceTabuaMilli : w.priceAcoMilli) / 1000;

async function runningWork(db: Conn, lock = false): Promise<WorkRow | undefined> {
  const q = db
    .select()
    .from(townWorks)
    .where(inArray(townWorks.status, ['verba', 'em_obra']));
  return (await (lock ? q.for('update') : q))[0];
}

// ───────────── Votação ─────────────

/** Vota numa das obras da votação aberta. Uma vez por cidadão; a cédula não guarda quem votou. */
export async function voteTown(
  db: Db,
  userId: string,
  pollId: string,
  work: string,
  tz: string,
  now = new Date(),
) {
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(townPolls).where(eq(townPolls.id, pollId)).for('share');
    if (!p) throw new DomainError('POLL_NOT_FOUND', 'Votação não encontrada', 404);
    if (p.status !== 'aberta' || now >= p.endsAt || !(await townConfig(tx)).open)
      throw new DomainError('VOTE_CLOSED', 'Esta votação já terminou', 409);
    if (!p.options.includes(work))
      throw new DomainError('BAD_BALLOT', 'Essa obra não está nesta votação', 422);
    const r = await tx
      .insert(townPollVoters)
      .values({ pollId, userId, day: gameDate(now, tz) })
      .onConflictDoNothing()
      .returning({ id: townPollVoters.id });
    if (!r.length) throw new DomainError('ALREADY_VOTED', 'Você já votou nesta obra', 409);
    await tx.insert(townVotes).values({ pollId, work });
    return { ok: true };
  });
}

/** Obras liberadas e ainda não feitas, da conta mais fraca para a mais forte. */
async function candidates(tx: Conn, cfg: TownConfig): Promise<TownWorkDef[]> {
  const made = new Set(
    (await tx.select({ work: townWorks.work }).from(townWorks).where(ne(townWorks.status, 'cancelada'))).map(
      (r) => r.work,
    ),
  );
  const served = await servedNow(tx);
  const done = new Set(
    (await tx.select({ work: townWorks.work }).from(townWorks).where(eq(townWorks.status, 'concluida'))).map(
      (r) => r.work,
    ),
  );
  const { level } = townPhase([...done].filter(countsForPhase).length, cfg.rules);
  // A ordem do catálogo desempata: o `sort` do JavaScript é estável.
  const techs = new Set(
    (await tx.select({ id: unlockedTechnologies.technologyId }).from(unlockedTechnologies)).map((t) => t.id),
  );
  const ready = (TOWN_WORKS as readonly TownWorkDef[]).filter(
    (w) =>
      !made.has(w.id) &&
      cfg.specs[w.id]?.open &&
      level >= (w.phase ?? 1) &&
      (!workBefore(w) || done.has(workBefore(w)!)) &&
      (!w.tech || techs.has(w.tech)),
  );
  const need = (w: TownWorkDef) => served[w.service!] ?? 0;
  const care = ready.filter((w) => w.service).sort((a, b) => need(a) - need(b));
  // O que não atende habitantes (porto, aeroporto e os níveis) tem sempre a terceira vaga da votação,
  // e as outras quando faltam obras de atendimento.
  const opens = ready.filter((w) => !w.service);
  const first = care.slice(0, opens.length ? 2 : 3);
  return [...first, ...opens.slice(0, 3 - first.length)];
}

async function closePoll(tx: Tx, poll: typeof townPolls.$inferSelect) {
  const rows = await tx
    .select({ work: townVotes.work, n: sql<number>`count(*)::int` })
    .from(townVotes)
    .where(eq(townVotes.pollId, poll.id))
    .groupBy(townVotes.work);
  const result = Object.fromEntries(poll.options.map((o) => [o, rows.find((r) => r.work === o)?.n ?? 0]));
  // Empate, ou ninguém votou: vence a de quem o bairro mais precisa, que vem primeiro na lista.
  const winner = poll.options.reduce((a, b) => (result[b]! > result[a]! ? b : a));
  await tx.update(townPolls).set({ status: 'encerrada', winner, result }).where(eq(townPolls.id, poll.id));
  await tx.insert(townWorks).values({ work: winner, pollId: poll.id });
  await audit(tx, null, 'town.poll_closed', poll.id, { winner, result });
}

// ───────────── Prédio no mapa ─────────────

/** Confere se um ponto do mapa cai dentro de um elemento. */
const insideOf = (at: WorldPlacement) => {
  const { w, h } = footprint(at);
  return (o: { x: number; y: number }) => o.x >= at.x && o.x < at.x + w && o.y >= at.y && o.y < at.y + h;
};

/** Devolve as ruas que o prédio cobriu, quando a obra dele é cancelada. */
async function restoreRoads(tx: Tx, def: TownWorkDef) {
  const covered = insideOf({ kind: def.kind, ...def.site });
  const taken = new Set(
    (await tx.select({ x: worldObjects.x, y: worldObjects.y }).from(worldObjects)).map(
      (o) => `${o.x},${o.y}`,
    ),
  );
  const roads = starterWorld().filter((o) => o.kind === 'rua' && covered(o) && !taken.has(`${o.x},${o.y}`));
  if (roads.length)
    await tx.insert(worldObjects).values(roads.map(({ kind, x, y, rot }) => ({ kind, x, y, rot })));
}

/** Maior nível pronto de uma obra; a própria obra quando não há nenhum. */
async function topOf(tx: Conn, def: TownWorkDef): Promise<TownWorkDef> {
  const ups = (TOWN_WORKS as readonly TownWorkDef[]).filter((w) => w.upgrades === def.id);
  if (!ups.length) return def;
  const done = await tx
    .select({ work: townWorks.work })
    .from(townWorks)
    .where(
      and(
        eq(townWorks.status, 'concluida'),
        inArray(
          townWorks.work,
          ups.map((w) => w.id),
        ),
      ),
    );
  return ups.filter((w) => done.some((d) => d.work === w.id)).sort((a, b) => b.level! - a.level!)[0] ?? def;
}

/** Põe o prédio no lugar guardado; se alguém ocupou, no espaço livre mais perto. Sem espaço: null. */
async function placeBuilding(tx: Tx, base: TownWorkDef): Promise<string | null> {
  const def = await topOf(tx, base);
  const kind = worldKind(def.kind)!;
  const all = await tx
    .select({
      id: worldObjects.id,
      kind: worldObjects.kind,
      x: worldObjects.x,
      y: worldObjects.y,
      rot: worldObjects.rot,
    })
    .from(worldObjects);
  const spot = (x: number, y: number, rot: number): WorldPlacement => ({ kind: def.kind, x, y, rot });
  const inside = insideOf(spot(def.site.x, def.site.y, def.site.rot));
  /** O que sai de baixo do prédio: o verde e, no aeroporto, o fim das ruas que passa pela pista. */
  const loose = (o: WorldPlacement) => GREEN.has(o.kind) || (!!def.paves && o.kind === 'rua' && inside(o));
  const solid = all.filter((o) => !loose(o));
  let at: WorldPlacement | null = spot(def.site.x, def.site.y, def.site.rot);
  if (placementProblem(at, solid)) {
    const free: { p: WorldPlacement; d: number }[] = [];
    for (let y = 0; y <= WORLD_SIZE - kind.h; y++)
      for (let x = 0; x <= WORLD_SIZE - kind.w; x++) {
        const p = spot(x, y, 0);
        if (reservedSite(x, y) || reservedSite(x + kind.w - 1, y + kind.h - 1) || placementProblem(p, solid))
          continue;
        free.push({ p, d: Math.hypot(x - def.site.x, y - def.site.y) });
      }
    at = free.sort((a, b) => a.d - b.d)[0]?.p ?? null;
  }
  if (!at) return null;
  const covered = insideOf(at);
  const under = all.filter((o) => loose(o) && covered(o));
  if (under.length)
    await tx.delete(worldObjects).where(
      inArray(
        worldObjects.id,
        under.map((o) => o.id),
      ),
    );
  const [row] = await tx
    .insert(worldObjects)
    .values({ kind: at.kind, x: at.x, y: at.y, rot: at.rot })
    .returning({ id: worldObjects.id });
  return row!.id;
}

// ───────────── Abrir, terminar e cancelar ─────────────

/** Conta da obra: guarda a verba reservada até cada entrega. */
async function siteAccountId(tx: Tx): Promise<string> {
  const code = 'town:works';
  const find = async () =>
    (await tx.select({ id: accounts.id }).from(accounts).where(eq(accounts.code, code)))[0]?.id;
  const id = await find();
  if (id) return id;
  const [made] = await tx
    .insert(accounts)
    .values({ kind: 'institution', code, name: 'Verba das obras do bairro' })
    .onConflictDoNothing({ target: accounts.code })
    .returning({ id: accounts.id });
  if (made) await tx.insert(accountBalances).values({ accountId: made.id });
  return made?.id ?? (await find())!;
}

/** Reserva a verba e abre o canteiro. Sem saldo no ministério, continua esperando. */
async function openWork(tx: Tx, w: WorkRow, cfg: TownConfig, now: Date): Promise<boolean> {
  const def = townWork(w.work);
  const spec = cfg.specs[w.work];
  if (!def || !spec) return false;
  const needs = townNeeds(spec, await activesOfWeek(tx, now), cfg.rules);
  const c = await companyConfig(tx);
  const price = (p: TownMaterial) => buybackPrice(c.prices[p], c.buyMarginsBps[c.categories[p]]);
  const budget = TOWN_MATERIALS.reduce((a, p) => a + sellTotal(price(p), needs[p]), 0);
  const ministry = await ministryAccountId(tx, 'infraestrutura');
  if ((await balanceOf(tx, ministry)) < budget) {
    // A tela mostra quanto falta.
    await tx.update(townWorks).set({ budgetCents: budget }).where(eq(townWorks.id, w.id));
    return false;
  }
  if (budget > 0)
    await transfer(tx, {
      from: ministry,
      to: await siteAccountId(tx),
      amountCents: budget,
      reason: 'public_expense',
      description: `Obra do bairro: verba de ${def.name}`,
      idempotencyKey: `town:${w.id}:budget`,
      refType: 'town_work',
      refId: w.id,
    });
  // O prédio novo entra no lugar do antigo, que sai do mapa; o que ele atende continua valendo.
  if (def.replaces) {
    const [old] = await tx
      .select()
      .from(townWorks)
      .where(and(eq(townWorks.work, def.replaces), eq(townWorks.status, 'concluida')));
    if (old?.worldObjectId) {
      await tx.update(townWorks).set({ worldObjectId: null }).where(eq(townWorks.id, old.id));
      await tx.delete(worldObjects).where(eq(worldObjects.id, old.worldObjectId));
    }
  }
  // Nível II ou III: o prédio que já existe continua funcionando durante a obra.
  const worldObjectId = def.upgrades ? null : await placeBuilding(tx, def);
  await tx
    .update(townWorks)
    .set({
      status: 'em_obra',
      people: spec.people,
      needTabua: needs.tabua,
      needAco: needs.aco,
      needWork: needs.work,
      priceTabuaMilli: Math.round(price('tabua') * 1000),
      priceAcoMilli: Math.round(price('aco') * 1000),
      budgetCents: budget,
      openedAt: now,
      readyAt: new Date(now.getTime() + spec.days * DAY),
      worldObjectId,
    })
    .where(eq(townWorks.id, w.id));
  await audit(tx, null, 'town.work_opened', w.id, { work: w.work, needs, budgetCents: budget });
  return true;
}

/** Devolve ao ministério o que sobrou da verba. */
async function returnBudget(tx: Tx, w: WorkRow) {
  const left = w.openedAt ? w.budgetCents - w.paidCents : 0;
  if (left > 0)
    await transfer(tx, {
      from: await siteAccountId(tx),
      to: await ministryAccountId(tx, 'infraestrutura'),
      amountCents: left,
      reason: 'public_expense',
      description: `Obra do bairro: sobra da verba de ${townWork(w.work)?.name ?? w.work}`,
      idempotencyKey: `town:${w.id}:return`,
      refType: 'town_work',
      refId: w.id,
    });
}

interface Helper {
  userId: string;
  days: number;
  tabua: number;
  aco: number;
  /** Carreira em que mais trabalhou nesta obra. */
  career: string | null;
}
async function helpersOf(db: Conn, workId: string): Promise<Helper[]> {
  const days = await db
    .select({ userId: townWorkDays.userId, career: townWorkDays.career, n: sql<number>`count(*)::int` })
    .from(townWorkDays)
    .where(eq(townWorkDays.workId, workId))
    .groupBy(townWorkDays.userId, townWorkDays.career)
    .orderBy(desc(sql`count(*)`), asc(townWorkDays.career));
  const gifts = await db
    .select({
      userId: townWorkGifts.userId,
      product: townWorkGifts.product,
      n: sql<number>`sum(${townWorkGifts.qty})::int`,
    })
    .from(townWorkGifts)
    .where(eq(townWorkGifts.workId, workId))
    .groupBy(townWorkGifts.userId, townWorkGifts.product);
  const people = new Map<string, Helper>();
  const of = (userId: string) => {
    const h = people.get(userId) ?? { userId, days: 0, tabua: 0, aco: 0, career: null };
    people.set(userId, h);
    return h;
  };
  for (const d of days) {
    const h = of(d.userId);
    h.career ??= d.career;
    h.days += d.n;
  }
  for (const g of gifts) of(g.userId)[g.product as TownMaterial] += g.n;
  return [...people.values()];
}

async function finishWork(tx: Tx, w: WorkRow, cfg: TownConfig, day: string, now: Date) {
  const { helpXp, minHelpQty } = cfg.rules;
  const helpers = await helpersOf(tx, w.id);
  let rewarded = 0;
  for (const h of helpers) {
    if (!h.days && h.tabua + h.aco < minHelpQty) continue;
    const [m] = h.career
      ? [{ career: h.career }]
      : await tx
          .select({ career: careerMembers.career })
          .from(careerMembers)
          .where(and(eq(careerMembers.userId, h.userId), eq(careerMembers.status, 'ativo')))
          .orderBy(asc(careerMembers.career))
          .limit(1);
    if (
      m &&
      helpXp > 0 &&
      (await grantXp(tx, {
        userId: h.userId,
        career: m.career,
        source: 'projeto',
        xp: helpXp,
        day,
        key: `xp:obra:${w.id}:${h.userId}`,
        description: `Obra do bairro: ${townWork(w.work)?.name ?? w.work}`,
      })) > 0
    )
      rewarded++;
  }
  await returnBudget(tx, w);
  const before = await townNow(tx, cfg.rules, day);
  await tx.update(townWorks).set({ status: 'concluida', closedAt: now }).where(eq(townWorks.id, w.id));
  // O prédio do nível anterior cresce no mesmo lugar.
  const def = townWork(w.work);
  if (def?.upgrades) {
    const [base] = await tx
      .select({ objectId: townWorks.worldObjectId })
      .from(townWorks)
      .where(and(eq(townWorks.work, def.upgrades), eq(townWorks.status, 'concluida')));
    if (base?.objectId)
      await tx.update(worldObjects).set({ kind: def.kind }).where(eq(worldObjects.id, base.objectId));
  }
  await audit(tx, null, 'town.work_done', w.id, { work: w.work, helpers: helpers.length, rewarded });

  const after = await townNow(tx, cfg.rules, day);
  const attribute = def?.service && SERVICE_ATTRIBUTE[def.service];
  const up = after.attributes.find((a) => a.id === attribute);
  const works = await tx
    .select({ work: townWorks.work })
    .from(townWorks)
    .where(eq(townWorks.status, 'concluida'));
  const done = works.filter((x) => countsForPhase(x.work)).length;
  await publishGovPost(
    tx,
    {
      key: `work:${w.work}`,
      ministry: WORK_MINISTRY[w.work as TownWorkId] ?? 'infraestrutura',
      body: workPost(
        w.work,
        helpers.length,
        up
          ? { name: up.name, from: before.attributes.find((a) => a.id === up.id)!.value, to: up.value }
          : null,
        townPhase(done, cfg.rules),
        done,
      ),
    },
    now,
  );
}

/** O admin desiste de uma obra: a verba que sobrou volta, o material já entregue fica pago. */
export async function cancelTownWork(db: Db, actorId: string, id: string, now = new Date()) {
  return db.transaction(async (tx) => {
    await lockWorld(tx);
    const [w] = await tx.select().from(townWorks).where(eq(townWorks.id, id)).for('update');
    if (!w) throw new DomainError('WORK_NOT_FOUND', 'Obra não encontrada', 404);
    if (w.status !== 'verba' && w.status !== 'em_obra')
      throw new DomainError('WORK_CLOSED', 'Esta obra já foi encerrada', 409);
    await returnBudget(tx, w);
    await tx
      .update(townWorks)
      .set({ status: 'cancelada', closedAt: now, worldObjectId: null })
      .where(eq(townWorks.id, id));
    if (w.worldObjectId) await tx.delete(worldObjects).where(eq(worldObjects.id, w.worldObjectId));
    const def = townWork(w.work);
    if (def?.paves && w.worldObjectId) await restoreRoads(tx, def);
    await audit(tx, actorId, 'town.work_cancelled', id, { work: w.work, done: doneOf(w) });
    return { status: 'cancelada' as const };
  });
}

// ───────────── Ajudar ─────────────

async function lockOpenWork(tx: Tx, id: string): Promise<WorkRow> {
  const [w] = await tx.select().from(townWorks).where(eq(townWorks.id, id)).for('update');
  if (!w) throw new DomainError('WORK_NOT_FOUND', 'Obra não encontrada', 404);
  if (w.status !== 'em_obra') throw new DomainError('WORK_CLOSED', 'Esta obra não está aberta agora', 409);
  if (!(await townConfig(tx)).open)
    throw new DomainError('TOWN_CLOSED', 'As obras do bairro estão paradas agora', 409);
  return w;
}

/** A empresa entrega material e recebe da verba da obra, com IC. Nunca passa do que falta. */
export async function giveMaterial(
  db: Db,
  userId: string,
  workId: string,
  input: { companyId: string; product: TownMaterial; qty: number; key: string },
  opts: { tz: string; now?: Date },
) {
  if (!Number.isInteger(input.qty) || input.qty <= 0)
    throw new DomainError('BAD_QTY', 'Quantidade inválida', 400);
  const now = opts.now ?? new Date();
  const key = `${userId}:${input.key}`;
  return db.transaction(async (tx) => {
    const c = await ownCompany(tx, userId, input.companyId);
    await lockCompany(tx, c.id);
    const [again] = await tx.select().from(townWorkGifts).where(eq(townWorkGifts.idempotencyKey, key));
    if (again)
      return { qty: again.qty, totalCents: again.totalCents, netCents: again.totalCents - again.taxCents };
    const w = await lockOpenWork(tx, workId);
    const wood = input.product === 'tabua';
    const left = wood ? w.needTabua - w.doneTabua : w.needAco - w.doneAco;
    const name = PRODUCTS[input.product].name.toLowerCase();
    if (left <= 0)
      throw new DomainError('WORK_FULL', `A obra já recebeu ${wood ? 'toda a tábua' : 'todo o aço'}.`, 409);
    if (input.qty > left) throw new DomainError('WORK_LIMIT', `Agora faltam só ${left} de ${name}.`, 409);
    const total = sellTotal(unitCents(w, input.product), input.qty);
    if (total <= 0) throw new DomainError('BAD_QTY', 'Entregue uma quantidade maior', 400);
    const tax = taxOn(total, (await companyConfig(tx)).icBps);
    const [gift] = await tx
      .insert(townWorkGifts)
      .values({
        workId,
        userId,
        companyId: c.id,
        product: input.product,
        qty: input.qty,
        totalCents: total,
        taxCents: tax,
        day: gameDate(now, opts.tz),
        idempotencyKey: key,
        createdAt: now,
      })
      .returning({ id: townWorkGifts.id });
    const ref = { refType: 'town_work', refId: workId };
    await moveStock(tx, {
      companyId: c.id,
      product: input.product,
      qty: -input.qty,
      reason: 'obra',
      key: `town:${gift!.id}`,
      ...ref,
    });
    const label = `${input.qty} × ${name} para ${townWork(w.work)?.name ?? w.work}`;
    await transfer(tx, {
      from: await siteAccountId(tx),
      to: c.accountId,
      amountCents: total,
      reason: 'public_expense',
      description: `Obra do bairro: ${label}`,
      idempotencyKey: `town:gift:${gift!.id}`,
      ...ref,
    });
    if (tax > 0)
      await transfer(tx, {
        from: c.accountId,
        to: await systemAccountId(tx, 'treasury'),
        amountCents: tax,
        reason: 'tax',
        description: `IC da entrega: ${label}`,
        idempotencyKey: `town:gift:${gift!.id}:ic`,
        ...ref,
        meta: { tax: 'IC', baseCents: total },
      });
    await tx
      .update(townWorks)
      .set({
        paidCents: w.paidCents + total,
        ...(wood ? { doneTabua: w.doneTabua + input.qty } : { doneAco: w.doneAco + input.qty }),
      })
      .where(eq(townWorks.id, workId));
    return { qty: input.qty, totalCents: total, netCents: total - tax };
  });
}

/** Dá o dia de trabalho de hoje à obra. Vale o mesmo dia do projeto nacional: a pessoa escolhe um. */
export async function giveWorkDay(db: Db, userId: string, workId: string, tz: string, now = new Date()) {
  const day = gameDate(now, tz);
  return db.transaction(async (tx) => {
    await lockWorkDay(tx, userId, day);
    const w = await lockOpenWork(tx, workId);
    if (w.doneWork >= w.needWork)
      throw new DomainError('WORK_FULL', 'A obra já tem todo o trabalho de que precisa', 409);
    const [career] = await readyCareers(tx, userId, day);
    if (!career)
      throw new DomainError(
        'MISSION_REQUIRED',
        'Cumpra hoje uma missão da sua carreira para trabalhar na obra',
        403,
      );
    await tx.insert(townWorkDays).values({ workId, userId, career, day, createdAt: now });
    await tx
      .update(townWorks)
      .set({ doneWork: w.doneWork + 1 })
      .where(eq(townWorks.id, workId));
    return { done: w.doneWork + 1, need: w.needWork };
  });
}

// ───────────── Job ─────────────

/**
 * `town.tick`: grava o retrato do dia, fecha a votação vencida, abre e termina a obra e chama a próxima
 * votação. Pode repetir à vontade: cada passo confere a situação antes de agir.
 */
export async function townTick(db: Db, opts: { tz: string; now?: Date }) {
  const now = opts.now ?? new Date();
  const day = gameDate(now, opts.tz);
  const out = { closed: 0, opened: 0, finished: 0, polls: 0, calls: 0 };
  return db.transaction(async (tx) => {
    const cfg = await townConfig(tx);
    // Antes da troca do mapa não há lugar guardado para as obras (doc 53, etapa 1).
    if (!cfg.open || !(await tx.$count(worldVersions))) return out;
    await lockWorld(tx);

    const [snap] = await tx.select({ day: townDays.day }).from(townDays).where(eq(townDays.day, day));
    if (!snap) {
      const t = await townNow(tx, cfg.rules, day);
      await tx
        .insert(townDays)
        .values({
          day,
          population: t.population,
          attributes: Object.fromEntries(t.attributes.map((a) => [a.id, a.value])),
          bonusPct: t.bonusPct,
          createdAt: now,
        })
        .onConflictDoNothing();
    }

    const calls = await incidentTick(tx, now);
    out.calls += calls.opened;

    const [poll] = await tx.select().from(townPolls).where(eq(townPolls.status, 'aberta')).for('update');
    if (poll && now >= poll.endsAt) {
      await closePoll(tx, poll);
      out.closed++;
    }
    const w = await runningWork(tx, true);
    if (w?.status === 'verba' && (await openWork(tx, w, cfg, now))) out.opened++;
    if (w?.status === 'em_obra' && full(w) && w.readyAt && now >= w.readyAt) {
      await finishWork(tx, w, cfg, day, now);
      out.finished++;
    }

    // Prédio que saiu do mapa (o modelo do bairro foi recarregado, por exemplo) volta sozinho.
    const lost = await tx
      .select()
      .from(townWorks)
      .where(and(inArray(townWorks.status, ['em_obra', 'concluida']), isNull(townWorks.worldObjectId)));
    // O posto do xerife não volta enquanto a delegacia ocupa o lugar dele.
    const up = new Set(
      (
        await tx
          .select({ work: townWorks.work })
          .from(townWorks)
          .where(inArray(townWorks.status, ['em_obra', 'concluida']))
      ).map((r) => r.work),
    );
    const taken = new Set(
      (TOWN_WORKS as readonly TownWorkDef[]).filter((d) => up.has(d.id)).map((d) => d.replaces),
    );
    for (const l of lost) {
      if (taken.has(l.work) || townWork(l.work)?.upgrades) continue;
      const id = await placeBuilding(tx, townWork(l.work)!);
      if (id) await tx.update(townWorks).set({ worldObjectId: id }).where(eq(townWorks.id, l.id));
    }

    if (!(await runningWork(tx)) && !(await tx.$count(townPolls, eq(townPolls.status, 'aberta')))) {
      const next = await candidates(tx, cfg);
      if (next.length === 1) await tx.insert(townWorks).values({ work: next[0]!.id, createdAt: now });
      else if (next.length) {
        await tx.insert(townPolls).values({
          options: next.map((x) => x.id),
          createdAt: now,
          endsAt: new Date(now.getTime() + cfg.voteDays * DAY),
        });
        out.polls++;
      }
    }
    return out;
  });
}

// ───────────── Telas ─────────────

/** O que o mapa desenha: prédio pronto ou canteiro, e se as ruas já têm tampas de esgoto. */
export async function mapTown(db: Db, tz: string, now = new Date()) {
  const cfg = await townConfig(db);
  const t = cfg.open ? await townDetail(db, cfg.rules, gameDate(now, tz)) : null;
  const rows = await db
    .select()
    .from(townWorks)
    .where(inArray(townWorks.status, ['em_obra', 'concluida']));
  const poll = await db.$count(townPolls, eq(townPolls.status, 'aberta'));
  return {
    open: cfg.open,
    voting: cfg.open && poll > 0,
    /** Painel do mapa: o número geral, os seis índices e o que eles fazem com a produção. */
    city: t
      ? {
          index: t.index,
          bonusPct: t.bonusPct,
          quizzesPerPoint: cfg.rules.quizzesPerPoint,
          bands: bandsOf(cfg.rules),
          attributes: t.attributes,
        }
      : null,
    /** Chamados abertos e equipes que já saem pelas ruas (etapa 3). */
    incidents: await mapIncidents(db),
    sewer: rows.some((r) => r.work === 'esgoto' && r.status === 'concluida'),
    /** Prédio que está subindo de nível: continua inteiro, com a obra ao lado. */
    upgrading: rows.flatMap((r) => {
      const of = r.status === 'em_obra' ? townWork(r.work)?.upgrades : undefined;
      const objectId = of && rows.find((b) => b.work === of)?.worldObjectId;
      return objectId ? [{ objectId, id: r.id }] : [];
    }),
    works: rows
      .filter((r) => r.worldObjectId)
      .map((r) => ({
        objectId: r.worldObjectId!,
        id: r.id,
        work: r.work,
        gives: t?.gives(r.work, r.people, r.status === 'concluida') ?? null,
        done: r.status === 'concluida',
        stage: townSiteStage(townProgress(doneOf(r), needsOf(r))),
      })),
  };
}

/** Nomes da placa: só de quem deixa o nome aparecer no próprio terreno; os outros entram como "Cidadão". */
async function plaque(db: Db, workId: string, viewerId: string) {
  const helpers = await helpersOf(db, workId);
  const people = helpers.length
    ? await db
        .select({ id: profiles.userId, name: profiles.name, privacy: profiles.privacy })
        .from(profiles)
        .where(
          inArray(
            profiles.userId,
            helpers.map((h) => h.userId),
          ),
        )
    : [];
  return helpers
    .map((h) => {
      const p = people.find((x) => x.id === h.userId);
      const mine = h.userId === viewerId;
      const show = mine || !!(p?.privacy as { showNameOnPlot?: boolean } | null)?.showNameOnPlot;
      return {
        name: show ? (p?.name ?? null) : null,
        mine,
        career: show && h.career ? careerName(h.career) : null,
        days: h.days,
        tabua: h.tabua,
        aco: h.aco,
      };
    })
    .sort((a, b) => b.days * 20 + b.tabua + b.aco - (a.days * 20 + a.tabua + a.aco));
}

export async function townOverview(db: Db, userId: string, tz: string, isAdmin: boolean, now = new Date()) {
  const cfg = await townConfig(db);
  const day = gameDate(now, tz);
  const t = await townDetail(db, cfg.rules, day);
  const rows = await db.select().from(townWorks).orderBy(asc(townWorks.closedAt));
  const done = rows.filter((r) => r.status === 'concluida');
  const [before] = await db
    .select()
    .from(townDays)
    .where(sql`${townDays.day} < ${day}::date`)
    .orderBy(desc(townDays.day))
    .limit(1);
  const [poll] = await db.select().from(townPolls).where(eq(townPolls.status, 'aberta'));
  const voted = poll
    ? !!(await db.$count(
        townPollVoters,
        and(eq(townPollVoters.pollId, poll.id), eq(townPollVoters.userId, userId)),
      ))
    : false;
  /** Pontos que uma obra soma hoje no atributo dela. */
  const gain = (def: TownWorkDef, people: number) => {
    const g = t.gives(def.id, people, false);
    return { attribute: g?.attribute ?? null, points: g?.points ?? 0 };
  };
  const card = (id: string) => {
    const def = townWork(id)!;
    const spec = cfg.specs[id];
    return {
      id,
      name: def.name,
      kind: def.kind,
      days: spec?.days ?? 0,
      brings: def.brings ?? null,
      ...gain(def, spec?.people ?? 0),
    };
  };
  const w = rows.find((r) => r.status === 'verba' || r.status === 'em_obra');
  const mine = await db
    .select()
    .from(companies)
    .where(and(eq(companies.ownerUserId, userId), ne(companies.status, 'encerrada')))
    .orderBy(asc(companies.createdAt));
  const stocks = [];
  if (w?.status === 'em_obra')
    for (const c of mine) {
      const s = await stockOf(db, c.id);
      if (s.tabua || s.aco) stocks.push({ id: c.id, name: c.name, tabua: s.tabua, aco: s.aco });
    }
  const [project] = await db
    .select({ id: projectContributions.id })
    .from(projectContributions)
    .where(and(eq(projectContributions.userId, userId), eq(projectContributions.day, day)));
  const [worked] = await db
    .select({ id: townWorkDays.id })
    .from(townWorkDays)
    .where(and(eq(townWorkDays.userId, userId), eq(townWorkDays.day, day)));
  const last = done.at(-1);
  const counted = done.filter((r) => countsForPhase(r.work)).length;
  return {
    open: cfg.open,
    population: t.population,
    attributes: t.attributes.map((a) => ({
      ...a,
      /** Diferença para o retrato do dia anterior; null no primeiro dia. */
      change: before ? a.value - (before.attributes[a.id] ?? a.value) : null,
    })),
    index: t.index,
    bands: bandsOf(cfg.rules),
    quizzes: {
      today: t.quizzes,
      points: t.points.educacao,
      perPoint: cfg.rules.quizzesPerPoint,
      max: cfg.rules.maxDayPoints,
    },
    /** Ocorrências resolvidas hoje e os pontos de Segurança que elas somam. */
    /** Chamados de hoje em cada atributo que eles somam. */
    calls: Object.fromEntries(
      (Object.entries(t.calls.by) as [TownService, CallDay][]).map(([s, c]) => [SERVICE_ATTRIBUTE[s], c]),
    ) as Partial<Record<TownAttributeId, CallDay>>,
    bonusPct: cfg.open ? t.bonusPct : 0,
    phase: { ...townPhase(counted, cfg.rules), done: counted },
    poll: poll
      ? { id: poll.id, endsAt: poll.endsAt.toISOString(), voted, options: poll.options.map(card) }
      : null,
    work: w
      ? {
          ...card(w.work),
          id: w.id,
          status: w.status,
          needs: needsOf(w),
          done: doneOf(w),
          prices: { tabua: unitCents(w, 'tabua'), aco: unitCents(w, 'aco') },
          icBps: (await companyConfig(db)).icBps,
          budgetCents: w.budgetCents,
          readyAt: w.readyAt?.toISOString() ?? null,
          stage: townSiteStage(townProgress(doneOf(w), needsOf(w))),
          full: w.status === 'em_obra' && full(w),
          helpers: await plaque(db, w.id, userId),
          helpXp: cfg.rules.helpXp,
          minHelpQty: cfg.rules.minHelpQty,
          stocks,
        }
      : null,
    /** Dia de trabalho de hoje: já usado, pronto para usar ou sem missão cumprida. */
    today: worked
      ? ('obra' as const)
      : project
        ? ('projeto' as const)
        : (await readyCareers(db, userId, day)).length
          ? ('pronto' as const)
          : ('sem_missao' as const),
    /** Obras prontas, com a placa de cada uma; a mais nova primeiro. */
    finished: await Promise.all(
      [...done].reverse().map(async (r) => ({
        id: r.id,
        name: townWork(r.work)?.name ?? r.work,
        kind: townWork(r.work)?.kind ?? null,
        work: r.work,
        gives: t.gives(r.work, r.people, true),
        objectId:
          r.worldObjectId ?? done.find((b) => b.work === townWork(r.work)?.upgrades)?.worldObjectId ?? null,
        closedAt: r.closedAt!.toISOString(),
        helpers: await plaque(db, r.id, userId),
      })),
    ),
    news: last ? { id: last.id, name: townWork(last.work)?.name ?? last.work } : null,
    admin: isAdmin
      ? {
          grown: (await db.$count(worldVersions)) > 0,
          ministryCents: await ministryBalance(db),
          works: (TOWN_WORKS as readonly TownWorkDef[]).map((d) => ({
            id: d.id,
            name: d.name,
            kind: d.kind,
            spec: cfg.specs[d.id] ?? null,
            status: rows.find((r) => r.work === d.id && r.status !== 'cancelada')?.status ?? null,
          })),
        }
      : null,
  };
}

const ministryBalance = async (db: Db) => {
  const [a] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(eq(accounts.code, 'ministry:infraestrutura'));
  return a ? balanceOf(db, a.id) : 0;
};

/** Pendências do dia: votação sem o seu voto e dia de trabalho pronto para a obra. */
export async function townTodo(db: Db, userId: string, tz: string, now = new Date()) {
  const cfg = await townConfig(db);
  if (!cfg.open) return { poll: null, work: null, site: null };
  const day = gameDate(now, tz);
  const [poll] = await db.select().from(townPolls).where(eq(townPolls.status, 'aberta'));
  const voted =
    !poll ||
    now >= poll.endsAt ||
    (await db.$count(
      townPollVoters,
      and(eq(townPollVoters.pollId, poll.id), eq(townPollVoters.userId, userId)),
    )) > 0;
  const w = await runningWork(db);
  const running = w?.status === 'em_obra' && !full(w) ? w : null;
  const used =
    !!running &&
    ((await db.$count(townWorkDays, and(eq(townWorkDays.userId, userId), eq(townWorkDays.day, day)))) > 0 ||
      (await db.$count(
        projectContributions,
        and(eq(projectContributions.userId, userId), eq(projectContributions.day, day)),
      )) > 0);
  const ready = !!running && !used && (await readyCareers(db, userId, day)).length > 0;
  const needsWork = !!running && running.doneWork < running.needWork;
  const name = running ? (townWork(running.work)?.name ?? running.work) : '';
  return {
    poll: voted ? null : { id: poll!.id, endsAt: poll!.endsAt },
    work: running && ready && needsWork ? { id: running.id, name } : null,
    /** A obra que aceita ajuda agora e o que falta para esta pessoa trabalhar nela. */
    site: running
      ? {
          name,
          done: running.doneWork,
          need: running.needWork,
          day: used ? ('usado' as const) : ready ? ('pronto' as const) : ('sem_missao' as const),
        }
      : null,
  };
}

/** Fatos do bairro que viram aviso no celular, para todos (doc 36). */
export async function townNews(db: Db, since: Date, now: Date) {
  const out: { key: string; title: string; body: string; route: string; at: Date }[] = [];
  const cfg = await townConfig(db);
  if (!cfg.open) return out;
  const recent = (d: Date | null): d is Date => !!d && d >= since && d <= now;
  const [poll] = await db.select().from(townPolls).where(eq(townPolls.status, 'aberta'));
  if (poll && recent(poll.createdAt) && poll.endsAt > now)
    out.push({
      key: `bairro:votacao:${poll.id}`,
      title: 'Qual será a próxima obra?',
      body: `${poll.options.map((o) => townWork(o)?.name ?? o).join(', ')}. Vote no bairro.`,
      route: '/bairro#votacao',
      at: poll.createdAt,
    });
  const rows = await db.select().from(townWorks).orderBy(desc(townWorks.createdAt)).limit(5);
  for (const w of rows) {
    const name = townWork(w.work)?.name ?? w.work;
    if (w.status === 'em_obra' && recent(w.openedAt))
      out.push({
        key: `bairro:obra:${w.id}`,
        title: `Começou a obra: ${name}`,
        body: 'Entregue tábua e aço, ou dê o seu dia de trabalho.',
        route: '/bairro#obra',
        at: w.openedAt,
      });
    if (w.status === 'concluida' && recent(w.closedAt))
      out.push({
        key: `bairro:pronta:${w.id}`,
        title: `Obra pronta: ${name}`,
        body: 'O bairro ficou melhor. Veja no mapa.',
        route: '/bairro',
        at: w.closedAt,
      });
  }
  // Chegou perto da faixa baixa de um dia para o outro: um aviso por dia, com todos os atributos.
  const [last, prev] = await db.select().from(townDays).orderBy(desc(townDays.day)).limit(2);
  if (last && prev && recent(last.createdAt)) {
    const edge = cfg.rules.low + cfg.rules.warnMargin;
    const names = townAttributes({ population: 1, served: {} }, cfg.rules)
      .filter((a) => (last.attributes[a.id] ?? 100) < edge && (prev.attributes[a.id] ?? 0) >= edge)
      .map((a) => a.name);
    if (names.length)
      out.push({
        key: `bairro:baixo:${last.day}`,
        title: 'O bairro precisa de você',
        body: `${names.join(', ')} ${names.length > 1 ? 'estão caindo' : 'está caindo'}. Abaixo de ${cfg.rules.low}, as empresas produzem menos.`,
        route: '/bairro',
        at: last.createdAt,
      });
  }
  return out;
}
