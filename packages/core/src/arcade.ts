import { activitySessions, careerMembers, users, xpEvents, type Db } from '@nd/db';
import { arcade, careerById, MINIGAME_PASS_SCORE } from '@nd/shared';
import { and, eq, gte, sql } from 'drizzle-orm';
import type { ActivityDefinition, ActivityRegistry } from './activities.js';
import { perksOf } from './career-skills.js';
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

export const arcadeCode = (id: string) => `arcade.${id}`;

/** O nível abre com nota alta no anterior; sai do histórico, então o cliente não escolhe. */
export async function arcadeLevel(db: Db, userId: string, id: string): Promise<arcade.ArcadeLevel> {
  // Em jogo com mapa, o nível é a fase aberta.
  if (arcade.arcadeGame(id)?.phases) return (await phaseMap(db, userId, id)).open as arcade.ArcadeLevel;
  const [r] = await db
    .select({ top: sql<number | null>`max((${activitySessions.publicState}->>'level')::int)` })
    .from(activitySessions)
    .where(
      and(
        eq(activitySessions.userId, userId),
        eq(activitySessions.activity, arcadeCode(id)),
        eq(activitySessions.status, 'completed'),
        gte(activitySessions.score, arcade.ARCADE_LEVEL_UP_SCORE),
      ),
    );
  return Math.min(3, (r?.top ?? 0) + 1) as arcade.ArcadeLevel;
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

/** Monta a partida no nível da pessoa. As ocorrências do bairro usam os mesmos jogos (doc 53). */
export async function arcadeBoard(
  db: Db,
  userId: string,
  g: arcade.ArcadeGame,
  rng: arcade.Rand,
  theme?: string,
): Promise<{ public: ArcadePublic; secret: ArcadeSecret }> {
  const level = await arcadeLevel(db, userId, g.id);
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
            const { gameXpPct } = await perksOf(tx, info.userId);
            await grantXp(tx, {
              userId: info.userId,
              career: g.career!,
              source: 'trabalho',
              xp: Math.round((await getNumber(tx, 'xp.career_game')) * (1 + gameXpPct / 100)),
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
      return arcadeBoard(db, userId, g, rng);
    },
    grade: (secret, submission) => arcadeGrade(g, secret, submission),
  };
}

export function registerArcade(registry: ActivityRegistry): ActivityRegistry {
  for (const g of arcade.ALL_ARCADE) registry.register(arcadeActivity(g));
  return registry;
}
