import { feedFollows, phasePlayers, phaseWins, profiles, users, type Db } from '@nd/db';
import { arcade } from '@nd/shared';
import { and, eq, inArray, max, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';

/**
 * Jogos com mapa de fases (Feira, doc 55; Balões, doc 56): fases abertas em ordem, estrelas, ajudas
 * ganhas jogando e a posição entre quem a pessoa segue. Nada aqui vale Đ; o prêmio segue no motor
 * de atividades. Vale para todo jogo com `ArcadeGame.phases`; o servidor não conhece as regras deles.
 */
const HELP_COLUMNS = ['helpA', 'helpB', 'helpC'] as const;
type Conn = Pick<Db, 'select'>;

/** Quantas fases o jogo tem. Jogo sem mapa é pedido errado. */
export function phasesOf(game: string): number {
  const n = arcade.arcadeGame(game)?.phases;
  if (!n) throw new DomainError('NO_PHASES', 'Este jogo não tem mapa de fases', 404);
  return n;
}
const mine = (userId: string, game: string) =>
  and(eq(phasePlayers.userId, userId), eq(phasePlayers.game, game));

const fresh = { round: 1, helpA: 1, helpB: 1, helpC: 1 };
async function playerOf(db: Conn, userId: string, game: string) {
  const [p] = await db.select().from(phasePlayers).where(mine(userId, game));
  return p ?? fresh;
}
const helpsOf = (p: typeof fresh): arcade.PhaseHelps => [p.helpA, p.helpB, p.helpC];

async function wonPhases(db: Conn, userId: string, game: string, round: number) {
  return db
    .select({ phase: phaseWins.phase, stars: phaseWins.stars, points: phaseWins.points })
    .from(phaseWins)
    .where(and(eq(phaseWins.userId, userId), eq(phaseWins.game, game), eq(phaseWins.round, round)))
    .orderBy(phaseWins.phase);
}
const openAfter = (won: { phase: number }[], last: number) => Math.min(last, (won.at(-1)?.phase ?? 0) + 1);

export interface PhaseMap {
  /** Fase mais alta aberta nesta volta. */
  open: number;
  round: number;
  phases: { phase: number; stars: number; points: number }[];
  helps: arcade.PhaseHelps;
  /** Venceu a última fase: pode recomeçar o mapa. */
  finished: boolean;
}
export async function phaseMap(db: Conn, userId: string, game: string): Promise<PhaseMap> {
  const last = phasesOf(game);
  const p = await playerOf(db, userId, game);
  const phases = await wonPhases(db, userId, game, p.round);
  return {
    open: openAfter(phases, last),
    round: p.round,
    phases,
    helps: helpsOf(p),
    finished: phases.at(-1)?.phase === last,
  };
}

/** Monta a fase escolhida (ou a mais alta aberta), com as ajudas que a pessoa tem agora. */
export async function phaseBoard(
  db: Db,
  userId: string,
  game: string,
  rng: arcade.Rand,
  phase?: number,
): Promise<arcade.PhasePublic> {
  const m = await phaseMap(db, userId, game);
  if (phase !== undefined && phase > m.open)
    throw new DomainError('PHASE_LOCKED', 'Vença a fase anterior para abrir esta', 409);
  const { pub } = arcade.arcadeGame(game)!.setup(rng, (phase ?? m.open) as arcade.ArcadeLevel);
  return { ...(pub as arcade.PhasePublic), helps: m.helps };
}

/** Fecha a partida: desconta as ajudas usadas, guarda o melhor resultado e entrega as ajudas ganhas. */
export async function phaseSave(
  tx: Tx,
  userId: string,
  game: string,
  /** Resumo da partida refeita pelo servidor (`ArcadeOutcome.summary`). */
  feedback: unknown,
  now: Date,
): Promise<void> {
  const f = feedback as Record<'phase' | 'stars' | 'points' | 'helped0' | 'helped1' | 'helped2', number>;
  await tx.insert(phasePlayers).values({ userId, game }).onConflictDoNothing();
  const [p] = await tx.select().from(phasePlayers).where(mine(userId, game)).for('update');
  const helps = helpsOf(p!).map((n, i) => n - f[`helped${i as 0 | 1 | 2}`]);
  if (helps.some((n) => n < 0))
    throw new DomainError('HELP_SPENT', 'Uma das ajudas desta partida já tinha sido usada', 409);

  const won = await wonPhases(tx, userId, game, p!.round);
  // Fase além da aberta só acontece se o mapa recomeçou no meio da partida: não conta.
  if (f.stars > 0 && f.phase <= openAfter(won, phasesOf(game))) {
    const before = won.find((w) => w.phase === f.phase);
    arcade.phaseGift(f.phase, before?.stars ?? 0, f.stars).forEach((n, i) => (helps[i] = helps[i]! + n));
    await tx
      .insert(phaseWins)
      .values({
        userId,
        game,
        round: p!.round,
        phase: f.phase,
        stars: f.stars,
        points: f.points,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [phaseWins.userId, phaseWins.game, phaseWins.round, phaseWins.phase],
        set: {
          stars: sql`greatest(${phaseWins.stars}, excluded.stars)`,
          points: sql`greatest(${phaseWins.points}, excluded.points)`,
          updatedAt: now,
        },
      });
  }
  await tx
    .update(phasePlayers)
    .set(Object.fromEntries(HELP_COLUMNS.map((c, i) => [c, helps[i]!])))
    .where(mine(userId, game));
}

/** Recomeça da fase 1 depois de vencer a última. As ajudas e os recordes de pontos ficam. */
export async function phaseRestart(db: Db, userId: string, game: string): Promise<PhaseMap> {
  return db.transaction(async (tx) => {
    await tx.select().from(phasePlayers).where(mine(userId, game)).for('update');
    if (!(await phaseMap(tx, userId, game)).finished)
      throw new DomainError('MAP_NOT_FINISHED', `Vença a fase ${phasesOf(game)} para recomeçar o mapa`, 409);
    await tx
      .update(phasePlayers)
      .set({ round: sql`${phasePlayers.round} + 1` })
      .where(mine(userId, game));
    return phaseMap(tx, userId, game);
  });
}

export interface PhaseRank {
  position: number;
  userId: string;
  nickname: string;
  hasAvatar: boolean;
  me: boolean;
}
/** Posição na fase entre a pessoa e quem ela segue. Só a posição aparece, nunca os pontos dos outros. */
export async function phaseRanking(
  db: Db,
  userId: string,
  game: string,
  phase: number,
): Promise<{ items: PhaseRank[] }> {
  const best = max(phaseWins.points);
  const rows = await db
    .select({
      userId: profiles.userId,
      nickname: profiles.nickname,
      avatarKey: profiles.avatarKey,
      googlePicture: users.googlePicture,
      points: best,
    })
    .from(phaseWins)
    .innerJoin(profiles, eq(profiles.userId, phaseWins.userId))
    .innerJoin(users, eq(users.id, phaseWins.userId))
    .where(
      and(
        eq(phaseWins.game, game),
        eq(phaseWins.phase, phase),
        inArray(
          phaseWins.userId,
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
