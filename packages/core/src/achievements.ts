import type { Db } from '@nd/db';
import {
  achievementById,
  achievementsOf,
  QUIZ_CODES,
  SERVICES,
  type AchievementMetric,
  type AchievementStats,
  type AchievementView,
  type MedalMetric,
  type MedalStats,
} from '@nd/shared';
import { sql, type SQL } from 'drizzle-orm';
import { DomainError } from './errors.js';
import { createPost } from './feed.js';
import type { Tx } from './ledger.js';
import { SPY_COUNTS } from './spy.js';

type Conn = Db | Tx;

const RISKY = SERVICES.filter((s) => s.risk).map((s) => s.id);

const MILITARY: Record<MedalMetric, (u: SQL) => SQL> = {
  services: (u) => sql`(select count(*) from military_services where user_id = ${u} and status = 'sucesso')`,
  risky: (u) =>
    sql`(select count(*) from military_services where user_id = ${u} and status = 'sucesso' and service in (${sql.join(
      RISKY.map((r) => sql`${r}`),
      sql`, `,
    )}))`,
  days: (u) =>
    sql`(select count(distinct day) from military_services where user_id = ${u} and status = 'sucesso')`,
  material: (u) =>
    sql`(select coalesce(sum((terms->>'material')::numeric), 0) from military_services where user_id = ${u} and status = 'sucesso')`,
  orders: (u) => sql`(select count(*) from war_orders where user_id = ${u} and action = 'marchar')`,
  skills: (u) => sql`(select count(*) from military_skills where user_id = ${u})`,
};

/** Quizzes que contam: os da Escola e o profissional. Prova de carreira não é quiz. */
const QUIZ = sql`status = 'completed' and (activity in ${QUIZ_CODES} or activity like 'carreira.quiz.%')`;

const ALL: Record<AchievementMetric, (u: SQL) => SQL> = {
  ...MILITARY,
  journey: (u) =>
    sql`(select count(*) from accelerator_entries where user_id = ${u} and idempotency_key = 'journey:' || ${u}::text)`,
  planDays: (u) =>
    sql`(select count(*) from accelerator_entries where user_id = ${u} and idempotency_key like 'plan:' || ${u}::text || ':%')`,
  squadWeeks: (u) =>
    sql`(select count(*) from accelerator_entries where user_id = ${u} and idempotency_key like 'squad:' || ${u}::text || ':%')`,
  projects: (u) => sql`(select count(*) from project_contributions where user_id = ${u})`,
  quizzes: (u) =>
    sql`(select count(*) from activity_sessions where user_id = ${u} and ${QUIZ} and score >= 60)`,
  perfect: (u) =>
    sql`(select count(*) from activity_sessions where user_id = ${u} and ${QUIZ} and score = 100)`,
  research: (u) =>
    sql`(select coalesce(sum(pp_milli), 0) / 1000.0 from research_pp_events where user_id = ${u} and source = 'ativo')`,
  rank: (u) => sql`(select coalesce(max(rank), 0) from career_members where user_id = ${u})`,
  careerSkills: (u) =>
    sql`(select coalesce(max(n), 0) from (select count(*) as n from career_skills where user_id = ${u} group by split_part(skill, '.', 1)) t)`,
  podium: (u) =>
    sql`(select count(*) from copa_entries e join copa_editions d on d.id = e.edition_id
      where e.user_id = ${u} and e.eligible and e.rank between 1 and 3 and d.status = 'encerrada')`,
  builds: (u) => sql`(select count(*) from plot_builds where user_id = ${u} and status = 'concluida')`,
  companies: (u) => sql`(select count(*) from companies where owner_user_id = ${u})`,
  spyMatches: (u) => sql`(select count(*) from spy_players where user_id = ${u} and ${SPY_COUNTS})`,
  spyGuardWins: (u) =>
    sql`(select count(*) from spy_players where user_id = ${u} and won and role = 'guarda' and ${SPY_COUNTS})`,
  spyWins: (u) =>
    sql`(select count(*) from spy_players where user_id = ${u} and won and role = 'infiltrado' and ${SPY_COUNTS})`,
  runs: (u) =>
    sql`(select count(*) from production_runs r join companies c on c.id = r.company_id
      where c.owner_user_id = ${u} and r.status = 'concluida')`,
  // Empresas encerradas contam em todas: a medalha é recalculada a cada consulta e não pode cair.
  unitsProduced: (u) =>
    sql`(select coalesce(sum(s.qty), 0) from stock_entries s join companies c on c.id = s.company_id
      where c.owner_user_id = ${u} and s.reason = 'producao')`,
  salesCents: (u) =>
    sql`((select coalesce(sum(t.total_cents), 0) from npc_market_trades t join companies c on c.id = t.company_id
        where c.owner_user_id = ${u} and t.side = 'venda')
      + (select coalesce(sum(t.total_cents), 0) from market_trades t join companies c on c.id = t.seller_company_id
        where c.owner_user_id = ${u})
      + (select coalesce(sum(t.total_cents), 0) from town_work_gifts t where t.user_id = ${u}))`,
  companyLevel: (u) => sql`(select coalesce(max(level), 0) from companies where owner_user_id = ${u})`,
  // Quem já foi dispensado também conta.
  staffLevel: (u) =>
    sql`(select coalesce(max(jsonb_array_length(s.skills)), 0) from company_staff s join companies c on c.id = s.company_id
      where c.owner_user_id = ${u})`,
  masters: (u) =>
    sql`(select count(*) from company_staff s join companies c on c.id = s.company_id
      where c.owner_user_id = ${u} and jsonb_array_length(s.skills) >= 3)`,
};

async function measure<K extends string>(db: Conn, userId: string, metrics: Record<K, (u: SQL) => SQL>) {
  const keys = Object.keys(metrics) as K[];
  const cols = keys.map((k) => sql`${metrics[k](sql`${userId}::uuid`)}::float8 as ${sql.identifier(k)}`);
  const r = await db.execute<Record<K, number>>(sql`select ${sql.join(cols, sql`, `)}`);
  return r.rows[0]!;
}

export const militaryStats = (db: Conn, userId: string): Promise<MedalStats> => measure(db, userId, MILITARY);

/** Só algumas medidas, para quem precisa de poucas (aparência do soldado). */
export const measureSome = <K extends AchievementMetric>(db: Conn, userId: string, keys: readonly K[]) =>
  measure(db, userId, Object.fromEntries(keys.map((k) => [k, ALL[k]])) as Record<K, (u: SQL) => SQL>);

/** Todas as medalhas com o progresso da pessoa. */
export async function achievements(db: Conn, userId: string): Promise<AchievementView[]> {
  return achievementsOf((await measure(db, userId, ALL)) as AchievementStats);
}

/** O que os outros veem: só as conquistadas, sem números nem o que falta. */
export async function publicMedals(db: Conn, userId: string) {
  return (await achievements(db, userId))
    .filter((a) => a.earned)
    .map(({ id, name, icon, description, area }) => ({ id, name, icon, description, area }));
}

/** Mostra uma conquista no Feed. O servidor confere a medalha; cada uma tem no máximo uma publicação no ar. */
export async function shareMedal(db: Db, userId: string, medalId: string, now = new Date()) {
  const def = achievementById(medalId);
  if (!def) throw new DomainError('MEDAL_NOT_FOUND', 'Medalha não encontrada', 404);
  const mine = (await achievements(db, userId)).find((a) => a.id === medalId)!;
  if (!mine.earned) throw new DomainError('MEDAL_NOT_EARNED', 'Você ainda não conquistou esta medalha', 409);
  return createPost(db, userId, `Conquistei a medalha ${def.name}.`, now, '1:1', false, { medal: medalId });
}
