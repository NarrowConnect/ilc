import {
  auditLog,
  careerExamAttempts,
  careerMembers,
  careerQuestions,
  libraryItems,
  libraryProgress,
  missionClaims,
  pushDevices,
  pushOutbox,
  xpEvents,
  type Db,
} from '@nd/db';
import {
  CAREER_ACTIVITY,
  CAREERS,
  MINIGAME_PASS_SCORE,
  arcade,
  MISSIONS,
  careerById,
  rankRulesSchema,
  rankTimeLeft,
  readingSeconds,
  type CareerDef,
  type RankRules,
  type XpSource,
} from '@nd/shared';
import { and, asc, desc, eq, gt, gte, isNotNull, isNull, sql } from 'drizzle-orm';
import type { ActivityDefinition, ActivityRegistry, Rng } from './activities.js';
import { careerSkillRules, careerSkillsOf, perksOf } from './career-skills.js';
import { careerChange } from './career-change.js';
import { mySalary } from './career-salary.js';
import { DomainError } from './errors.js';
import { drawFresh, seenTexts, shuffle } from './seen.js';
import { RESEARCH_ACTIVITY_CODE } from './research-activity.js';
import type { Tx } from './ledger.js';
import { grantReward, lockUserRewards } from './rewards.js';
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
  projeto: 'xp.daily_cap_project',
  militar: 'xp.daily_cap_military',
  troca: null,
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

async function memberOf(db: Conn, userId: string, career: string) {
  const [m] = await db
    .select()
    .from(careerMembers)
    .where(and(eq(careerMembers.userId, userId), eq(careerMembers.career, career)));
  return m ?? null;
}

async function drawQuestions(db: Db, career: string, n: number, rng: Rng, seen: string[] = []) {
  const rows = await db
    .select()
    .from(careerQuestions)
    .where(and(eq(careerQuestions.career, career), eq(careerQuestions.active, true)));
  if (rows.length < n)
    throw new DomainError('CAREER_NO_CONTENT', 'Esta carreira ainda não tem perguntas suficientes', 409);
  const pub: ExamPublic['rounds'] = [];
  const secret: ExamSecret['rounds'] = [];
  for (const q of drawFresh(rng, rows, n, (r) => r.question, seen)) {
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

/** Tempo total da prova de admissão e do exame de promoção. */
const EXAM_SECONDS = 300;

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
    instantFeedback: true,
    minSeconds: isQuiz ? 8 : 15,
    maxSeconds: isQuiz ? rounds * perRound : EXAM_SECONDS,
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
      const { pub, secret } = await drawQuestions(
        db,
        career.id,
        n,
        rng,
        // No Quiz Profissional, a pergunta vista há pouco não volta; prova e exame sorteiam do banco inteiro.
        isQuiz ? await seenTexts(db, userId, CAREER_ACTIVITY.quiz(career.id)) : [],
      );
      // Prova e exame dividem o tempo total entre as questões, que o admin pode mudar em número.
      const secondsPerRound = isQuiz ? perRound : Math.max(5, Math.floor(EXAM_SECONDS / n));
      return { public: { secondsPerRound, rounds: pub }, secret: { rounds: secret } };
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
    // Ver resultados e sair correndo não devolve a tentativa.
    async onRejected(tx, info) {
      if (isQuiz) return;
      await tx.insert(careerExamAttempts).values({
        userId: info.userId,
        career: career.id,
        kind,
        score: 0,
        passed: false,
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
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'career-rank:' + careerId}))`);
    await tx.update(careerMembers).set({ status, updatedAt: now }).where(eq(careerMembers.id, m.id));
    await audit(tx, userId, `career.${status}`, careerId, { status: 'ativo' }, { status });
    await fillVacancies(tx, requireCareer(careerId), now);
    return { career: careerId, status };
  });
}

export interface PromotionCheck {
  nextRank: number | null;
  xp: { have: number; need: number; ok: boolean };
  /** `since`: chegada à patente; `readyAt`: quando o tempo mínimo termina (ISO). */
  days: { have: number; need: number; ok: boolean; since: string | null; readyAt: string | null };
  /** Entrada na carreira (ISO). */
  joinedAt: string | null;
  missions: { have: number; need: number; ok: boolean };
  exam: { ok: boolean; needPct: number; lastScore: number | null };
  /** `ahead`: quantas pessoas habilitadas esperam a vaga antes desta. */
  vacancy: { ok: boolean; taken: number; slots: number; ahead: number };
  /** Cumpriu tudo e só espera a vaga: XP e exame continuam valendo. */
  waiting: boolean;
  /** Já está na fila da vaga. */
  queued: boolean;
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
  const none = {
    nextRank: null,
    xp: empty,
    days: { ...empty, since: m?.rankSince.toISOString() ?? null, readyAt: null },
    missions: empty,
    joinedAt: m?.joinedAt.toISOString() ?? null,
  };
  if (!m || m.status !== 'ativo' || m.rank >= career.ranks.length - 1)
    return {
      ...none,
      exam: { ok: false, needPct: 0, lastScore: null },
      vacancy: { ok: false, taken: 0, slots: 0, ahead: 0 },
      waiting: false,
      queued: false,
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
  // A aprovação vale enquanto a pessoa estiver nesta patente: não vence na espera por uma vaga.
  const [pass] = await db
    .select()
    .from(careerExamAttempts)
    .where(
      and(
        eq(careerExamAttempts.userId, userId),
        eq(careerExamAttempts.career, career.id),
        eq(careerExamAttempts.kind, 'promocao'),
        eq(careerExamAttempts.passed, true),
        gte(careerExamAttempts.createdAt, m.rankSince),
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
  const [queue] = slots
    ? await db
        .select({ n: sql<number>`count(*)::int` })
        .from(careerMembers)
        .where(
          and(
            eq(careerMembers.career, career.id),
            eq(careerMembers.rank, m.rank),
            eq(careerMembers.status, 'ativo'),
            isNotNull(careerMembers.qualifiedAt),
            sql`${careerMembers.id} <> ${m.id}`,
            m.qualifiedAt
              ? sql`(${careerMembers.qualifiedAt}, ${careerMembers.id}) < (${m.qualifiedAt.toISOString()}::timestamptz, ${m.id}::uuid)`
              : sql`true`,
          ),
        )
    : [];
  const ahead = queue?.n ?? 0;
  const out: PromotionCheck = {
    nextRank: next,
    xp: { have: xp, need: rules.xp[next]!, ok: xp >= rules.xp[next]! },
    days: {
      have: days,
      need: rules.minDays[next]!,
      ok: days >= rules.minDays[next]!,
      since: m.rankSince.toISOString(),
      readyAt: new Date(m.rankSince.getTime() + rules.minDays[next]! * D).toISOString(),
    },
    joinedAt: m.joinedAt.toISOString(),
    missions: { have: missionsDone, need: rules.missions[next]!, ok: missionsDone >= rules.missions[next]! },
    exam: { ok: !!pass, needPct: pct, lastScore: pass?.score ?? null },
    vacancy: { ok: slots === 0 || takenN + ahead < slots, taken: takenN, slots, ahead },
    waiting: false,
    queued: !!m.qualifiedAt,
    eligible: false,
  };
  const qualified = out.xp.ok && out.missions.ok && out.days.ok && out.exam.ok;
  out.eligible = qualified && out.vacancy.ok;
  out.waiting = qualified && !out.vacancy.ok;
  return out;
}

/** O que falta para a próxima patente, para telas fora de `/carreiras` (ex.: o Quartel). */
export const careerPromotion = (db: Conn, userId: string, careerId: string, now = new Date()) =>
  promotionCheck(db, userId, requireCareer(careerId), now);

async function setRank(
  tx: Tx,
  m: typeof careerMembers.$inferSelect,
  rank: number,
  now: Date,
  fromQueue = false,
) {
  await tx
    .update(careerMembers)
    .set({ rank, rankSince: now, qualifiedAt: null, updatedAt: now })
    .where(eq(careerMembers.id, m.id));
  await audit(
    tx,
    fromQueue ? null : m.userId,
    'career.promoted',
    m.career,
    { rank: m.rank },
    { rank, userId: m.userId, fromQueue },
  );
}

/**
 * Preenche as vagas abertas por ordem de habilitação (doc 40, etapa 3): quem esperava é promovido
 * sem precisar estar no app. Do topo para baixo, porque uma promoção libera a vaga de baixo.
 * Precisa rodar com a trava `career-rank` da carreira.
 */
async function fillVacancies(tx: Tx, career: CareerDef, now: Date): Promise<number> {
  let promoted = 0;
  for (let rank = career.ranks.length - 2; rank >= 0; rank--) {
    const waiting = await tx
      .select()
      .from(careerMembers)
      .where(
        and(
          eq(careerMembers.career, career.id),
          eq(careerMembers.rank, rank),
          eq(careerMembers.status, 'ativo'),
          isNotNull(careerMembers.qualifiedAt),
        ),
      )
      .orderBy(asc(careerMembers.qualifiedAt), asc(careerMembers.id));
    for (const m of waiting) {
      const chk = await promotionCheck(tx, m.userId, career, now);
      if (!chk.eligible) break;
      await setRank(tx, m, rank + 1, now, true);
      promoted++;
    }
  }
  return promoted;
}

/** Rodado pelo worker: preenche vagas que abriram por saída, licença ou mudança de configuração. */
export async function fillCareerVacancies(db: Db, now = new Date()): Promise<number> {
  let n = 0;
  for (const c of CAREERS)
    n += await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'career-rank:' + c.id}))`);
      return fillVacancies(tx, c, now);
    });
  return n;
}

/**
 * Promove quando XP, missões, tempo na patente, exame e vaga estão em dia. Quem cumpriu tudo e não
 * achou vaga entra na fila, por ordem de chegada, e não perde o XP nem a aprovação no exame.
 */
export async function promoteCareer(db: Db, userId: string, careerId: string, now = new Date()) {
  const career = requireCareer(careerId);
  const out = await db.transaction(async (tx) => {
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
        `Falta tempo na patente atual: ${rankTimeLeft(Date.parse(chk.days.readyAt!) - now.getTime())}`,
        409,
      );
    if (!chk.exam.ok)
      throw new DomainError('PROMO_EXAM', `Passe no exame de promoção (mínimo ${chk.exam.needPct}%)`, 409);
    if (!chk.vacancy.ok) {
      if (!m.qualifiedAt) {
        await tx.update(careerMembers).set({ qualifiedAt: now }).where(eq(careerMembers.id, m.id));
        await audit(tx, userId, 'career.qualified', careerId, null, { nextRank: chk.nextRank });
      }
      return { waiting: true as const, ahead: chk.vacancy.ahead };
    }
    await setRank(tx, m, chk.nextRank, now);
    // A patente que ficou livre atrás pode ser de alguém que esperava.
    await fillVacancies(tx, career, now);
    return { career: careerId, rank: chk.nextRank, name: career.ranks[chk.nextRank]! };
  });
  // O erro sai depois do commit: o lugar na fila precisa ficar gravado.
  if ('waiting' in out)
    throw new DomainError(
      'PROMO_VACANCY',
      `Você está habilitado e aguarda uma vaga${out.ahead ? ` (${out.ahead} na sua frente)` : ''}. Seu XP e sua aprovação continuam valendo.`,
      409,
    );
  return out;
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
  const cfg = await getSettings(db, [
    'careers.exam_questions',
    'careers.admission_pass_pct',
    'careers.exam_retry_hours',
  ]);
  const pay = await mySalary(db, userId);
  return {
    rules,
    /** Títulos de carreiras encerradas e o XP que ainda espera uma carreira nova. */
    change: await careerChange(db, userId),
    /** Tabela de salários por patente e a carreira que paga esta pessoa (null: nenhuma). */
    salary: pay,
    skillRules,
    skills,
    items,
    /** O que a tela conta antes da prova: tamanho, nota mínima, prazo e espera para tentar de novo. */
    exam: {
      questions: cfg['careers.exam_questions'] as number,
      admissionPct: cfg['careers.admission_pass_pct'] as number,
      retryHours: cfg['careers.exam_retry_hours'] as number,
      seconds: EXAM_SECONDS,
    },
  };
}

/** O que ainda falta para subir, em palavras curtas, fora o tempo. */
function promotionGaps(p: PromotionCheck): string[] {
  const xp = p.xp.need - p.xp.have;
  const missions = p.missions.need - p.missions.have;
  return [
    p.xp.ok ? null : `${xp} XP`,
    p.missions.ok ? null : missions === 1 ? '1 missão' : `${missions} missões`,
    p.exam.ok ? null : 'o exame de promoção',
  ].filter((x): x is string => x !== null);
}

export const careerRoute = (career: string) => (career === 'militar' ? '/conflito#evolucao' : '/carreiras');

/**
 * Avisos de promoção para o celular (doc 36), só de quem tem aparelho: já pode evoluir, o tempo de
 * patente terminou, ou a vaga abriu e a promoção saiu sozinha. Só leitura; a chave impede repetir.
 */
export async function promotionNews(db: Db, since: Date, now: Date) {
  const rules = await rankRules(db);
  const hasDevice = sql`exists (select 1 from ${pushDevices} where ${pushDevices.userId} = ${careerMembers.userId})`;
  // Fato mais recente que conta para a promoção, para não reavaliar quem está parado.
  const last = (t: string, col = 'created_at') =>
    sql.raw(
      `(select max(${col}) from ${t} x where x.user_id = career_members.user_id and x.career = career_members.career)`,
    );
  const members = await db
    .select({
      m: careerMembers,
      last: sql<
        string | null
      >`greatest(${last('career_exam_attempts')}, ${last('xp_events')}, ${last('mission_claims')})`,
    })
    .from(careerMembers)
    .where(and(eq(careerMembers.status, 'ativo'), isNull(careerMembers.qualifiedAt), hasDevice));
  const out: { userId: string; key: string; title: string; body: string; route: string; at: Date }[] = [];
  for (const { m, last } of members) {
    const career = careerById(m.career);
    if (!career || m.rank >= career.ranks.length - 1) continue;
    const readyAt = new Date(m.rankSince.getTime() + rules.minDays[m.rank + 1]! * D);
    if (readyAt > now) continue;
    const lastAt = last ? new Date(last) : readyAt;
    const at = lastAt > readyAt && lastAt <= now ? lastAt : readyAt;
    if (at <= since) continue;
    const key = `promocao:${m.id}:${m.rank + 1}`;
    const [told] = await db
      .select({ id: pushOutbox.id })
      .from(pushOutbox)
      .where(and(eq(pushOutbox.userId, m.userId), eq(pushOutbox.key, `${key}:pronta`)));
    if (told) continue;
    const p = await promotionCheck(db, m.userId, career, now);
    const name = career.ranks[m.rank + 1]!;
    const base = { userId: m.userId, route: careerRoute(m.career) };
    if (p.eligible)
      out.push({
        ...base,
        key: `${key}:pronta`,
        title: `Você já pode evoluir para ${name}`,
        body: 'Tudo cumprido. Toque para receber a nova patente.',
        at,
      });
    else if (p.waiting)
      out.push({
        ...base,
        route: '/carreiras',
        key: `${key}:pronta`,
        title: `Tudo cumprido para ${name}`,
        body: 'Não há vaga agora. Entre na fila e a promoção sai sozinha.',
        at,
      });
    else if (readyAt > since && rules.minDays[m.rank + 1]! > 0)
      out.push({
        ...base,
        key: `${key}:tempo`,
        title: 'Tempo de patente cumprido',
        body: `Para chegar a ${name} ainda falta: ${promotionGaps(p).join(', ')}.`,
        at: readyAt,
      });
  }

  const promoted = await db
    .select({ m: careerMembers })
    .from(careerMembers)
    .where(
      and(
        eq(careerMembers.status, 'ativo'),
        gt(careerMembers.rankSince, since),
        hasDevice,
        sql`exists (select 1 from ${auditLog} where ${auditLog.action} = 'career.promoted' and ${auditLog.entity} = 'career'
          and ${auditLog.entityId} = ${careerMembers.career} and ${auditLog.newData}->>'userId' = ${careerMembers.userId}::text
          and (${auditLog.newData}->>'rank')::int = ${careerMembers.rank} and ${auditLog.newData}->>'fromQueue' = 'true')`,
      ),
    );
  for (const { m } of promoted)
    out.push({
      userId: m.userId,
      key: `promocao:${m.id}:${m.rank}:vaga`,
      title: `Abriu a vaga: agora você é ${careerById(m.career)!.ranks[m.rank]!}`,
      body: 'Sua vez na fila chegou. Veja o que a nova patente abre.',
      route: careerRoute(m.career),
      at: m.rankSince,
    });
  return out;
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
    /** Tempo de leitura pedido antes de responder. */
    readSeconds: await readTime(db, i),
  };
}

/** Tempo mínimo de um conteúdo, pelo tamanho do texto e pelo tipo. */
async function readTime(db: Conn, i: LibItem): Promise<number> {
  const factors = (await getSettings(db, ['library.time_factor_pct']))['library.time_factor_pct'] as Record<
    string,
    number
  >;
  return readingSeconds(
    `${i.body} ${i.question}`,
    await getNumber(db, 'library.words_per_minute'),
    factors[i.kind] ?? 100,
    await getNumber(db, 'library.min_read_seconds'),
  );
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
    const left = p.openedAt.getTime() + (await readTime(tx, i)) * 1000 - now.getTime();
    if (left > 0)
      throw new DomainError(
        'TOO_FAST',
        `Leia o conteúdo com calma antes de responder: faltam ${Math.ceil(left / 1000)} s`,
        422,
      );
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

/**
 * Importa perguntas e conteúdos de um arquivo do dono, porque as provas nunca vão para o repositório
 * público. Tudo ou nada: um item errado cancela o arquivo e diz qual é. Repetir o envio não duplica.
 */
export async function importCareerContent(
  db: Db,
  actorId: string,
  input: {
    questions: {
      career: string;
      question: string;
      options: string[];
      correct: number;
      explanation: string;
    }[];
    library: LibraryInput[];
  },
) {
  const check = <T, R>(list: T[], what: string, fn: (v: T) => R) =>
    list.map((v, i) => {
      try {
        return fn(v);
      } catch (e) {
        if (e instanceof DomainError)
          throw new DomainError(e.code, `${what} ${i + 1}: ${e.message}`, e.status);
        throw e;
      }
    });
  const questions = check(input.questions, 'Pergunta', (q) => ({
    career: requireCareer(q.career).id,
    ...checkQuestion(q),
  }));
  const library = check(input.library, 'Conteúdo', checkLibrary);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('career-import'))`);
    const key = (career: string, text: string) => `${career}|${text.trim().toLowerCase()}`;
    const have = new Set([
      ...(
        await tx.select({ c: careerQuestions.career, t: careerQuestions.question }).from(careerQuestions)
      ).map((r) => key(r.c, r.t)),
      ...(await tx.select({ c: libraryItems.career, t: libraryItems.title }).from(libraryItems)).map(
        (r) => `lib:${key(r.c, r.t)}`,
      ),
    ]);
    const fresh = (k: string) => !have.has(k) && !!have.add(k);
    const q = questions.filter((x) => fresh(key(x.career, x.question)));
    const l = library.filter((x) => fresh(`lib:${key(x.career, x.title)}`));
    if (q.length) await tx.insert(careerQuestions).values(q);
    if (l.length) await tx.insert(libraryItems).values(l);
    const out = {
      questions: q.length,
      library: l.length,
      repeated: questions.length + library.length - q.length - l.length,
    };
    await audit(tx, actorId, 'career.content_imported', 'importacao', null, out);
    return out;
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
  // Vale entregar material à obra do bairro, carregar um navio, negociar com a população virtual ou com outro jogador, comprando ou vendendo. Entre duas
  // empresas da mesma pessoa não conta.
  return one(sql`select
      (select count(*) from npc_market_trades t join companies c on c.id = t.company_id
        where c.owner_user_id = ${userId} and t.day = ${day}::date)
      + (select count(*) from outside_sales t where t.user_id = ${userId} and t.day = ${day}::date)
      + (select count(*) from market_trades t
        join companies b on b.id = t.buyer_company_id join companies s on s.id = t.seller_company_id
        where t.day = ${day}::date and b.owner_user_id <> s.owner_user_id
          and ${userId} in (b.owner_user_id, s.owner_user_id)) as n`);
}

/**
 * A missão própria da carreira também se cumpre ganhando o jogo dela no dia (doc 43). O XP já veio
 * da partida, então o resgate por esse caminho não rende XP de novo.
 */
async function wonCareerGame(db: Conn, userId: string, m: (typeof MISSIONS)[number], day: string) {
  if (m.metric === 'career_quiz') return false;
  const codes = arcade.CAREER_GAMES.filter((g) => g.career === m.career).map((g) => `arcade.${g.id}`);
  const r = await db.execute(sql`select 1 from activity_sessions
    where user_id = ${userId} and day = ${day}::date and status = 'completed'
      and score >= ${MINIGAME_PASS_SCORE} and activity in ${codes} limit 1`);
  return r.rows.length > 0;
}

/** Por que a missão não pode ser cumprida agora (null: pode). Evita missão que parece quebrada. */
async function missionBlocked(db: Conn, userId: string, m: (typeof MISSIONS)[number]) {
  const has = async (q: ReturnType<typeof sql>) => (await db.execute(q)).rows.length > 0;
  const { metric } = m;
  if (metric === 'runs_done' || metric === 'market_trades')
    return (await has(sql`select 1 from companies
      where owner_user_id = ${userId} and status <> 'encerrada' limit 1`))
      ? null
      : 'Você precisa ter uma empresa. Abra a sua num lote do Estado, no Mundo.';
  if (metric === 'builds_done') {
    const top = ((await getSettings(db, ['cnp.build_levels']))['cnp.build_levels'] as { level: number }[])
      .map((l) => l.level)
      .reduce((a, b) => Math.max(a, b), 0);
    return (await has(sql`select 1 from plots
      where owner_user_id = ${userId} and purpose = 'residencial' and level < ${top} limit 1`))
      ? null
      : 'Sua casa já está no nível máximo: não há mais obra para fazer. Cumpra a missão do Quiz.';
  }
  if (typeof metric === 'object' && metric.activity === RESEARCH_ACTIVITY_CODE)
    return (await has(sql`select 1 from research_projects where status = 'ativo' limit 1`))
      ? null
      : 'Nenhuma pesquisa em andamento no país. A análise abre quando o governo iniciar uma.';
  return null;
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
  const paidLeft = Math.max(
    0,
    (await getNumber(db, 'limits.missions_paid_per_day')) - (await missionsPaidOn(db, userId, day)),
  );
  const rewardCents = await getNumber(db, 'rewards.mission_professional');
  const gamesOpen = (await getNumber(db, 'arcade.open')) > 0;
  const items = [];
  for (const m of MISSIONS.filter((x) => x.career === careerId)) {
    const own = await missionProgress(db, userId, m, day, tz);
    const games = arcade.CAREER_GAMES.filter((g) => g.career === m.career && m.metric !== 'career_quiz');
    const byGame = own < m.target && (await wonCareerGame(db, userId, m, day));
    const have = byGame ? m.target : own;
    items.push({
      id: m.id,
      title: m.title,
      description: m.description,
      target: m.target,
      have: Math.min(have, m.target),
      ready: have >= m.target,
      claimed: done.has(m.id),
      route: m.route ?? null,
      blocked: have >= m.target || done.has(m.id) ? null : await missionBlocked(db, userId, m),
      /** Jogos que também cumprem a missão. */
      games: gamesOpen ? games.map((g) => ({ id: g.id, title: g.title })) : [],
      xp: byGame ? 0 : xp,
      /** Quanto a missão ainda paga hoje (0: só XP). */
      rewardCents: paidLeft > 0 && (byGame || !m.paidElsewhere) ? rewardCents : 0,
    });
  }
  return { day, items };
}

/** Quantas missões já valeram Đ no dia, somando todas as carreiras. */
async function missionsPaidOn(db: Conn, userId: string, day: string): Promise<number> {
  const r = await db.execute<{ n: string }>(sql`select count(*) as n from reward_grants
    where user_id = ${userId} and day = ${day}::date and source = 'mission' and requested_cents > 0`);
  return Number(r.rows[0]?.n ?? 0);
}

/**
 * Cumpre a missão do dia: o servidor confere o progresso e dá o XP de trabalho (com teto diário).
 * A primeira missão do dia também paga Đ, dentro do teto global (doc 40, etapa 1).
 */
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
    const own = (await missionProgress(tx, userId, m, day, tz)) >= m.target;
    if (!own && !(await wonCareerGame(tx, userId, m, day)))
      throw new DomainError('MISSION_NOT_READY', 'Ainda falta cumprir o que a missão pede', 409);
    const xp = own
      ? await grantWorkXp(
          tx,
          userId,
          m.career,
          day,
          `xp:missao:${missionId}:${userId}:${day}`,
          `Missão: ${m.title}`,
        )
      : 0;
    await tx
      .insert(missionClaims)
      .values({ userId, career: m.career, missionId, day, xpGranted: xp, createdAt: now });
    await lockUserRewards(tx, userId);
    const pays =
      (!own || !m.paidElsewhere) &&
      (await missionsPaidOn(tx, userId, day)) < (await getNumber(tx, 'limits.missions_paid_per_day'));
    const reward = await grantReward(tx, {
      userId,
      day,
      source: 'mission',
      requestedCents: pays ? await getNumber(tx, 'rewards.mission_professional') : 0,
      description: m.title,
      key: `mission:${missionId}:${userId}:${day}`,
    });
    return { missionId, xpGranted: xp, capped: own && xp === 0, rewardCents: reward.grantedCents };
  });
}
