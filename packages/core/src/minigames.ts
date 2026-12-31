import { pickLevel, registerArcade } from './arcade.js';
import { drawFresh, seenTexts, shuffle } from './seen.js';
import { registerIncidents } from './incidents.js';
import { registerCareerActivities } from './careers.js';
import { copaActivity } from './copa.js';
import { analiseActivity } from './research-activity.js';
import { auditLog, minigameItems, type Db } from '@nd/db';
import {
  CONTENT_GAMES,
  CONTENT_SCHEMAS,
  COPA_BANK,
  DAILY_QUIZ_BANK,
  DECISIONS,
  DESPACHO_LEVELS,
  DESPACHO_BANK,
  EMBLEMS,
  MEMORIA_LEVELS,
  memoriaSwap,
  MINIGAME_REWARD,
  MINIGAMES,
  QUIZ_BANK,
  memoryScore,
  minigameSeconds,
  type ContentGame,
  type Decision,
  type DespachoItem,
  type QuizItem,
} from '@nd/shared';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { ActivityDefinition, ActivityRegistry, QuizSecret } from './activities.js';
import { getNumber } from './settings.js';
import { DomainError } from './errors.js';
import { convoyActivity, messageActivity, routeActivity, touchActivity } from './war.js';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

const noContent = () =>
  new DomainError(
    'MINIGAME_NO_CONTENT',
    'Este mini jogo ainda não tem conteúdo suficiente. Avise a administração.',
    409,
  );
/** Itens ativos do banco. A ordem é fixa (por id), então a semente e o que já saiu decidem a partida. */
async function activeItems<T>(db: Db, game: ContentGame): Promise<T[]> {
  const rows = await db
    .select({ payload: minigameItems.payload })
    .from(minigameItems)
    .where(and(eq(minigameItems.game, game), eq(minigameItems.active, true)))
    .orderBy(asc(minigameItems.id));
  return rows.map((r) => r.payload as T);
}

const badSubmission = () => new DomainError('BAD_SUBMISSION', 'Resposta da partida em formato inválido', 400);

function answersOf<T>(submission: unknown, key: string, n: number, ok: (v: unknown) => v is T): (T | null)[] {
  const list = (submission as Record<string, unknown> | null)?.[key];
  if (!Array.isArray(list) || list.length !== n) throw badSubmission();
  return list.map((v) => {
    if (v === null) return null;
    if (!ok(v)) throw badSubmission();
    return v;
  });
}

const percent = (right: number, total: number) => Math.round((right / total) * 100);

// ───────────────────────────── Quiz ─────────────────────────────

export interface QuizPublic {
  secondsPerRound: number;
  /** `topic` e `fresh` (a pessoa nunca viu) são só do que a tela mostra em volta da pergunta. */
  rounds: { question: string; options: string[]; topic?: string; fresh?: boolean }[];
}

function makeQuiz(id: 'quiz' | 'quiz_diario'): ActivityDefinition<QuizPublic, QuizSecret> {
  const m = MINIGAMES[id];
  const rule = MINIGAME_REWARD[id];
  return {
    code: m.code,
    title: m.title,
    source: m.source,
    passScore: rule.passScore,
    instantFeedback: true,
    minSeconds: m.minSeconds,
    maxSeconds: minigameSeconds(id),
    dailyLimitSetting: rule.dailyLimit,
    async start(rng, { db, userId }) {
      const all = await activeItems<QuizItem>(db, id);
      if (all.length < m.rounds) throw noContent();
      const seen = await seenTexts(db, userId, m.code);
      const items = drawFresh(rng, all, m.rounds, (q) => q.question, seen);
      const pub: QuizPublic['rounds'] = [];
      const secret: QuizSecret['rounds'] = [];
      for (const it of items) {
        const order = shuffle(rng, [0, 1, 2, 3]);
        pub.push({
          question: it.question,
          options: order.map((i) => it.options[i]!),
          ...(it.topic ? { topic: it.topic } : {}),
          // Na primeira partida tudo é novo: o selo só ajuda quem já jogou.
          ...(seen.length && !seen.includes(it.question) ? { fresh: true } : {}),
        });
        secret.push({ correct: order.indexOf(it.correct), explanation: it.explanation });
      }
      return { public: { secondsPerRound: m.secondsPerRound, rounds: pub }, secret: { rounds: secret } };
    },
    grade(secret, submission) {
      const isIdx = (v: unknown): v is number =>
        Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 3;
      const answers = answersOf(submission, 'answers', secret.rounds.length, isIdx);
      const feedback = secret.rounds.map((r, i) => ({
        chosen: answers[i],
        correct: r.correct,
        right: answers[i] === r.correct,
        explanation: r.explanation,
      }));
      const hits = feedback.filter((f) => f.right).length;
      return { score: percent(hits, feedback.length), feedback, hits };
    },
    // Quiz Diário: Đ por acerto. Constitucional: só aceleradores (decisão de 18/12/2026).
    rewardCents:
      rule.kind === 'democratas_por_acerto'
        ? async (tx, g) => (g.hits ?? 0) * (await getNumber(tx, 'rewards.quiz_daily_per_hit'))
        : () => 0,
    accelerators:
      rule.kind === 'aceleradores'
        ? (g) => (g.hits ? { kind: 'universal', units: g.hits } : null)
        : undefined,
  };
}

/** Quiz Constitucional (Escola): a Constituição fictícia; dá aceleradores universais. */
export const quizActivity = makeQuiz('quiz');
/** Quiz Diário (Escola): conhecimentos gerais do mundo real; paga Đ por acerto. */
export const dailyQuizActivity = makeQuiz('quiz_diario');

// ─────────────────────────── Despacho ───────────────────────────

export interface DespachoPublic {
  level: number;
  /** O que dá para responder neste nível, na ordem de DECISIONS. */
  choices: number;
  secondsPerRound: number;
  cases: { title: string; request: string; facts: string[]; rule: string }[];
}
interface DespachoSecret {
  cases: { decision: Decision; explanation: string }[];
  /** O mesmo gabarito, com a decisão pela posição em DECISIONS. */
  rounds: QuizSecret['rounds'];
}

export const despachoActivity: ActivityDefinition<DespachoPublic, DespachoSecret> = {
  code: MINIGAMES.despacho.code,
  title: MINIGAMES.despacho.title,
  source: MINIGAMES.despacho.source,
  passScore: MINIGAME_REWARD.despacho.passScore,
  dailyLimitSetting: 'limits.minigames_per_day',
  dailyLimitScope: 'source',
  instantFeedback: true,
  checkRound(secret, round, answer) {
    if (answer !== null && !DECISIONS[answer]) throw badSubmission();
    const r = secret.rounds[round]!;
    return { correct: r.correct, right: answer === r.correct, explanation: r.explanation };
  },
  minSeconds: MINIGAMES.despacho.minSeconds,
  maxSeconds: minigameSeconds('despacho'),
  async start(rng, { db, userId, level: want }) {
    const level = await pickLevel(db, userId, 'despacho', want);
    const { seconds, missing } = DESPACHO_LEVELS[level - 1]!;
    const all = await activeItems<DespachoItem>(db, 'despacho');
    const seen = await seenTexts(db, userId, MINIGAMES.despacho.code);
    const draw = (list: DespachoItem[], n: number) => {
      if (list.length < n) throw noContent();
      return drawFresh(rng, list, n, (c) => c.title, seen);
    };
    const lacks = (c: DespachoItem) => c.decision === 'completar';
    // Pode vir um a mais do que o do nível: contar os casos não entrega a resposta.
    const pool = all.filter(lacks);
    const some = Math.min(pool.length, missing && missing + Math.floor(rng() * 2));
    const items = shuffle(rng, [
      ...draw(pool, some),
      ...draw(
        all.filter((c) => !lacks(c)),
        MINIGAMES.despacho.rounds - some,
      ),
    ]);
    return {
      public: {
        level,
        choices: missing ? 3 : 2,
        secondsPerRound: seconds,
        cases: items.map(({ title, request, facts, rule }) => ({ title, request, facts, rule })),
      },
      secret: {
        cases: items.map(({ decision, explanation }) => ({ decision, explanation })),
        rounds: items.map(({ decision, explanation }) => ({
          correct: DECISIONS.indexOf(decision),
          explanation,
        })),
      },
    };
  },
  grade(secret, submission) {
    const isDecision = (v: unknown): v is Decision => (DECISIONS as readonly unknown[]).includes(v);
    // `answers` traz a posição em DECISIONS; `decisions` é o formato das telas antigas.
    const sent = (submission as { answers?: unknown } | null)?.answers;
    const list = Array.isArray(sent)
      ? { decisions: sent.map((v) => (v === null ? null : DECISIONS[v as number])) }
      : submission;
    const decisions = answersOf(list, 'decisions', secret.cases.length, isDecision);
    const feedback = secret.cases.map((c, i) => ({
      chosen: decisions[i],
      correct: c.decision,
      right: decisions[i] === c.decision,
      explanation: c.explanation,
    }));
    return { score: percent(feedback.filter((f) => f.right).length, feedback.length), feedback };
  },
};

// ─────────────────────────── Memória ────────────────────────────

export interface MemoriaPublic {
  level: number;
  seconds: number;
  /** Semente das trocas de lugar e a cada quantas jogadas acontecem (0 = nunca). */
  seed: number;
  every: number;
  /** As cartas, cada uma com o id do emblema. */
  cards: string[];
}
interface MemoriaSecret {
  cards: string[];
  seed: number;
  every: number;
  slack: number;
}

/**
 * A memória manda o tabuleiro ao aparelho (as cartas viram na hora, sem ida ao servidor).
 * O servidor refaz as jogadas enviadas, confere cada uma e calcula a nota; o tempo mínimo
 * e o teto diário limitam abuso. Essa limitação está registrada em docs/10_MINI_JOGOS.md.
 */
export const memoriaActivity: ActivityDefinition<MemoriaPublic, MemoriaSecret> = {
  code: MINIGAMES.memoria.code,
  title: MINIGAMES.memoria.title,
  source: MINIGAMES.memoria.source,
  passScore: MINIGAME_REWARD.memoria.passScore,
  dailyLimitSetting: 'limits.minigames_per_day',
  dailyLimitScope: 'source',
  minSeconds: MINIGAMES.memoria.minSeconds,
  maxSeconds: minigameSeconds('memoria'),
  async start(rng, { db, userId, level: want }) {
    const level = await pickLevel(db, userId, 'memoria', want);
    const { pairs, seconds, every, slack } = MEMORIA_LEVELS[level - 1]!;
    const ids = shuffle(rng, EMBLEMS)
      .slice(0, pairs)
      .map((e) => e.id as string);
    const cards = shuffle(rng, [...ids, ...ids]);
    const seed = Math.floor(rng() * 1e9);
    return { public: { level, seconds, seed, every, cards }, secret: { cards, seed, every, slack } };
  },
  grade(secret, submission) {
    const flips = (submission as { flips?: unknown } | null)?.flips;
    const cards = [...secret.cards];
    const n = cards.length;
    if (!Array.isArray(flips) || flips.length % 2 !== 0 || flips.length > n * 10) throw badSubmission();
    const matched = new Set<number>();
    let moves = 0;
    for (let i = 0; i < flips.length; i += 2) {
      const a = flips[i] as unknown;
      const b = flips[i + 1] as unknown;
      const valid = (v: unknown): v is number =>
        Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;
      if (!valid(a) || !valid(b) || a === b || matched.has(a) || matched.has(b)) throw badSubmission();
      moves++;
      if (cards[a] === cards[b]) matched.add(a).add(b);
      const swap = memoriaSwap(secret.seed, moves, secret.every, n, matched);
      if (swap) [cards[swap[0]], cards[swap[1]]] = [cards[swap[1]]!, cards[swap[0]]!];
    }
    const pairs = matched.size / 2;
    return {
      score: memoryScore(pairs, moves, n / 2, secret.slack),
      feedback: { pairs, moves, totalPairs: n / 2 },
    };
  },
};

export function registerMinigames(registry: ActivityRegistry): ActivityRegistry {
  registry
    .register(dailyQuizActivity)
    .register(quizActivity)
    .register(despachoActivity)
    .register(memoriaActivity)
    .register(analiseActivity)
    .register(copaActivity)
    .register(routeActivity)
    .register(convoyActivity)
    .register(messageActivity)
    .register(touchActivity);
  registerArcade(registry);
  registerIncidents(registry);
  return registerCareerActivities(registry);
}

// ──────────────────────── Conteúdo (admin) ──────────────────────

export interface MinigameItem {
  id: string;
  game: ContentGame;
  code: string | null;
  payload: QuizItem | DespachoItem;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

function toItem(r: typeof minigameItems.$inferSelect): MinigameItem {
  return {
    id: r.id,
    game: r.game as ContentGame,
    code: r.code,
    payload: r.payload as QuizItem | DespachoItem,
    active: r.active,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function parsePayload(game: ContentGame, payload: unknown): QuizItem | DespachoItem {
  const r = CONTENT_SCHEMAS[game].safeParse(payload);
  if (!r.success) {
    const where = r.error.issues[0]?.path.join('.') || 'item';
    throw new DomainError('INVALID_ITEM', `Conteúdo inválido em "${where}"`, 400);
  }
  return r.data;
}

async function audit(
  tx: Tx | Db,
  actorId: string | null,
  action: string,
  id: string | null,
  old?: unknown,
  now?: unknown,
) {
  await tx.insert(auditLog).values({
    actorId,
    actorKind: actorId ? 'user' : 'system',
    action,
    entity: 'minigame_item',
    entityId: id,
    oldData: old,
    newData: now,
  });
}

export async function listMinigameItems(db: Db, game?: ContentGame): Promise<MinigameItem[]> {
  const rows = await db
    .select()
    .from(minigameItems)
    .where(game ? eq(minigameItems.game, game) : undefined)
    .orderBy(asc(minigameItems.game), asc(minigameItems.createdAt), asc(minigameItems.code));
  return rows.map(toItem);
}

export async function createMinigameItem(
  db: Db,
  actorId: string,
  game: ContentGame,
  payload: unknown,
): Promise<MinigameItem> {
  const data = parsePayload(game, payload);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(minigameItems)
      .values({ game, payload: data, createdBy: actorId })
      .returning();
    await audit(tx, actorId, 'minigame.item_created', row!.id, undefined, row);
    return toItem(row!);
  });
}

export async function updateMinigameItem(
  db: Db,
  actorId: string,
  id: string,
  patch: { payload?: unknown; active?: boolean },
): Promise<MinigameItem> {
  return db.transaction(async (tx) => {
    const [cur] = await tx.select().from(minigameItems).where(eq(minigameItems.id, id)).for('update');
    if (!cur) throw new DomainError('ITEM_NOT_FOUND', 'Item não encontrado', 404);
    const payload =
      patch.payload === undefined ? undefined : parsePayload(cur.game as ContentGame, patch.payload);
    const [row] = await tx
      .update(minigameItems)
      .set({
        ...(payload ? { payload } : {}),
        ...(patch.active === undefined ? {} : { active: patch.active }),
        updatedAt: sql`now()`,
      })
      .where(eq(minigameItems.id, id))
      .returning();
    await audit(tx, actorId, 'minigame.item_updated', id, cur, row);
    return toItem(row!);
  });
}

/**
 * Carrega o banco inicial. Idempotente pelo código: itens já carregados (mesmo editados ou
 * desativados) não mudam; só entram os que faltam. `actorId` nulo = carga do sistema na subida.
 */
export async function loadMinigameBank(db: Db, actorId: string | null): Promise<number> {
  return db.transaction(async (tx) => {
    const values = [
      ...QUIZ_BANK.map(({ code, ...p }) => ({ game: 'quiz', code, payload: p, createdBy: actorId })),
      ...DAILY_QUIZ_BANK.map(({ code, ...p }) => ({
        game: 'quiz_diario',
        code,
        payload: p,
        createdBy: actorId,
      })),
      ...COPA_BANK.map(({ code, ...p }) => ({ game: 'copa', code, payload: p, createdBy: actorId })),
      ...DESPACHO_BANK.map(({ code, ...p }) => ({ game: 'despacho', code, payload: p, createdBy: actorId })),
    ];
    const added = await tx
      .insert(minigameItems)
      .values(values)
      .onConflictDoNothing({ target: minigameItems.code })
      .returning({ id: minigameItems.id });
    await audit(tx, actorId, 'minigame.bank_loaded', null, undefined, { added: added.length });
    return added.length;
  });
}

/**
 * Na subida, carrega o que falta do banco inicial: jogo sem nenhum item ou perguntas novas que vieram na
 * versão. Como a carga é idempotente pelo código, item editado ou desativado pelo admin não muda.
 */
export async function seedMinigameBankIfEmpty(db: Db): Promise<number> {
  const rows = await db.select({ code: minigameItems.code }).from(minigameItems);
  const have = new Set(rows.map((r) => r.code));
  const bank = [...QUIZ_BANK, ...DAILY_QUIZ_BANK, ...COPA_BANK, ...DESPACHO_BANK];
  return bank.every((q) => have.has(q.code)) ? 0 : loadMinigameBank(db, null);
}

/** Quantos itens ativos cada jogo tem: a tela usa para avisar quando falta conteúdo. */
export async function minigameContentStats(db: Db): Promise<Record<ContentGame, number>> {
  const rows = await db
    .select({ game: minigameItems.game, n: sql<number>`count(*)::int` })
    .from(minigameItems)
    .where(eq(minigameItems.active, true))
    .groupBy(minigameItems.game);
  const out = Object.fromEntries(CONTENT_GAMES.map((g) => [g, 0])) as Record<ContentGame, number>;
  for (const r of rows) out[r.game as ContentGame] = r.n;
  return out;
}
