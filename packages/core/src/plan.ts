import { acceleratorEntries, careerMembers, plotBuilds, userDays, type Db } from '@nd/db';
import {
  arcade,
  BUILDING_GAME_CODES,
  CAREER_SKILLS,
  careerSkillProblem,
  CAREERS,
  JOURNEY,
  PLAN_AREAS,
  planRulesSchema,
  QUIZ_CODES,
  type JourneyStep,
  type PlanArea,
  type PlanRules,
  MINIGAME_PASS_SCORE,
} from '@nd/shared';
import { and, eq, gt, gte, inArray, sql, type SQL } from 'drizzle-orm';
import { grantAccelerator } from './accelerators.js';
import { arcadeCode } from './arcade.js';
import { careerSkillRules, careerSkillsOf } from './career-skills.js';
import { xpTotal } from './careers.js';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { SPY_COUNTS } from './spy.js';
import { contributeDay } from './squads.js';
import { getSettings } from './settings.js';
import { gameDate } from './time.js';
import type { TodayItem, TodayKind } from './today.js';

type Conn = Db | Tx;

/**
 * Plano do dia, primeiros passos e próximo passo (doc 34).
 * Cada condição é um trecho de SQL sobre um cidadão: vale para uma pessoa e para o relatório de todos.
 */
type Check = (user: SQL) => SQL;

/** Jogos dos prédios abertos a todos. Os de carreira contam em Trabalhar, pela missão (doc 43). */
const GAME_CODES = [...BUILDING_GAME_CODES, ...arcade.ARCADE_GAMES.map((g) => arcadeCode(g.id))];

const JOURNEY_CHECK: Record<JourneyStep, Check> = {
  terreno: (u) =>
    sql`exists (select 1 from plots where owner_user_id = ${u} and purpose = 'residencial' and world_object_id is not null)`,
  quiz: (u) =>
    sql`exists (select 1 from activity_sessions where user_id = ${u} and status = 'completed' and activity in ${QUIZ_CODES})`,
  obra: (u) => sql`exists (select 1 from plot_builds where user_id = ${u})`,
  jogo: (u) =>
    sql`(exists (select 1 from activity_sessions where user_id = ${u} and status = 'completed' and activity in ${GAME_CODES})
      or exists (select 1 from spy_players where user_id = ${u} and ${SPY_COUNTS}))`,
  feed: (u) =>
    sql`(exists (select 1 from feed_posts where author_id = ${u} and status = 'publicado')
      or exists (select 1 from feed_comments where author_id = ${u} and status = 'publicado'))`,
  carreira: (u) => sql`exists (select 1 from career_members where user_id = ${u})`,
  militar: (u) => sql`exists (select 1 from career_members where user_id = ${u} and career = 'militar')`,
};

function areaChecks(day: string, tz: string): Record<PlanArea, Check> {
  const today = (col: string) => sql`(${sql.raw(col)} at time zone ${tz})::date = ${day}::date`;
  return {
    estudo: (u) =>
      sql`(exists (select 1 from activity_sessions where user_id = ${u} and day = ${day}::date and status = 'completed'
          and score > 0 and (activity in ${QUIZ_CODES} or activity like 'carreira.quiz.%'))
        or exists (select 1 from library_progress where user_id = ${u} and ${today('completed_at')}))`,
    jogo: (u) =>
      sql`(exists (select 1 from activity_sessions where user_id = ${u} and day = ${day}::date and status = 'completed'
          and score > 0 and activity in ${GAME_CODES})
        or exists (select 1 from spy_players where user_id = ${u} and day = ${day}::date and ${SPY_COUNTS}))`,
    economia: (u) =>
      sql`(exists (select 1 from plot_builds where user_id = ${u} and ${today('started_at')})
        or exists (select 1 from production_runs r join companies c on c.id = r.company_id
          where c.owner_user_id = ${u} and ${today('r.started_at')})
        or exists (select 1 from market_orders o join companies c on c.id = o.company_id
          where c.owner_user_id = ${u} and ${today('o.created_at')})
        or exists (select 1 from outside_sales where user_id = ${u} and day = ${day}::date))`,
    trabalho: (u) =>
      sql`(exists (select 1 from mission_claims where user_id = ${u} and day = ${day}::date)
        or exists (select 1 from project_contributions where user_id = ${u} and day = ${day}::date)
        or exists (select 1 from town_work_days where user_id = ${u} and day = ${day}::date))`,
    nacao: (u) =>
      sql`(exists (select 1 from military_services where user_id = ${u} and day = ${day}::date and status = 'sucesso')
        or exists (select 1 from snpp_participation where user_id = ${u} and ${today('created_at')})
        or exists (select 1 from town_poll_voters where user_id = ${u} and day = ${day}::date)
        or exists (select 1 from activity_sessions where user_id = ${u} and day = ${day}::date and status = 'completed'
          and score >= ${MINIGAME_PASS_SCORE} and activity like 'ocorrencia.%'))`,
    convivio: (u) =>
      sql`(exists (select 1 from feed_posts where author_id = ${u} and status = 'publicado' and ${today('created_at')})
        or exists (select 1 from feed_comments where author_id = ${u} and status = 'publicado' and ${today('created_at')}))`,
  };
}

/** Avalia um conjunto de condições para uma pessoa, numa consulta só. */
async function evaluate<K extends string>(db: Conn, userId: string, checks: Record<K, Check>) {
  const keys = Object.keys(checks) as K[];
  const cols = keys.map((k) => sql`${checks[k](sql`${userId}::uuid`)} as ${sql.identifier(k)}`);
  const r = await db.execute<Record<K, boolean>>(sql`select ${sql.join(cols, sql`, `)}`);
  return r.rows[0]!;
}

const planRules = async (db: Conn): Promise<PlanRules> =>
  planRulesSchema.parse((await getSettings(db, ['plan.rules']))['plan.rules']);
const dayKey = (userId: string, day: string) => `plan:${userId}:${day}`;
const journeyKey = (userId: string) => `journey:${userId}`;

export interface NextStep {
  icon: string;
  title: string;
  detail: string;
  label: string;
  route: string;
}
/** Algo que terminou há pouco e merece comemoração. A tela mostra cada `id` uma vez. */
export interface Win {
  id: string;
  icon: string;
  title: string;
  detail: string;
  route: string;
}

const ITEM_STEP: Record<TodayKind, { icon: string; label: string }> = {
  defesa: { icon: 'balanca', label: 'Defender' },
  servico: { icon: 'escudo', label: 'Concluir' },
  missao: { icon: 'capacete', label: 'Resgatar' },
  promocao: { icon: 'coroa', label: 'Evoluir' },
  votacao: { icon: 'voto', label: 'Votar' },
  bairro: { icon: 'martelo', label: 'Participar' },
  navio: { icon: 'fabrica', label: 'Embarcar' },
  aviao: { icon: 'fabrica', label: 'Mandar' },
  ocorrencia: { icon: 'escudo', label: 'Atender' },
  copa: { icon: 'trofeu', label: 'Participar' },
  evento: { icon: 'calendario', label: 'Ver evento' },
  empresa: { icon: 'fabrica', label: 'Abrir' },
  homologacao: { icon: 'lista', label: 'Decidir' },
  esquadrao: { icon: 'presente', label: 'Receber' },
  moderacao: { icon: 'bandeira', label: 'Analisar' },
};

export async function planForYou(db: Db, userId: string, items: TodayItem[], tz: string, now = new Date()) {
  const day = gameDate(now, tz);
  const recent = new Date(now.getTime() - 3 * 86_400_000);
  const [rules, journeyDone, areasDone, claims, careers, builds] = await Promise.all([
    planRules(db),
    evaluate(db, userId, JOURNEY_CHECK),
    evaluate(db, userId, areaChecks(day, tz)),
    db
      .select({ key: acceleratorEntries.idempotencyKey })
      .from(acceleratorEntries)
      .where(inArray(acceleratorEntries.idempotencyKey, [dayKey(userId, day), journeyKey(userId)])),
    db
      .select()
      .from(careerMembers)
      .where(and(eq(careerMembers.userId, userId), eq(careerMembers.status, 'ativo'))),
    db
      .select({ id: plotBuilds.id, level: plotBuilds.toLevel })
      .from(plotBuilds)
      .where(
        and(
          eq(plotBuilds.userId, userId),
          eq(plotBuilds.status, 'concluida'),
          gt(plotBuilds.completedAt, recent),
        ),
      ),
  ]);
  const claimed = new Set(claims.map((c) => c.key));
  const steps = JOURNEY.map((s) => ({ ...s, done: journeyDone[s.id] }));
  const military = careers.some((c) => c.career === 'militar');
  const vote = items.find((i) => i.kind === 'votacao' || i.route === '/bairro#votacao');
  /** O que falta para a área abrir, e onde se resolve. Área já feita nunca aparece fechada. */
  const areaNow = (id: PlanArea): { route?: string; locked: string | null } => {
    if (areasDone[id]) return { locked: null };
    if (id === 'trabalho' && !careers.length)
      return { locked: 'As missões abrem quando você entra numa carreira, com uma prova curta.' };
    if (id === 'nacao' && !military)
      return vote
        ? { route: vote.route, locked: null }
        : { route: '/carreiras', locked: 'Abre com o alistamento militar, ou quando houver votação aberta.' };
    return { locked: null };
  };
  const areas = PLAN_AREAS.map((a) => ({ ...a, ...areaNow(a.id), done: areasDone[a.id] }));
  const done = areas.filter((a) => a.done).length;
  const daily = {
    areas,
    done: Math.min(done, rules.areasPerDay),
    need: rules.areasPerDay,
    units: rules.dailyUnits,
    claimed: claimed.has(dayKey(userId, day)),
  };
  const journey = {
    steps,
    units: rules.journeyUnits,
    complete: steps.every((s) => s.done),
    claimed: claimed.has(journeyKey(userId)),
  };

  const [skillRules, skills] = await Promise.all([careerSkillRules(db), careerSkillsOf(db, userId)]);
  const xpOf = new Map(
    await Promise.all(careers.map(async (m) => [m.career, await xpTotal(db, userId, m.career)] as const)),
  );
  const learnable = CAREER_SKILLS.find(
    (s) => xpOf.has(s.career) && !careerSkillProblem(s.id, skills, xpOf.get(s.career)!, skillRules),
  );

  const fromItem = (...kinds: TodayKind[]): NextStep | null => {
    const it = kinds.flatMap((k) => items.filter((i) => i.kind === k))[0];
    return it ? { ...ITEM_STEP[it.kind], title: it.title, detail: it.detail, route: it.route } : null;
  };
  // Só o dia de trabalho pronto: a votação da próxima obra já tem a própria chamada no Início.
  const work = items.find((i) => i.route === '/bairro#obra');
  const workStep: NextStep | null = work
    ? { ...ITEM_STEP.bairro, label: 'Trabalhar', title: work.title, detail: work.detail, route: work.route }
    : null;
  const fromJourney = (): NextStep | null => {
    const i = steps.findIndex((s) => !s.done);
    if (i < 0) return null;
    const s = steps[i]!;
    return {
      icon: s.icon,
      title: s.title,
      detail: s.description,
      label: 'Ir',
      route: s.route,
    };
  };
  const fromPlan = (): NextStep | null => {
    if (daily.claimed || done >= rules.areasPerDay) return null;
    const can: Record<PlanArea, boolean> = {
      economia: journeyDone.terreno,
      trabalho: careers.length > 0,
      nacao: military,
      estudo: true,
      jogo: true,
      convivio: true,
    };
    const order: PlanArea[] = ['estudo', 'economia', 'trabalho', 'nacao', 'jogo', 'convivio'];
    const a = order.map((id) => areas.find((x) => x.id === id)!).find((x) => !x.done && can[x.id]);
    return a
      ? {
          icon: a.icon,
          title: a.title,
          detail: `Plano do dia: ${daily.done} de ${daily.need}`,
          label: 'Ir',
          route: a.route,
        }
      : null;
  };
  const claimStep = (title: string, units: number): NextStep => ({
    icon: 'presente',
    title,
    detail: `${units} parcela${units === 1 ? '' : 's'} de acelerador esperando`,
    label: 'Receber',
    route: '/plano',
  });

  /** A ação mais útil agora: prazo, algo pronto para recolher, prêmio, e só então o que começar. */
  const next: NextStep = fromItem('defesa', 'servico', 'missao') ??
    fromItem('promocao') ??
    (done >= rules.areasPerDay && !daily.claimed ? claimStep('Dia completo', rules.dailyUnits) : null) ??
    fromItem('esquadrao') ??
    (journey.complete && !journey.claimed
      ? claimStep('Primeiros passos concluídos', rules.journeyUnits)
      : null) ??
    fromItem('empresa') ??
    fromItem('votacao') ??
    workStep ??
    (learnable
      ? {
          icon: 'brilho',
          title: 'Habilidade nova para escolher',
          detail: `Você tem pontos na carreira de ${CAREERS.find((c) => c.id === learnable.career)!.name}`,
          label: 'Escolher',
          route: '/carreiras',
        }
      : null) ??
    fromJourney() ??
    fromItem('copa') ??
    fromPlan() ?? {
      icon: 'sol',
      title: 'Dia completo',
      detail: 'Tudo feito por hoje. Um plano novo começa à meia-noite',
      label: 'Ver',
      route: '/plano',
    };

  const wins: Win[] = [
    ...builds.map((b) => ({
      id: `obra:${b.id}`,
      icon: 'casa',
      title: 'Sua obra ficou pronta',
      detail: `Seu terreno chegou ao nível ${b.level}.`,
      route: '/mundo#terreno',
    })),
    ...careers
      .filter((m) => m.rank > 0 && m.rankSince > recent)
      .map((m) => ({
        id: `patente:${m.career}:${m.rank}`,
        icon: 'coroa',
        title: `Você agora é ${CAREERS.find((c) => c.id === m.career)?.ranks[m.rank] ?? ''}`,
        detail: `Nova patente. Carreira: ${CAREERS.find((c) => c.id === m.career)?.name ?? m.career}.`,
        route: '/carreiras',
      })),
  ];
  return { next, daily, journey, wins };
}

/** Recebe o acelerador do dia. O servidor confere as áreas; a chave do inventário impede receber duas vezes. */
export async function claimDaily(db: Db, userId: string, tz: string, now = new Date()) {
  const day = gameDate(now, tz);
  return db.transaction(async (tx) => {
    const rules = await planRules(tx);
    const done = Object.values(await evaluate(tx, userId, areaChecks(day, tz))).filter(Boolean).length;
    if (done < rules.areasPerDay)
      throw new DomainError(
        'PLAN_INCOMPLETE',
        `Faltam áreas para fechar o dia: ${done} de ${rules.areasPerDay}`,
        409,
      );
    const r = await give(tx, userId, dayKey(userId, day), rules.dailyUnits, 'Plano do dia');
    await contributeDay(tx, userId, day);
    return r;
  });
}
/** Recebe o prêmio dos primeiros passos, uma vez por cidadão. */
export async function claimJourney(db: Db, userId: string) {
  return db.transaction(async (tx) => {
    const rules = await planRules(tx);
    if (!Object.values(await evaluate(tx, userId, JOURNEY_CHECK)).every(Boolean))
      throw new DomainError('PLAN_INCOMPLETE', 'Ainda faltam passos', 409);
    return give(tx, userId, journeyKey(userId), rules.journeyUnits, 'Primeiros passos');
  });
}
async function give(tx: Tx, userId: string, key: string, units: number, description: string) {
  const ok = await grantAccelerator(tx, {
    userId,
    kind: 'universal',
    units,
    reason: 'mission',
    description,
    idempotencyKey: key,
    refType: 'plan',
  });
  if (!ok) throw new DomainError('ALREADY_CLAIMED', 'Este prêmio já foi recebido', 409);
  return { units };
}

// ───────────── Medição ─────────────

/** Marca que a pessoa usou o app hoje. Só o dia: nem horário, nem o que ela fez. */
export async function markActive(db: Db, userId: string, tz: string, now = new Date()) {
  await db
    .insert(userDays)
    .values({ userId, day: gameDate(now, tz) })
    .onConflictDoNothing();
}

/** Quantos voltam e onde param (painel do admin). Só números somados, sem nome de ninguém. */
export async function engagementReport(db: Db, tz: string, now = new Date()) {
  const today = gameDate(now, tz);
  const [first] = await db.select({ day: sql<string | null>`min(${userDays.day})::text` }).from(userDays);
  const back = async (n: number) => {
    // Só entra quem se cadastrou depois do começo da medição e já teve tempo de voltar.
    const r = await db.execute<{ base: number; back: number }>(sql`
      with c as (select user_id, (created_at at time zone ${tz})::date as d from profiles)
      select count(*)::int as base,
        count(*) filter (where exists (
          select 1 from user_days u where u.user_id = c.user_id and u.day = c.d + ${n}::int))::int as back
      from c where c.d >= ${first?.day ?? today}::date and c.d + ${n}::int < ${today}::date`);
    return { days: n, ...r.rows[0]! };
  };
  const active = async (n: number) => {
    const [r] = await db
      .select({ n: sql<number>`count(distinct ${userDays.userId})::int` })
      .from(userDays)
      .where(gte(userDays.day, sql`${today}::date - ${n - 1}::int`));
    return r!.n;
  };
  const cols = JOURNEY.map(
    (s) =>
      sql`count(*) filter (where ${JOURNEY_CHECK[s.id](sql`p.user_id`)})::int as ${sql.identifier(s.id)}`,
  );
  const [d1, d7, d30, dayN, week, month, j, plans] = await Promise.all([
    back(1),
    back(7),
    back(30),
    active(1),
    active(7),
    active(30),
    db.execute<Record<JourneyStep | 'total', number>>(
      sql`select count(*)::int as total, ${sql.join(cols, sql`, `)} from profiles p`,
    ),
    db.execute<{ n: number }>(
      sql`select count(*)::int as n from accelerator_entries where ref_type = 'plan' and idempotency_key like ${'plan:%:' + today}`,
    ),
  ]);
  const row = j.rows[0]!;
  return {
    since: first?.day ?? null,
    retention: [d1, d7, d30],
    active: { day: dayN, week, month },
    plansToday: plans.rows[0]!.n,
    citizens: row.total,
    journey: JOURNEY.map((s) => ({ id: s.id, title: s.title, done: row[s.id] })),
  };
}
