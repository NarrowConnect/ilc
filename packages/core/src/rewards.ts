import { rewardGrants, type Db, type RewardSource } from '@nd/db';
import { and, eq, notInArray, sql } from 'drizzle-orm';
import { citizenAccountId, systemAccountId, transfer, type Tx } from './ledger.js';
import { getNumber } from './settings.js';
import { weekStart } from './time.js';

type Conn = Db | Tx;

/** Valor-base de cada fonte na Configuração. O cliente nunca informa valores. */
export const REWARD_SETTING: Record<RewardSource, string> = {
  minigame: 'rewards.minigame',
  quiz: 'rewards.quiz',
  quiz_diario: 'rewards.quiz_daily_per_hit',
  mission: 'rewards.mission_professional',
  contract: 'rewards.contract',
  research: 'research.reward_per_activity',
  spy: 'spy.reward_per_match',
};

const SOURCE_LABEL: Record<RewardSource, string> = {
  minigame: 'Mini jogo',
  quiz: 'Quiz',
  quiz_diario: 'Quiz Diário',
  mission: 'Missão',
  contract: 'Contrato',
  research: 'Pesquisa',
  spy: 'Infiltrados',
};

/**
 * Fontes com teto diário próprio. Desde a Alpha 1.0 (doc 40) o teto próprio vale JUNTO com o
 * global (`economy.daily_reward_cap`): o cidadão recebe até o menor dos dois.
 */
export const OWN_CAP_SETTING: Partial<Record<RewardSource, string>> = {
  quiz_diario: 'rewards.quiz_daily_cap',
  research: 'research.reward_cap',
  spy: 'spy.reward_daily_cap',
};
/** Premiação de partida em grupo: fica fora do teto global e tem limites próprios (doc 39). */
const OUTSIDE_GLOBAL: RewardSource[] = ['spy'];

export interface GrantInput {
  userId: string;
  day: string;
  source: RewardSource;
  /** Quanto a atividade vale, já calculado pelo servidor (valor-base × desempenho). */
  requestedCents: number;
  sessionId?: string;
  description: string;
  /** Chave própria, quando o mesmo texto pode pagar mais de uma vez no dia. */
  key?: string;
}

export interface GrantResult {
  requestedCents: number;
  grantedCents: number;
  /** true quando o teto diário cortou parte ou todo o valor. */
  capped: boolean;
  capCents: number;
  earnedTodayCents: number;
  /** Renda complementar paga nesta chamada (0 se já tinha sido paga hoje). */
  complementaryCents: number;
}

/** Trava as recompensas do cidadão até o fim da transação (evita estourar o teto com pedidos simultâneos). */
export async function lockUserRewards(tx: Tx, userId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'rewards:' + userId}))`);
}

/**
 * Quanto o cidadão ganhou no dia. Sem `source`: o que conta no teto global.
 * Com uma fonte de teto próprio: só ela.
 */
export async function earnedOn(
  db: Conn,
  userId: string,
  day: string,
  source?: RewardSource,
): Promise<number> {
  const scope =
    source && OWN_CAP_SETTING[source]
      ? eq(rewardGrants.source, source)
      : notInArray(rewardGrants.source, OUTSIDE_GLOBAL);
  const [r] = await db
    .select({ total: sql<string>`coalesce(sum(${rewardGrants.grantedCents}), 0)` })
    .from(rewardGrants)
    .where(and(eq(rewardGrants.userId, userId), eq(rewardGrants.day, day), scope));
  return Number(r?.total ?? 0);
}

/**
 * Renda complementar (PRBC): Đ10 pela 1ª atividade concluída no dia.
 * A chave `prbc:c:{user}:{dia}` garante um pagamento por dia. Não entra no teto de recompensas.
 */
export async function payComplementaryIncome(tx: Tx, userId: string, day: string): Promise<number> {
  const amount = await getNumber(tx, 'prbc.complementary_daily');
  if (amount <= 0) return 0;
  const account = await citizenAccountId(tx, userId);
  if (!account) return 0;
  const r = await transfer(tx, {
    from: await systemAccountId(tx, 'treasury'),
    to: account,
    amountCents: amount,
    reason: 'prbc_complementary',
    description: 'Renda complementar (PRBC)',
    idempotencyKey: `prbc:c:${userId}:${day}`,
    refType: 'prbc',
    refId: day,
  });
  return r.created ? amount : 0;
}

/**
 * Único caminho para pagar recompensas. Deve rodar dentro de uma transação.
 * Aplica o teto global diário somando as fontes e, quando existe, o teto próprio da fonte (`OWN_CAP_SETTING`). Registra a decisão em `reward_grants`
 * e paga a renda complementar do dia.
 */
export async function grantReward(tx: Tx, input: GrantInput): Promise<GrantResult> {
  if (!Number.isInteger(input.requestedCents) || input.requestedCents < 0)
    throw new Error('requestedCents inválido');
  await lockUserRewards(tx, input.userId);

  // Sobra de cada teto que vale para a fonte; paga até a menor.
  const own = OWN_CAP_SETTING[input.source];
  const caps: { capCents: number; before: number }[] = [];
  if (own)
    caps.push({
      capCents: await getNumber(tx, own),
      before: await earnedOn(tx, input.userId, input.day, input.source),
    });
  if (!OUTSIDE_GLOBAL.includes(input.source))
    caps.push({
      capCents: await getNumber(tx, 'economy.daily_reward_cap'),
      before: await earnedOn(tx, input.userId, input.day),
    });
  const { capCents, before } = caps.reduce((a, b) => (b.capCents - b.before < a.capCents - a.before ? b : a));
  const grantedCents = Math.max(0, Math.min(input.requestedCents, capCents - before));

  let ledgerEntryId: number | undefined;
  if (grantedCents > 0) {
    const account = await citizenAccountId(tx, input.userId);
    if (!account) throw new Error('Conta cidadã ausente');
    const r = await transfer(tx, {
      from: await systemAccountId(tx, 'treasury'),
      to: account,
      amountCents: grantedCents,
      reason: 'reward',
      description: `${SOURCE_LABEL[input.source]}: ${input.description}`,
      idempotencyKey: input.sessionId
        ? `reward:session:${input.sessionId}`
        : input.key
          ? `reward:${input.key}`
          : `reward:${input.userId}:${input.day}:${input.source}:${input.description}`,
      refType: input.sessionId ? 'activity_session' : 'reward',
      refId: input.sessionId,
      meta: { source: input.source, requestedCents: input.requestedCents },
    });
    ledgerEntryId = r.entryId;
  }

  await tx.insert(rewardGrants).values({
    userId: input.userId,
    day: input.day,
    source: input.source,
    sessionId: input.sessionId,
    requestedCents: input.requestedCents,
    grantedCents,
    ledgerEntryId,
  });

  const complementaryCents = await payComplementaryIncome(tx, input.userId, input.day);
  return {
    requestedCents: input.requestedCents,
    grantedCents,
    capped: grantedCents < input.requestedCents,
    capCents,
    earnedTodayCents: before + grantedCents,
    complementaryCents,
  };
}

export interface RewardsToday {
  day: string;
  capCents: number;
  earnedCents: number;
  remainingCents: number;
  complementaryCents: number;
  complementaryPaid: boolean;
  /** Dias da semana (seg–dom) com alguma atividade concluída. Meta flexível, sem punição. */
  weekActiveDays: number;
  weekGoalDays: number;
}

export async function rewardsToday(db: Db, userId: string, day: string): Promise<RewardsToday> {
  const [capCents, complementary, goal, earned] = await Promise.all([
    getNumber(db, 'economy.daily_reward_cap'),
    getNumber(db, 'prbc.complementary_daily'),
    getNumber(db, 'economy.weekly_goal_days'),
    earnedOn(db, userId, day),
  ]);
  const r = await db.execute<{ paid: boolean; days: string }>(sql`
    select
      exists(select 1 from ledger_entries where idempotency_key = ${`prbc:c:${userId}:${day}`}) as paid,
      (select count(distinct day) from reward_grants
        where user_id = ${userId} and day between ${weekStart(day)}::date and ${day}::date) as days`);
  const row = r.rows[0]!;
  return {
    day,
    capCents,
    earnedCents: earned,
    remainingCents: Math.max(0, capCents - earned),
    complementaryCents: complementary,
    complementaryPaid: row.paid,
    weekActiveDays: Number(row.days),
    weekGoalDays: goal,
  };
}
