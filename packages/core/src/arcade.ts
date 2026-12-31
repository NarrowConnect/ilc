import { activitySessions, careerMembers, users, xpEvents, type Db } from '@nd/db';
import {
  arcade,
  careerById,
  LEVEL_MINIGAMES,
  MINIGAME_PASS_SCORE,
  MINIGAMES,
  minigameByCode,
} from '@nd/shared';
import { and, desc, eq, inArray, max, sql } from 'drizzle-orm';
import type { ActivityDefinition, ActivityRegistry } from './activities.js';
import { grantXp } from './careers.js';
import { DomainError } from './errors.js';
import { phaseBoard, phaseMap, phaseSave } from './phases.js';
import { getNumber } from './settings.js';

type Conn = Pick<Db, 'select'>;

/**
 * Novos mini jogos (doc 41) no motor de atividades: o servidor monta a partida, o aparelho joga
 * sozinho e devolve só os toques, e o servidor refaz tudo com as mesmas regras para dar a nota.
 */
export interface ArcadePublic {
  level: arcade.ArcadeLevel;
  board: unknown;
}
export interface ArcadeSecret {
  board: unknown;
  key: unknown;
}

/** Código gravado na partida. Despacho e Memória têm níveis, mas nasceram antes e guardam o código deles. */
export const arcadeCode = (id: string) =>
  id in MINIGAMES ? MINIGAMES[id as keyof typeof MINIGAMES].code : `arcade.${id}`;
const gameOf = (code: string) => minigameByCode(code) ?? code.slice('arcade.'.length);
/** Todos os jogos com cinco níveis. */
const LEVELLED = [...arcade.ALL_ARCADE.filter((g) => !g.phases).map((g) => g.id), ...LEVEL_MINIGAMES];

/** Melhor nota da pessoa em cada nível, do 1 ao 5, por jogo. Jogo nunca jogado não aparece. */
export async function arcadeBests(db: Conn, userId: string, id?: string): Promise<Map<string, number[]>> {
  const level = sql<number>`(${activitySessions.publicState}->>'level')::int`;
  const codes = (id ? [id] : LEVELLED).map(arcadeCode);
  const rows = await db
    .select({ code: activitySessions.activity, level, best: max(activitySessions.score) })
    .from(activitySessions)
    .where(
      and(
        eq(activitySessions.userId, userId),
        inArray(activitySessions.activity, codes),
        eq(activitySessions.status, 'completed'),
      ),
    )
    // Pela posição: a mesma expressão escrita duas vezes viraria dois parâmetros diferentes.
    .groupBy(activitySessions.activity, sql`2`);
  const out = new Map<string, number[]>();
  for (const r of rows) {
    const game = gameOf(r.code);
    const list = out.get(game) ?? arcade.ARCADE_LEVELS.map(() => 0);
    if (r.level >= 1 && r.level <= list.length) list[r.level - 1] = r.best ?? 0;
    out.set(game, list);
  }
  return out;
}

/** Últimas partidas de cada jogo, da mais antiga para a mais nova: dizem se a pessoa está falhando muito. */
export async function arcadeRecent(db: Conn, userId: string, id?: string) {
  const codes = (id ? [id] : LEVELLED).map(arcadeCode);
  const rows = await db
    .select({
      code: activitySessions.activity,
      level: sql<number>`(${activitySessions.publicState}->>'level')::int`,
      score: activitySessions.score,
    })
    .from(activitySessions)
    .where(
      and(
        eq(activitySessions.userId, userId),
        inArray(activitySessions.activity, codes),
        eq(activitySessions.status, 'completed'),
      ),
    )
    .orderBy(desc(activitySessions.startedAt))
    .limit(id ? 12 : 200);
  const out = new Map<string, { level: number; score: number }[]>();
  for (const r of rows.reverse()) {
    const game = gameOf(r.code);
    out.set(game, [...(out.get(game) ?? []), { level: r.level, score: r.score ?? 0 }].slice(-12));
  }
  return out;
}

/** Nível mais alto aberto: abre com nota alta no anterior e sai do histórico, nunca do aparelho. */
export async function arcadeLevel(db: Db, userId: string, id: string): Promise<arcade.ArcadeLevel> {
  // Em jogo com mapa, o nível é a fase aberta.
  if (arcade.arcadeGame(id)?.phases) return (await phaseMap(db, userId, id)).open as arcade.ArcadeLevel;
  return arcade.openLevel((await arcadeBests(db, userId, id)).get(id) ?? []);
}

/** Interruptor da Configuração. A administração entra mesmo desligado, para testar. */
export async function arcadeOpen(db: Db, userId: string): Promise<boolean> {
  if ((await getNumber(db, 'arcade.open')) > 0) return true;
  const [u] = await db.select({ roles: users.roles }).from(users).where(eq(users.id, userId));
  return !!u?.roles.includes('admin');
}

/** Jogo de carreira (doc 43): só quem está ativo nela joga; licença e saída fecham o jogo. */
export async function inCareer(db: Conn, userId: string, career: string): Promise<boolean> {
  const [m] = await db
    .select({ status: careerMembers.status })
    .from(careerMembers)
    .where(and(eq(careerMembers.userId, userId), eq(careerMembers.career, career)));
  return m?.status === 'ativo';
}
const xpKey = (id: string, userId: string, day: string) => `xp:jogo:${id}:${userId}:${day}`;
/** O jogo já rendeu XP hoje? */
export async function careerGameDone(db: Conn, userId: string, id: string, day: string): Promise<boolean> {
  const [e] = await db
    .select({ id: xpEvents.id })
    .from(xpEvents)
    .where(eq(xpEvents.idempotencyKey, xpKey(id, userId, day)));
  return !!e;
}

/**
 * Nível da partida: o escolhido, se já abriu; sem escolha, o que o jogo oferece, que desce um quando a
 * pessoa falha muito. `most` é o teto de quem usa o jogo em outro lugar (Chamados).
 */
export async function pickLevel(
  db: Db,
  userId: string,
  id: string,
  want?: number,
  most = 5,
): Promise<arcade.ArcadeLevel> {
  const open = Math.min(most, await arcadeLevel(db, userId, id));
  if (want !== undefined && want > open)
    throw new DomainError('LEVEL_LOCKED', 'Faça 80% no nível anterior para abrir este', 409);
  if (want !== undefined || arcade.arcadeGame(id)?.phases) return (want ?? open) as arcade.ArcadeLevel;
  const [bests, recent] = await Promise.all([arcadeBests(db, userId, id), arcadeRecent(db, userId, id)]);
  return Math.min(open, arcade.offerLevel(bests.get(id) ?? [], recent.get(id) ?? [])) as arcade.ArcadeLevel;
}

/**
 * Monta a partida no nível escolhido entre os abertos; sem escolha, no mais alto. Os chamados da
 * cidade usam os mesmos jogos (doc 53), com um nível máximo (`most`).
 */
export async function arcadeBoard(
  db: Db,
  userId: string,
  g: arcade.ArcadeGame,
  rng: arcade.Rand,
  { level: want, most, theme }: { level?: number; most?: number; theme?: string } = {},
): Promise<{ public: ArcadePublic; secret: ArcadeSecret }> {
  const level = await pickLevel(db, userId, g.id, want, most);
  const { pub, secret } = g.setup(rng, level, theme);
  return { public: { level, board: pub }, secret: { board: pub, key: secret } };
}

/** Refaz a partida a partir dos toques enviados e dá a nota. */
export function arcadeGrade(g: arcade.ArcadeGame, secret: ArcadeSecret, submission: unknown) {
  const moves = (submission as { moves?: unknown } | null)?.moves;
  try {
    const o = g.replay(secret.board, secret.key, moves);
    return { score: o.score, playMs: o.playMs, feedback: { ...o.summary, review: o.review } };
  } catch (e) {
    if (e instanceof arcade.BadPlay)
      throw new DomainError('BAD_SUBMISSION', 'Resposta da partida em formato inválido', 400);
    throw e;
  }
}

function arcadeActivity(g: arcade.ArcadeGame): ActivityDefinition<ArcadePublic, ArcadeSecret> {
  return {
    code: arcadeCode(g.id),
    title: g.title,
    source: 'minigame',
    passScore: MINIGAME_PASS_SCORE,
    ...(g.career
      ? {
          // Jogo de carreira não paga Đ: rende XP na primeira partida do dia que passa da nota.
          rewardCents: () => 0,
          async onFinish(tx, info) {
            if (!info.passed) return;
            await grantXp(tx, {
              userId: info.userId,
              career: g.career!,
              source: 'trabalho',
              xp: await getNumber(tx, 'xp.career_game'),
              day: info.day,
              key: xpKey(g.id, info.userId, info.day),
              description: `Jogo da carreira: ${g.title}`,
            });
          },
        }
      : {
          // As mesmas partidas pagas dos mini jogos de hoje: jogo novo não emite Đ a mais por dia.
          dailyLimitSetting: 'limits.minigames_per_day',
          dailyLimitScope: 'source',
          ...(g.phases
            ? { onFinish: (tx, info) => phaseSave(tx, info.userId, g.id, info.graded.feedback, info.now) }
            : {}),
        }),
    minSeconds: g.minSeconds,
    maxSeconds: g.maxSeconds + arcade.ARCADE_SLACK_SECONDS,
    async start(rng, { db, userId, level }) {
      if (!(await arcadeOpen(db, userId)))
        throw new DomainError('GAME_CLOSED', 'Este jogo está fechado no momento', 409);
      if (g.career && !(await inCareer(db, userId, g.career)))
        throw new DomainError(
          'CAREER_NOT_MEMBER',
          `Este jogo é de quem está na carreira ${careerById(g.career)!.name}`,
          403,
        );
      if (g.phases) {
        const board = await phaseBoard(db, userId, g.id, rng, level);
        return {
          public: { level: board.phase as arcade.ArcadeLevel, board },
          secret: { board, key: null },
        };
      }
      return arcadeBoard(db, userId, g, rng, level === undefined ? {} : { level });
    },
    grade: (secret, submission) => arcadeGrade(g, secret, submission),
  };
}

export function registerArcade(registry: ActivityRegistry): ActivityRegistry {
  for (const g of arcade.ALL_ARCADE) registry.register(arcadeActivity(g));
  return registry;
}
