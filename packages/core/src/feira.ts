import { feedFollows, feiraPhases, feiraPlayers, profiles, users, type Db } from '@nd/db';
import { arcade } from '@nd/shared';
import { and, eq, inArray, max, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';

/**
 * Mapa da Feira Nacional (doc 55): 40 fases abertas em ordem, estrelas, ajudas ganhas jogando e a
 * posição entre quem a pessoa segue. Nada aqui vale Đ; o prêmio segue no motor de atividades.
 */
const LAST = arcade.FEIRA_PHASES.length;
const HELP_COLUMNS = ['hammer', 'extra', 'shuffle'] as const;
type Conn = Pick<Db, 'select'>;

const fresh = { round: 1, hammer: 1, extra: 1, shuffle: 1 };
async function playerOf(db: Conn, userId: string) {
  const [p] = await db.select().from(feiraPlayers).where(eq(feiraPlayers.userId, userId));
  return p ?? fresh;
}
const helpsOf = (p: typeof fresh): arcade.FeiraHelps => [p.hammer, p.extra, p.shuffle];

async function wonPhases(db: Conn, userId: string, round: number) {
  return db
    .select({ phase: feiraPhases.phase, stars: feiraPhases.stars, points: feiraPhases.points })
    .from(feiraPhases)
    .where(and(eq(feiraPhases.userId, userId), eq(feiraPhases.round, round)))
    .orderBy(feiraPhases.phase);
}
const openAfter = (won: { phase: number }[]) => Math.min(LAST, (won.at(-1)?.phase ?? 0) + 1);

export interface FeiraMap {
  /** Fase mais alta aberta nesta volta. */
  open: number;
  round: number;
  phases: { phase: number; stars: number; points: number }[];
  helps: arcade.FeiraHelps;
  /** Venceu a última fase: pode recomeçar o mapa. */
  finished: boolean;
}
export async function feiraMap(db: Conn, userId: string): Promise<FeiraMap> {
  const p = await playerOf(db, userId);
  const phases = await wonPhases(db, userId, p.round);
  return {
    open: openAfter(phases),
    round: p.round,
    phases,
    helps: helpsOf(p),
    finished: phases.at(-1)?.phase === LAST,
  };
}
export const feiraOpenPhase = async (db: Conn, userId: string) => (await feiraMap(db, userId)).open;

/** Monta a fase escolhida (ou a mais alta aberta), com as ajudas que a pessoa tem agora. */
export async function feiraStartBoard(
  db: Db,
  userId: string,
  rng: arcade.Rand,
  phase?: number,
): Promise<arcade.FeiraPublic> {
  const m = await feiraMap(db, userId);
  if (phase !== undefined && phase > m.open)
    throw new DomainError('PHASE_LOCKED', 'Vença a fase anterior para abrir esta', 409);
  return { ...arcade.feiraBoard(rng, phase ?? m.open), helps: m.helps };
}

/** Fecha a partida: desconta as ajudas usadas, guarda o melhor resultado e entrega as ajudas ganhas. */
export async function feiraSave(tx: Tx, userId: string, feedback: unknown, now: Date): Promise<void> {
  const f = feedback as Record<'phase' | 'stars' | 'points' | arcade.FeiraHelp, number>;
  await tx.insert(feiraPlayers).values({ userId }).onConflictDoNothing();
  const [p] = await tx.select().from(feiraPlayers).where(eq(feiraPlayers.userId, userId)).for('update');
  const helps = helpsOf(p!).map((n, i) => n - f[arcade.FEIRA_HELPS[i]!]);
  if (helps.some((n) => n < 0))
    throw new DomainError('HELP_SPENT', 'Uma das ajudas desta partida já tinha sido usada', 409);

  const won = await wonPhases(tx, userId, p!.round);
  // Fase além da aberta só acontece se o mapa recomeçou no meio da partida: não conta.
  if (f.stars > 0 && f.phase <= openAfter(won)) {
    const before = won.find((w) => w.phase === f.phase);
    arcade.feiraGift(f.phase, before?.stars ?? 0, f.stars).forEach((n, i) => (helps[i] = helps[i]! + n));
    await tx
      .insert(feiraPhases)
      .values({ userId, round: p!.round, phase: f.phase, stars: f.stars, points: f.points, updatedAt: now })
      .onConflictDoUpdate({
        target: [feiraPhases.userId, feiraPhases.round, feiraPhases.phase],
        set: {
          stars: sql`greatest(${feiraPhases.stars}, excluded.stars)`,
          points: sql`greatest(${feiraPhases.points}, excluded.points)`,
          updatedAt: now,
        },
      });
  }
  await tx
    .update(feiraPlayers)
    .set(Object.fromEntries(HELP_COLUMNS.map((c, i) => [c, helps[i]!])))
    .where(eq(feiraPlayers.userId, userId));
}

/** Recomeça da fase 1 depois de vencer a última. As ajudas e os recordes de pontos ficam. */
export async function feiraRestart(db: Db, userId: string): Promise<FeiraMap> {
  return db.transaction(async (tx) => {
    await tx.select().from(feiraPlayers).where(eq(feiraPlayers.userId, userId)).for('update');
    if (!(await feiraMap(tx, userId)).finished)
      throw new DomainError('MAP_NOT_FINISHED', `Vença a fase ${LAST} para recomeçar o mapa`, 409);
    await tx
      .update(feiraPlayers)
      .set({ round: sql`${feiraPlayers.round} + 1` })
      .where(eq(feiraPlayers.userId, userId));
    return feiraMap(tx, userId);
  });
}

export interface FeiraRank {
  position: number;
  userId: string;
  nickname: string;
  hasAvatar: boolean;
  me: boolean;
}
/** Posição na fase entre a pessoa e quem ela segue. Só a posição aparece, nunca os pontos dos outros. */
export async function feiraRanking(db: Db, userId: string, phase: number): Promise<{ items: FeiraRank[] }> {
  const best = max(feiraPhases.points);
  const rows = await db
    .select({
      userId: profiles.userId,
      nickname: profiles.nickname,
      avatarKey: profiles.avatarKey,
      googlePicture: users.googlePicture,
      points: best,
    })
    .from(feiraPhases)
    .innerJoin(profiles, eq(profiles.userId, feiraPhases.userId))
    .innerJoin(users, eq(users.id, feiraPhases.userId))
    .where(
      and(
        eq(feiraPhases.phase, phase),
        inArray(
          feiraPhases.userId,
          sql`(select ${userId}::uuid union select ${feedFollows.followedId} from ${feedFollows} where ${feedFollows.followerId} = ${userId})`,
        ),
      ),
    )
    .groupBy(profiles.userId, profiles.nickname, profiles.avatarKey, users.googlePicture)
    .orderBy(sql`${best} desc`, profiles.nickname);
  // Empate divide a mesma posição.
  const items = rows.map(({ points, avatarKey, googlePicture, ...r }) => ({
    ...r,
    hasAvatar: !!(avatarKey || googlePicture),
    position: 1 + rows.filter((x) => x.points! > points!).length,
    me: r.userId === userId,
  }));
  return { items };
}
