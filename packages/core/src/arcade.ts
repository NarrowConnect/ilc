import { activitySessions, type Db } from '@nd/db';
import { arcade, MINIGAME_PASS_SCORE } from '@nd/shared';
import { and, eq, gte, sql } from 'drizzle-orm';
import type { ActivityDefinition, ActivityRegistry } from './activities.js';
import { DomainError } from './errors.js';

/**
 * Novos mini jogos (doc 41) no motor de atividades: o servidor monta a partida, o aparelho joga
 * sozinho e devolve só os toques, e o servidor refaz tudo com as mesmas regras para dar a nota.
 */
export interface ArcadePublic {
  level: arcade.ArcadeLevel;
  board: unknown;
}
interface ArcadeSecret {
  board: unknown;
  key: unknown;
}

export const arcadeCode = (id: string) => `arcade.${id}`;

/** O nível abre com nota alta no anterior; sai do histórico, então o cliente não escolhe. */
export async function arcadeLevel(db: Db, userId: string, id: string): Promise<arcade.ArcadeLevel> {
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

function arcadeActivity(g: arcade.ArcadeGame): ActivityDefinition<ArcadePublic, ArcadeSecret> {
  return {
    code: arcadeCode(g.id),
    title: g.title,
    source: 'minigame',
    passScore: MINIGAME_PASS_SCORE,
    // As mesmas partidas pagas dos mini jogos de hoje: jogo novo não emite Đ a mais por dia.
    dailyLimitSetting: 'limits.minigames_per_day',
    dailyLimitScope: 'source',
    minSeconds: g.minSeconds,
    maxSeconds: g.maxSeconds,
    async start(rng, { db, userId }) {
      const level = await arcadeLevel(db, userId, g.id);
      const { pub, secret } = g.setup(rng, level);
      return { public: { level, board: pub }, secret: { board: pub, key: secret } };
    },
    grade(secret, submission) {
      const moves = (submission as { moves?: unknown } | null)?.moves;
      try {
        const o = g.replay(secret.board, secret.key, moves);
        return { score: o.score, playMs: o.playMs, feedback: { ...o.summary, review: o.review } };
      } catch (e) {
        if (e instanceof arcade.BadPlay)
          throw new DomainError('BAD_SUBMISSION', 'Resposta da partida em formato inválido', 400);
        throw e;
      }
    },
  };
}

/**
 * Registra os jogos cuja tela já está pronta e aprovada. Hoje o aplicativo não chama esta função:
 * nenhum dos seis aparece para o cidadão nem pode ser iniciado (Alpha 1.0, doc 40).
 */
export function registerArcade(registry: ActivityRegistry, ids: string[]): ActivityRegistry {
  for (const id of ids) {
    const g = arcade.ARCADE_GAMES.find((x) => x.id === id);
    if (!g) throw new Error(`Jogo desconhecido: ${id}`);
    registry.register(arcadeActivity(g));
  }
  return registry;
}
