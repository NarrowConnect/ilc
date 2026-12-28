import { activitySessions, type Db, type RewardSource } from '@nd/db';
import { QUIZ_READ_SECONDS, type AcceleratorKind } from '@nd/shared';
import { randomBytes } from 'node:crypto';
import { and, eq, gt, inArray, lt, max, ne, or, sql } from 'drizzle-orm';
import { grantAccelerator } from './accelerators.js';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { grantReward, lockUserRewards, REWARD_SETTING, type GrantResult } from './rewards.js';
import { getNumber } from './settings.js';
import { gameDate } from './time.js';

/** Gerador determinístico a partir da semente: a mesma semente sempre monta a mesma partida. */
export type Rng = () => number;

export function rngFromSeed(seed: string): Rng {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Definição de uma atividade (mini jogo, quiz, missão, contrato).
 * Os mini jogos do Mundo vão se registrar aqui; o motor cuida de relógio, gabarito, teto e pagamento.
 */
export interface ActivityDefinition<Pub = unknown, Secret = unknown> {
  code: string;
  title: string;
  source: RewardSource;
  /** Abaixo disso a partida conta como concluída, mas não paga recompensa (só a renda complementar). */
  passScore?: number;
  /** Tempo mínimo de jogo: terminar antes disso é tratado como automação. */
  minSeconds: number;
  /**
   * Perguntas e provas que dizem na hora se a pessoa acertou. O gabarito precisa ter `rounds`, e a
   * correção aceitar `{ answers }`. Resposta mostrada fica gravada e não muda, e a partida passa a
   * valer: sair não devolve a do dia.
   */
  instantFeedback?: boolean;
  /** Correção de uma rodada, quando não é a de quatro opções. Lança DomainError para resposta malformada. */
  checkRound?(secret: Secret, round: number, answer: number | null): Omit<RoundCheck, 'chosen'>;
  /** Prazo máximo da partida. */
  maxSeconds: number;
  /** Monta a partida: o que o cliente vê e o gabarito que fica só no servidor. */
  start(
    rng: Rng,
    ctx: { db: Db; userId: string; now: Date; level?: number | undefined },
  ): { public: Pub; secret: Secret } | Promise<{ public: Pub; secret: Secret }>;
  /** Corrige a resposta e devolve a nota de 0 a 100. Lança DomainError para resposta malformada. */
  grade(secret: Secret, submission: unknown): Graded;
  /**
   * Chave em `settings` com quantas partidas por dia são pagas. As seguintes contam como
   * treino: valem para a renda complementar, mas não pagam Đ nem aceleradores.
   */
  dailyLimitSetting?: string;
  /** `source`: o limite soma todas as atividades da mesma fonte, contando só as que pagaram. */
  dailyLimitScope?: 'activity' | 'source';
  /** Đ pedidos ao motor. Padrão: valor-base da fonte × nota, se passar da nota mínima. */
  rewardCents?(tx: Tx, graded: Graded): number | Promise<number>;
  /** Aceleradores ganhos pela partida (parcelas). Padrão: nenhum. */
  accelerators?(graded: Graded): { kind: AcceleratorKind; units: number } | null;
  /**
   * Efeitos próprios da atividade, na mesma transação que fecha a partida (ex.: XP da carreira,
   * resultado de exame). Roda uma vez, junto com o pagamento.
   */
  onFinish?(
    tx: Tx,
    info: {
      userId: string;
      sessionId: string;
      day: string;
      now: Date;
      graded: Graded & { score: number };
      passed: boolean;
      practice: boolean;
      /** Tempo de jogo sem a leitura das correções. */
      playedMs: number;
    },
  ): Promise<void>;
  /** Partida recusada por ser rápida demais depois de a pessoa já ter visto resultados. */
  onRejected?(tx: Tx, info: { userId: string; sessionId: string; now: Date }): Promise<void>;
}

export interface Graded {
  score: number;
  feedback?: unknown;
  /** Acertos, quando a atividade é de perguntas (quizzes pagam por acerto). */
  hits?: number;
  /** Correção que fica no servidor (a Copa só a mostra depois que a edição fecha). */
  review?: unknown;
  /** Tempo que a partida enviada leva para ser jogada: chegar antes disso é automação. */
  playMs?: number;
}

/** Gabarito dos quizzes. `given` guarda as respostas já mostradas à pessoa, pela posição da pergunta. */
export interface QuizSecret {
  rounds: { correct: number; explanation: string }[];
  given?: Record<string, number | null>;
  /** Quando cada resposta chegou e quando a pessoa seguiu dali (ms), para descontar a leitura. */
  at?: Record<string, number>;
  left?: Record<string, number>;
}

/** Leitura das correções, no relógio do servidor. Cada uma desconta no máximo o tempo de leitura. */
function readingMs({ at = {}, left = {} }: QuizSecret, end: number): number {
  const last = Math.max(0, ...Object.values(at));
  return Object.entries(at).reduce((sum, [round, t]) => {
    // Sem o aviso de que seguiu, só a última correção tem fim conhecido: a entrega.
    const until = left[round] ?? (t === last ? end : t);
    return sum + Math.min(QUIZ_READ_SECONDS * 1000, Math.max(0, until - t));
  }, 0);
}
const givenOf = (secret: unknown) => (secret as QuizSecret).given;
/** Partida em que a pessoa já viu ao menos um resultado. */
const hasGiven = sql`${activitySessions.secretState}->'given' is not null`;

export class ActivityRegistry {
  private readonly defs = new Map<string, ActivityDefinition>();

  register<P, S>(def: ActivityDefinition<P, S>): this {
    if (this.defs.has(def.code)) throw new Error(`Atividade duplicada: ${def.code}`);
    if (def.minSeconds < 0 || def.maxSeconds <= def.minSeconds)
      throw new Error(`Tempos inválidos: ${def.code}`);
    this.defs.set(def.code, def as ActivityDefinition);
    return this;
  }

  get(code: string): ActivityDefinition {
    const d = this.defs.get(code);
    if (!d) throw new DomainError('ACTIVITY_NOT_FOUND', 'Atividade não encontrada', 404);
    return d;
  }

  list(): ActivityDefinition[] {
    return [...this.defs.values()];
  }
}

export interface StartedSession {
  sessionId: string;
  activity: string;
  public: unknown;
  startedAt: string;
  deadlineAt: string;
  minSeconds: number;
}

/** Começa uma partida. Uma partida aberta anterior da mesma atividade é encerrada sem pagamento. */
export async function startSession(
  db: Db,
  registry: ActivityRegistry,
  userId: string,
  code: string,
  /** `level`: fase escolhida, nos jogos com mapa; o jogo confere se ela já abriu. */
  opts: { tz: string; now?: Date; level?: number | undefined },
): Promise<StartedSession> {
  const def = registry.get(code);
  const now = opts.now ?? new Date();
  // Quem saiu no meio de um quiz depois de ver resultados: aquela partida fecha com o que respondeu.
  if (def.instantFeedback)
    await settleAnswered(
      db,
      registry,
      and(eq(activitySessions.userId, userId), eq(activitySessions.activity, code)),
      now,
    );
  const seed = randomBytes(16).toString('hex');
  const built = await def.start(rngFromSeed(seed), { db, userId, now, level: opts.level });

  return db.transaction(async (tx) => {
    await tx
      .update(activitySessions)
      .set({ status: 'expired', finishedAt: now })
      .where(
        and(
          eq(activitySessions.userId, userId),
          eq(activitySessions.activity, code),
          eq(activitySessions.status, 'open'),
        ),
      );
    const [row] = await tx
      .insert(activitySessions)
      .values({
        userId,
        activity: code,
        source: def.source,
        seed,
        publicState: built.public,
        secretState: built.secret,
        day: gameDate(now, opts.tz),
        startedAt: now,
        minFinishAt: new Date(now.getTime() + def.minSeconds * 1000),
        deadlineAt: new Date(now.getTime() + def.maxSeconds * 1000),
      })
      .returning();
    return {
      sessionId: row!.id,
      activity: code,
      public: built.public,
      startedAt: row!.startedAt.toISOString(),
      deadlineAt: row!.deadlineAt.toISOString(),
      minSeconds: def.minSeconds,
    };
  });
}

/** Tolerância para rede lenta entre o fim no aparelho e a chegada ao servidor. */
export const FINISH_GRACE_MS = 5000;

export interface FinishResult {
  sessionId: string;
  score: number;
  passed: boolean;
  /** Melhor nota anterior da pessoa nesta atividade e no mesmo nível; nulo na primeira partida. */
  previousBest: number | null;
  feedback?: unknown;
  reward: GrantResult;
  /** Partida além do limite diário pago: só treino. */
  practice: boolean;
  /** Parcelas de acelerador ganhas nesta partida. */
  accelerators: { kind: AcceleratorKind; units: number } | null;
}

/** Quantas partidas pagas da atividade ainda restam hoje (null = sem limite próprio). */
export async function paidSessionsLeft(
  db: Db | Tx,
  def: ActivityDefinition,
  userId: string,
  day: string,
  /** A partida que está sendo fechada agora, que não conta contra ela mesma. */
  current?: string,
): Promise<number | null> {
  if (!def.dailyLimitSetting) return null;
  const limit = await getNumber(db, def.dailyLimitSetting);
  // Limite somado da fonte (mini jogos comuns): só contam as partidas que pagaram.
  const shared = def.dailyLimitScope === 'source';
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(activitySessions)
    .where(
      and(
        eq(activitySessions.userId, userId),
        shared
          ? and(eq(activitySessions.source, def.source), gt(activitySessions.rewardCents, 0))
          : eq(activitySessions.activity, def.code),
        eq(activitySessions.day, day),
        eq(activitySessions.practice, false),
        // Ver o resultado de uma pergunta já gasta a partida do dia, terminando ou não.
        def.instantFeedback
          ? or(
              eq(activitySessions.status, 'completed'),
              and(
                inArray(activitySessions.status, ['open', 'expired', 'rejected']),
                hasGiven,
                current ? ne(activitySessions.id, current) : undefined,
              ),
            )
          : eq(activitySessions.status, 'completed'),
      ),
    );
  return Math.max(0, limit - (r?.n ?? 0));
}

export interface RoundCheck {
  chosen: number | null;
  correct: number;
  right: boolean;
  explanation: string;
}

/**
 * Corrige uma pergunta do quiz na hora. A primeira resposta é a que vale: pedir de novo devolve a mesma
 * correção. `answer` nulo é tempo esgotado. O tempo de leitura entra no prazo da partida.
 */
export async function answerRound(
  db: Db,
  registry: ActivityRegistry,
  userId: string,
  sessionId: string,
  round: number,
  answer: number | null,
  opts: { now?: Date } = {},
): Promise<RoundCheck> {
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const [s] = await tx
      .select()
      .from(activitySessions)
      .where(and(eq(activitySessions.id, sessionId), eq(activitySessions.userId, userId)))
      .for('update');
    if (!s) throw new DomainError('SESSION_NOT_FOUND', 'Partida não encontrada', 404);
    const def = registry.get(s.activity);
    if (!def.instantFeedback)
      throw new DomainError('NO_INSTANT_FEEDBACK', 'Esta prova só mostra o resultado no fim', 409);
    if (s.status !== 'open') throw new DomainError('SESSION_CLOSED', 'Esta partida já foi encerrada', 409);
    if (now.getTime() > s.deadlineAt.getTime() + FINISH_GRACE_MS)
      throw new DomainError('SESSION_EXPIRED', 'O tempo da partida acabou', 409);
    const secret = s.secretState as QuizSecret;
    // Partida aberta antes desta versão pode não ter as rodadas: a tela segue e a correção fica no fim.
    if (!secret.rounds?.[round]) throw new DomainError('BAD_SUBMISSION', 'Pergunta inválida', 400);
    const given = secret.given ?? {};
    const first = given[round] === undefined;
    const chosen = first ? answer : given[round]!;
    // Confere antes de gravar: resposta malformada não pode ficar presa na partida.
    const check = (def.checkRound ?? checkOption)(secret, round, chosen);
    if (first)
      await tx
        .update(activitySessions)
        .set({
          secretState: {
            ...secret,
            given: { ...given, [round]: answer },
            at: { ...secret.at, [round]: now.getTime() },
          },
          deadlineAt: new Date(s.deadlineAt.getTime() + QUIZ_READ_SECONDS * 1000),
        })
        .where(eq(activitySessions.id, s.id));
    return { chosen, ...check };
  });
}

/** Pergunta de quatro opções. */
function checkOption(secret: unknown, round: number, answer: number | null) {
  if (answer !== null && answer > 3) throw new DomainError('BAD_SUBMISSION', 'Resposta inválida', 400);
  const r = (secret as QuizSecret).rounds[round]!;
  return { correct: r.correct, right: answer === r.correct, explanation: r.explanation };
}

/** A pessoa leu a correção e seguiu. Só serve para o tempo de jogo; repetir não muda nada. */
export async function leaveRound(
  db: Db,
  userId: string,
  sessionId: string,
  round: number,
  opts: { now?: Date } = {},
): Promise<{ ok: true }> {
  const now = opts.now ?? new Date();
  return db.transaction(async (tx) => {
    const [s] = await tx
      .select()
      .from(activitySessions)
      .where(and(eq(activitySessions.id, sessionId), eq(activitySessions.userId, userId)))
      .for('update');
    if (!s) throw new DomainError('SESSION_NOT_FOUND', 'Partida não encontrada', 404);
    const secret = s.secretState as QuizSecret;
    // Aviso que chega depois da resposta seguinte já não diz quando a leitura acabou.
    const latest = Math.max(0, ...Object.values(secret.at ?? {}));
    if (s.status === 'open' && secret.at?.[round] === latest && secret.left?.[round] === undefined)
      await tx
        .update(activitySessions)
        .set({ secretState: { ...secret, left: { ...secret.left, [round]: now.getTime() } } })
        .where(eq(activitySessions.id, s.id));
    return { ok: true as const };
  });
}

/** As respostas já mostradas valem sobre as enviadas; as que faltam vêm do envio ou ficam em branco. */
function withGiven(secret: unknown, submission: unknown, settle: boolean): unknown {
  const { rounds, given } = secret as QuizSecret;
  if (!given) return submission;
  const sent = (submission as { answers?: unknown } | null | undefined)?.answers;
  if (!settle && !Array.isArray(sent)) return submission;
  return {
    answers: rounds.map((_, i) =>
      given[i] !== undefined ? given[i] : settle ? null : (sent as unknown[])[i],
    ),
  };
}

/** Fecha, com o que foi respondido, os quizzes abertos em que a pessoa já viu resultados. */
async function settleAnswered(
  db: Db,
  registry: ActivityRegistry,
  where: ReturnType<typeof and>,
  now: Date,
): Promise<number> {
  const rows = await db
    .select({ id: activitySessions.id, userId: activitySessions.userId })
    .from(activitySessions)
    .where(and(eq(activitySessions.status, 'open'), hasGiven, where));
  for (const r of rows)
    try {
      await finishSession(db, registry, r.userId, r.id, null, { now, settle: true });
    } catch (e) {
      if (!(e instanceof DomainError)) throw e;
      // Rápida demais já ficou encerrada. Se a atividade recusou a entrega (ex.: edição da Copa fechada),
      // a partida acaba aqui, para não ser tentada para sempre.
      await db
        .update(activitySessions)
        .set({ status: 'expired', finishedAt: now })
        .where(and(eq(activitySessions.id, r.id), eq(activitySessions.status, 'open')));
    }
  return rows.length;
}

/**
 * Encerra a partida e paga. Só a primeira chamada vale (a linha é travada e precisa estar `open`).
 * O valor sai da Configuração × nota; nada do que o cliente envia define quanto recebe.
 */
export async function finishSession(
  db: Db,
  registry: ActivityRegistry,
  userId: string,
  sessionId: string,
  submission: unknown,
  /** `settle`: a pessoa parou no meio de um quiz; vale só o que ela já respondeu. */
  opts: { now?: Date; settle?: boolean } = {},
): Promise<FinishResult> {
  const now = opts.now ?? new Date();
  const outcome = await db.transaction(async (tx) => {
    const [s] = await tx
      .select()
      .from(activitySessions)
      .where(and(eq(activitySessions.id, sessionId), eq(activitySessions.userId, userId)))
      .for('update');
    if (!s) throw new DomainError('SESSION_NOT_FOUND', 'Partida não encontrada', 404);
    if (s.status !== 'open') throw new DomainError('SESSION_CLOSED', 'Esta partida já foi encerrada', 409);
    const def = registry.get(s.activity);

    const close = (status: 'expired' | 'rejected') =>
      tx.update(activitySessions).set({ status, finishedAt: now }).where(eq(activitySessions.id, s.id));

    const given = def.instantFeedback ? givenOf(s.secretState) : undefined;
    const late = now.getTime() > s.deadlineAt.getTime() + FINISH_GRACE_MS;
    // Passou do prazo com respostas já mostradas: vale o que foi respondido a tempo.
    const settle = !!given && (late || !!opts.settle);
    if (late && !settle) {
      await close('expired');
      return { error: new DomainError('SESSION_EXPIRED', 'O tempo da partida acabou', 409) };
    }
    // Parou no meio: o tempo de jogo acaba na última resposta, não quando a partida foi fechada.
    const { at = {} } = s.secretState as QuizSecret;
    const end = settle && Object.keys(at).length ? Math.max(...Object.values(at)) : now.getTime();
    // Quem para no meio precisa ter levado o tempo mínimo das perguntas que respondeu.
    const share = settle ? Object.keys(given).length / (s.secretState as QuizSecret).rounds.length : 1;
    const minMs = (s.minFinishAt.getTime() - s.startedAt.getTime()) * share;
    if (now.getTime() < s.startedAt.getTime() + minMs) {
      await close('rejected');
      if (given) await def.onRejected?.(tx, { userId, sessionId: s.id, now });
      return {
        error: new DomainError('TOO_FAST', 'Partida encerrada rápido demais e não foi validada', 422),
      };
    }

    const graded = def.grade(
      s.secretState,
      given ? withGiven(s.secretState, submission, settle) : submission,
    );
    if (now.getTime() - s.startedAt.getTime() + FINISH_GRACE_MS < (graded.playMs ?? 0)) {
      await close('rejected');
      return {
        error: new DomainError('TOO_FAST', 'Partida encerrada rápido demais e não foi validada', 422),
      };
    }
    const score = Math.round(Math.min(100, Math.max(0, graded.score)));
    const passed = score >= (def.passScore ?? 60);

    // O limite diário é contado com as recompensas do cidadão travadas: duas partidas
    // terminando juntas não conseguem as duas passar pelo limite.
    await lockUserRewards(tx, userId);
    const left = await paidSessionsLeft(tx, def, userId, s.day, s.id);
    const practice = left !== null && left <= 0;

    let requested = 0;
    if (!practice && passed) {
      if (def.rewardCents) requested = await def.rewardCents(tx, { ...graded, score });
      else {
        const base = await getNumber(tx, REWARD_SETTING[def.source]);
        requested = Math.floor((base * score) / 100);
      }
    }

    let accelerators: FinishResult['accelerators'] = null;
    const acc = !practice && passed && def.accelerators ? def.accelerators({ ...graded, score }) : null;
    if (acc && acc.units > 0) {
      await grantAccelerator(tx, {
        userId,
        kind: acc.kind,
        units: acc.units,
        reason: 'quiz',
        description: def.title,
        idempotencyKey: `acc:session:${s.id}`,
        refType: 'activity_session',
        refId: s.id,
      });
      accelerators = acc;
    }

    const reward = await grantReward(tx, {
      userId,
      day: s.day,
      source: def.source,
      requestedCents: requested,
      sessionId: s.id,
      description: def.title,
    });
    const [best] = await tx
      .select({ score: max(activitySessions.score) })
      .from(activitySessions)
      .where(
        and(
          eq(activitySessions.userId, userId),
          eq(activitySessions.activity, s.activity),
          eq(activitySessions.status, 'completed'),
          sql`${activitySessions.publicState}->>'level' is not distinct from ${(s.publicState as { level?: number }).level?.toString() ?? null}`,
        ),
      );
    await tx
      .update(activitySessions)
      .set({ status: 'completed', finishedAt: now, score, rewardCents: reward.grantedCents, practice })
      .where(eq(activitySessions.id, s.id));
    if (def.onFinish)
      await def.onFinish(tx, {
        userId,
        sessionId: s.id,
        day: s.day,
        now,
        graded: { ...graded, score },
        passed,
        practice,
        playedMs: end - s.startedAt.getTime() - (given ? readingMs(s.secretState as QuizSecret, end) : 0),
      });
    return {
      result: {
        sessionId: s.id,
        score,
        passed,
        previousBest: best?.score ?? null,
        feedback: graded.feedback,
        reward,
        practice,
        accelerators,
      },
    };
  });
  // Encerrar por tempo precisa ficar gravado: por isso o erro sai depois do commit.
  if ('error' in outcome) throw outcome.error;
  return outcome.result;
}

/** Encerra partidas abandonadas (rodado pelo worker). Quiz com resultado já visto paga o que foi acertado. */
export async function expireStaleSessions(
  db: Db,
  registry: ActivityRegistry,
  now = new Date(),
): Promise<number> {
  const stale = lt(activitySessions.deadlineAt, new Date(now.getTime() - FINISH_GRACE_MS));
  const settled = await settleAnswered(db, registry, and(stale), now);
  const r = await db
    .update(activitySessions)
    .set({ status: 'expired', finishedAt: now })
    .where(and(eq(activitySessions.status, 'open'), stale))
    .returning({ id: activitySessions.id });
  return r.length + settled;
}

export interface EconomyDay {
  day: string;
  /** Saídas do Tesouro por motivo do ledger (renda, recompensas, aberturas...). */
  treasuryOutByReason: Record<string, number>;
  /** Entradas no Tesouro por motivo (tributos, lotes, obras, insumos...). */
  treasuryInByReason: Record<string, number>;
  /** Recompensas por fonte: o que valeriam e o que foi pago depois do teto. */
  rewardsBySource: Record<string, { requested: number; granted: number; count: number }>;
}

/** Painel de economia: quanto o Tesouro emitiu por dia e por fonte. */
export async function economyReport(db: Db, opts: { days: number; tz: string; now?: Date }) {
  const today = gameDate(opts.now ?? new Date(), opts.tz);
  const from = sql`(${today}::date - ${opts.days - 1}::int)`;
  const out = await db.execute<{ day: string; reason: string; total: string }>(sql`
    select to_char((le.created_at at time zone ${opts.tz})::date, 'YYYY-MM-DD') as day, le.reason, sum(le.amount_cents) as total
    from ledger_entries le join accounts a on a.id = le.debit_account_id and a.code = 'treasury'
    where (le.created_at at time zone ${opts.tz})::date >= ${from}
    group by 1, 2`);
  const inn = await db.execute<{ day: string; reason: string; total: string }>(sql`
    select to_char((le.created_at at time zone ${opts.tz})::date, 'YYYY-MM-DD') as day, le.reason, sum(le.amount_cents) as total
    from ledger_entries le join accounts a on a.id = le.credit_account_id and a.code = 'treasury'
    where (le.created_at at time zone ${opts.tz})::date >= ${from}
    group by 1, 2`);
  const rw = await db.execute<{
    day: string;
    source: string;
    requested: string;
    granted: string;
    n: string;
  }>(sql`
    select to_char(day, 'YYYY-MM-DD') as day, source, sum(requested_cents) as requested, sum(granted_cents) as granted, count(*) as n
    from reward_grants where day >= ${from} group by 1, 2`);

  const days = new Map<string, EconomyDay>();
  const at = (d: string) => {
    let e = days.get(d);
    if (!e)
      days.set(d, (e = { day: d, treasuryOutByReason: {}, treasuryInByReason: {}, rewardsBySource: {} }));
    return e;
  };
  for (const r of out.rows) at(r.day).treasuryOutByReason[r.reason] = Number(r.total);
  for (const r of inn.rows) at(r.day).treasuryInByReason[r.reason] = Number(r.total);
  for (const r of rw.rows)
    at(r.day).rewardsBySource[r.source] = {
      requested: Number(r.requested),
      granted: Number(r.granted),
      count: Number(r.n),
    };

  const bal = await db.execute<{ code: string; balance: string }>(sql`
    select a.code, b.balance_cents as balance from accounts a join account_balances b on b.account_id = a.id
    where a.code in ('treasury', 'bcd_issuance')`);
  const byCode = Object.fromEntries(bal.rows.map((r) => [r.code, Number(r.balance)]));
  return {
    today,
    treasuryBalanceCents: byCode.treasury ?? 0,
    issuedCents: -(byCode.bcd_issuance ?? 0),
    days: [...days.values()].sort((a, b) => b.day.localeCompare(a.day)),
  };
}
