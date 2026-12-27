import {
  auditLog,
  profiles,
  snppBallots,
  snppCycles,
  snppParticipation,
  snppProposals,
  technologies,
  unlockedTechnologies,
  researchProjects,
  users,
  type Db,
} from '@nd/db';
import { SNPP_CHOICES, snppReserved, type SnppChoice } from '@nd/shared';
import { and, asc, desc, eq, gt, inArray, isNotNull, ne, or, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import { ministryBalance, startResearch, unlockedIds } from './research.js';
import type { Tx } from './ledger.js';
import { getNumber } from './settings.js';

/**
 * SNPP, Sistema Nacional de Participação Popular (Fase 4d, doc 23).
 * - Ciclo em duas etapas: 1) aprovar ou rejeitar (maioria simples dos votos válidos, sim + não);
 *   2) ordenar os aprovados (contagem de Borda). A fila de execução segue essa ordem.
 * - Voto secreto: `snpp_participation` guarda quem votou, `snpp_ballots` guarda o voto sem
 *   `user_id` e sem horário. Um cidadão, um voto; nada de peso por riqueza ou PMC.
 * - O voto nunca gera Đ, XP nem PMC. Quem não vota não sofre nada.
 * - Matérias reservadas ao Alto Comando (defesa, estratégia, nomeações, sucessão) não entram.
 * - Os totais só aparecem depois que a etapa fecha.
 */

type Conn = Db | Tx;
const DAY = 86_400_000;
const MIN_ANALYSIS = 10;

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
    entity: 'snpp',
    entityId: id,
    oldData: oldData ?? null,
    newData,
  });

async function loadCycle(tx: Conn, id: string, lock?: 'update' | 'share') {
  const q = tx.select().from(snppCycles).where(eq(snppCycles.id, id));
  const [c] = await (lock ? q.for(lock) : q);
  if (!c) throw new DomainError('CYCLE_NOT_FOUND', 'Ciclo de votação não encontrado', 404);
  return c;
}

// ───────────── Administração do ciclo ─────────────

export async function createCycle(
  db: Db,
  actorId: string,
  input: { title: string; stage1Days?: number; stage2Days?: number },
) {
  const stage1Days = input.stage1Days ?? (await getNumber(db, 'snpp.stage1_days'));
  const stage2Days = input.stage2Days ?? (await getNumber(db, 'snpp.stage2_days'));
  return db.transaction(async (tx) => {
    const [c] = await tx
      .insert(snppCycles)
      .values({ title: input.title, status: 'rascunho', stage1Days, stage2Days, createdBy: actorId })
      .returning();
    await audit(tx, actorId, 'snpp.cycle_created', c!.id, null, {
      title: input.title,
      stage1Days,
      stage2Days,
    });
    return { id: c!.id };
  });
}

export interface ProposalInput {
  title: string;
  summary?: string;
  category: string;
  technologyId?: string | null;
  estCostCents?: number;
  techAnalysis?: string;
  legalAnalysis?: string;
  budgetAnalysis?: string;
}

export async function addProposal(db: Db, actorId: string, cycleId: string, input: ProposalInput) {
  if (snppReserved(input.category))
    throw new DomainError(
      'RESERVED_MATTER',
      'Defesa, direção estratégica, nomeações e sucessão são matérias do Alto Comando e não vão a voto',
      422,
    );
  const max = await getNumber(db, 'snpp.max_proposals');
  return db.transaction(async (tx) => {
    const cycle = await loadCycle(tx, cycleId, 'update');
    if (cycle.status !== 'rascunho')
      throw new DomainError('CYCLE_LOCKED', 'Só é possível mudar propostas de um ciclo em rascunho', 409);
    const existing = await tx.select().from(snppProposals).where(eq(snppProposals.cycleId, cycleId));
    if (existing.length >= max)
      throw new DomainError('CYCLE_FULL', `Um ciclo aceita no máximo ${max} propostas`, 422);
    if (input.technologyId) {
      const [t] = await tx.select().from(technologies).where(eq(technologies.id, input.technologyId));
      if (!t) throw new DomainError('TECH_NOT_FOUND', 'Tecnologia não encontrada', 404);
      if (t.regime !== 'civil')
        throw new DomainError(
          'RESERVED_MATTER',
          'Só pesquisas civis vão a voto; as demais são decididas pelo órgão competente ou pelo Alto Comando',
          422,
        );
      const [done] = await tx
        .select({ id: unlockedTechnologies.technologyId })
        .from(unlockedTechnologies)
        .where(eq(unlockedTechnologies.technologyId, t.id));
      if (done) throw new DomainError('TECH_DONE', 'Esta tecnologia já foi desbloqueada', 409);
      const [open] = await tx
        .select({ id: researchProjects.id })
        .from(researchProjects)
        .where(
          and(eq(researchProjects.technologyId, t.id), inArray(researchProjects.status, ['fila', 'ativo'])),
        );
      if (open) throw new DomainError('PROJECT_OPEN', 'Esta pesquisa já está em andamento', 409);
      if (existing.some((p) => p.technologyId === t.id))
        throw new DomainError('DUPLICATE', 'Esta tecnologia já está neste ciclo', 409);
    }
    const [p] = await tx
      .insert(snppProposals)
      .values({
        cycleId,
        title: input.title,
        summary: input.summary ?? '',
        category: input.category,
        technologyId: input.technologyId ?? null,
        estCostCents: input.estCostCents ?? 0,
        techAnalysis: input.techAnalysis ?? '',
        legalAnalysis: input.legalAnalysis ?? '',
        budgetAnalysis: input.budgetAnalysis ?? '',
      })
      .returning();
    await audit(tx, actorId, 'snpp.proposal_added', p!.id, null, {
      cycleId,
      title: input.title,
      category: input.category,
      technologyId: input.technologyId ?? null,
    });
    return { id: p!.id };
  });
}

export async function setAnalysis(
  db: Db,
  actorId: string,
  proposalId: string,
  patch: { techAnalysis?: string; legalAnalysis?: string; budgetAnalysis?: string },
) {
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(snppProposals).where(eq(snppProposals.id, proposalId)).for('update');
    if (!p) throw new DomainError('PROPOSAL_NOT_FOUND', 'Proposta não encontrada', 404);
    const cycle = await loadCycle(tx, p.cycleId, 'share');
    if (cycle.status !== 'rascunho')
      throw new DomainError('CYCLE_LOCKED', 'A análise só muda enquanto o ciclo está em rascunho', 409);
    await tx.update(snppProposals).set(patch).where(eq(snppProposals.id, proposalId));
    await audit(
      tx,
      actorId,
      'snpp.analysis_set',
      proposalId,
      {
        techAnalysis: p.techAnalysis,
        legalAnalysis: p.legalAnalysis,
        budgetAnalysis: p.budgetAnalysis,
      },
      patch,
    );
    return { ok: true };
  });
}

export async function removeProposal(db: Db, actorId: string, proposalId: string) {
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(snppProposals).where(eq(snppProposals.id, proposalId)).for('update');
    if (!p) throw new DomainError('PROPOSAL_NOT_FOUND', 'Proposta não encontrada', 404);
    const cycle = await loadCycle(tx, p.cycleId, 'share');
    if (cycle.status !== 'rascunho')
      throw new DomainError('CYCLE_LOCKED', 'Só é possível remover propostas de um ciclo em rascunho', 409);
    await tx.delete(snppProposals).where(eq(snppProposals.id, proposalId));
    await audit(tx, actorId, 'snpp.proposal_removed', proposalId, { title: p.title }, null);
    return { ok: true };
  });
}

/** Abre a etapa 1. Exige análise técnica, jurídica e orçamentária em todas as propostas. */
export async function openCycle(db: Db, actorId: string, cycleId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const cycle = await loadCycle(tx, cycleId, 'update');
    if (cycle.status !== 'rascunho') throw new DomainError('CYCLE_LOCKED', 'Este ciclo já foi aberto', 409);
    const props = await tx.select().from(snppProposals).where(eq(snppProposals.cycleId, cycleId));
    if (props.length === 0)
      throw new DomainError('CYCLE_EMPTY', 'Adicione ao menos uma proposta antes de abrir a votação', 422);
    const bad = props.find(
      (p) =>
        p.techAnalysis.trim().length < MIN_ANALYSIS ||
        p.legalAnalysis.trim().length < MIN_ANALYSIS ||
        p.budgetAnalysis.trim().length < MIN_ANALYSIS,
    );
    if (bad)
      throw new DomainError(
        'ANALYSIS_MISSING',
        `A proposta "${bad.title}" precisa das análises técnica, jurídica e orçamentária antes da votação`,
        422,
      );
    const ends = new Date(now.getTime() + cycle.stage1Days * DAY);
    await tx
      .update(snppCycles)
      .set({ status: 'etapa1', stage1EndsAt: ends })
      .where(eq(snppCycles.id, cycleId));
    await tx.update(snppProposals).set({ status: 'votacao' }).where(eq(snppProposals.cycleId, cycleId));
    await audit(tx, actorId, 'snpp.cycle_opened', cycleId, { status: 'rascunho' }, { stage1EndsAt: ends });
    return { id: cycleId, stage1EndsAt: ends };
  });
}

/**
 * Leva pesquisas a voto num passo só: cria o ciclo, escreve as três análises com os dados do próprio jogo e
 * abre a etapa 1. Ou abre tudo, ou não muda nada. Só entra pesquisa civil que já pode começar.
 */
export async function openResearchVote(
  db: Db,
  actorId: string,
  input: { techIds: string[]; title?: string },
  now = new Date(),
) {
  const ids = [...new Set(input.techIds)];
  if (ids.length < 2)
    throw new DomainError('CYCLE_EMPTY', 'Escolha ao menos duas pesquisas para os cidadãos compararem', 422);
  return db.transaction(async (tx) => {
    // Dois administradores ao mesmo tempo não abrem duas votações de pesquisa.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('snpp-research-vote'))`);
    const [running] = await tx
      .select({ id: snppCycles.id })
      .from(snppCycles)
      .innerJoin(snppProposals, eq(snppProposals.cycleId, snppCycles.id))
      .where(and(inArray(snppCycles.status, ['etapa1', 'etapa2']), isNotNull(snppProposals.technologyId)))
      .limit(1);
    if (running)
      throw new DomainError(
        'VOTE_RUNNING',
        'Já há uma votação de pesquisas aberta. Espere ela terminar.',
        409,
      );
    const rows = await tx.select().from(technologies).where(inArray(technologies.id, ids));
    const done = await unlockedIds(tx);
    const names = new Map(
      (await tx.select({ id: technologies.id, name: technologies.name }).from(technologies)).map((t) => [
        t.id,
        t.name,
      ]),
    );
    const balance = await ministryBalance(tx);
    // Transação dentro de transação vira ponto de retorno: um erro aqui desfaz o ciclo inteiro.
    const inner = tx as unknown as Db;
    const { id } = await createCycle(inner, actorId, {
      title: input.title?.trim() || 'Qual pesquisa o país faz agora?',
    });
    for (const techId of ids) {
      const t = rows.find((r) => r.id === techId);
      if (!t) throw new DomainError('TECH_NOT_FOUND', 'Tecnologia não encontrada', 404);
      if (!t.active || t.prereqs.some((x) => !done.has(x)))
        throw new DomainError('PREREQ_MISSING', `${t.name} ainda não pode começar`, 422);
      await addProposal(inner, actorId, id, {
        title: t.name,
        summary: t.description,
        category: 'pesquisa',
        technologyId: t.id,
        estCostCents: t.costCents,
        techAnalysis: `Precisa de ${t.ppGoal} pontos de pesquisa. ${
          t.prereqs.length
            ? `O país já domina o que ela exige: ${t.prereqs.map((x) => names.get(x) ?? x).join(', ')}.`
            : 'Não exige nenhuma pesquisa antes.'
        }`,
        legalAnalysis: 'Pesquisa civil: pode ser decidida pelo voto dos cidadãos.',
        budgetAnalysis:
          balance >= t.costCents
            ? 'O Ministério de Ciência e Tecnologia tem saldo para ela hoje.'
            : 'O Ministério de Ciência e Tecnologia ainda precisa receber verba para ela.',
      });
    }
    return openCycle(inner, actorId, id, now);
  });
}

export async function cancelCycle(db: Db, actorId: string, cycleId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const cycle = await loadCycle(tx, cycleId, 'update');
    if (cycle.status === 'encerrado' || cycle.status === 'cancelado')
      throw new DomainError('CYCLE_LOCKED', 'Este ciclo já foi encerrado', 409);
    await tx.update(snppCycles).set({ status: 'cancelado', closedAt: now }).where(eq(snppCycles.id, cycleId));
    await audit(
      tx,
      actorId,
      'snpp.cycle_cancelled',
      cycleId,
      { status: cycle.status },
      { status: 'cancelado' },
    );
    return { ok: true };
  });
}

// ───────────── Votação ─────────────

async function register(tx: Tx, cycleId: string, stage: number, userId: string) {
  const r = await tx
    .insert(snppParticipation)
    .values({ cycleId, stage, userId })
    .onConflictDoNothing()
    .returning({ id: snppParticipation.id });
  if (r.length === 0) throw new DomainError('ALREADY_VOTED', 'Você já votou nesta etapa', 409);
}

/** Etapa 1: um voto (sim, não ou branco) por proposta. Proposta sem escolha conta como branco. */
export async function voteStage1(
  db: Db,
  userId: string,
  cycleId: string,
  choices: Record<string, SnppChoice>,
  now = new Date(),
) {
  return db.transaction(async (tx) => {
    const cycle = await loadCycle(tx, cycleId, 'share');
    if (cycle.status !== 'etapa1' || !cycle.stage1EndsAt || now >= cycle.stage1EndsAt)
      throw new DomainError('VOTE_CLOSED', 'A votação desta etapa não está aberta', 409);
    const props = await tx.select().from(snppProposals).where(eq(snppProposals.cycleId, cycleId));
    const ids = new Set(props.map((p) => p.id));
    for (const [pid, c] of Object.entries(choices)) {
      if (!ids.has(pid)) throw new DomainError('BAD_BALLOT', 'Proposta que não pertence a este ciclo', 422);
      if (!SNPP_CHOICES.includes(c)) throw new DomainError('BAD_BALLOT', 'Voto inválido', 422);
    }
    await register(tx, cycleId, 1, userId);
    await tx.insert(snppBallots).values(
      props.map((p) => ({
        cycleId,
        stage: 1,
        proposalId: p.id,
        choice: choices[p.id] ?? ('branco' as const),
      })),
    );
    return { ok: true };
  });
}

/** Etapa 2: a ordem de prioridade de TODAS as propostas aprovadas (a primeira é a mais importante). */
export async function voteStage2(db: Db, userId: string, cycleId: string, order: string[], now = new Date()) {
  return db.transaction(async (tx) => {
    const cycle = await loadCycle(tx, cycleId, 'share');
    if (cycle.status !== 'etapa2' || !cycle.stage2EndsAt || now >= cycle.stage2EndsAt)
      throw new DomainError('VOTE_CLOSED', 'A votação desta etapa não está aberta', 409);
    const approved = await tx
      .select({ id: snppProposals.id })
      .from(snppProposals)
      .where(and(eq(snppProposals.cycleId, cycleId), eq(snppProposals.status, 'aprovado')));
    const want = new Set(approved.map((a) => a.id));
    if (order.length !== want.size || new Set(order).size !== order.length || order.some((o) => !want.has(o)))
      throw new DomainError('BAD_BALLOT', 'Ordene todas as propostas aprovadas, sem repetir nenhuma', 422);
    await register(tx, cycleId, 2, userId);
    await tx
      .insert(snppBallots)
      .values(order.map((pid, i) => ({ cycleId, stage: 2, proposalId: pid, rank: i + 1 })));
    return { ok: true };
  });
}

// ───────────── Apuração ─────────────

async function closeStage1(tx: Tx, cycle: typeof snppCycles.$inferSelect, now: Date) {
  const rows = await tx
    .select({
      proposalId: snppBallots.proposalId,
      choice: snppBallots.choice,
      n: sql<number>`count(*)::int`,
    })
    .from(snppBallots)
    .where(and(eq(snppBallots.cycleId, cycle.id), eq(snppBallots.stage, 1)))
    .groupBy(snppBallots.proposalId, snppBallots.choice);
  const props = await tx.select().from(snppProposals).where(eq(snppProposals.cycleId, cycle.id));
  const approved: string[] = [];
  for (const p of props) {
    const n = (c: string) => rows.find((r) => r.proposalId === p.id && r.choice === c)?.n ?? 0;
    const yes = n('sim');
    const no = n('nao');
    // Maioria simples dos votos válidos (sim + não). Branco não conta. Empate rejeita.
    const ok = yes > no;
    if (ok) approved.push(p.id);
    await tx
      .update(snppProposals)
      .set({ votesYes: yes, votesNo: no, votesBlank: n('branco'), status: ok ? 'aprovado' : 'rejeitado' })
      .where(eq(snppProposals.id, p.id));
  }
  if (approved.length >= 2) {
    const ends = new Date(now.getTime() + cycle.stage2Days * DAY);
    await tx
      .update(snppCycles)
      .set({ status: 'etapa2', stage2EndsAt: ends })
      .where(eq(snppCycles.id, cycle.id));
    await audit(tx, null, 'snpp.stage1_closed', cycle.id, null, {
      approved: approved.length,
      stage2EndsAt: ends,
    });
    return;
  }
  // Com 0 ou 1 aprovada não há o que ordenar.
  if (approved.length === 1)
    await tx
      .update(snppProposals)
      .set({ priorityRank: 1, priorityPoints: 0 })
      .where(eq(snppProposals.id, approved[0]!));
  await tx.update(snppCycles).set({ status: 'encerrado', closedAt: now }).where(eq(snppCycles.id, cycle.id));
  await audit(tx, null, 'snpp.cycle_closed', cycle.id, null, { approved: approved.length });
}

async function closeStage2(tx: Tx, cycle: typeof snppCycles.$inferSelect, now: Date) {
  const approved = await tx
    .select()
    .from(snppProposals)
    .where(and(eq(snppProposals.cycleId, cycle.id), eq(snppProposals.status, 'aprovado')));
  const n = approved.length;
  const pts = await tx
    .select({
      proposalId: snppBallots.proposalId,
      points: sql<number>`coalesce(sum(${n}::int - ${snppBallots.rank} + 1), 0)::int`,
    })
    .from(snppBallots)
    .where(and(eq(snppBallots.cycleId, cycle.id), eq(snppBallots.stage, 2)))
    .groupBy(snppBallots.proposalId);
  const scored = approved.map((p) => ({
    p,
    points: pts.find((x) => x.proposalId === p.id)?.points ?? 0,
  }));
  // Pontos de Borda; desempate pela aprovação na etapa 1 e depois pelo id (estável).
  scored.sort(
    (a, b) =>
      b.points - a.points || (b.p.votesYes ?? 0) - (a.p.votesYes ?? 0) || a.p.id.localeCompare(b.p.id),
  );
  for (const [i, s] of scored.entries())
    await tx
      .update(snppProposals)
      .set({ priorityPoints: s.points, priorityRank: i + 1 })
      .where(eq(snppProposals.id, s.p.id));
  await tx.update(snppCycles).set({ status: 'encerrado', closedAt: now }).where(eq(snppCycles.id, cycle.id));
  await audit(tx, null, 'snpp.cycle_closed', cycle.id, null, {
    ranking: scored.map((s) => ({ id: s.p.id, points: s.points })),
  });
}

/** Fecha as etapas vencidas. Idempotente: roda no job `snpp.close` e pode ser repetido. */
export async function closeDueCycles(db: Db, now = new Date()): Promise<number> {
  const due = await db
    .select({ id: snppCycles.id })
    .from(snppCycles)
    .where(inArray(snppCycles.status, ['etapa1', 'etapa2']));
  let closed = 0;
  for (const { id } of due)
    closed += await db.transaction(async (tx) => {
      const c = await loadCycle(tx, id, 'update');
      if (c.status === 'etapa1' && c.stage1EndsAt && now >= c.stage1EndsAt) {
        await closeStage1(tx, c, now);
        return 1;
      }
      if (c.status === 'etapa2' && c.stage2EndsAt && now >= c.stage2EndsAt) {
        await closeStage2(tx, c, now);
        return 1;
      }
      return 0;
    });
  return closed;
}

/** Admin: encerra a etapa em andamento agora, sem esperar o prazo. Vai para a auditoria. */
export async function closeStageNow(db: Db, actorId: string, cycleId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const c = await loadCycle(tx, cycleId, 'update');
    if (c.status === 'etapa1') await closeStage1(tx, c, now);
    else if (c.status === 'etapa2') await closeStage2(tx, c, now);
    else throw new DomainError('CYCLE_LOCKED', 'Este ciclo não tem etapa em andamento', 409);
    await audit(tx, actorId, 'snpp.stage_forced', cycleId, { status: c.status }, null);
    const [fresh] = await tx.select().from(snppCycles).where(eq(snppCycles.id, cycleId));
    return { status: fresh!.status };
  });
}

// ───────────── Execução ─────────────

/**
 * Inicia, na ordem de prioridade, as pesquisas das propostas aprovadas do ciclo.
 * Para no primeiro projeto que o orçamento do Ministério de C&T não cobre; o resto fica para depois.
 */
export async function executeQueue(db: Db, actorId: string, cycleId: string, now = new Date()) {
  const cycle = await loadCycle(db, cycleId);
  if (cycle.status !== 'encerrado')
    throw new DomainError('CYCLE_OPEN', 'A fila só executa depois que o ciclo é encerrado', 409);
  const queue = await db
    .select()
    .from(snppProposals)
    .where(and(eq(snppProposals.cycleId, cycleId), eq(snppProposals.status, 'aprovado')))
    .orderBy(asc(snppProposals.priorityRank));
  const started: string[] = [];
  let stoppedBy: string | null = null;
  for (const p of queue) {
    if (!p.technologyId) continue; // propostas sem pesquisa são executadas pelo órgão responsável
    try {
      await startResearch(db, actorId, p.technologyId, now);
    } catch (e) {
      stoppedBy = (e as { code?: string }).code ?? 'ERRO';
      break;
    }
    await db.update(snppProposals).set({ status: 'executado' }).where(eq(snppProposals.id, p.id));
    await audit(db, actorId, 'snpp.proposal_executed', p.id, { status: 'aprovado' }, { status: 'executado' });
    started.push(p.id);
  }
  return { started: started.length, stoppedBy };
}

// ───────────── Leitura ─────────────

/** Votações que aceitam voto agora, com a participação (nunca o sentido dos votos). */
export async function openVotes(db: Conn, now = new Date()) {
  const cycles = await db
    .select()
    .from(snppCycles)
    .where(
      or(
        and(eq(snppCycles.status, 'etapa1'), gt(snppCycles.stage1EndsAt, now)),
        and(eq(snppCycles.status, 'etapa2'), gt(snppCycles.stage2EndsAt, now)),
      ),
    )
    .orderBy(asc(snppCycles.createdAt));
  if (!cycles.length) return [];
  const ids = cycles.map((c) => c.id);
  const voters = await db
    .select({
      cycleId: snppParticipation.cycleId,
      stage: snppParticipation.stage,
      userId: snppParticipation.userId,
    })
    .from(snppParticipation)
    .where(inArray(snppParticipation.cycleId, ids));
  const props = await db
    .select({
      cycleId: snppProposals.cycleId,
      status: snppProposals.status,
      technologyId: snppProposals.technologyId,
    })
    .from(snppProposals)
    .where(inArray(snppProposals.cycleId, ids));
  return cycles.map((c) => {
    const stage = c.status === 'etapa1' ? 1 : 2;
    // Na etapa 2 só as aprovadas seguem na cédula.
    const ballot = props.filter((p) => p.cycleId === c.id && (stage === 1 || p.status === 'aprovado'));
    return {
      id: c.id,
      title: c.title,
      stage,
      endsAt: (stage === 1 ? c.stage1EndsAt : c.stage2EndsAt)!,
      days: stage === 1 ? c.stage1Days : c.stage2Days,
      options: ballot.length,
      research: ballot.some((p) => p.technologyId),
      voters: new Set(voters.filter((v) => v.cycleId === c.id && v.stage === stage).map((v) => v.userId)),
    };
  });
}

/** Cidadãos com cadastro completo: a base da participação. */
const citizensCount = async (db: Conn) =>
  (
    await db
      .select({ n: sql<number>`count(*)::int` })
      .from(profiles)
      .innerJoin(users, and(eq(users.id, profiles.userId), eq(users.status, 'active')))
  )[0]?.n ?? 0;

export async function snppOverview(db: Db, userId: string, isAdmin: boolean) {
  const cycles = await db
    .select()
    .from(snppCycles)
    .where(isAdmin ? undefined : ne(snppCycles.status, 'rascunho'))
    .orderBy(desc(snppCycles.createdAt))
    .limit(20);
  const citizens = await citizensCount(db);
  if (cycles.length === 0) return { citizens, cycles: [] };
  const ids = cycles.map((c) => c.id);
  const props = await db
    .select({ p: snppProposals, techName: technologies.name, effects: technologies.effects })
    .from(snppProposals)
    .leftJoin(technologies, eq(technologies.id, snppProposals.technologyId))
    .where(inArray(snppProposals.cycleId, ids))
    .orderBy(asc(snppProposals.createdAt), asc(snppProposals.id));
  const mine = await db
    .select({ cycleId: snppParticipation.cycleId, stage: snppParticipation.stage })
    .from(snppParticipation)
    .where(and(eq(snppParticipation.userId, userId), inArray(snppParticipation.cycleId, ids)));
  const turnout = await db
    .select({
      cycleId: snppParticipation.cycleId,
      stage: snppParticipation.stage,
      n: sql<number>`count(*)::int`,
    })
    .from(snppParticipation)
    .where(inArray(snppParticipation.cycleId, ids))
    .groupBy(snppParticipation.cycleId, snppParticipation.stage);
  return {
    citizens,
    cycles: cycles.map((c) => {
      const cp = props.filter((x) => x.p.cycleId === c.id);
      const stage1Done = c.status !== 'rascunho' && c.status !== 'etapa1';
      const stage2Done = c.status === 'encerrado';
      const ranked = cp
        .filter((x) => x.p.priorityRank != null)
        .sort((a, b) => a.p.priorityRank! - b.p.priorityRank!);
      const totalPoints = ranked.reduce((s, x) => s + (x.p.priorityPoints ?? 0), 0);
      return {
        id: c.id,
        title: c.title,
        status: c.status,
        stage1EndsAt: c.stage1EndsAt,
        stage2EndsAt: c.stage2EndsAt,
        closedAt: c.closedAt,
        votedStage1: mine.some((m) => m.cycleId === c.id && m.stage === 1),
        votedStage2: mine.some((m) => m.cycleId === c.id && m.stage === 2),
        turnout1: turnout.find((t) => t.cycleId === c.id && t.stage === 1)?.n ?? 0,
        turnout2: turnout.find((t) => t.cycleId === c.id && t.stage === 2)?.n ?? 0,
        proposals: cp.map(({ p, techName, effects }) => {
          const valid = (p.votesYes ?? 0) + (p.votesNo ?? 0);
          return {
            id: p.id,
            title: p.title,
            summary: p.summary,
            category: p.category,
            technologyId: p.technologyId,
            technologyName: techName,
            effects: effects ?? [],
            estCostCents: p.estCostCents,
            techAnalysis: p.techAnalysis,
            legalAnalysis: p.legalAnalysis,
            budgetAnalysis: p.budgetAnalysis,
            status: p.status,
            // Totais só depois que a etapa fecha (evita efeito manada).
            result: stage1Done
              ? {
                  yes: p.votesYes ?? 0,
                  no: p.votesNo ?? 0,
                  blank: p.votesBlank ?? 0,
                  yesPct: valid ? Math.round(((p.votesYes ?? 0) / valid) * 1000) / 10 : 0,
                }
              : null,
            priority:
              stage2Done && p.priorityRank != null
                ? {
                    rank: p.priorityRank,
                    points: p.priorityPoints ?? 0,
                    sharePct: totalPoints
                      ? Math.round(((p.priorityPoints ?? 0) / totalPoints) * 1000) / 10
                      : 0,
                  }
                : null,
          };
        }),
        queue: stage2Done
          ? ranked.map((x) => ({ id: x.p.id, title: x.p.title, rank: x.p.priorityRank, status: x.p.status }))
          : [],
      };
    }),
  };
}
