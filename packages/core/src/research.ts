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
  effectSum,
  parcelsRoom,
  passivePpPerHour,
  reductionSeconds,
  researchSlots,
  techSchema,
  validateTree,
  type AcceleratorKind,
  type TechDef,
} from '@nd/shared';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { useAccelerator } from './accelerators.js';
import { finishSession, type ActivityRegistry } from './activities.js';
import { ministryAccountId } from './budget.js';
import { grantWorkXp } from './careers.js';
import { perksOf } from './career-skills.js';
import { DomainError } from './errors.js';
import { systemAccountId, transfer, type Tx } from './ledger.js';
import { getNumber, getSettings } from './settings.js';

/**
 * Pesquisa e Desenvolvimento (Fase 6, doc 20).
 * - Árvore nacional em `technologies`. Efeitos só valem depois de desbloqueados e só são lidos
 *   por aqui (`techEffects`/`unlockedTechs`), nunca direto da tabela.
 * - Um projeto por tecnologia: financiado (Đ do Ministério de C&T para o Tesouro) entra na fila;
 *   com vaga vira ativo. PP passivo das instalações entra pelo job `research.tick`, proporcional ao
 *   tempo. Desbloqueia com PP completo e prazo mínimo vencido. Nada vira Đ, XP nem PMC.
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

interface Capacity {
  slots: number;
  ppPerHour: number;
  speedPct: number;
  facilities: number;
}
async function capacity(db: Conn): Promise<Capacity> {
  const s = await getSettings(db, ['research.slots_base', 'research.facility_slots', 'research.pp_per_hour']);
  const kinds = (
    await db
      .select({ kind: researchFacilities.kind })
      .from(researchFacilities)
      .where(eq(researchFacilities.active, true))
  ).map((f) => f.kind);
  const unlocked = await unlockedTechs(db);
  const speedPct = effectSum(unlocked, 'research_speed_pct');
  return {
    slots: researchSlots(
      s['research.slots_base'] as number,
      kinds,
      s['research.facility_slots'] as Record<string, number>,
      effectSum(unlocked, 'research_slots'),
    ),
    ppPerHour: passivePpPerHour(kinds, s['research.pp_per_hour'] as Record<string, number>, speedPct),
    speedPct,
    facilities: kinds.length,
  };
}

const lockQueue = (tx: Tx) => tx.execute(sql`select pg_advisory_xact_lock(hashtext('research:queue'))`);

/** Promove projetos da fila (por ordem de financiamento) enquanto houver vaga. */
async function promote(tx: Tx, now: Date): Promise<number> {
  const cap = await capacity(tx);
  const [{ n } = { n: 0 }] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(researchProjects)
    .where(eq(researchProjects.status, 'ativo'));
  let free = cap.slots - n;
  if (free <= 0) return 0;
  const queued = await tx
    .select()
    .from(researchProjects)
    .where(eq(researchProjects.status, 'fila'))
    .orderBy(asc(researchProjects.fundedAt), asc(researchProjects.id))
    .limit(free);
  for (const p of queued) {
    await tx
      .update(researchProjects)
      .set({
        status: 'ativo',
        startedAt: now,
        lastTickAt: now,
        finishNotBefore: new Date(now.getTime() + p.baseSeconds * 1000),
      })
      .where(eq(researchProjects.id, p.id));
    free--;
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
      .where(
        and(eq(researchProjects.technologyId, techId), inArray(researchProjects.status, ['fila', 'ativo'])),
      );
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

/** Cancela um projeto que ainda está na fila e devolve a parte configurada do custo. */
export async function cancelResearch(db: Db, actorId: string, projectId: string) {
  const refundPct = await getNumber(db, 'research.cancel_refund_pct');
  return db.transaction(async (tx) => {
    await lockQueue(tx);
    const [p] = await tx
      .select()
      .from(researchProjects)
      .where(eq(researchProjects.id, projectId))
      .for('update');
    if (!p) throw new DomainError('PROJECT_NOT_FOUND', 'Projeto não encontrado', 404);
    if (p.status !== 'fila')
      throw new DomainError(
        'PROJECT_NOT_QUEUED',
        'Só dá para cancelar um projeto que ainda está na fila',
        409,
      );
    const refund = Math.floor((p.costCents * refundPct) / 100);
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
    await tx.update(researchProjects).set({ status: 'cancelado' }).where(eq(researchProjects.id, p.id));
    await audit(tx, actorId, 'research.cancelled', p.id, { status: 'fila' }, { refundCents: refund });
    return { refundCents: refund };
  });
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
    .set({ status: 'concluido', completedAt: now })
    .where(eq(researchProjects.id, p.id));
  await tx
    .insert(unlockedTechnologies)
    .values({ technologyId: p.technologyId, projectId: p.id, unlockedAt: now })
    .onConflictDoNothing();
  await audit(tx, null, 'research.unlocked', p.id, null, { tech: p.technologyId });
  await nominateContributors(tx, p);
  return true;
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
    const cap = await capacity(tx);
    const active = await tx
      .select()
      .from(researchProjects)
      .where(eq(researchProjects.status, 'ativo'))
      .orderBy(asc(researchProjects.fundedAt));
    const share = active.length ? cap.ppPerHour / active.length : 0;
    for (const p of active) {
      const last = p.lastTickAt ?? p.startedAt ?? now;
      const seconds = Math.max(0, (now.getTime() - last.getTime()) / 1000);
      const room = Math.max(0, p.ppGoal * 1000 - (await ppOf(tx, p.id)));
      const gained = Math.min(room, Math.round((share * seconds * 1000) / 3600));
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
  state: 'bloqueada' | 'disponivel' | 'fila' | 'ativa' | 'desbloqueada';
  project: ProjectView | null;
}
export interface ProjectView {
  id: string;
  technologyId: string;
  status: 'fila' | 'ativo';
  ppProgress: number;
  ppGoal: number;
  passiveShare: number;
  finishNotBefore: string | null;
  parcelsUsed: number;
  parcelsRoom: number;
  position: number | null;
}

/** Painel da pesquisa: árvore com estado, vagas, fila e o indicador nacional de saúde. */
export async function researchOverview(db: Db, now = new Date()) {
  const [techs, unlocked, cap, maxParcels, healthBase] = await Promise.all([
    allTechs(db),
    unlockedTechs(db),
    capacity(db),
    getNumber(db, 'accelerators.max_parcels_per_project'),
    getNumber(db, 'research.health_base'),
  ]);
  const unlockedSet = new Set(unlocked.map((t) => t.id));
  const open = await db
    .select()
    .from(researchProjects)
    .where(inArray(researchProjects.status, ['fila', 'ativo']))
    .orderBy(asc(researchProjects.fundedAt), asc(researchProjects.id));
  const activeCount = open.filter((p) => p.status === 'ativo').length;
  const projects: ProjectView[] = [];
  let pos = 0;
  for (const p of open) {
    const pp = await ppOf(db, p.id);
    projects.push({
      id: p.id,
      technologyId: p.technologyId,
      status: p.status as 'fila' | 'ativo',
      ppProgress: Math.floor(pp / 1000),
      ppGoal: p.ppGoal,
      passiveShare: p.status === 'ativo' && activeCount ? cap.ppPerHour / activeCount : 0,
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
          : 'fila'
        : t.prereqs.every((p) => unlockedSet.has(p)) && t.active
          ? 'disponivel'
          : 'bloqueada';
    return { ...t, state, project };
  });
  const [recent] = await db.select({ n: sql<number>`count(*)::int` }).from(unlockedTechnologies);
  return {
    now: now.toISOString(),
    slots: cap.slots,
    slotsUsed: activeCount,
    ppPerHour: cap.ppPerHour,
    facilities: cap.facilities,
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
    if (active) await promote(tx, new Date());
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
    perActivity: Math.round(per * (1 + perks.analysisPct / 100) * 10) / 10,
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
