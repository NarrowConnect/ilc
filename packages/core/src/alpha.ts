import { alphaChecks, auditLog, settings, surveyAnswers, technologies, userDays, type Db } from '@nd/db';
import {
  ALPHA_CHECKLIST,
  ALPHA_GENERAL,
  ALPHA_KEYS,
  alphaCheckSchema,
  DEFAULT_SETTINGS,
  PRICE_PLAN_KEYS,
  SEED_TECHS,
  SURVEY,
  SURVEY_ID,
  surveyAnswersSchema,
  surveyDue,
  type AlphaCheck,
  type RankRules,
  type SurveyAnswers,
} from '@nd/shared';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { isDeepStrictEqual } from 'node:util';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { cancelOrdersOutOfBand } from './market.js';
import { getSettings } from './settings.js';
import { gameDate } from './time.js';

/** Alpha 1.0 (doc 40): valores definidos nas etapas, questionário dos jogadores e checklist. */

const MARK = 'alpha.applied';
const catalog = new Map(DEFAULT_SETTINGS.map((d) => [d.key, d]));

async function setValue(
  tx: Tx,
  key: string,
  value: unknown,
  status: 'aprovado' | null,
  reason = 'Rebalanceamento da Alpha 1.0 (doc 40)',
) {
  const [old] = await tx.select().from(settings).where(eq(settings.key, key));
  if (!old) return false;
  const nextStatus = status ?? old.status;
  if (isDeepStrictEqual(old.value, value) && old.status === nextStatus) return false;
  await tx
    .update(settings)
    .set({ value, status: nextStatus, updatedAt: sql`now()` })
    .where(eq(settings.key, key));
  await tx.insert(auditLog).values({
    actorKind: 'system',
    action: 'setting.updated',
    entity: 'setting',
    entityId: key,
    oldData: { value: old.value, status: old.status },
    newData: { value, status: nextStatus },
    reason,
  });
  return true;
}

/**
 * Grava nos parâmetros e nas pesquisas os valores das Etapas 1 a 5, uma única vez por banco. Depois
 * disso, o administrador volta a poder ajustar tudo pela Configuração. O dia da aplicação é o começo
 * do primeiro período fiscal e da contagem do questionário.
 */
export async function applyAlphaConfig(
  db: Db,
  opts: { tz: string; now?: Date },
): Promise<{ applied: boolean; changed: number }> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('alpha:config'))`);
    const [done] = await tx
      .select({ id: auditLog.id })
      .from(auditLog)
      .where(eq(auditLog.action, MARK))
      .limit(1);
    if (done) return { applied: false, changed: 0 };
    let changed = 0;
    for (const key of ALPHA_KEYS) if (await setValue(tx, key, catalog.get(key)!.value, 'aprovado')) changed++;
    const today = gameDate(opts.now ?? new Date(), opts.tz);
    await setValue(tx, 'tax.period_anchor', today, null);
    await setValue(tx, 'survey.start_day', today, null);

    // Níveis de complexidade das pesquisas. Projetos já financiados seguem com a meta com que começaram.
    for (const t of SEED_TECHS) {
      const [old] = await tx.select().from(technologies).where(eq(technologies.id, t.id));
      const next = { tier: t.tier, ppGoal: t.ppGoal, baseSeconds: t.baseSeconds };
      if (
        !old ||
        isDeepStrictEqual({ tier: old.tier, ppGoal: old.ppGoal, baseSeconds: old.baseSeconds }, next)
      )
        continue;
      await tx
        .update(technologies)
        .set({ ...next, updatedAt: new Date() })
        .where(eq(technologies.id, t.id));
      await tx.insert(auditLog).values({
        actorKind: 'system',
        action: 'research.tech_updated',
        entity: 'research',
        entityId: t.id,
        oldData: { tier: old.tier, ppGoal: old.ppGoal, baseSeconds: old.baseSeconds },
        newData: next,
        reason: 'Rebalanceamento da Alpha 1.0 (doc 40)',
      });
      changed++;
    }
    await tx.insert(auditLog).values({
      actorKind: 'system',
      action: MARK,
      entity: 'alpha',
      entityId: '1.0',
      newData: { changed, day: today },
    });
    return { applied: true, changed };
  });
}

const PLAN_MARK = 'price_plan.applied';
const PLAN_REASON = 'Preços de venda e equipe (doc 46, etapa 1)';
/** Parâmetro que a etapa 1 substituiu: o bônus deixou de ser por funcionário. */
const RETIRED_KEY = 'cne.staff_bonus_pct';

/**
 * Etapa 1 do plano de preços e funcionários (doc 46), uma única vez por banco: preços, demanda, oferta,
 * folha e equipe novos. Marca a hora da troca, para que negociações e cestas antigas não puxem os
 * preços novos, e cancela as ordens abertas que ficaram fora da faixa.
 */
export async function applyPricePlan(db: Db): Promise<{ applied: boolean; ordersCancelled: number }> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('alpha:config'))`);
    const [done] = await tx
      .select({ id: auditLog.id })
      .from(auditLog)
      .where(eq(auditLog.action, PLAN_MARK))
      .limit(1);
    if (done) return { applied: false, ordersCancelled: 0 };
    for (const key of PRICE_PLAN_KEYS)
      await setValue(tx, key, catalog.get(key)!.value, 'aprovado', PLAN_REASON);
    const [clock] = (
      await tx.execute<{ at: string }>(
        sql`select to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as at`,
      )
    ).rows;
    await setValue(tx, 'market.prices_since', clock!.at, 'aprovado', PLAN_REASON);
    const [old] = await tx.delete(settings).where(eq(settings.key, RETIRED_KEY)).returning();
    if (old)
      await tx.insert(auditLog).values({
        actorKind: 'system',
        action: 'setting.retired',
        entity: 'setting',
        entityId: RETIRED_KEY,
        oldData: { value: old.value, status: old.status },
        reason: PLAN_REASON,
      });
    const orders = await cancelOrdersOutOfBand(tx);
    await tx.insert(auditLog).values({
      actorKind: 'system',
      action: PLAN_MARK,
      entity: 'setting',
      entityId: 'market.reference_prices',
      newData: { since: clock!.at, ordersCancelled: orders },
      reason: PLAN_REASON,
    });
    return { applied: true, ordersCancelled: orders.length };
  });
}

const PACE_MARK = 'career_pace.applied';
const PACE_REASON = 'Última patente em 30 dias, pedido do dono em 28/12/2026 (doc 21)';
const OLD_MIN_DAYS = [0, 3, 7, 14, 30];

/**
 * Encurta os dias das duas últimas patentes no banco que já existe, uma única vez. Só troca os dias, e
 * só se ainda forem os da Alpha: XP, vagas, missões e dias ajustados pela administração ficam.
 */
export async function applyCareerPace(db: Db): Promise<{ applied: boolean; changed: boolean }> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('alpha:config'))`);
    const [done] = await tx
      .select({ id: auditLog.id })
      .from(auditLog)
      .where(eq(auditLog.action, PACE_MARK))
      .limit(1);
    if (done) return { applied: false, changed: false };
    const key = 'careers.ranks';
    const [row] = await tx.select().from(settings).where(eq(settings.key, key));
    const old = row?.value as RankRules | undefined;
    const minDays = (catalog.get(key)!.value as RankRules).minDays;
    const changed =
      !!old &&
      isDeepStrictEqual(old.minDays, OLD_MIN_DAYS) &&
      (await setValue(tx, key, { ...old, minDays }, 'aprovado', PACE_REASON));
    await tx.insert(auditLog).values({
      actorKind: 'system',
      action: PACE_MARK,
      entity: 'setting',
      entityId: key,
      newData: { changed },
      reason: PACE_REASON,
    });
    return { applied: true, changed };
  });
}

/** Parâmetros das etapas cujo valor hoje é diferente do documento. */
export async function alphaConfigDiff(db: Db) {
  const rows = await db
    .select()
    .from(settings)
    .where(inArray(settings.key, [...ALPHA_KEYS]));
  return rows
    .filter((r) => !isDeepStrictEqual(r.value, catalog.get(r.key)!.value))
    .map((r) => ({
      key: r.key,
      description: r.description,
      value: r.value,
      expected: catalog.get(r.key)!.value,
    }));
}

// ───────────── questionário ─────────────

async function surveyState(db: Db | Tx, userId: string) {
  const s = await getSettings(db, ['survey.enabled', 'survey.every_days', 'survey.start_day']);
  const [days] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(userDays)
    .where(
      and(eq(userDays.userId, userId), sql`${userDays.day} >= ${s['survey.start_day'] as string}::date`),
    );
  const [last] = await db
    .select({
      n: sql<number>`coalesce(max(${surveyAnswers.usageDays}), 0)::int`,
      times: sql<number>`count(*)::int`,
    })
    .from(surveyAnswers)
    .where(and(eq(surveyAnswers.userId, userId), eq(surveyAnswers.survey, SURVEY_ID)));
  const usageDays = days?.n ?? 0;
  const everyDays = s['survey.every_days'] as number;
  const enabled = s['survey.enabled'] === 1;
  return {
    enabled,
    everyDays,
    usageDays,
    answered: last?.times ?? 0,
    due: enabled && surveyDue(usageDays, last?.n ?? 0, everyDays),
  };
}

/** Convite do questionário: aparece a cada tantos dias de uso e nunca bloqueia o jogo. */
export const mySurvey = (db: Db, userId: string) => surveyState(db, userId);

/** Guarda a avaliação. Não dá nem tira Đ, XP ou pontos cívicos. */
export async function answerSurvey(db: Db, userId: string, input: unknown): Promise<void> {
  const parsed = surveyAnswersSchema.safeParse(input);
  if (!parsed.success)
    throw new DomainError('BAD_SURVEY', parsed.error.issues[0]?.message ?? 'Respostas inválidas', 400);
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'survey:' + userId}))`);
    const state = await surveyState(tx, userId);
    if (!state.enabled) throw new DomainError('SURVEY_OFF', 'O questionário não está aberto agora.', 409);
    if (!state.due)
      throw new DomainError(
        'SURVEY_DONE',
        'Você já respondeu. O próximo questionário aparece em breve.',
        409,
      );
    await tx.insert(surveyAnswers).values({
      userId,
      survey: SURVEY_ID,
      usageDays: state.usageDays,
      answers: parsed.data,
    });
  });
}

/** Resultado para a administração. As respostas saem sem nome: só a data e os dias de uso. */
export async function surveyResults(db: Db) {
  const rows = await db
    .select()
    .from(surveyAnswers)
    .where(eq(surveyAnswers.survey, SURVEY_ID))
    .orderBy(desc(surveyAnswers.id))
    .limit(500);
  const values = (id: string) => rows.map((r) => (r.answers as SurveyAnswers)[id]);
  const scores = values('nota').filter((v): v is number => typeof v === 'number');
  return {
    total: rows.length,
    people: new Set(rows.map((r) => r.userId)).size,
    averageScore: scores.length
      ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
      : null,
    choices: SURVEY.questions.flatMap((q) =>
      q.kind === 'choice'
        ? [
            {
              id: q.id,
              options: q.options.map((o) => ({ label: o, n: values(q.id).filter((v) => v === o).length })),
            },
          ]
        : [],
    ),
    items: rows.map((r) => ({
      id: r.id,
      day: r.createdAt.toISOString(),
      usageDays: r.usageDays,
      answers: r.answers as SurveyAnswers,
    })),
  };
}

// ───────────── checklist ─────────────

const EMPTY: AlphaCheck = { done: false, responsible: '', checkedOn: null, version: '', notes: '' };

export async function alphaChecklist(db: Db): Promise<{ id: string; check: AlphaCheck }[]> {
  const rows = new Map((await db.select().from(alphaChecks)).map((r) => [r.item, r]));
  return [...ALPHA_CHECKLIST.map((c) => c.id), ALPHA_GENERAL].map((id) => {
    const r = rows.get(id);
    return {
      id,
      check: r
        ? {
            done: r.done,
            responsible: r.responsible,
            checkedOn: r.checkedOn,
            version: r.version,
            notes: r.notes,
          }
        : EMPTY,
    };
  });
}

export async function setAlphaCheck(db: Db, actorId: string, item: string, input: unknown): Promise<void> {
  if (item !== ALPHA_GENERAL && !ALPHA_CHECKLIST.some((c) => c.id === item))
    throw new DomainError('CHECK_NOT_FOUND', 'Item do checklist inexistente', 404);
  const parsed = alphaCheckSchema.safeParse(input);
  if (!parsed.success)
    throw new DomainError('BAD_CHECK', parsed.error.issues[0]?.message ?? 'Dados inválidos', 400);
  const next = parsed.data;
  await db.transaction(async (tx) => {
    const [old] = await tx.select().from(alphaChecks).where(eq(alphaChecks.item, item)).for('update');
    await tx
      .insert(alphaChecks)
      .values({ item, ...next, updatedBy: actorId })
      .onConflictDoUpdate({
        target: alphaChecks.item,
        set: { ...next, updatedBy: actorId, updatedAt: sql`now()` },
      });
    await tx.insert(auditLog).values({
      actorId,
      actorKind: 'user',
      action: 'alpha.check_updated',
      entity: 'alpha',
      entityId: item,
      oldData: old
        ? {
            done: old.done,
            responsible: old.responsible,
            checkedOn: old.checkedOn,
            version: old.version,
            notes: old.notes,
          }
        : null,
      newData: next,
    });
  });
}
