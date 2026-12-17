import { auditLog, minigameItems, type Db } from '@nd/db';
import {
  CONTENT_SCHEMAS,
  DECISIONS,
  DESPACHO_BANK,
  EMBLEMS,
  MINIGAME_PASS_SCORE,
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
import type { ActivityDefinition, ActivityRegistry, Rng } from './activities.js';
import { DomainError } from './errors.js';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

function shuffle<T>(rng: Rng, list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Sorteia `n` itens ativos do banco. A ordem do banco é fixa (por id), então a semente decide a partida. */
async function drawItems<T>(db: Db, game: ContentGame, n: number, rng: Rng): Promise<T[]> {
  const rows = await db
    .select({ payload: minigameItems.payload })
    .from(minigameItems)
    .where(and(eq(minigameItems.game, game), eq(minigameItems.active, true)))
    .orderBy(asc(minigameItems.id));
  if (rows.length < n)
    throw new DomainError(
      'MINIGAME_NO_CONTENT',
      'Este mini jogo ainda não tem conteúdo suficiente. Avise a administração.',
      409,
    );
  return shuffle(rng, rows)
    .slice(0, n)
    .map((r) => r.payload as T);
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
  rounds: { question: string; options: string[] }[];
}
interface QuizSecret {
  rounds: { correct: number; explanation: string }[];
}

export const quizActivity: ActivityDefinition<QuizPublic, QuizSecret> = {
  code: MINIGAMES.quiz.code,
  title: MINIGAMES.quiz.title,
  source: MINIGAMES.quiz.source,
  passScore: MINIGAME_PASS_SCORE,
  minSeconds: MINIGAMES.quiz.minSeconds,
  maxSeconds: minigameSeconds('quiz'),
  async start(rng, { db }) {
    const items = await drawItems<QuizItem>(db, 'quiz', MINIGAMES.quiz.rounds, rng);
    const pub: QuizPublic['rounds'] = [];
    const secret: QuizSecret['rounds'] = [];
    for (const it of items) {
      const order = shuffle(rng, [0, 1, 2, 3]);
      pub.push({ question: it.question, options: order.map((i) => it.options[i]!) });
      secret.push({ correct: order.indexOf(it.correct), explanation: it.explanation });
    }
    return {
      public: { secondsPerRound: MINIGAMES.quiz.secondsPerRound, rounds: pub },
      secret: { rounds: secret },
    };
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
    return { score: percent(feedback.filter((f) => f.right).length, feedback.length), feedback };
  },
};

// ─────────────────────────── Despacho ───────────────────────────

export interface DespachoPublic {
  secondsPerRound: number;
  cases: { title: string; request: string; facts: string[]; rule: string }[];
}
interface DespachoSecret {
  cases: { decision: Decision; explanation: string }[];
}

export const despachoActivity: ActivityDefinition<DespachoPublic, DespachoSecret> = {
  code: MINIGAMES.despacho.code,
  title: MINIGAMES.despacho.title,
  source: MINIGAMES.despacho.source,
  passScore: MINIGAME_PASS_SCORE,
  minSeconds: MINIGAMES.despacho.minSeconds,
  maxSeconds: minigameSeconds('despacho'),
  async start(rng, { db }) {
    const items = await drawItems<DespachoItem>(db, 'despacho', MINIGAMES.despacho.rounds, rng);
    return {
      public: {
        secondsPerRound: MINIGAMES.despacho.secondsPerRound,
        cases: items.map(({ title, request, facts, rule }) => ({ title, request, facts, rule })),
      },
      secret: { cases: items.map(({ decision, explanation }) => ({ decision, explanation })) },
    };
  },
  grade(secret, submission) {
    const isDecision = (v: unknown): v is Decision => (DECISIONS as readonly unknown[]).includes(v);
    const decisions = answersOf(submission, 'decisions', secret.cases.length, isDecision);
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
  seconds: number;
  /** As 16 cartas, cada uma com o id do emblema. */
  cards: string[];
}
interface MemoriaSecret {
  cards: string[];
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
  passScore: MINIGAME_PASS_SCORE,
  minSeconds: MINIGAMES.memoria.minSeconds,
  maxSeconds: minigameSeconds('memoria'),
  start(rng) {
    const ids = EMBLEMS.slice(0, MINIGAMES.memoria.rounds).map((e) => e.id as string);
    const cards = shuffle(rng, [...ids, ...ids]);
    return { public: { seconds: minigameSeconds('memoria'), cards }, secret: { cards } };
  },
  grade(secret, submission) {
    const flips = (submission as { flips?: unknown } | null)?.flips;
    const n = secret.cards.length;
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
      if (secret.cards[a] === secret.cards[b]) matched.add(a).add(b);
    }
    const pairs = matched.size / 2;
    return {
      score: memoryScore(pairs, moves, n / 2),
      feedback: { pairs, moves, totalPairs: n / 2 },
    };
  },
};

export function registerMinigames(registry: ActivityRegistry): ActivityRegistry {
  return registry.register(quizActivity).register(despachoActivity).register(memoriaActivity);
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

/** Na primeira subida (tabela vazia), carrega o banco inicial para os jogos já abrirem com conteúdo. */
export async function seedMinigameBankIfEmpty(db: Db): Promise<number> {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(minigameItems);
  return r!.n > 0 ? 0 : loadMinigameBank(db, null);
}

/** Quantos itens ativos cada jogo tem: a tela usa para avisar quando falta conteúdo. */
export async function minigameContentStats(db: Db): Promise<Record<ContentGame, number>> {
  const rows = await db
    .select({ game: minigameItems.game, n: sql<number>`count(*)::int` })
    .from(minigameItems)
    .where(eq(minigameItems.active, true))
    .groupBy(minigameItems.game);
  const out: Record<ContentGame, number> = { quiz: 0, despacho: 0 };
  for (const r of rows) out[r.game as ContentGame] = r.n;
  return out;
}
