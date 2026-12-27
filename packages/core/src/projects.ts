import {
  auditLog,
  careerMembers,
  missionClaims,
  nationalProjects,
  projectContributions,
  snppCycles,
  snppProposals,
  townWorkDays,
  type Db,
} from '@nd/db';
import { CAREERS, careerById } from '@nd/shared';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { grantXp } from './careers.js';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { getNumber } from './settings.js';
import { gameDate } from './time.js';

/**
 * Projetos nacionais (Fase 4c, doc 32): uma meta coletiva de dias de trabalho.
 * - Contribuir exige ter cumprido uma missão da carreira no dia: o trabalho é real, não um clique.
 * - Uma contribuição por cidadão e dia, somando todos os projetos.
 * - Na conclusão, quem contribuiu o mínimo recebe o XP do projeto, uma vez por projeto, com teto diário próprio.
 * - Não paga Đ nem PMC.
 */

type Conn = Db | Tx;
const audit = (tx: Conn, actorId: string | null, action: string, id: string, newData: unknown) =>
  tx.insert(auditLog).values({
    actorId,
    actorKind: actorId ? 'user' : 'system',
    action,
    entity: 'national_project',
    entityId: id,
    oldData: null,
    newData,
  });

export async function createProject(
  db: Db,
  actorId: string,
  input: {
    title: string;
    description?: string;
    career?: string | null;
    goal: number;
    proposalId?: string | null;
  },
) {
  if (input.career && !careerById(input.career))
    throw new DomainError('CAREER_NOT_FOUND', 'Carreira não encontrada', 404);
  if (!Number.isInteger(input.goal) || input.goal < 1)
    throw new DomainError('BAD_GOAL', 'A meta precisa ser de pelo menos 1 dia de trabalho', 422);
  return db.transaction(async (tx) => {
    if (input.proposalId) {
      const [p] = await tx
        .select({ p: snppProposals, cycle: snppCycles.status })
        .from(snppProposals)
        .innerJoin(snppCycles, eq(snppCycles.id, snppProposals.cycleId))
        .where(eq(snppProposals.id, input.proposalId))
        .for('update', { of: snppProposals });
      if (!p) throw new DomainError('PROPOSAL_NOT_FOUND', 'Proposta não encontrada', 404);
      if (p.cycle !== 'encerrado' || p.p.status !== 'aprovado')
        throw new DomainError('PROPOSAL_NOT_APPROVED', 'Só uma proposta aprovada no SNPP vira projeto', 409);
      if (p.p.technologyId)
        throw new DomainError('PROPOSAL_IS_RESEARCH', 'Esta proposta é executada como pesquisa', 409);
      const [dup] = await tx
        .select({ id: nationalProjects.id })
        .from(nationalProjects)
        .where(
          and(
            eq(nationalProjects.proposalId, input.proposalId),
            inArray(nationalProjects.status, ['aberto', 'concluido']),
          ),
        );
      if (dup) throw new DomainError('DUPLICATE', 'Esta proposta já tem um projeto', 409);
    }
    const [row] = await tx
      .insert(nationalProjects)
      .values({
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        career: input.career || null,
        goal: input.goal,
        proposalId: input.proposalId || null,
        createdBy: actorId,
      })
      .returning();
    await audit(tx, actorId, 'project.created', row!.id, row);
    return { id: row!.id };
  });
}

export async function cancelProject(db: Db, actorId: string, id: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(nationalProjects).where(eq(nationalProjects.id, id)).for('update');
    if (!p) throw new DomainError('PROJECT_NOT_FOUND', 'Projeto não encontrado', 404);
    if (p.status !== 'aberto') throw new DomainError('PROJECT_CLOSED', 'Este projeto já foi encerrado', 409);
    await tx
      .update(nationalProjects)
      .set({ status: 'cancelado', closedAt: now })
      .where(eq(nationalProjects.id, id));
    await audit(tx, actorId, 'project.cancelled', id, { status: 'cancelado', done: p.done });
    return { status: 'cancelado' as const };
  });
}

/** Carreiras ativas em que a pessoa já cumpriu uma missão hoje: são as que podem contribuir. */
export async function readyCareers(db: Conn, userId: string, day: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ career: missionClaims.career })
    .from(missionClaims)
    .innerJoin(
      careerMembers,
      and(eq(careerMembers.userId, missionClaims.userId), eq(careerMembers.career, missionClaims.career)),
    )
    .where(
      and(eq(missionClaims.userId, userId), eq(missionClaims.day, day), eq(careerMembers.status, 'ativo')),
    )
    .orderBy(missionClaims.career);
  return rows.map((r) => r.career);
}

/**
 * O dia de trabalho é um só: vai para um projeto nacional ou para a obra do bairro (doc 53). Trava a pessoa
 * e recusa se o dia já foi usado em qualquer um dos dois.
 */
export async function lockWorkDay(tx: Tx, userId: string, day: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'work-day:' + userId}))`);
  if (
    await tx.$count(
      projectContributions,
      and(eq(projectContributions.userId, userId), eq(projectContributions.day, day)),
    )
  )
    throw new DomainError('ALREADY_CONTRIBUTED', 'Você já contribuiu com um projeto hoje', 409);
  if (await tx.$count(townWorkDays, and(eq(townWorkDays.userId, userId), eq(townWorkDays.day, day))))
    throw new DomainError('ALREADY_CONTRIBUTED', 'Você já trabalhou na obra do bairro hoje', 409);
}

export async function contributeToProject(db: Db, userId: string, id: string, tz: string, now = new Date()) {
  const day = gameDate(now, tz);
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(nationalProjects).where(eq(nationalProjects.id, id)).for('update');
    if (!p) throw new DomainError('PROJECT_NOT_FOUND', 'Projeto não encontrado', 404);
    if (p.status !== 'aberto') throw new DomainError('PROJECT_CLOSED', 'Este projeto já foi encerrado', 409);
    const ready = await readyCareers(tx, userId, day);
    const career = p.career ? ready.find((c) => c === p.career) : ready[0];
    if (!career)
      throw new DomainError(
        'MISSION_REQUIRED',
        p.career
          ? `Cumpra hoje uma missão de ${careerById(p.career)?.name ?? p.career} para contribuir`
          : 'Cumpra hoje uma missão da sua carreira para contribuir',
        403,
      );
    await lockWorkDay(tx, userId, day);
    const r = await tx
      .insert(projectContributions)
      .values({ projectId: id, userId, career, day, createdAt: now })
      .onConflictDoNothing()
      .returning({ id: projectContributions.id });
    if (r.length === 0)
      throw new DomainError('ALREADY_CONTRIBUTED', 'Você já contribuiu com um projeto hoje', 409);
    const done = p.done + 1;
    const completed = done >= p.goal;
    await tx
      .update(nationalProjects)
      .set({ done, ...(completed ? { status: 'concluido' as const, closedAt: now } : {}) })
      .where(eq(nationalProjects.id, id));
    if (completed) await complete(tx, p, day);
    return { done, goal: p.goal, completed };
  });
}

async function complete(tx: Tx, p: typeof nationalProjects.$inferSelect, day: string) {
  const xp = await getNumber(tx, 'xp.national_project');
  const min = await getNumber(tx, 'projects.min_contributions');
  const rows = await tx
    .select({
      userId: projectContributions.userId,
      career: projectContributions.career,
      n: sql<number>`count(*)::int`,
    })
    .from(projectContributions)
    .where(eq(projectContributions.projectId, p.id))
    .groupBy(projectContributions.userId, projectContributions.career)
    .orderBy(asc(projectContributions.userId), desc(sql`count(*)`), asc(projectContributions.career));
  const people = new Map<string, { career: string; total: number }>();
  for (const r of rows) {
    const e = people.get(r.userId);
    // A primeira linha de cada pessoa é a carreira em que ela mais trabalhou no projeto.
    if (e) e.total += r.n;
    else people.set(r.userId, { career: r.career, total: r.n });
  }
  let rewarded = 0;
  for (const [userId, { career, total }] of people)
    if (
      total >= min &&
      (await grantXp(tx, {
        userId,
        career,
        source: 'projeto',
        xp,
        day,
        key: `xp:projeto:${p.id}:${userId}`,
        description: `Projeto nacional: ${p.title}`,
      })) > 0
    )
      rewarded++;
  if (p.proposalId)
    await tx.update(snppProposals).set({ status: 'executado' }).where(eq(snppProposals.id, p.proposalId));
  await audit(tx, null, 'project.completed', p.id, { contributors: people.size, rewarded, xp });
}

export async function projectsOverview(
  db: Db,
  userId: string,
  tz: string,
  isAdmin: boolean,
  now = new Date(),
) {
  const day = gameDate(now, tz);
  const list = await db
    .select()
    .from(nationalProjects)
    .orderBy(sql`(${nationalProjects.status} = 'aberto') desc`, desc(nationalProjects.createdAt))
    .limit(30);
  const mine = await db
    .select({ id: projectContributions.projectId, n: sql<number>`count(*)::int` })
    .from(projectContributions)
    .where(eq(projectContributions.userId, userId))
    .groupBy(projectContributions.projectId);
  const people = await db
    .select({
      id: projectContributions.projectId,
      n: sql<number>`count(distinct ${projectContributions.userId})::int`,
    })
    .from(projectContributions)
    .groupBy(projectContributions.projectId);
  const [today] = await db
    .select({ id: projectContributions.projectId })
    .from(projectContributions)
    .where(and(eq(projectContributions.userId, userId), eq(projectContributions.day, day)));
  const inTown =
    (await db.$count(townWorkDays, and(eq(townWorkDays.userId, userId), eq(townWorkDays.day, day)))) > 0;
  const ready = await readyCareers(db, userId, day);
  // Propostas aprovadas no SNPP, sem pesquisa, que ainda não viraram projeto.
  const proposals = isAdmin
    ? await db
        .select({ id: snppProposals.id, title: snppProposals.title, summary: snppProposals.summary })
        .from(snppProposals)
        .innerJoin(snppCycles, eq(snppCycles.id, snppProposals.cycleId))
        .where(
          and(
            eq(snppCycles.status, 'encerrado'),
            eq(snppProposals.status, 'aprovado'),
            sql`${snppProposals.technologyId} is null`,
            sql`not exists (select 1 from ${nationalProjects} np where np.proposal_id = ${snppProposals.id} and np.status <> 'cancelado')`,
          ),
        )
        .orderBy(asc(snppProposals.priorityRank))
    : [];
  return {
    contributedToday: today?.id ?? null,
    /** O dia de hoje já foi para a obra do bairro (doc 53). */
    workedInTown: inTown,
    readyCareers: ready,
    xp: await getNumber(db, 'xp.national_project'),
    minContributions: await getNumber(db, 'projects.min_contributions'),
    careers: CAREERS.map((c) => ({ id: c.id, name: c.name })),
    proposals,
    items: list.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      career: p.career,
      careerName: p.career ? (careerById(p.career)?.name ?? p.career) : null,
      goal: p.goal,
      done: p.done,
      status: p.status,
      fromSnpp: !!p.proposalId,
      people: people.find((x) => x.id === p.id)?.n ?? 0,
      mine: mine.find((x) => x.id === p.id)?.n ?? 0,
      canContribute:
        p.status === 'aberto' &&
        !today &&
        !inTown &&
        (p.career ? ready.includes(p.career) : ready.length > 0),
      closedAt: p.closedAt?.toISOString() ?? null,
    })),
  };
}
