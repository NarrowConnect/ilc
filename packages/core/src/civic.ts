import { auditLog, civicAppeals, civicCases, civicEvents, infractionTypes, users, type Db } from '@nd/db';
import { ilcClass, type AppealKind, type AppealOutcome, type CivicSystem } from '@nd/shared';
import { and, asc, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { getNumber, getSettings } from './settings.js';

/**
 * Justiça cívica (Fase 4b, doc 24): SARC (advertências e responsabilidade) e SRR (recursos e reabilitação).
 * - Só se pune conduta tipificada no catálogo, comprovada (`evidence`) e depois de oferecer defesa.
 * - Nunca há sanção só automática: abrir e decidir são atos de um admin. O sistema só confere as regras
 *   (três advertências equivalentes antes da penalidade, prazos, julgador diferente) e aplica os números.
 * - ILC = base (100) + soma de `civic_events` (só inserção), de 0 a 100. Recurso aberto suspende o efeito
 *   do caso (os pontos dele deixam de contar até a decisão). Recorrer não penaliza.
 * - ILC, ICF e PMC são independentes: nada aqui mexe em Đ, XP, PMC, carreira ou direitos básicos.
 */

type Conn = Db | Tx;
const DAY = 86_400_000;
const MIN_TEXT = 10;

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
    entity: 'civic',
    entityId: id,
    oldData: oldData ?? null,
    newData,
  });

const text = (v: string | undefined, min: number, msg: string) => {
  const t = (v ?? '').trim();
  if (t.length < min) throw new DomainError('TEXT_REQUIRED', msg, 422);
  return t;
};

async function cfg(db: Conn) {
  const s = await getSettings(db, [
    'civic.base_score',
    'civic.points_by_category',
    'civic.warning_valid_days',
    'civic.warnings_before_penalty',
    'civic.defense_days',
    'civic.appeal_days_warning',
    'civic.appeal_days_penalty',
    'civic.pnr_days',
  ]);
  return {
    base: s['civic.base_score'] as number,
    points: s['civic.points_by_category'] as number[],
    validDays: s['civic.warning_valid_days'] as number[],
    warningsBefore: s['civic.warnings_before_penalty'] as number,
    defenseDays: s['civic.defense_days'] as number,
    appealWarning: s['civic.appeal_days_warning'] as number,
    appealPenalty: s['civic.appeal_days_penalty'] as number,
    pnr: s['civic.pnr_days'] as number[],
  };
}

/** ILC do cidadão. Os pontos de casos com recurso aberto não contam (efeito suspensivo). */
export async function civicScore(db: Conn, userId: string, system: CivicSystem = 'sarc') {
  const c = await cfg(db);
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${civicEvents.points}), 0)::int` })
    .from(civicEvents)
    .where(
      and(
        eq(civicEvents.userId, userId),
        sql`${civicEvents.caseId} in (select id from civic_cases where system = ${system})`,
        sql`${civicEvents.caseId} not in (select case_id from civic_appeals where status = 'aberto')`,
      ),
    );
  const [susp] = await db
    .select({ total: sql<number>`coalesce(sum(${civicEvents.points}), 0)::int` })
    .from(civicEvents)
    .where(
      and(
        eq(civicEvents.userId, userId),
        sql`${civicEvents.caseId} in (select id from civic_cases where system = ${system})`,
        sql`${civicEvents.caseId} in (select case_id from civic_appeals where status = 'aberto')`,
      ),
    );
  const score = Math.max(0, Math.min(c.base, c.base + (row?.total ?? 0)));
  return { score, class: ilcClass(score), suspendedPoints: -(susp?.total ?? 0) };
}

/** Advertências válidas da mesma infração: decididas, dentro da validade, sem recurso aberto, não revertidas. */
async function validWarnings(tx: Conn, userId: string, typeId: string, now: Date) {
  return tx
    .select()
    .from(civicCases)
    .where(
      and(
        eq(civicCases.userId, userId),
        eq(civicCases.typeId, typeId),
        eq(civicCases.status, 'decidido'),
        eq(civicCases.outcome, 'advertencia'),
        gt(civicCases.expiresAt, now),
        sql`${civicCases.id} not in (select case_id from civic_appeals where status = 'aberto')`,
      ),
    );
}

// ───────────── Catálogo ─────────────

export async function listInfractionTypes(db: Db) {
  return db.select().from(infractionTypes).orderBy(asc(infractionTypes.category), asc(infractionTypes.id));
}

export async function saveInfractionType(
  db: Db,
  actorId: string,
  input: {
    id: string;
    name: string;
    description?: string;
    category: number;
    system?: CivicSystem;
    active?: boolean;
  },
) {
  return db.transaction(async (tx) => {
    const [old] = await tx.select().from(infractionTypes).where(eq(infractionTypes.id, input.id));
    const vals = {
      name: input.name,
      description: input.description ?? old?.description ?? '',
      category: input.category,
      system: input.system ?? old?.system ?? 'sarc',
      active: input.active ?? old?.active ?? true,
    };
    if (old) await tx.update(infractionTypes).set(vals).where(eq(infractionTypes.id, input.id));
    else await tx.insert(infractionTypes).values({ id: input.id, ...vals });
    await audit(tx, actorId, old ? 'civic.type_updated' : 'civic.type_created', input.id, old ?? null, vals);
    return { id: input.id };
  });
}

// ───────────── SARC ─────────────

/** Abre um caso e notifica o cidadão. Exige conduta tipificada e prova. */
export async function openCase(
  db: Db,
  actorId: string,
  input: { userEmail: string; typeId: string; evidence: string },
  now = new Date(),
) {
  const evidence = text(input.evidence, 20, 'Descreva a prova da infração (mínimo de 20 caracteres)');
  const c = await cfg(db);
  return db.transaction(async (tx) => {
    const [accused] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, input.userEmail.trim().toLowerCase()));
    if (!accused) throw new DomainError('USER_NOT_FOUND', 'Cidadão não encontrado', 404);
    if (accused.id === actorId)
      throw new DomainError('SELF_CASE', 'Você não pode abrir um caso contra si mesmo', 422);
    const [type] = await tx.select().from(infractionTypes).where(eq(infractionTypes.id, input.typeId));
    if (!type || !type.active)
      throw new DomainError('TYPE_NOT_FOUND', 'Infração não tipificada: só se pune conduta do catálogo', 422);
    const [row] = await tx
      .insert(civicCases)
      .values({
        userId: accused.id,
        typeId: type.id,
        category: type.category,
        system: type.system,
        status: 'aberto',
        evidence,
        openedBy: actorId,
        openedAt: now,
        defenseDeadline: new Date(now.getTime() + c.defenseDays * DAY),
      })
      .returning();
    await audit(tx, actorId, 'civic.case_opened', row!.id, null, { userId: accused.id, typeId: type.id });
    return { id: row!.id, defenseDeadline: row!.defenseDeadline };
  });
}

/** O acusado apresenta a defesa dentro do prazo. */
export async function submitDefense(
  db: Db,
  userId: string,
  caseId: string,
  defense: string,
  now = new Date(),
) {
  const text_ = text(defense, MIN_TEXT, 'Escreva a sua defesa (mínimo de 10 caracteres)');
  return db.transaction(async (tx) => {
    const [k] = await tx.select().from(civicCases).where(eq(civicCases.id, caseId)).for('update');
    if (!k || k.userId !== userId) throw new DomainError('CASE_NOT_FOUND', 'Caso não encontrado', 404);
    if (k.status !== 'aberto' && k.status !== 'defendido')
      throw new DomainError('CASE_CLOSED', 'Este caso já foi decidido', 409);
    if (now > k.defenseDeadline)
      throw new DomainError('DEFENSE_CLOSED', 'O prazo para a defesa terminou', 409);
    await tx
      .update(civicCases)
      .set({ defense: text_, defendedAt: now, status: 'defendido' })
      .where(eq(civicCases.id, caseId));
    await audit(tx, userId, 'civic.defense_submitted', caseId, null, { at: now });
    return { ok: true };
  });
}

/**
 * Decisão fundamentada de um admin: arquivar, advertir ou penalizar.
 * A penalidade só é possível com as advertências equivalentes esgotadas (ou na categoria V).
 */
export async function decideCase(
  db: Db,
  actorId: string,
  caseId: string,
  input: { action: 'arquivar' | 'advertir' | 'penalizar'; decision: string },
  now = new Date(),
) {
  const decision = text(input.decision, MIN_TEXT, 'A decisão precisa ser fundamentada');
  const c = await cfg(db);
  return db.transaction(async (tx) => {
    const [k] = await tx.select().from(civicCases).where(eq(civicCases.id, caseId)).for('update');
    if (!k) throw new DomainError('CASE_NOT_FOUND', 'Caso não encontrado', 404);
    if (k.status !== 'aberto' && k.status !== 'defendido')
      throw new DomainError('CASE_CLOSED', 'Este caso já foi decidido', 409);
    // Sem sanção sem defesa: só decide depois da defesa ou do fim do prazo.
    if (k.status === 'aberto' && now <= k.defenseDeadline)
      throw new DomainError('DEFENSE_OPEN', 'O prazo de defesa ainda está aberto', 409);
    if (input.action === 'arquivar') {
      await tx
        .update(civicCases)
        .set({ status: 'arquivado', decision, decidedBy: actorId, decidedAt: now })
        .where(eq(civicCases.id, caseId));
      await audit(tx, actorId, 'civic.case_archived', caseId, { status: k.status }, { decision });
      return { status: 'arquivado' as const };
    }
    const prior = await validWarnings(tx, k.userId, k.typeId, now);
    if (input.action === 'advertir') {
      const days = c.validDays[k.category - 1] ?? 0;
      const number = Math.min(prior.length + 1, c.warningsBefore);
      await tx
        .update(civicCases)
        .set({
          status: 'decidido',
          outcome: 'advertencia',
          decision,
          decidedBy: actorId,
          decidedAt: now,
          warningNumber: number,
          expiresAt: new Date(now.getTime() + Math.max(days, 1) * DAY),
        })
        .where(eq(civicCases.id, caseId));
      await audit(tx, actorId, 'civic.warning_issued', caseId, null, { warningNumber: number });
      return { status: 'decidido' as const, outcome: 'advertencia' as const, warningNumber: number };
    }
    // penalizar
    const need = k.system === 'sift' ? await getNumber(tx, 'sift.warnings_before_penalty') : c.warningsBefore;
    if (k.category !== 5 && prior.length < need)
      throw new DomainError(
        'WARNINGS_FIRST',
        `Esta infração só admite penalidade depois de ${need} advertências válidas (há ${prior.length}). Aplique uma advertência.`,
        422,
      );
    const pts = c.points[k.category - 1] ?? 0;
    await tx
      .update(civicCases)
      .set({
        status: 'decidido',
        outcome: 'penalidade',
        decision,
        decidedBy: actorId,
        decidedAt: now,
        pointsApplied: pts,
      })
      .where(eq(civicCases.id, caseId));
    await tx.insert(civicEvents).values({
      userId: k.userId,
      caseId,
      kind: 'penalidade',
      points: -pts,
      note: `Penalidade categoria ${k.category}`,
      idempotencyKey: `civic:penalty:${caseId}:${now.getTime()}`,
    });
    await audit(tx, actorId, 'civic.penalty_applied', caseId, null, { points: pts });
    return { status: 'decidido' as const, outcome: 'penalidade' as const, points: pts };
  });
}

/** O DRC confirma que o cidadão regularizou a situação; o PNR passa a contar daí. */
export async function regularizeCase(
  db: Db,
  actorId: string,
  caseId: string,
  note: string,
  now = new Date(),
) {
  const n = text(note, MIN_TEXT, 'Descreva a regularização (mínimo de 10 caracteres)');
  return db.transaction(async (tx) => {
    const [k] = await tx.select().from(civicCases).where(eq(civicCases.id, caseId)).for('update');
    if (!k) throw new DomainError('CASE_NOT_FOUND', 'Caso não encontrado', 404);
    if (k.status !== 'decidido' || k.outcome !== 'penalidade')
      throw new DomainError(
        'NOT_PENALTY',
        'Só penalidades confirmadas entram no programa de reabilitação',
        409,
      );
    if (k.regularizedAt) throw new DomainError('ALREADY_REGULARIZED', 'Este caso já foi regularizado', 409);
    await tx
      .update(civicCases)
      .set({ regularizedAt: now, regularizationNote: n })
      .where(eq(civicCases.id, caseId));
    await audit(tx, actorId, 'civic.case_regularized', caseId, null, { note: n });
    return { ok: true };
  });
}

// ───────────── SRR ─────────────

/** O cidadão recorre. Recorrer não penaliza e suspende o efeito do caso até a decisão. */
export async function fileAppeal(
  db: Db,
  userId: string,
  caseId: string,
  input: { kind: AppealKind; text: string },
  now = new Date(),
) {
  const body = text(input.text, 20, 'Explique o recurso (mínimo de 20 caracteres)');
  const c = await cfg(db);
  return db.transaction(async (tx) => {
    const [k] = await tx.select().from(civicCases).where(eq(civicCases.id, caseId)).for('update');
    if (!k || k.userId !== userId) throw new DomainError('CASE_NOT_FOUND', 'Caso não encontrado', 404);
    if (k.status !== 'decidido' || !k.decidedAt)
      throw new DomainError('NOT_APPEALABLE', 'Só se recorre de uma advertência ou penalidade decidida', 409);
    const kind = input.kind;
    if (kind !== 'novas_provas') {
      const expected: AppealKind = k.outcome === 'penalidade' ? 'perda_pontos' : 'advertencia';
      if (kind !== expected)
        throw new DomainError('APPEAL_KIND', 'Tipo de recurso incompatível com a decisão', 422);
      const limit = k.outcome === 'penalidade' ? c.appealPenalty : c.appealWarning;
      if (now.getTime() > k.decidedAt.getTime() + limit * DAY)
        throw new DomainError(
          'APPEAL_DEADLINE',
          `O prazo de ${limit} dias para este recurso terminou. Se há provas novas, use a revisão extraordinária.`,
          409,
        );
    }
    const [open] = await tx
      .select({ id: civicAppeals.id })
      .from(civicAppeals)
      .where(and(eq(civicAppeals.caseId, caseId), eq(civicAppeals.status, 'aberto')));
    if (open) throw new DomainError('APPEAL_OPEN', 'Já existe um recurso em análise para este caso', 409);
    const [a] = await tx
      .insert(civicAppeals)
      .values({ caseId, userId, kind, text: body, status: 'aberto', createdAt: now })
      .returning();
    await audit(tx, userId, 'civic.appeal_filed', a!.id, null, { caseId, kind });
    return { id: a!.id };
  });
}

/** Julgamento no SRR: o julgador não pode ser quem abriu nem quem decidiu o caso. */
export async function decideAppeal(
  db: Db,
  actorId: string,
  appealId: string,
  input: { outcome: AppealOutcome; decision: string; partialPoints?: number },
  now = new Date(),
) {
  const decision = text(input.decision, MIN_TEXT, 'A decisão do recurso precisa ser fundamentada');
  return db.transaction(async (tx) => {
    const [a] = await tx.select().from(civicAppeals).where(eq(civicAppeals.id, appealId)).for('update');
    if (!a) throw new DomainError('APPEAL_NOT_FOUND', 'Recurso não encontrado', 404);
    if (a.status !== 'aberto') throw new DomainError('APPEAL_DONE', 'Este recurso já foi julgado', 409);
    const [k] = await tx.select().from(civicCases).where(eq(civicCases.id, a.caseId)).for('update');
    if (!k) throw new DomainError('CASE_NOT_FOUND', 'Caso não encontrado', 404);
    if (actorId === k.openedBy || actorId === k.decidedBy)
      throw new DomainError(
        'SAME_JUDGE',
        'Quem abriu ou decidiu o caso não pode julgar o recurso (independência do SRR)',
        403,
      );
    const c = await cfg(tx);
    const isPenalty = k.outcome === 'penalidade';
    let restitute = 0;
    let partial: number | null = null;
    const o = input.outcome;
    if (o === 'parcial') {
      if (!isPenalty)
        throw new DomainError(
          'PARTIAL_ONLY_PENALTY',
          'Deferimento parcial só vale para perda de pontos',
          422,
        );
      partial = input.partialPoints ?? 0;
      if (!Number.isInteger(partial) || partial < 1 || partial >= k.pointsApplied)
        throw new DomainError(
          'PARTIAL_POINTS',
          `Informe quantos pontos voltam (de 1 a ${k.pointsApplied - 1})`,
          422,
        );
      restitute = partial;
    } else if ((o === 'deferido' || o === 'reaberto') && isPenalty) restitute = k.pointsApplied;

    await tx
      .update(civicAppeals)
      .set({
        status: 'decidido',
        outcome: o,
        decision,
        partialPoints: partial,
        decidedBy: actorId,
        decidedAt: now,
      })
      .where(eq(civicAppeals.id, appealId));
    if (restitute > 0) {
      await tx.insert(civicEvents).values({
        userId: k.userId,
        caseId: k.id,
        kind: 'restituicao',
        points: restitute,
        note: `Recurso ${o}`,
        idempotencyKey: `civic:restitution:${appealId}`,
      });
    }
    if (o === 'deferido')
      await tx
        .update(civicCases)
        .set({ status: 'revertido', pointsApplied: 0 })
        .where(eq(civicCases.id, k.id));
    else if (o === 'parcial')
      await tx
        .update(civicCases)
        .set({ pointsApplied: k.pointsApplied - restitute })
        .where(eq(civicCases.id, k.id));
    else if (o === 'reaberto')
      // Falta de provas: o caso volta à fase de defesa, com novo prazo, sem efeito até nova decisão.
      await tx
        .update(civicCases)
        .set({
          status: 'aberto',
          outcome: null,
          decision: null,
          decidedBy: null,
          decidedAt: null,
          warningNumber: null,
          expiresAt: null,
          pointsApplied: 0,
          defenseDeadline: new Date(now.getTime() + c.defenseDays * DAY),
        })
        .where(eq(civicCases.id, k.id));
    await audit(
      tx,
      actorId,
      'civic.appeal_decided',
      appealId,
      { status: 'aberto' },
      { outcome: o, restitute },
    );
    return { outcome: o, restitutedPoints: restitute };
  });
}

/**
 * PNR (job diário): devolve os pontos de penalidades regularizadas depois do período limpo da
 * categoria, desde que não haja nova infração equivalente decidida depois da regularização.
 */
export async function civicRehabilitate(db: Db, now = new Date()): Promise<number> {
  const c = await cfg(db);
  const cands = await db
    .select()
    .from(civicCases)
    .where(
      and(
        eq(civicCases.status, 'decidido'),
        eq(civicCases.outcome, 'penalidade'),
        isNull(civicCases.rehabilitatedAt),
        sql`${civicCases.regularizedAt} is not null`,
        sql`${civicCases.id} not in (select case_id from civic_appeals where status = 'aberto')`,
      ),
    );
  let n = 0;
  for (const k of cands) {
    const days = c.pnr[k.category - 1] ?? 0;
    if (now.getTime() < k.regularizedAt!.getTime() + days * DAY) continue;
    n += await db.transaction(async (tx) => {
      const [fresh] = await tx.select().from(civicCases).where(eq(civicCases.id, k.id)).for('update');
      if (!fresh || fresh.rehabilitatedAt || fresh.pointsApplied <= 0) return 0;
      const [again] = await tx
        .select({ id: civicCases.id })
        .from(civicCases)
        .where(
          and(
            eq(civicCases.userId, k.userId),
            eq(civicCases.typeId, k.typeId),
            eq(civicCases.status, 'decidido'),
            gt(civicCases.decidedAt, k.regularizedAt!),
            sql`${civicCases.id} <> ${k.id}`,
          ),
        );
      if (again) return 0; // reincidência equivalente: sem reabilitação
      await tx.insert(civicEvents).values({
        userId: k.userId,
        caseId: k.id,
        kind: 'reabilitacao',
        points: fresh.pointsApplied,
        note: 'Programa Nacional de Reabilitação',
        idempotencyKey: `civic:pnr:${k.id}`,
      });
      await tx.update(civicCases).set({ rehabilitatedAt: now }).where(eq(civicCases.id, k.id));
      await audit(tx, null, 'civic.rehabilitated', k.id, null, { points: fresh.pointsApplied });
      return 1;
    });
  }
  return n;
}

// ───────────── Leitura ─────────────

const caseView = (k: typeof civicCases.$inferSelect, typeName: string) => ({
  id: k.id,
  type: typeName,
  category: k.category,
  system: k.system,
  status: k.status,
  evidence: k.evidence,
  openedAt: k.openedAt,
  defenseDeadline: k.defenseDeadline,
  defense: k.defense,
  outcome: k.outcome,
  decision: k.decision,
  decidedAt: k.decidedAt,
  warningNumber: k.warningNumber,
  expiresAt: k.expiresAt,
  pointsApplied: k.pointsApplied,
  regularizedAt: k.regularizedAt,
  rehabilitatedAt: k.rehabilitatedAt,
});

/** O registro cívico do próprio cidadão (privado: só ele e a administração veem). */
export async function myCivic(db: Db, userId: string, now = new Date()) {
  const score = await civicScore(db, userId);
  const icf = await civicScore(db, userId, 'sift');
  const c = await cfg(db);
  const rows = await db
    .select({ k: civicCases, typeName: infractionTypes.name })
    .from(civicCases)
    .innerJoin(infractionTypes, eq(infractionTypes.id, civicCases.typeId))
    .where(eq(civicCases.userId, userId))
    .orderBy(desc(civicCases.openedAt));
  const appeals = rows.length
    ? await db
        .select()
        .from(civicAppeals)
        .where(
          inArray(
            civicAppeals.caseId,
            rows.map((r) => r.k.id),
          ),
        )
        .orderBy(desc(civicAppeals.createdAt))
    : [];
  return {
    ...score,
    icf,
    pending: rows.filter((r) => r.k.status === 'aberto' && now <= r.k.defenseDeadline).length,
    appealDays: { advertencia: c.appealWarning, perda_pontos: c.appealPenalty },
    cases: rows.map(({ k, typeName }) => ({
      ...caseView(k, typeName),
      appeals: appeals
        .filter((a) => a.caseId === k.id)
        .map((a) => ({
          id: a.id,
          kind: a.kind,
          text: a.text,
          status: a.status,
          outcome: a.outcome,
          decision: a.decision,
          partialPoints: a.partialPoints,
          createdAt: a.createdAt,
          decidedAt: a.decidedAt,
        })),
    })),
  };
}

/** Visão da administração: casos e recursos pendentes (com o e-mail do cidadão). */
export async function civicAdminOverview(db: Db) {
  const cases = await db
    .select({ k: civicCases, typeName: infractionTypes.name, email: users.email })
    .from(civicCases)
    .innerJoin(infractionTypes, eq(infractionTypes.id, civicCases.typeId))
    .innerJoin(users, eq(users.id, civicCases.userId))
    .orderBy(desc(civicCases.openedAt))
    .limit(100);
  const appeals = await db
    .select({ a: civicAppeals, email: users.email, k: civicCases, typeName: infractionTypes.name })
    .from(civicAppeals)
    .innerJoin(civicCases, eq(civicCases.id, civicAppeals.caseId))
    .innerJoin(users, eq(users.id, civicAppeals.userId))
    .innerJoin(infractionTypes, eq(infractionTypes.id, civicCases.typeId))
    .where(eq(civicAppeals.status, 'aberto'))
    .orderBy(asc(civicAppeals.createdAt));
  return {
    cases: cases.map(({ k, typeName, email }) => ({
      ...caseView(k, typeName),
      email,
      openedBy: k.openedBy,
      decidedBy: k.decidedBy,
    })),
    appeals: appeals.map(({ a, email, k, typeName }) => ({
      id: a.id,
      caseId: a.caseId,
      email,
      kind: a.kind,
      text: a.text,
      createdAt: a.createdAt,
      case: caseView(k, typeName),
      openedBy: k.openedBy,
      decidedBy: k.decidedBy,
    })),
    types: await listInfractionTypes(db),
  };
}
