import {
  auditLog,
  careerExamAttempts,
  careerMembers,
  careerQuestions,
  libraryItems,
  libraryProgress,
  missionClaims,
  xpEvents,
  type Db,
} from '@nd/db';
import {
  CAREER_ACTIVITY,
  CAREERS,
  MISSIONS,
  careerById,
  rankRulesSchema,
  type CareerDef,
  type RankRules,
  type XpSource,
} from '@nd/shared';
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import type { ActivityDefinition, ActivityRegistry, Rng } from './activities.js';
import { careerSkillRules, careerSkillsOf, perksOf } from './career-skills.js';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { getNumber, getSettings } from './settings.js';
import { gameDate } from './time.js';

type Conn = Db | Tx;
const H = 3_600_000;
const D = 86_400_000;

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
    entity: 'career',
    entityId: id,
    oldData: oldData ?? null,
    newData,
  });

export async function rankRules(db: Conn): Promise<RankRules> {
  const s = await getSettings(db, ['careers.ranks']);
  return rankRulesSchema.parse(s['careers.ranks']);
}

function requireCareer(id: string): CareerDef {
  const c = careerById(id);
  if (!c) throw new DomainError('CAREER_NOT_FOUND', 'Carreira não encontrada', 404);
  return c;
}

// ───────────── XP ─────────────

export async function xpTotal(db: Conn, userId: string, career: string): Promise<number> {
  const [r] = await db
    .select({ n: sql<number>`coalesce(sum(${xpEvents.xp}), 0)::int` })
    .from(xpEvents)
    .where(and(eq(xpEvents.userId, userId), eq(xpEvents.career, career)));
  return r?.n ?? 0;
}

const CAP_SETTING: Record<XpSource, string | null> = {
  quiz: 'xp.daily_cap_quiz',
  trabalho: 'xp.daily_cap_work',
  biblioteca: 'xp.daily_cap_library',
  // Projeto nacional concluído: pago uma vez por projeto, fora do teto diário (doc 32).
  projeto: null,
  militar: 'xp.daily_cap_military',
};

/**
 * Único caminho do XP. Só quem está ativo na carreira ganha; cada fonte tem teto diário próprio.
 * Idempotente pela chave. XP não é Đ, não se compra e nunca diminui.
 */
export async function grantXp(
  tx: Tx,
  input: {
    userId: string;
    career: string;
    source: XpSource;
    xp: number;
    day: string;
    key: string;
    description: string;
  },
): Promise<number> {
  if (input.xp <= 0) return 0;
  const [m] = await tx
    .select()
    .from(careerMembers)
    .where(and(eq(careerMembers.userId, input.userId), eq(careerMembers.career, input.career)));
  if (!m || m.status !== 'ativo') return 0;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'xp:' + input.userId})) `);
  const capKey = CAP_SETTING[input.source];
  // Doutrina (jurista): estudar rende mais. O teto diário continua valendo.
  const studying = input.source === 'quiz' || input.source === 'biblioteca';
  const xp = studying
    ? Math.round(input.xp * (1 + (await perksOf(tx, input.userId)).studyXpPct / 100))
    : input.xp;
  let granted = xp;
  if (capKey) {
    const cap = await getNumber(tx, capKey);
    const [u] = await tx
      .select({ n: sql<number>`coalesce(sum(${xpEvents.xp}), 0)::int` })
      .from(xpEvents)
      .where(
        and(
          eq(xpEvents.userId, input.userId),
          eq(xpEvents.career, input.career),
          eq(xpEvents.source, input.source),
          eq(xpEvents.day, input.day),
        ),
      );
    granted = Math.max(0, Math.min(xp, cap - (u?.n ?? 0)));
  }
  if (granted <= 0) return 0;
  const r = await tx
    .insert(xpEvents)
    .values({
      userId: input.userId,
      career: input.career,
      source: input.source,
      xp: granted,
      day: input.day,
      description: input.description,
      idempotencyKey: input.key,
    })
    .onConflictDoNothing()
    .returning({ id: xpEvents.id });
  return r.length ? granted : 0;
}

/** XP de trabalho para quem está na carreira (ex.: Análise de Dados paga, para o cientista). */
export async function grantWorkXp(
  tx: Tx,
  userId: string,
  career: string,
  day: string,
  key: string,
  why: string,
) {
  return grantXp(tx, {
    userId,
    career,
    source: 'trabalho',
    xp: await getNumber(tx, 'xp.work_per_task'),
    day,
    key,
    description: why,
  });
}

// ───────────── Atividades (Quiz Profissional, admissão, promoção) ─────────────

interface ExamPublic {
  secondsPerRound: number;
  rounds: { question: string; options: string[] }[];
}
interface ExamSecret {
  rounds: { correct: number; explanation: string }[];
}

const shuffle = <T>(rng: Rng, list: T[]): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

async function memberOf(db: Conn, userId: string, career: string) {
  const [m] = await db
    .select()
    .from(careerMembers)
    .where(and(eq(careerMembers.userId, userId), eq(careerMembers.career, career)));
  return m ?? null;
}

async function drawQuestions(db: Db, career: string, n: number, rng: Rng) {
  const rows = await db
    .select()
    .from(careerQuestions)
    .where(and(eq(careerQuestions.career, career), eq(careerQuestions.active, true)));
  if (rows.length < n)
    throw new DomainError('CAREER_NO_CONTENT', 'Esta carreira ainda não tem perguntas suficientes', 409);
  const pub: ExamPublic['rounds'] = [];
  const secret: ExamSecret['rounds'] = [];
  for (const q of shuffle(rng, rows).slice(0, n)) {
    const order = shuffle(
      rng,
      q.options.map((_, i) => i),
    );
    pub.push({ question: q.question, options: order.map((i) => q.options[i]!) });
    secret.push({ correct: order.indexOf(q.correct), explanation: q.explanation });
  }
  return { pub, secret };
}

function gradeAnswers(secret: ExamSecret, submission: unknown) {
  const list = (submission as { answers?: unknown } | null)?.answers;
  if (
    !Array.isArray(list) ||
    list.length !== secret.rounds.length ||
    !list.every((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 3))
  )
    throw new DomainError('BAD_SUBMISSION', 'Resposta inválida', 400);
  const feedback = secret.rounds.map((r, i) => ({
    chosen: list[i] as number | null,
    correct: r.correct,
    right: list[i] === r.correct,
    explanation: r.explanation,
  }));
  const hits = feedback.filter((f) => f.right).length;
  return { score: Math.round((hits / feedback.length) * 100), feedback, hits };
}

async function lastAttempt(db: Conn, userId: string, career: string, kind: 'admissao' | 'promocao') {
  const [a] = await db
    .select()
    .from(careerExamAttempts)
    .where(
      and(
        eq(careerExamAttempts.userId, userId),
        eq(careerExamAttempts.career, career),
        eq(careerExamAttempts.kind, kind),
      ),
    )
    .orderBy(desc(careerExamAttempts.createdAt))
    .limit(1);
  return a ?? null;
}

async function checkRetry(
  db: Conn,
  userId: string,
  career: string,
  kind: 'admissao' | 'promocao',
  now: Date,
) {
  const a = await lastAttempt(db, userId, career, kind);
  if (!a) return;
  const wait = (await getNumber(db, 'careers.exam_retry_hours')) * H;
  const left = a.createdAt.getTime() + wait - now.getTime();
  if (left > 0)
    throw new DomainError(
      'EXAM_RETRY_WAIT',
      `Nova tentativa em ${Math.ceil(left / H)} h. Aproveite para estudar com o Quiz Profissional.`,
      429,
    );
}

function examActivity(
  career: CareerDef,
  kind: 'quiz' | 'admissao' | 'promocao',
): ActivityDefinition<ExamPublic, ExamSecret> {
  const isQuiz = kind === 'quiz';
  const title = isQuiz
    ? `Quiz Profissional: ${career.name}`
    : kind === 'admissao'
      ? `Prova de admissão: ${career.name}`
      : `Exame de promoção: ${career.name}`;
  const rounds = isQuiz ? 5 : 10;
  const perRound = isQuiz ? 20 : 30;
  return {
    code: CAREER_ACTIVITY[kind](career.id),
    title,
    source: 'quiz',
    passScore: 0,
    minSeconds: isQuiz ? 8 : 15,
    maxSeconds: rounds * perRound,
    dailyLimitSetting: isQuiz ? 'limits.career_quiz_per_day' : undefined,
    async start(rng, { db, userId, now }) {
      const m = await memberOf(db, userId, career.id);
      const active = m?.status === 'ativo';
      if (isQuiz && !active)
        throw new DomainError('CAREER_NOT_MEMBER', 'Entre na carreira para fazer o Quiz Profissional', 403);
      if (kind === 'admissao') {
        if (active) throw new DomainError('CAREER_ALREADY', 'Você já está nesta carreira', 409);
        await checkRetry(db, userId, career.id, 'admissao', now);
      }
      if (kind === 'promocao') {
        if (!active) throw new DomainError('CAREER_NOT_MEMBER', 'Entre na carreira primeiro', 403);
        if (m.rank >= career.ranks.length - 1)
          throw new DomainError('CAREER_TOP_RANK', 'Você já está na patente mais alta', 409);
        await checkRetry(db, userId, career.id, 'promocao', now);
      }
      const n = isQuiz ? rounds : await getNumber(db, 'careers.exam_questions');
      const { pub, secret } = await drawQuestions(db, career.id, n, rng);
      return { public: { secondsPerRound: perRound, rounds: pub }, secret: { rounds: secret } };
    },
    grade: (secret, submission) => gradeAnswers(secret, submission),
    rewardCents: () => 0,
    accelerators: isQuiz ? (g) => (g.hits ? { kind: career.accelerator, units: g.hits } : null) : undefined,
    async onFinish(tx, info) {
      if (isQuiz) {
        if (info.practice) return;
        await grantXp(tx, {
          userId: info.userId,
          career: career.id,
          source: 'quiz',
          xp: (info.graded.hits ?? 0) * (await getNumber(tx, 'xp.quiz_per_hit')),
          day: info.day,
          key: `xp:quiz:${info.sessionId}`,
          description: title,
        });
        return;
      }
      const pct = await getNumber(
        tx,
        kind === 'admissao' ? 'careers.admission_pass_pct' : 'careers.promotion_pass_pct',
      );
      await tx.insert(careerExamAttempts).values({
        userId: info.userId,
        career: career.id,
        kind,
        score: info.graded.score,
        passed: info.graded.score >= pct,
        sessionId: info.sessionId,
        createdAt: info.now,
      });
    },
  };
}

/** Registra as atividades de todas as carreiras (Quiz Profissional, admissão e promoção). */
export function registerCareerActivities(registry: ActivityRegistry): ActivityRegistry {
  for (const c of CAREERS)
    for (const k of ['quiz', 'admissao', 'promocao'] as const) registry.register(examActivity(c, k));
  return registry;
}

// ───────────── Ingresso, promoção e status ─────────────

export async function joinCareer(db: Db, userId: string, careerId: string, now = new Date()) {
  const career = requireCareer(careerId);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'career:' + userId + careerId}))`);
    const m = await memberOf(tx, userId, careerId);
    if (m && m.status === 'ativo')
      throw new DomainError('CAREER_ALREADY', 'Você já está nesta carreira', 409);
    // Quem volta de licença ou saída retoma o histórico sem nova prova.
    if (m) {
      await tx
        .update(careerMembers)
        .set({ status: 'ativo', updatedAt: now })
        .where(eq(careerMembers.id, m.id));
      await audit(tx, userId, 'career.returned', careerId, { status: m.status }, { status: 'ativo' });
      return { career: careerId, rank: m.rank, returned: true };
    }
    const validDays = await getNumber(tx, 'careers.exam_valid_days');
    const a = await lastAttempt(tx, userId, careerId, 'admissao');
    if (!a || !a.passed || now.getTime() - a.createdAt.getTime() > validDays * D)
      throw new DomainError(
        'ADMISSION_REQUIRED',
        'Passe na prova de admissão da Academia para ingressar nesta carreira',
        403,
      );
    await tx
      .insert(careerMembers)
      .values({ userId, career: careerId, rank: 0, joinedAt: now, rankSince: now });
    await audit(tx, userId, 'career.joined', careerId, null, { career: career.name, score: a.score });
    return { career: careerId, rank: 0, returned: false };
  });
}

export async function setCareerStatus(
  db: Db,
  userId: string,
  careerId: string,
  status: 'licenca' | 'saiu',
  now = new Date(),
) {
  requireCareer(careerId);
  return db.transaction(async (tx) => {
    const m = await memberOf(tx, userId, careerId);
    if (!m || m.status !== 'ativo')
      throw new DomainError('CAREER_NOT_MEMBER', 'Você não está ativo nesta carreira', 409);
    await tx.update(careerMembers).set({ status, updatedAt: now }).where(eq(careerMembers.id, m.id));
    await audit(tx, userId, `career.${status}`, careerId, { status: 'ativo' }, { status });
    return { career: careerId, status };
  });
}

export interface PromotionCheck {
  nextRank: number | null;
  xp: { have: number; need: number; ok: boolean };
  days: { have: number; need: number; ok: boolean };
  missions: { have: number; need: number; ok: boolean };
  exam: { ok: boolean; needPct: number; lastScore: number | null };
  vacancy: { ok: boolean; taken: number; slots: number };
  eligible: boolean;
}

async function promotionCheck(
  db: Conn,
  userId: string,
  career: CareerDef,
  now: Date,
): Promise<PromotionCheck> {
  const m = await memberOf(db, userId, career.id);
  const empty = { have: 0, need: 0, ok: false };
  const none = { nextRank: null, xp: empty, days: empty, missions: empty };
  if (!m || m.status !== 'ativo' || m.rank >= career.ranks.length - 1)
    return {
      ...none,
      exam: { ok: false, needPct: 0, lastScore: null },
      vacancy: { ok: false, taken: 0, slots: 0 },
      eligible: false,
    };
  const rules = await rankRules(db);
  const next = m.rank + 1;
  const xp = await xpTotal(db, userId, career.id);
  const [md] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(missionClaims)
    .where(
      and(
        eq(missionClaims.userId, userId),
        eq(missionClaims.career, career.id),
        gte(missionClaims.createdAt, m.rankSince),
      ),
    );
  const missionsDone = md?.n ?? 0;
  const days = Math.floor((now.getTime() - m.rankSince.getTime()) / D);
  const pct = await getNumber(db, 'careers.promotion_pass_pct');
  const validDays = await getNumber(db, 'careers.exam_valid_days');
  const [pass] = await db
    .select()
    .from(careerExamAttempts)
    .where(
      and(
        eq(careerExamAttempts.userId, userId),
        eq(careerExamAttempts.career, career.id),
        eq(careerExamAttempts.kind, 'promocao'),
        eq(careerExamAttempts.passed, true),
        gte(
          careerExamAttempts.createdAt,
          new Date(Math.max(m.rankSince.getTime(), now.getTime() - validDays * D)),
        ),
      ),
    )
    .orderBy(desc(careerExamAttempts.createdAt))
    .limit(1);
  const slots = rules.vacancies[next] ?? 0;
  const [taken] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(careerMembers)
    .where(
      and(
        eq(careerMembers.career, career.id),
        eq(careerMembers.rank, next),
        eq(careerMembers.status, 'ativo'),
      ),
    );
  const takenN = taken?.n ?? 0;
  const out: PromotionCheck = {
    nextRank: next,
    xp: { have: xp, need: rules.xp[next]!, ok: xp >= rules.xp[next]! },
    days: { have: days, need: rules.minDays[next]!, ok: days >= rules.minDays[next]! },
    missions: { have: missionsDone, need: rules.missions[next]!, ok: missionsDone >= rules.missions[next]! },
    exam: { ok: !!pass, needPct: pct, lastScore: pass?.score ?? null },
    vacancy: { ok: slots === 0 || takenN < slots, taken: takenN, slots },
    eligible: false,
  };
  out.eligible = out.xp.ok && out.missions.ok && out.days.ok && out.exam.ok && out.vacancy.ok;
  return out;
}

/** O que falta para a próxima patente, para telas fora de `/carreiras` (ex.: o Quartel). */
export const careerPromotion = (db: Conn, userId: string, careerId: string, now = new Date()) =>
  promotionCheck(db, userId, requireCareer(careerId), now);

/** Promove quando XP, tempo na patente, exame e vaga estão em dia. O cargo de comando depende de vaga. */
export async function promoteCareer(db: Db, userId: string, careerId: string, now = new Date()) {
  const career = requireCareer(careerId);
  return db.transaction(async (tx) => {
    // Trava por carreira: duas promoções simultâneas não passam da última vaga.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'career-rank:' + careerId}))`);
    const m = await memberOf(tx, userId, careerId);
    if (!m || m.status !== 'ativo')
      throw new DomainError('CAREER_NOT_MEMBER', 'Você não está ativo nesta carreira', 409);
    const chk = await promotionCheck(tx, userId, career, now);
    if (chk.nextRank === null)
      throw new DomainError('CAREER_TOP_RANK', 'Você já está na patente mais alta', 409);
    if (!chk.xp.ok) throw new DomainError('PROMO_XP', `Faltam ${chk.xp.need - chk.xp.have} XP`, 409);
    if (!chk.missions.ok)
      throw new DomainError(
        'PROMO_MISSIONS',
        `Faltam ${chk.missions.need - chk.missions.have} missão(ões) nesta patente`,
        409,
      );
    if (!chk.days.ok)
      throw new DomainError(
        'PROMO_TIME',
        `Faltam ${chk.days.need - chk.days.have} dia(s) na patente atual`,
        409,
      );
    if (!chk.exam.ok)
      throw new DomainError('PROMO_EXAM', `Passe no exame de promoção (mínimo ${chk.exam.needPct}%)`, 409);
    if (!chk.vacancy.ok) throw new DomainError('PROMO_VACANCY', 'Não há vaga nesta patente agora', 409);
    await tx
      .update(careerMembers)
      .set({ rank: chk.nextRank, rankSince: now, updatedAt: now })
      .where(eq(careerMembers.id, m.id));
    await audit(tx, userId, 'career.promoted', careerId, { rank: m.rank }, { rank: chk.nextRank });
    return { career: careerId, rank: chk.nextRank, name: career.ranks[chk.nextRank] };
  });
}

/** Visão do cidadão: todas as carreiras, a dele, XP e o que falta para promover. */
export async function careersOverview(db: Db, userId: string, tz: string, now = new Date()) {
  const rules = await rankRules(db);
  const day = gameDate(now, tz);
  const [skillRules, skills] = await Promise.all([careerSkillRules(db), careerSkillsOf(db, userId)]);
  const items = [];
  for (const c of CAREERS) {
    const m = await memberOf(db, userId, c.id);
    const xp = m ? await xpTotal(db, userId, c.id) : 0;
    const today = m
      ? (
          await db
            .select({ source: xpEvents.source, n: sql<number>`sum(${xpEvents.xp})::int` })
            .from(xpEvents)
            .where(and(eq(xpEvents.userId, userId), eq(xpEvents.career, c.id), eq(xpEvents.day, day)))
            .groupBy(xpEvents.source)
        ).reduce<Record<string, number>>((o, r) => ({ ...o, [r.source]: r.n }), {})
      : {};
    const [{ n: questions } = { n: 0 }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(careerQuestions)
      .where(and(eq(careerQuestions.career, c.id), eq(careerQuestions.active, true)));
    const adm = await lastAttempt(db, userId, c.id, 'admissao');
    items.push({
      id: c.id,
      name: c.name,
      description: c.description,
      accelerator: c.accelerator,
      ranks: c.ranks,
      questions,
      member: m
        ? {
            status: m.status,
            rank: m.rank,
            rankName: c.ranks[m.rank]!,
            since: m.joinedAt.toISOString(),
            xp,
            xpToday: today,
            nextXp: m.rank + 1 < c.ranks.length ? rules.xp[m.rank + 1]! : null,
            promotion: await promotionCheck(db, userId, c, now),
          }
        : null,
      admission: adm ? { score: adm.score, passed: adm.passed, at: adm.createdAt.toISOString() } : null,
    });
  }
  return { rules, skillRules, skills, items };
}

// ───────────── Administração do banco de perguntas ─────────────

export async function listCareerQuestions(db: Db, career: string) {
  requireCareer(career);
  return db
    .select()
    .from(careerQuestions)
    .where(eq(careerQuestions.career, career))
    .orderBy(careerQuestions.createdAt, careerQuestions.id);
}

function checkQuestion(input: { question: string; options: string[]; correct: number; explanation: string }) {
  const question = input.question.trim();
  if (question.length < 5 || question.length > 300)
    throw new DomainError('BAD_QUESTION', 'A pergunta vai de 5 a 300 caracteres', 400);
  if (input.options.length !== 4 || input.options.some((o) => !o.trim() || o.length > 160))
    throw new DomainError('BAD_QUESTION', 'Informe 4 alternativas (até 160 caracteres)', 400);
  if (!Number.isInteger(input.correct) || input.correct < 0 || input.correct > 3)
    throw new DomainError('BAD_QUESTION', 'Indique a alternativa correta (0 a 3)', 400);
  return {
    question,
    options: input.options.map((o) => o.trim()),
    correct: input.correct,
    explanation: input.explanation.trim().slice(0, 400),
  };
}

export async function createCareerQuestion(
  db: Db,
  actorId: string,
  input: { career: string; question: string; options: string[]; correct: number; explanation: string },
) {
  requireCareer(input.career);
  const q = checkQuestion(input);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(careerQuestions)
      .values({ career: input.career, ...q })
      .returning();
    await audit(tx, actorId, 'career.question_created', row!.id, null, {
      career: input.career,
      question: q.question,
    });
    return row!;
  });
}

export async function updateCareerQuestion(
  db: Db,
  actorId: string,
  id: string,
  input: { question: string; options: string[]; correct: number; explanation: string },
) {
  const patch = checkQuestion(input);
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(careerQuestions).where(eq(careerQuestions.id, id)).for('update');
    if (!row) throw new DomainError('NOT_FOUND', 'Pergunta não encontrada', 404);
    const [next] = await tx.update(careerQuestions).set(patch).where(eq(careerQuestions.id, id)).returning();
    await audit(tx, actorId, 'career.question_updated', id, row, next);
    return next!;
  });
}

export async function setCareerQuestionActive(db: Db, actorId: string, id: string, active: boolean) {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(careerQuestions).where(eq(careerQuestions.id, id));
    if (!row) throw new DomainError('NOT_FOUND', 'Pergunta não encontrada', 404);
    await tx.update(careerQuestions).set({ active }).where(eq(careerQuestions.id, id));
    await audit(tx, actorId, 'career.question_toggled', id, { active: row.active }, { active });
    return { id, active };
  });
}

// ───────────── Biblioteca ─────────────

type LibItem = typeof libraryItems.$inferSelect;

const publicItem = (i: LibItem, p: { openedAt: Date; completedAt: Date | null } | null) => ({
  id: i.id,
  career: i.career,
  kind: i.kind,
  title: i.title,
  done: !!p?.completedAt,
});

/** Acervo da carreira, com o que o cidadão já concluiu e quanto XP cada conteúdo vale. */
export async function libraryList(db: Db, userId: string, career: string) {
  requireCareer(career);
  const [items, progress, xpByKind] = await Promise.all([
    db
      .select()
      .from(libraryItems)
      .where(and(eq(libraryItems.career, career), eq(libraryItems.active, true))),
    db.select().from(libraryProgress).where(eq(libraryProgress.userId, userId)),
    getSettings(db, ['library.xp_by_kind']),
  ]);
  const byItem = new Map(progress.map((p) => [p.itemId, p]));
  const xp = xpByKind['library.xp_by_kind'] as Record<string, number>;
  return {
    items: items.map((i) => ({ ...publicItem(i, byItem.get(i.id) ?? null), xp: xp[i.kind] ?? 0 })),
  };
}

/** Abre um conteúdo (marca o relógio na primeira abertura). A resposta certa nunca sai daqui. */
export async function libraryOpen(db: Db, userId: string, itemId: string, now = new Date()) {
  const [i] = await db.select().from(libraryItems).where(eq(libraryItems.id, itemId));
  if (!i || !i.active) throw new DomainError('NOT_FOUND', 'Conteúdo não encontrado', 404);
  await db.insert(libraryProgress).values({ userId, itemId, openedAt: now }).onConflictDoNothing();
  const [p] = await db
    .select()
    .from(libraryProgress)
    .where(and(eq(libraryProgress.userId, userId), eq(libraryProgress.itemId, itemId)));
  // Alternativas embaralhadas de forma estável por cidadão e conteúdo.
  const order = shuffle(
    rngFromText(`${userId}:${itemId}`),
    i.options.map((_, k) => k),
  );
  return {
    ...publicItem(i, p ?? null),
    body: i.body,
    question: i.question,
    options: order.map((k) => i.options[k]!),
  };
}

function rngFromText(text: string): Rng {
  let h = 1779033703;
  for (let k = 0; k < text.length; k++) {
    h = Math.imul(h ^ text.charCodeAt(k), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/**
 * Conclui um conteúdo: tempo mínimo desde a abertura e resposta certa. O XP vem uma vez por
 * conteúdo, só para quem está na carreira; se o teto diário da Biblioteca já foi usado, o
 * conteúdo continua aberto para outro dia (nada se perde).
 */
export async function libraryComplete(
  db: Db,
  userId: string,
  itemId: string,
  answer: string,
  tz: string,
  now = new Date(),
) {
  return db.transaction(async (tx) => {
    const [i] = await tx.select().from(libraryItems).where(eq(libraryItems.id, itemId));
    if (!i || !i.active) throw new DomainError('NOT_FOUND', 'Conteúdo não encontrado', 404);
    const [p] = await tx
      .select()
      .from(libraryProgress)
      .where(and(eq(libraryProgress.userId, userId), eq(libraryProgress.itemId, itemId)))
      .for('update');
    if (!p) throw new DomainError('NOT_OPENED', 'Abra o conteúdo antes de concluir', 409);
    if (p.completedAt) throw new DomainError('ALREADY_DONE', 'Você já concluiu este conteúdo', 409);
    const minSec = await getNumber(tx, 'library.min_read_seconds');
    if (now.getTime() < p.openedAt.getTime() + minSec * 1000)
      throw new DomainError('TOO_FAST', 'Leia o conteúdo com calma antes de responder', 422);
    const right = i.options[i.correct] === answer;
    if (!right) return { right: false, explanation: i.explanation, xpGranted: 0, capped: false, done: false };
    const xpTable = (await getSettings(tx, ['library.xp_by_kind']))['library.xp_by_kind'] as Record<
      string,
      number
    >;
    const day = gameDate(now, tz);
    const granted = await grantXp(tx, {
      userId,
      career: i.career,
      source: 'biblioteca',
      xp: xpTable[i.kind] ?? 0,
      day,
      key: `xp:biblioteca:${itemId}:${userId}`,
      description: `Biblioteca: ${i.title}`,
    });
    const [m] = await tx
      .select()
      .from(careerMembers)
      .where(and(eq(careerMembers.userId, userId), eq(careerMembers.career, i.career)));
    const member = !!m && m.status === 'ativo';
    // Com o teto do dia usado, não marca como concluído: o XP ainda é devido.
    const capped = member && granted === 0 && (xpTable[i.kind] ?? 0) > 0;
    if (!capped)
      await tx.update(libraryProgress).set({ completedAt: now }).where(eq(libraryProgress.id, p.id));
    return { right: true, explanation: i.explanation, xpGranted: granted, capped, done: !capped };
  });
}

interface LibraryInput {
  career: string;
  kind: LibItem['kind'];
  title: string;
  body: string;
  question: string;
  options: string[];
  correct: number;
  explanation: string;
}

function checkLibrary(input: LibraryInput) {
  requireCareer(input.career);
  if (input.title.trim().length < 3 || input.body.trim().length < 20 || input.question.trim().length < 5)
    throw new DomainError('BAD_ITEM', 'Título, texto e pergunta são obrigatórios', 400);
  if (input.options.length !== 4 || input.options.some((o) => !o.trim()))
    throw new DomainError('BAD_ITEM', 'Informe 4 alternativas', 400);
  if (!Number.isInteger(input.correct) || input.correct < 0 || input.correct > 3)
    throw new DomainError('BAD_ITEM', 'Indique a alternativa correta (0 a 3)', 400);
  return { ...input, title: input.title.trim(), options: input.options.map((o) => o.trim()) };
}

export async function createLibraryItem(db: Db, actorId: string, input: LibraryInput) {
  const values = checkLibrary(input);
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(libraryItems).values(values).returning();
    await audit(tx, actorId, 'career.library_created', row!.id, null, {
      career: input.career,
      title: row!.title,
    });
    return row!;
  });
}

export async function listLibraryAdmin(db: Db, career: string) {
  requireCareer(career);
  return db
    .select()
    .from(libraryItems)
    .where(eq(libraryItems.career, career))
    .orderBy(libraryItems.createdAt, libraryItems.id);
}

/** Edita ou liga/desliga um conteúdo. Quem já concluiu não perde nem repete o XP. */
export async function updateLibraryItem(
  db: Db,
  actorId: string,
  id: string,
  patch: { active?: boolean; content?: Omit<LibraryInput, 'career'> },
) {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(libraryItems).where(eq(libraryItems.id, id)).for('update');
    if (!row) throw new DomainError('NOT_FOUND', 'Conteúdo não encontrado', 404);
    const content = patch.content ? checkLibrary({ ...patch.content, career: row.career }) : {};
    const [next] = await tx
      .update(libraryItems)
      .set({ ...content, ...(patch.active === undefined ? {} : { active: patch.active }) })
      .where(eq(libraryItems.id, id))
      .returning();
    await audit(tx, actorId, 'career.library_updated', id, row, next);
    return next!;
  });
}

// ───────────── Missões profissionais ─────────────

async function missionProgress(
  db: Conn,
  userId: string,
  m: (typeof MISSIONS)[number],
  day: string,
  tz: string,
) {
  const metric = m.metric;
  const one = async (q: ReturnType<typeof sql>) =>
    Number((await db.execute<{ n: string }>(q)).rows[0]?.n ?? 0);
  if (metric === 'career_quiz' || typeof metric === 'object') {
    const code = metric === 'career_quiz' ? CAREER_ACTIVITY.quiz(m.career) : metric.activity;
    return one(sql`select count(*) as n from activity_sessions
      where user_id = ${userId} and activity = ${code} and day = ${day}::date
        and status = 'completed' and practice = false`);
  }
  if (metric === 'builds_done')
    return one(sql`select count(*) as n from plot_builds
      where user_id = ${userId} and status = 'concluida'
        and to_char(completed_at at time zone ${tz}, 'YYYY-MM-DD') = ${day}`);
  if (metric === 'runs_done')
    return one(sql`select count(*) as n from production_runs r join companies c on c.id = r.company_id
      where c.owner_user_id = ${userId} and r.status = 'concluida'
        and to_char(r.completed_at at time zone ${tz}, 'YYYY-MM-DD') = ${day}`);
  if (metric === 'military_services')
    return one(sql`select count(*) as n from military_services
      where user_id = ${userId} and status = 'sucesso' and day = ${day}::date`);
  return one(sql`select count(*) as n from npc_market_trades t join companies c on c.id = t.company_id
      where c.owner_user_id = ${userId} and t.day = ${day}::date`);
}

/** Missões da carreira hoje: progresso real (conferido no banco) e se já foram cumpridas. */
export async function missionsToday(db: Db, userId: string, careerId: string, tz: string, now = new Date()) {
  requireCareer(careerId);
  const day = gameDate(now, tz);
  const claimed = await db
    .select()
    .from(missionClaims)
    .where(and(eq(missionClaims.userId, userId), eq(missionClaims.day, day)));
  const done = new Set(claimed.map((c) => c.missionId));
  const xp = await getNumber(db, 'xp.work_per_task');
  const items = [];
  for (const m of MISSIONS.filter((x) => x.career === careerId)) {
    const have = await missionProgress(db, userId, m, day, tz);
    items.push({
      id: m.id,
      title: m.title,
      description: m.description,
      target: m.target,
      have: Math.min(have, m.target),
      ready: have >= m.target,
      claimed: done.has(m.id),
      xp,
    });
  }
  return { day, items };
}

/** Cumpre a missão do dia: o servidor confere o progresso e dá o XP de trabalho (com teto diário). */
export async function claimMission(db: Db, userId: string, missionId: string, tz: string, now = new Date()) {
  const m = MISSIONS.find((x) => x.id === missionId);
  if (!m) throw new DomainError('NOT_FOUND', 'Missão não encontrada', 404);
  const day = gameDate(now, tz);
  return db.transaction(async (tx) => {
    const [mem] = await tx
      .select()
      .from(careerMembers)
      .where(and(eq(careerMembers.userId, userId), eq(careerMembers.career, m.career)));
    if (!mem || mem.status !== 'ativo')
      throw new DomainError('CAREER_NOT_MEMBER', 'Entre na carreira para cumprir suas missões', 403);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'mission:' + userId}))`);
    const [dup] = await tx
      .select()
      .from(missionClaims)
      .where(
        and(
          eq(missionClaims.userId, userId),
          eq(missionClaims.missionId, missionId),
          eq(missionClaims.day, day),
        ),
      );
    if (dup) throw new DomainError('MISSION_DONE', 'Esta missão já foi cumprida hoje', 409);
    if ((await missionProgress(tx, userId, m, day, tz)) < m.target)
      throw new DomainError('MISSION_NOT_READY', 'Ainda falta cumprir o que a missão pede', 409);
    const xp = await grantWorkXp(
      tx,
      userId,
      m.career,
      day,
      `xp:missao:${missionId}:${userId}:${day}`,
      `Missão: ${m.title}`,
    );
    await tx
      .insert(missionClaims)
      .values({ userId, career: m.career, missionId, day, xpGranted: xp, createdAt: now });
    return { missionId, xpGranted: xp, capped: xp === 0 };
  });
}
