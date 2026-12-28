import {
  auditLog,
  researchFacilities,
  researchPpEvents,
  researchNominations,
  researchProjects,
  snppProposals,
  technologies,
  unlockedTechnologies,
  type Db,
} from '@nd/db';
import {
  AREA_MINISTRY,
  consumedShare,
  effectSum,
  parcelsRoom,
  reductionSeconds,
  researchSlots,
  techPost,
  techSchema,
  validateTree,
  type AcceleratorKind,
  type ResearchSlot,
  type TechDef,
} from '@nd/shared';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { useAccelerator } from './accelerators.js';
import { finishSession, type ActivityRegistry } from './activities.js';
import { ministryAccountId } from './budget.js';
import { grantWorkXp } from './careers.js';
import { perksOf } from './career-skills.js';
import { DomainError } from './errors.js';
import { publishGovPost } from './gov-posts.js';
import { balanceOf, systemAccountId, transfer, type Tx } from './ledger.js';
import { getNumber, getSettings } from './settings.js';

/**
 * Pesquisa e Desenvolvimento (Fase 6, doc 20).
 * - Árvore nacional em `technologies`. Efeitos só valem depois de desbloqueados e só são lidos
 *   por aqui (`techEffects`/`unlockedTechs`), nunca direto da tabela.
 * - Um projeto por tecnologia: financiado (Đ do Ministério de C&T para o Tesouro) entra na fila;
 *   com vaga vira ativo. Cada vaga dá PP passivo só ao projeto ligado a ela, pelo job
 *   `research.tick`, proporcional ao tempo.
 * - Suspenso, o projeto libera a vaga e guarda PP e tempo; retomado, continua de onde parou.
 *   Desbloqueia com PP completo e prazo mínimo vencido. Nada vira Đ, XP nem PMC.
 */

type Conn = Db | Tx;
export const RESEARCH_MINISTRY = 'ciencia' as const;

function toDef(r: typeof technologies.$inferSelect): TechDef {
  return techSchema.parse({
    id: r.id,
    area: r.area,
    name: r.name,
    description: r.description,
    tier: r.tier,
    ppGoal: r.ppGoal,
    costCents: r.costCents,
    baseSeconds: r.baseSeconds,
    regime: r.regime,
    active: r.active,
    prereqs: r.prereqs,
    effects: r.effects,
  });
}

export async function allTechs(db: Conn): Promise<TechDef[]> {
  return (await db.select().from(technologies).orderBy(asc(technologies.tier), asc(technologies.id))).map(
    toDef,
  );
}

export async function unlockedIds(db: Conn): Promise<Set<string>> {
  return new Set(
    (await db.select({ id: unlockedTechnologies.technologyId }).from(unlockedTechnologies)).map((r) => r.id),
  );
}

/** Tecnologias desbloqueadas, com seus efeitos. É a única porta de leitura dos efeitos. */
export async function unlockedTechs(db: Conn): Promise<TechDef[]> {
  const ids = [...(await unlockedIds(db))];
  if (ids.length === 0) return [];
  const rows = await db.select().from(technologies).where(inArray(technologies.id, ids));
  return rows.map(toDef);
}

export async function techEffect(
  db: Conn,
  kind: Parameters<typeof effectSum>[1],
  target = '',
): Promise<number> {
  return effectSum(await unlockedTechs(db), kind, target);
}

type Project = typeof researchProjects.$inferSelect;
const OPEN = ['fila', 'ativo', 'suspenso'] as const;

/** Todas as vagas de pesquisa do país agora. */
async function allSlots(db: Conn): Promise<ResearchSlot[]> {
  const s = await getSettings(db, ['research.slots_base', 'research.facility_slots', 'research.pp_per_hour']);
  const facilities = await db
    .select({ id: researchFacilities.id, kind: researchFacilities.kind, name: researchFacilities.name })
    .from(researchFacilities)
    .where(eq(researchFacilities.active, true))
    .orderBy(asc(researchFacilities.createdAt), asc(researchFacilities.id));
  const unlocked = await unlockedTechs(db);
  return researchSlots({
    base: s['research.slots_base'] as number,
    extra: effectSum(unlocked, 'research_slots'),
    facilities,
    slotsPerKind: s['research.facility_slots'] as Record<string, number>,
    ppPerHour: s['research.pp_per_hour'] as Record<string, number>,
    speedPct: effectSum(unlocked, 'research_speed_pct'),
  });
}

const lockQueue = (tx: Tx) => tx.execute(sql`select pg_advisory_xact_lock(hashtext('research:queue'))`);

const activeProjects = (tx: Conn) =>
  tx
    .select()
    .from(researchProjects)
    .where(eq(researchProjects.status, 'ativo'))
    .orderBy(asc(researchProjects.fundedAt), asc(researchProjects.id));

/**
 * Liga projetos a vagas livres: primeiro os ativos que perderam a vaga (instalação desligada), depois a
 * fila, por ordem de financiamento. Quem volta de uma suspensão tem os prazos empurrados pelo tempo parado.
 */
async function promote(tx: Tx, now: Date): Promise<number> {
  const slots = await allSlots(tx);
  const active = await activeProjects(tx);
  const taken = new Set(active.map((p) => p.slot));
  const free = slots.filter((s) => !taken.has(s.key));
  const homeless = active.filter((p) => !slots.some((s) => s.key === p.slot));
  for (const p of homeless) {
    const slot = free.shift();
    if (!slot) break;
    await tx
      .update(researchProjects)
      .set({ slot: slot.key, lastTickAt: now })
      .where(eq(researchProjects.id, p.id));
  }
  const room = Math.min(free.length, slots.length - active.length);
  if (room <= 0) return 0;
  const queued = await tx
    .select()
    .from(researchProjects)
    .where(eq(researchProjects.status, 'fila'))
    .orderBy(asc(researchProjects.fundedAt), asc(researchProjects.id))
    .limit(room);
  for (const [i, p] of queued.entries()) {
    const paused = p.startedAt && p.suspendedAt ? now.getTime() - p.suspendedAt.getTime() : null;
    const later = (d: Date) => new Date(d.getTime() + paused!);
    await tx
      .update(researchProjects)
      .set({
        status: 'ativo',
        slot: free[i]!.key,
        suspendedAt: null,
        lastTickAt: now,
        startedAt: paused === null ? now : later(p.startedAt!),
        finishNotBefore:
          paused === null ? new Date(now.getTime() + p.baseSeconds * 1000) : later(p.finishNotBefore!),
      })
      .where(eq(researchProjects.id, p.id));
  }
  return queued.length;
}

const audit = (
  tx: Conn,
  actorId: string | null,
  action: string,
  id: string,
  oldData: unknown,
  newData: unknown,
) =>
  tx.insert(auditLog).values({
    actorId,
    actorKind: actorId ? 'user' : 'system',
    action,
    entity: 'research',
    entityId: id,
    oldData: oldData ?? null,
    newData,
  });

/** Inicia e financia uma pesquisa. O Đ sai da conta do Ministério de C&T para o Tesouro. */
/** Quanto o Ministério de Ciência e Tecnologia tem agora. */
export const ministryBalance = async (db: Conn) =>
  balanceOf(db, await ministryAccountId(db, RESEARCH_MINISTRY));

export async function startResearch(db: Db, actorId: string, techId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    await lockQueue(tx);
    const [row] = await tx.select().from(technologies).where(eq(technologies.id, techId));
    if (!row) throw new DomainError('TECH_NOT_FOUND', 'Tecnologia não encontrada', 404);
    if (!row.active) throw new DomainError('TECH_INACTIVE', 'Esta pesquisa não está liberada', 422);
    const unlocked = await unlockedIds(tx);
    if (unlocked.has(techId)) throw new DomainError('TECH_DONE', 'Esta tecnologia já foi desbloqueada', 409);
    const missing = row.prereqs.filter((p) => !unlocked.has(p));
    if (missing.length)
      throw new DomainError(
        'PREREQ_MISSING',
        'Faltam pré-requisitos: desbloqueie as tecnologias exigidas antes',
        422,
      );
    const [open] = await tx
      .select({ id: researchProjects.id })
      .from(researchProjects)
      .where(and(eq(researchProjects.technologyId, techId), inArray(researchProjects.status, [...OPEN])));
    if (open) throw new DomainError('PROJECT_OPEN', 'Esta pesquisa já está em andamento', 409);
    // SNPP (doc 23): com a trava ligada, pesquisa civil só começa depois de aprovada pela população.
    if (row.regime === 'civil' && (await getNumber(tx, 'snpp.require_vote_civil')) === 1) {
      const [ok] = await tx
        .select({ id: snppProposals.id })
        .from(snppProposals)
        .where(
          and(
            eq(snppProposals.technologyId, techId),
            inArray(snppProposals.status, ['aprovado', 'executado']),
          ),
        );
      if (!ok)
        throw new DomainError(
          'NEEDS_VOTE',
          'Pesquisa civil precisa ser aprovada pela população (SNPP) antes de começar',
          422,
        );
    }

    const [project] = await tx
      .insert(researchProjects)
      .values({
        technologyId: techId,
        status: 'fila',
        fundedBy: actorId,
        costCents: row.costCents,
        ppGoal: row.ppGoal,
        baseSeconds: row.baseSeconds,
        fundedAt: now,
      })
      .returning();
    if (row.costCents > 0)
      await transfer(tx, {
        from: await ministryAccountId(tx, RESEARCH_MINISTRY),
        to: await systemAccountId(tx, 'treasury'),
        amountCents: row.costCents,
        reason: 'research_funding',
        description: `Pesquisa: ${row.name}`,
        idempotencyKey: `research:fund:${project!.id}`,
        refType: 'research_project',
        refId: project!.id,
      }).catch((e: unknown) => {
        if ((e as { code?: string }).code === 'INSUFFICIENT_FUNDS')
          throw new DomainError(
            'RESEARCH_FUNDS',
            'O orçamento do Ministério de Ciência e Tecnologia não cobre esta pesquisa',
            422,
          );
        throw e;
      });
    await promote(tx, now);
    await audit(tx, actorId, 'research.started', project!.id, null, {
      tech: techId,
      costCents: row.costCents,
    });
    const [fresh] = await tx.select().from(researchProjects).where(eq(researchProjects.id, project!.id));
    return { id: fresh!.id, status: fresh!.status };
  });
}

async function lockedProject(tx: Tx, projectId: string): Promise<Project> {
  await lockQueue(tx);
  const [p] = await tx
    .select()
    .from(researchProjects)
    .where(eq(researchProjects.id, projectId))
    .for('update');
  if (!p) throw new DomainError('PROJECT_NOT_FOUND', 'Projeto não encontrado', 404);
  return p;
}

/** Tempo de pesquisa já cumprido, sem contar o que ficou suspenso. */
const elapsedOf = (p: Project, now: Date) =>
  p.startedAt ? Math.max(0, ((p.suspendedAt ?? now).getTime() - p.startedAt.getTime()) / 1000) : 0;

/**
 * Cancela de vez um projeto (só a administração). Devolve o custo que ainda não foi consumido: tudo, se a
 * pesquisa não começou; depois disso, a parte que falta de PP ou de tempo, a menor. PP não vira saldo e
 * os aceleradores usados não voltam.
 */
export async function cancelResearch(db: Db, actorId: string, projectId: string, now = new Date()) {
  const refundPct = await getNumber(db, 'research.cancel_refund_pct');
  return db.transaction(async (tx) => {
    const p = await lockedProject(tx, projectId);
    if (!(OPEN as readonly string[]).includes(p.status))
      throw new DomainError('PROJECT_CLOSED', 'Esta pesquisa já terminou ou foi cancelada', 409);
    const ppMilli = await ppOf(tx, p.id);
    const consumed = p.startedAt
      ? consumedShare({
          ppMilli,
          ppGoal: p.ppGoal,
          elapsedSeconds: elapsedOf(p, now) + p.reducedSeconds,
          baseSeconds: p.baseSeconds,
        })
      : 0;
    const refund = Math.floor((p.costCents * (1 - consumed) * refundPct) / 100);
    if (refund > 0)
      await transfer(tx, {
        from: await systemAccountId(tx, 'treasury'),
        to: await ministryAccountId(tx, RESEARCH_MINISTRY),
        amountCents: refund,
        reason: 'research_funding',
        description: 'Pesquisa cancelada: devolução',
        idempotencyKey: `research:refund:${p.id}`,
        refType: 'research_project',
        refId: p.id,
      });
    await tx
      .update(researchProjects)
      .set({ status: 'cancelado', slot: null })
      .where(eq(researchProjects.id, p.id));
    await audit(
      tx,
      actorId,
      'research.cancelled',
      p.id,
      { status: p.status, ppProgress: Math.floor(ppMilli / 1000) },
      { refundCents: refund, consumedPct: Math.round(consumed * 100) },
    );
    await promote(tx, now);
    return { refundCents: refund };
  });
}

/** Suspende uma pesquisa em andamento: guarda PP e tempo e libera a vaga para a próxima da fila. */
export async function suspendResearch(db: Db, actorId: string, projectId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const p = await lockedProject(tx, projectId);
    if (p.status !== 'ativo')
      throw new DomainError('PROJECT_NOT_ACTIVE', 'Só dá para suspender uma pesquisa em andamento', 409);
    const slot = (await allSlots(tx)).find((s) => s.key === p.slot);
    await creditPassive(tx, p, slot?.ppPerHour ?? 0, now);
    await tx
      .update(researchProjects)
      .set({ status: 'suspenso', slot: null, suspendedAt: now, lastTickAt: now })
      .where(eq(researchProjects.id, p.id));
    await audit(tx, actorId, 'research.suspended', p.id, { status: 'ativo' }, { status: 'suspenso' });
    await promote(tx, now);
    return { ok: true };
  });
}

/** Retoma uma pesquisa suspensa: ocupa uma vaga livre ou espera na fila, na ordem do financiamento. */
export async function resumeResearch(db: Db, actorId: string, projectId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const p = await lockedProject(tx, projectId);
    if (p.status !== 'suspenso')
      throw new DomainError('PROJECT_NOT_SUSPENDED', 'Esta pesquisa não está suspensa', 409);
    await tx.update(researchProjects).set({ status: 'fila' }).where(eq(researchProjects.id, p.id));
    await promote(tx, now);
    const [fresh] = await tx.select().from(researchProjects).where(eq(researchProjects.id, p.id));
    await audit(tx, actorId, 'research.resumed', p.id, { status: 'suspenso' }, { status: fresh!.status });
    return { status: fresh!.status };
  });
}

/** PP passivo da vaga desde o último registro, proporcional ao tempo. */
async function creditPassive(tx: Tx, p: Project, ppPerHour: number, now: Date) {
  const last = p.lastTickAt ?? p.startedAt ?? now;
  const seconds = Math.max(0, (now.getTime() - last.getTime()) / 1000);
  const room = Math.max(0, p.ppGoal * 1000 - (await ppOf(tx, p.id)));
  const gained = Math.min(room, Math.round((ppPerHour * seconds * 1000) / 3600));
  if (gained > 0)
    await tx
      .insert(researchPpEvents)
      .values({
        projectId: p.id,
        source: 'passivo',
        ppMilli: gained,
        idempotencyKey: `tick:${p.id}:${last.toISOString()}`,
      })
      .onConflictDoNothing();
}

async function ppOf(db: Conn, projectId: string): Promise<number> {
  const [r] = await db
    .select({ m: sql<number>`coalesce(sum(${researchPpEvents.ppMilli}), 0)::bigint` })
    .from(researchPpEvents)
    .where(eq(researchPpEvents.projectId, projectId));
  return Number(r?.m ?? 0);
}

/** Conclui o projeto se o PP está completo e o prazo mínimo venceu. */
async function unlockIfReady(tx: Tx, p: typeof researchProjects.$inferSelect, now: Date): Promise<boolean> {
  if (p.status !== 'ativo' || !p.finishNotBefore || now < p.finishNotBefore) return false;
  if ((await ppOf(tx, p.id)) < p.ppGoal * 1000) return false;
  await tx
    .update(researchProjects)
    .set({ status: 'concluido', completedAt: now, slot: null })
    .where(eq(researchProjects.id, p.id));
  await tx
    .insert(unlockedTechnologies)
    .values({ technologyId: p.technologyId, projectId: p.id, unlockedAt: now })
    .onConflictDoNothing();
  await audit(tx, null, 'research.unlocked', p.id, null, { tech: p.technologyId });
  await nominateContributors(tx, p);
  await announceTech(tx, p, now);
  return true;
}

/** Conta a conquista no Feed, assinada pelo ministério da área. */
async function announceTech(tx: Tx, p: { id: string; technologyId: string }, now: Date) {
  const tree = await allTechs(tx);
  const t = tree.find((x) => x.id === p.technologyId);
  if (!t) return;
  const open = await unlockedIds(tx);
  const next = tree.filter(
    (x) => x.active && !open.has(x.id) && x.prereqs.includes(t.id) && x.prereqs.every((id) => open.has(id)),
  );
  const [h] = await tx
    .select({ n: sql<number>`count(distinct ${researchPpEvents.userId})::int` })
    .from(researchPpEvents)
    .where(and(eq(researchPpEvents.projectId, p.id), eq(researchPpEvents.source, 'ativo')));
  await publishGovPost(
    tx,
    {
      key: `tech:${t.id}`,
      ministry: AREA_MINISTRY[t.area],
      body: techPost(
        t,
        h?.n ?? 0,
        next.map((x) => x.name),
      ),
    },
    now,
  );
}

/**
 * Indica ao SRMC os maiores contribuintes de PP ativo do projeto. Só cria a indicação `pendente`:
 * a Homologação decide e o PMC nunca sai automaticamente. Idempotente (índice único).
 */
export async function nominateContributors(tx: Tx, p: { id: string; technologyId: string }) {
  const top = await getNumber(tx, 'research.nominees');
  const minMilli = (await getNumber(tx, 'research.nominee_min_pp')) * 1000;
  const rows = await tx
    .select({
      userId: researchPpEvents.userId,
      milli: sql<number>`sum(${researchPpEvents.ppMilli})::bigint`,
    })
    .from(researchPpEvents)
    .where(
      and(
        eq(researchPpEvents.projectId, p.id),
        eq(researchPpEvents.source, 'ativo'),
        sql`${researchPpEvents.userId} is not null`,
      ),
    )
    .groupBy(researchPpEvents.userId)
    .orderBy(sql`sum(${researchPpEvents.ppMilli}) desc`, researchPpEvents.userId)
    .limit(top);
  let rank = 0;
  for (const r of rows) {
    if (Number(r.milli) < minMilli) continue;
    rank += 1;
    await tx
      .insert(researchNominations)
      .values({
        projectId: p.id,
        technologyId: p.technologyId,
        userId: r.userId!,
        contributionPpMilli: Number(r.milli),
        rank,
        status: 'pendente',
      })
      .onConflictDoNothing();
  }
  return rank;
}

/**
 * Job `research.tick`: PP passivo desde o último tick (proporcional ao tempo, idempotente por
 * intervalo), desbloqueios e promoção da fila. Devolve quantas tecnologias desbloqueou.
 */
export async function researchTick(db: Db, now = new Date()): Promise<number> {
  return db.transaction(async (tx) => {
    await lockQueue(tx);
    let unlocked = 0;
    // Projeto que perdeu a vaga ganha outra antes de contar o tempo dela.
    await promote(tx, now);
    const slots = new Map((await allSlots(tx)).map((x) => [x.key, x.ppPerHour]));
    for (const p of await activeProjects(tx)) {
      await creditPassive(tx, p, slots.get(p.slot ?? '') ?? 0, now);
      await tx.update(researchProjects).set({ lastTickAt: now }).where(eq(researchProjects.id, p.id));
      if (await unlockIfReady(tx, { ...p, lastTickAt: now }, now)) unlocked++;
    }
    // Vagas livres (por desbloqueio, nova instalação ou efeito de vagas): promove a fila.
    await promote(tx, now);
    return unlocked;
  });
}

/** Aceleradores de pesquisa ou universais encurtam o prazo mínimo (não dão PP). */
export async function accelerateResearch(
  db: Db,
  userId: string,
  projectId: string,
  kind: AcceleratorKind,
  units: number,
  now = new Date(),
) {
  const [maxParcels, divisor] = await Promise.all([
    getNumber(db, 'accelerators.max_parcels_per_project'),
    getNumber(db, 'accelerators.parcel_divisor'),
  ]);
  return db.transaction(async (tx) => {
    await lockQueue(tx);
    const [p] = await tx
      .select()
      .from(researchProjects)
      .where(eq(researchProjects.id, projectId))
      .for('update');
    if (!p) throw new DomainError('PROJECT_NOT_FOUND', 'Projeto não encontrado', 404);
    if (p.status !== 'ativo' || !p.startedAt)
      throw new DomainError('PROJECT_NOT_ACTIVE', 'Só dá para acelerar uma pesquisa em andamento', 409);
    const [tech] = await tx.select().from(technologies).where(eq(technologies.id, p.technologyId));
    if (tech && (tech.regime === 'militar' || tech.regime === 'estrategica'))
      throw new DomainError(
        'NO_ACCELERATORS',
        'Pesquisas militares e estratégicas não aceitam aceleradores',
        422,
      );
    const room = parcelsRoom(p.parcelsUsed, maxParcels);
    if (units > room)
      throw new DomainError(
        'ACCELERATOR_PROJECT_CAP',
        room
          ? `Esta pesquisa aceita só mais ${room} parcela(s).`
          : 'Esta pesquisa já recebeu o máximo de aceleradores.',
        422,
      );
    await useAccelerator(tx, {
      userId,
      kind,
      area: 'pesquisa',
      units,
      description: `Pesquisa: ${tech?.name ?? p.technologyId}`,
      idempotencyKey: `acc:use:research:${p.id}:${p.parcelsUsed}`,
      refType: 'research_project',
      refId: p.id,
    });
    const parcels = p.parcelsUsed + units;
    const reduced = Math.min(p.baseSeconds - 1, reductionSeconds(p.baseSeconds, parcels, divisor));
    const finishNotBefore = new Date(p.startedAt.getTime() + (p.baseSeconds - reduced) * 1000);
    const [row] = await tx
      .update(researchProjects)
      .set({ parcelsUsed: parcels, reducedSeconds: reduced, finishNotBefore })
      .where(eq(researchProjects.id, p.id))
      .returning();
    await unlockIfReady(tx, row!, now);
    return { parcelsUsed: parcels, reducedSeconds: reduced, finishNotBefore: finishNotBefore.toISOString() };
  });
}

export interface TechView extends TechDef {
  state: 'bloqueada' | 'disponivel' | 'fila' | 'ativa' | 'suspensa' | 'desbloqueada';
  project: ProjectView | null;
}
export interface ProjectView {
  id: string;
  technologyId: string;
  status: 'fila' | 'ativo' | 'suspenso';
  ppProgress: number;
  ppGoal: number;
  /** PP por hora da vaga em que está. */
  passiveShare: number;
  slotName: string | null;
  finishNotBefore: string | null;
  parcelsUsed: number;
  parcelsRoom: number;
  position: number | null;
}

/** Painel da pesquisa: árvore com estado, vagas, fila e o indicador nacional de saúde. */
export async function researchOverview(db: Db, now = new Date()) {
  const [techs, unlocked, slots, maxParcels, healthBase] = await Promise.all([
    allTechs(db),
    unlockedTechs(db),
    allSlots(db),
    getNumber(db, 'accelerators.max_parcels_per_project'),
    getNumber(db, 'research.health_base'),
  ]);
  const unlockedSet = new Set(unlocked.map((t) => t.id));
  const open = await db
    .select()
    .from(researchProjects)
    .where(inArray(researchProjects.status, [...OPEN]))
    .orderBy(asc(researchProjects.fundedAt), asc(researchProjects.id));
  const activeCount = open.filter((p) => p.status === 'ativo').length;
  const slotOf = (p: Project) => (p.status === 'ativo' ? slots.find((s) => s.key === p.slot) : undefined);
  const projects: ProjectView[] = [];
  let pos = 0;
  for (const p of open) {
    const pp = await ppOf(db, p.id);
    projects.push({
      id: p.id,
      technologyId: p.technologyId,
      status: p.status as ProjectView['status'],
      ppProgress: Math.floor(pp / 1000),
      ppGoal: p.ppGoal,
      passiveShare: slotOf(p)?.ppPerHour ?? 0,
      slotName: slotOf(p)?.name ?? null,
      finishNotBefore: p.finishNotBefore?.toISOString() ?? null,
      parcelsUsed: p.parcelsUsed,
      parcelsRoom: parcelsRoom(p.parcelsUsed, maxParcels),
      position: p.status === 'fila' ? ++pos : null,
    });
  }
  const tree: TechView[] = techs.map((t) => {
    const project = projects.find((p) => p.technologyId === t.id) ?? null;
    const state: TechView['state'] = unlockedSet.has(t.id)
      ? 'desbloqueada'
      : project
        ? project.status === 'ativo'
          ? 'ativa'
          : project.status === 'suspenso'
            ? 'suspensa'
            : 'fila'
        : t.prereqs.every((p) => unlockedSet.has(p)) && t.active
          ? 'disponivel'
          : 'bloqueada';
    return { ...t, state, project };
  });
  const [recent] = await db.select({ n: sql<number>`count(*)::int` }).from(unlockedTechnologies);
  return {
    now: now.toISOString(),
    slots: slots.length,
    slotList: slots.map((s) => ({
      name: s.name,
      ppPerHour: s.ppPerHour,
      technologyId: open.find((p) => p.status === 'ativo' && p.slot === s.key)?.technologyId ?? null,
    })),
    slotsUsed: activeCount,
    // Só vaga ocupada produz.
    ppPerHour: projects.reduce((n, p) => n + p.passiveShare, 0),
    healthIndex: Math.min(100, healthBase + effectSum(unlocked, 'health_index_pts')),
    unlockedCount: recent?.n ?? 0,
    tree,
    queue: projects.filter((p) => p.status === 'fila'),
  };
}

// ───────────── administração ─────────────

export async function createFacility(
  db: Db,
  actorId: string,
  input: { kind: 'universidade' | 'laboratorio'; name: string; worldObjectId?: string | null },
) {
  const name = input.name.trim();
  if (name.length < 3 || name.length > 60)
    throw new DomainError('BAD_NAME', 'O nome vai de 3 a 60 caracteres', 400);
  return db.transaction(async (tx) => {
    await lockQueue(tx);
    const [f] = await tx
      .insert(researchFacilities)
      .values({ kind: input.kind, name, worldObjectId: input.worldObjectId ?? null })
      .returning();
    await audit(tx, actorId, 'research.facility_created', f!.id, null, { kind: input.kind, name });
    await promote(tx, new Date());
    return f!;
  });
}

export async function setFacilityActive(db: Db, actorId: string, id: string, active: boolean) {
  return db.transaction(async (tx) => {
    await lockQueue(tx);
    const [f] = await tx.select().from(researchFacilities).where(eq(researchFacilities.id, id)).for('update');
    if (!f) throw new DomainError('FACILITY_NOT_FOUND', 'Instalação não encontrada', 404);
    await tx.update(researchFacilities).set({ active }).where(eq(researchFacilities.id, id));
    await audit(tx, actorId, 'research.facility_updated', id, { active: f.active }, { active });
    await promote(tx, new Date());
    return { ok: true };
  });
}

export async function listFacilities(db: Db) {
  return db.select().from(researchFacilities).orderBy(desc(researchFacilities.createdAt));
}

/** Edita uma tecnologia (admin). A árvore inteira é revalidada: sem ciclo, sem pré-requisito inexistente. */
export async function updateTech(db: Db, actorId: string, id: string, patch: Partial<Omit<TechDef, 'id'>>) {
  return db.transaction(async (tx) => {
    await lockQueue(tx);
    const [cur] = await tx.select().from(technologies).where(eq(technologies.id, id)).for('update');
    if (!cur) throw new DomainError('TECH_NOT_FOUND', 'Tecnologia não encontrada', 404);
    const before = toDef(cur);
    const parsed = techSchema.safeParse({ ...before, ...patch, id });
    if (!parsed.success)
      throw new DomainError('BAD_TECH', parsed.error.issues[0]?.message ?? 'Tecnologia inválida', 400);
    const next = parsed.data;
    const all = (await allTechs(tx)).map((t) => (t.id === id ? next : t));
    const err = validateTree(all);
    if (err) throw new DomainError('BAD_TREE', err, 400);
    // Tecnologia já desbloqueada: o efeito concedido não pode ser apagado ou trocado em silêncio.
    if (patch.effects && (await unlockedIds(tx)).has(id))
      throw new DomainError(
        'TECH_DONE',
        'Esta tecnologia já foi desbloqueada: os efeitos concedidos não mudam',
        422,
      );
    await tx
      .update(technologies)
      .set({
        area: next.area,
        name: next.name,
        description: next.description,
        tier: next.tier,
        ppGoal: next.ppGoal,
        costCents: next.costCents,
        baseSeconds: next.baseSeconds,
        regime: next.regime,
        active: next.active,
        prereqs: next.prereqs,
        effects: next.effects,
        updatedAt: new Date(),
      })
      .where(eq(technologies.id, id));
    await audit(tx, actorId, 'research.tech_updated', id, before, next);
    return next;
  });
}

// ───────────── PP ativo (F6-7) ─────────────

/** PP por partida e limite diário desta pessoa, com as habilidades de cientista (doc 34). */
async function activePpRules(db: Conn, userId: string) {
  const [per, cap, perks] = await Promise.all([
    getNumber(db, 'research.pp_per_activity'),
    getNumber(db, 'research.active_pp_daily_cap'),
    perksOf(db, userId),
  ]);
  return {
    // O teto maior também vale por partida: três partidas certas enchem o limite do dia.
    perActivity: Math.round(per * (1 + (perks.analysisPct + perks.ppCapPct) / 100) * 10) / 10,
    dailyCap: Math.floor(cap * (1 + perks.ppCapPct / 100)),
  };
}

/**
 * Encerra uma partida de Análise de Dados e leva o PP ao projeto escolhido. O valor do PP e do Đ
 * é decidido aqui, pela nota; o cliente só envia respostas e o projeto. O PP vai só para o
 * projeto (nunca vira Đ nem carteira) e respeita o teto diário por cidadão.
 */
export async function contributeResearch(
  db: Db,
  registry: ActivityRegistry,
  userId: string,
  sessionId: string,
  submission: unknown,
  projectId: string,
  day: string,
  now = new Date(),
) {
  const [p] = await db.select().from(researchProjects).where(eq(researchProjects.id, projectId));
  if (!p || p.status !== 'ativo')
    throw new DomainError('PROJECT_NOT_ACTIVE', 'Escolha um projeto em pesquisa (ativo)', 409);
  const result = await finishSession(db, registry, userId, sessionId, submission, { now });
  const { perActivity, dailyCap } = await activePpRules(db, userId);
  let ppMilli = 0;
  if (!result.practice && result.score > 0) {
    ppMilli = await db.transaction(async (tx) => {
      await lockQueue(tx);
      const [open] = await tx.select().from(researchProjects).where(eq(researchProjects.id, projectId));
      if (!open || open.status !== 'ativo') return 0;
      const [used] = await tx
        .select({ m: sql<number>`coalesce(sum(${researchPpEvents.ppMilli}), 0)::bigint` })
        .from(researchPpEvents)
        .where(
          and(
            eq(researchPpEvents.userId, userId),
            eq(researchPpEvents.source, 'ativo'),
            sql`${researchPpEvents.idempotencyKey} like ${'ativo:%:' + day + ':%'}`,
          ),
        );
      const projectCap = await getNumber(tx, 'research.active_pp_project_daily_cap');
      const [projUsed] = await tx
        .select({ m: sql<number>`coalesce(sum(${researchPpEvents.ppMilli}), 0)::bigint` })
        .from(researchPpEvents)
        .where(
          and(
            eq(researchPpEvents.projectId, projectId),
            eq(researchPpEvents.source, 'ativo'),
            sql`${researchPpEvents.idempotencyKey} like ${'ativo:%:' + day + ':%'}`,
          ),
        );
      const roomDay = Math.max(
        0,
        Math.min(dailyCap * 1000 - Number(used?.m ?? 0), projectCap * 1000 - Number(projUsed?.m ?? 0)),
      );
      const roomProject = Math.max(0, open.ppGoal * 1000 - (await ppOf(tx, open.id)));
      const gained = Math.min(roomDay, roomProject, Math.round((perActivity * result.score * 1000) / 100));
      if (gained <= 0) return 0;
      await tx
        .insert(researchPpEvents)
        .values({
          projectId,
          source: 'ativo',
          userId,
          ppMilli: gained,
          idempotencyKey: `ativo:${sessionId}:${day}:${userId}`,
        })
        .onConflictDoNothing();
      await unlockIfReady(tx, open, now);
      return gained;
    });
  }
  // Trabalho científico rende XP a quem está na carreira de cientista (teto diário próprio).
  let xpGranted = 0;
  if (!result.practice && result.score > 0)
    xpGranted = await db.transaction((tx) =>
      grantWorkXp(tx, userId, 'cientista', day, `xp:trabalho:${sessionId}`, 'Análise de Dados'),
    );
  return { ...result, ppGranted: Math.floor(ppMilli / 1000), projectId, xpGranted };
}

/** PP ativo do cidadão no dia, para a tela mostrar o que ainda cabe. */
export async function activePpToday(db: Db, userId: string, day: string) {
  const { perActivity, dailyCap } = await activePpRules(db, userId);
  const [used] = await db
    .select({ m: sql<number>`coalesce(sum(${researchPpEvents.ppMilli}), 0)::bigint` })
    .from(researchPpEvents)
    .where(
      and(
        eq(researchPpEvents.userId, userId),
        eq(researchPpEvents.source, 'ativo'),
        sql`${researchPpEvents.idempotencyKey} like ${'ativo:%:' + day + ':%'}`,
      ),
    );
  const usedPp = Math.floor(Number(used?.m ?? 0) / 1000);
  return { dailyCap, usedPp, remainingPp: Math.max(0, dailyCap - usedPp), perActivity };
}
