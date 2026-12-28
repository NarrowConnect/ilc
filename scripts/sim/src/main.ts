/**
 * Simulador de economia offline (doc 16, F5-12).
 *
 * Roda N dias simulados com bots, chamando as funções de domínio REAIS (abrir empresa, produzir,
 * negociar com o Mercado, fechar o dia, renda cidadã, população, IPI, retrato da economia).
 * Nada de regra é reimplementado aqui. O banco é temporário (derivado de TEST_DATABASE_URL).
 *
 *   TEST_DATABASE_URL=postgres://nd:nd@localhost:5432/nd_test pnpm sim --days 30 --bots 200
 *
 * Porto e trem (doc 53, etapa 6): `--port 1` começa com os dois prontos e o comércio aberto;
 * `--air N` junta o aeroporto, com ele e o porto no nível N (etapa 7);
 * `--goods 1`: metade das padarias faz pão especial, e as empresas instalam máquinas e montam móveis (etapa 8);
 * Bairro vivo (doc 53): `--town 1` abre o bairro, com votação, material e dias de trabalho dos bots;
 * `--mills 1` garante uma serraria e uma siderúrgica entre os bots, com ou sem o bairro; `--mills 2` tira
 * todas. `--quota 1` faz os bots comprarem tábua e aço dos recursos do dia para a obra.
 *
 * Verificações diárias (o script sai com código 1 se alguma falhar):
 *   - o ledger fecha (`checkLedger`) e nenhum Đ nasce fora do BCD;
 *   - o Tesouro nunca fica negativo;
 *   - nenhuma conta (fora a de emissão) fica com saldo negativo.
 */
import {
  ActivityRegistry,
  bootstrapState,
  contributeResearch,
  createFacility,
  distributeBudget,
  registerMinigames,
  researchOverview,
  researchTick,
  RESEARCH_ACTIVITY_CODE,
  startResearch,
  startSession,
  checkLedger,
  closeCompanyDays,
  applyAlphaConfig,
  applyPricePlan,
  closeIncomeTaxPeriods,
  closePropertyTaxPeriods,
  completeDueRuns,
  completeStages,
  expandCompany,
  installMachines,
  makeFurniture,
  setStageRecipe,
  completeOnboarding,
  economySnapshot,
  gameDate,
  markActive,
  giveMaterial,
  giveWorkDay,
  hireStaff,
  moveCompanyMoney,
  myCompanies,
  openCompany,
  payCareerSalaries,
  payGuaranteedIncome,
  citizenAccountId,
  placeObject,
  populationDaily,
  releaseFromReserve,
  updateMarketReferences,
  systemAccountId,
  transfer,
  startAutoRuns,
  startRun,
  trainStaff,
  buyImport,
  portTick,
  sendFlight,
  loadShip,
  setTrain,
  trainTick,
  townOverview,
  townTick,
  tradeWithMarket,
  upgradeCompany,
  voteTown,
} from '@nd/core';
import {
  activitySessions,
  careerMembers,
  createDb,
  missionClaims,
  prepareTestDatabase,
  seedDefaults,
  settings,
  townPolls,
  townWorks,
  tradeShips,
  users,
  worldVersions,
} from '@nd/db';
import { eq } from 'drizzle-orm';
import {
  ACTIVITY_IDS,
  CAREERS,
  DEFAULT_SETTINGS,
  FURNITURE_IDS,
  IMPORTS,
  reservedSite,
  TOWN_WORKS,
  type ActivityId,
  type ProductId,
  type RankRules,
} from '@nd/shared';
import { sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const TZ = 'America/Sao_Paulo';
const STEPS_PER_DAY = 3;

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
}
function argStr(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? String(process.argv[i + 1]) : fallback;
}
const DAYS = arg('days', 30);
const BOTS = arg('bots', 200);
const SEED = arg('seed', 1);
const TOWN = arg('town', 0) === 1;
const MILLS = arg('mills', 0);
const QUOTA = arg('quota', 0) === 1;
const EXPAND = arg('expand', 0) === 1;
/** `--port 1`: porto e estação já prontos, com o comércio de fora aberto (doc 53, etapa 6). */
/** `--air 1` a `3`: o aeroporto também pronto, com ele e o porto nesse nível (etapa 7). */
const AIR = arg('air', 0);
const PORT = arg('port', 0) === 1 || AIR > 0;
/** `--salary 1`: quem joga entra numa carreira e sobe no ritmo mais rápido possível (doc 21). */
const SALARY = arg('salary', 0) === 1;
const GOODS = arg('goods', 0) === 1;
const TAG = `${TOWN ? '-bairro' : ''}${['', '-usinas', '-sem-usinas'][MILLS]}${QUOTA ? '-cota' : ''}${EXPAND ? '-ampliada' : ''}${PORT ? '-porto' : ''}${AIR ? `-aeroporto${AIR}` : ''}${GOODS ? '-moveis' : ''}${SALARY ? '-salarios' : ''}`;
const OUT = resolve(process.env.INIT_CWD ?? process.cwd(), argStr('out', 'docs/assets/simulacao'));

/** Gerador pseudoaleatório determinístico (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(SEED);

type Profile = 'ativo' | 'especulador' | 'ocioso';
interface Bot {
  id: string;
  profile: Profile;
  activity: ActivityId;
  companyId: string | null;
  lot: { x: number; y: number };
}

const base = process.env.TEST_DATABASE_URL ?? process.env.SIM_DATABASE_URL;
if (!base) {
  console.error('Defina TEST_DATABASE_URL (ex.: postgres://nd:nd@localhost:5432/nd_test).');
  process.exit(2);
}

const url = await prepareTestDatabase(
  base,
  `sim_${DAYS}_${BOTS}_${SEED}_${Number(TOWN)}${MILLS}${Number(QUOTA)}${Number(EXPAND)}${Number(PORT)}${AIR}${Number(GOODS)}`,
);
const { db, pool } = createDb(url);

const dayStart = (d: number, t0: Date) => new Date(t0.getTime() + d * 86_400_000);
// 00:00 do dia de jogo de hoje (o Brasil não usa horário de verão: UTC−3).
const t0 = new Date(`${gameDate(new Date(), TZ)}T03:00:00Z`);
await seedDefaults(db);
await applyAlphaConfig(db, { tz: TZ, now: t0 });
await applyPricePlan(db);
await bootstrapState(db);

const [admin] = await db
  .insert(users)
  .values({ email: 'sim-admin@sim.dev', roles: ['admin'] })
  .returning();
const adminId = admin!.id;

// ── Pesquisa (doc 20): 2 universidades e 1 laboratório do Estado; o admin financia e inicia ──
const registry = registerMinigames(new ActivityRegistry());
for (const [kind, name] of [
  ['universidade', 'Universidade Norte'],
  ['universidade', 'Universidade Sul'],
  ['laboratorio', 'Laboratório Central'],
] as const)
  await createFacility(db, adminId, { kind, name });
let researchSpentCents = 0;
let researchStarted = 0;
let ppActiveTotal = 0;
let researchRewardCents = 0;

async function researchAdmin(date: string, now: Date, day: number) {
  if (day % 5 === 0)
    await safe(() => distributeBudget(db, adminId, { amountCents: 30_000_00, key: `sim-dist-${date}` }));
  const ov = await researchOverview(db, now);
  if (ov.slotsUsed + ov.queue.length >= ov.slots + 1) return;
  const next = ov.tree.filter((t) => t.state === 'disponivel').sort((a, b) => a.ppGoal - b.ppGoal)[0];
  if (!next) return;
  if (await safe(() => startResearch(db, adminId, next.id, now))) {
    researchStarted++;
    researchSpentCents += next.costCents;
  }
}

/** Bot ativo joga a Análise de Dados 1 vez por dia, acertando ~70% das rodadas. */
async function botResearch(b: Bot, now: Date, date: string) {
  if (b.profile !== 'ativo') return;
  const ov = await researchOverview(db, now);
  const project = ov.tree.find((t) => t.project?.status === 'ativo')?.project;
  if (!project) return;
  const ses = await safe(() => startSession(db, registry, b.id, RESEARCH_ACTIVITY_CODE, { tz: TZ, now }));
  if (!ses) return;
  const [row] = await db.select().from(activitySessions).where(eq(activitySessions.id, ses.sessionId));
  const rounds = (row!.secretState as { rounds: { correct: number }[] }).rounds;
  const answers = rounds.map((r) => (rand() < 0.7 ? r.correct : (r.correct + 1) % 4));
  const r = await safe(() =>
    contributeResearch(
      db,
      registry,
      b.id,
      ses.sessionId,
      { answers },
      project.id,
      date,
      new Date(now.getTime() + 30_000),
    ),
  );
  if (r) {
    ppActiveTotal += r.ppGranted;
    researchRewardCents += r.reward.grantedCents;
  }
}

// ── Bots ──
const bots: Bot[] = [];
const lots: { x: number; y: number }[] = [];
for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) if (!reservedSite(x, y)) lots.push({ x, y });
const heavy: ActivityId[] = ['fazenda', 'madeireira', 'mineradora'];
for (let i = 0; i < BOTS; i++) {
  const r = rand();
  const profile: Profile = r < 0.5 ? 'ativo' : r < 0.7 ? 'especulador' : 'ocioso';
  const activity =
    rand() < 0.6
      ? heavy[Math.floor(rand() * heavy.length)]!
      : ACTIVITY_IDS[Math.floor(rand() * ACTIVITY_IDS.length)]!;
  const [u] = await db
    .insert(users)
    .values({ email: `bot${i}@sim.dev` })
    .returning({ id: users.id });
  await completeOnboarding(
    db,
    u!.id,
    {
      name: `Bot ${i}`,
      nickname: `bot${i}`,
      bio: '',
      interests: [],
      trajectory: 'cidadao',
      birthDate: '1990-01-01',
    },
    { tz: TZ, now: t0 },
  );
  bots.push({ id: u!.id, profile, activity, companyId: null, lot: lots[i]! });
}

if (MILLS === 2)
  for (const b of bots) if (b.activity === 'serraria' || b.activity === 'siderurgica') b.activity = 'fazenda';
if (MILLS === 1) {
  const makers = bots.filter((b) => b.profile !== 'ocioso');
  makers[0]!.activity = 'serraria';
  makers[1]!.activity = 'siderurgica';
}
if (TOWN) {
  await db.update(settings).set({ value: 1 }).where(eq(settings.key, 'town.open'));
  // As obras pedem o mapa já trocado (doc 53, etapa 1).
  await db.insert(worldVersions).values({ kind: 'troca', snapshot: [], report: {}, createdBy: adminId });
  for (const b of bots)
    await db.insert(careerMembers).values({ userId: b.id, career: 'engenheiro', rank: 0 });
}

if (PORT) {
  await db.update(settings).set({ value: 1 }).where(eq(settings.key, 'trade.open'));
  const ready = TOWN_WORKS.map((w) => w.id as string).filter(
    (id) =>
      id === 'porto' ||
      id === 'estacao' ||
      (AIR > 0 && (id === 'aeroporto' || (/^(porto|aeroporto)_/.test(id) && Number(id.slice(-1)) <= AIR))),
  );
  for (const work of ready)
    await db.insert(townWorks).values({
      work,
      status: 'concluida',
      closedAt: t0,
    });
}

// ── Porto: carrega à mão metade das vezes, deixa o trem com o resto e compra enfeites ──
async function botPort(b: Bot, companyId: string, stock: Partial<Record<ProductId, number>>, now: Date) {
  if (!PORT) return;
  if (rand() < 0.5)
    for (const s of await db.select().from(tradeShips).where(eq(tradeShips.status, 'cais'))) {
      if (s.via === 'aviao') {
        const send = { companyId, key: randomUUID() };
        if ((stock[s.product] ?? 0) >= s.qty)
          await safe(() => sendFlight(db, b.id, s.id, send, { tz: TZ, now }));
        continue;
      }
      const qty = Math.min(stock[s.product] ?? 0, Math.floor(s.qty / 4), s.qty - s.loaded);
      if (qty > 0)
        await safe(() => loadShip(db, b.id, s.id, { companyId, qty, key: randomUUID() }, { tz: TZ, now }));
    }
  if (rand() < 0.05) await safe(() => setTrain(db, b.id, { companyId, hours: [8, 14, 20], keepQty: 0 }, now));
  if (rand() < 0.01)
    await safe(() => buyImport(db, b.id, IMPORTS[Math.floor(rand() * IMPORTS.length)]!.id, now));
}

// ── Bairro vivo: vota, dá o dia de trabalho e metade do estoque que a obra pede ──
async function botTown(b: Bot, now: Date, date: string) {
  if (!TOWN || b.profile === 'ocioso') return;
  const [poll] = await db.select().from(townPolls).where(eq(townPolls.status, 'aberta'));
  if (poll && now < poll.endsAt) {
    const pick = poll.options[Math.floor(rand() * poll.options.length)]!;
    await safe(() => voteTown(db, b.id, poll.id, pick, TZ, now));
  }
  if (QUOTA && b.companyId)
    for (const [product, qty] of [
      ['tabua', 20],
      ['aco', 10],
    ] as const) {
      const [w] = await db.select().from(townWorks).where(eq(townWorks.status, 'em_obra'));
      if (!w) break;
      const need = product === 'tabua' ? w.needTabua - w.doneTabua : w.needAco - w.doneAco;
      const n = Math.min(qty, need);
      const input = { companyId: b.companyId, product, qty: n };
      if (
        n > 0 &&
        (await safe(() => tradeWithMarket(db, b.id, { ...input, side: 'compra' }, { tz: TZ, now })))
      )
        await safe(() => giveMaterial(db, b.id, w.id, { ...input, key: randomUUID() }, { tz: TZ, now }));
    }
  const [work] = await db.select().from(townWorks).where(eq(townWorks.status, 'em_obra'));
  if (!work || rand() > (b.profile === 'ativo' ? 0.8 : 0.4)) return;
  await db.insert(missionClaims).values({
    userId: b.id,
    career: 'engenheiro',
    missionId: 'engenheiro.quiz',
    day: date,
    xpGranted: 20,
  });
  await safe(() => giveWorkDay(db, b.id, work.id, TZ, now));
}
async function botGives(b: Bot, companyId: string, product: ProductId, have: number, now: Date) {
  if (!TOWN || (product !== 'tabua' && product !== 'aco')) return 0;
  const [w] = await db.select().from(townWorks).where(eq(townWorks.status, 'em_obra'));
  if (!w) return 0;
  const missing = product === 'tabua' ? w.needTabua - w.doneTabua : w.needAco - w.doneAco;
  const qty = Math.min(missing, Math.ceil(have / 2));
  if (qty < 1) return 0;
  const r = await safe(() =>
    giveMaterial(db, b.id, w.id, { companyId, product, qty, key: randomUUID() }, { tz: TZ, now }),
  );
  return r ? qty : 0;
}

async function walletOf(userId: string): Promise<number> {
  const r = await db.execute<{ b: string }>(sql`
    select ab.balance_cents as b from account_balances ab join accounts a on a.id = ab.account_id
    where a.kind = 'citizen' and a.owner_user_id = ${userId}`);
  return Number(r.rows[0]?.b ?? 0);
}

/**
 * Renda de atividades (quizzes, missões, mini jogos) dos bots. Modelada como uma recompensa
 * diária por perfil, dentro do teto global de Đ300 da Alpha (doc 40); o servidor real paga
 * pelas partidas, que o simulador não joga.
 */
const REWARD_DAILY: Record<Profile, number> = { ativo: 200_00, especulador: 100_00, ocioso: 0 };
async function dailyRewards(date: string) {
  const treasury = await systemAccountId(db, 'treasury');
  for (const b of bots.filter((x) => REWARD_DAILY[x.profile] > 0))
    await db.transaction(async (tx) =>
      transfer(tx, {
        from: treasury,
        to: (await citizenAccountId(tx, b.id))!,
        amountCents: REWARD_DAILY[b.profile],
        reason: 'reward',
        description: `Recompensas simuladas ${date}`,
        idempotencyKey: `sim:reward:${b.id}:${date}`,
      }),
    );
}

const safe = async <T>(fn: () => Promise<T>): Promise<T | null> => {
  try {
    return await fn();
  } catch {
    return null; // regra de domínio recusou (sem saldo, cota, etc.): o bot só segue
  }
};

/** Etapa 8: pão especial em metade das padarias, máquinas da casa ou da cota do dia e móveis no terreno. */
async function botGoods(b: Bot, view: Awaited<ReturnType<typeof myCompanies>>[number], now: Date) {
  if (!GOODS) return;
  const bakery = view.stages.find((s) => s.activity === 'padaria' && s.status === 'pronta');
  if (bakery && !bakery.special && b.lot.x % 2)
    await safe(() => setStageRecipe(db, b.id, view.id, 'padaria', true));
  if (view.stock.moveis > 0)
    for (const item of FURNITURE_IDS) await safe(() => makeFurniture(db, b.id, item, view.id, now));
  if (view.machines.until) return;
  const lack = view.machines.qty - view.stock.maquinas;
  if (lack > 0)
    await safe(() =>
      tradeWithMarket(
        db,
        b.id,
        { companyId: view.id, product: 'maquinas', qty: Math.min(lack, 3), side: 'compra' },
        { tz: TZ, now },
      ),
    );
  await safe(() => installMachines(db, b.id, view.id, now));
}

async function botStep(b: Bot, now: Date) {
  if (b.profile === 'ocioso') return;
  const opts = { tz: TZ, now };
  if (!b.companyId) {
    if ((await walletOf(b.id)) < 600_00) return;
    const lote = await safe(() => placeObject(db, adminId, { kind: 'lote', ...b.lot }));
    if (!lote) return;
    const co = await safe(() =>
      openCompany(db, b.id, {
        name: `Empresa ${b.activity} ${b.lot.x}${b.lot.y}`,
        activity: b.activity,
        objectId: lote.id,
      }),
    );
    if (co) b.companyId = co.id;
    return;
  }
  const [view] = (await myCompanies(db, b.id, opts)).filter((c) => c.id === b.companyId);
  if (!view) return;
  // Caixa: aporta da carteira quando a empresa está quase sem dinheiro; retira o excesso.
  if (view.balanceCents < 50_00) {
    const w = await walletOf(b.id);
    if (w > 20_00)
      await safe(() => moveCompanyMoney(db, b.id, view.id, 'aportar', Math.min(w, 100_00), opts));
  } else if (view.balanceCents > (EXPAND && view.expansion.options.length ? 5000_00 : 3000_00)) {
    await safe(() => moveCompanyMoney(db, b.id, view.id, 'retirar', 500_00, opts));
  }
  await botGoods(b, view, now);
  await botPort(b, view.id, view.stock, now);
  // Vende o que produziu. Com a etapa seguinte pronta, guarda insumo para dois ciclos dela e vende a sobra.
  for (const st of view.stages.filter((x) => x.status === 'pronta')) {
    const out = st.recipe.output.product as ProductId;
    const have = view.stock[out] ?? 0;
    const next = view.stages.find((x) => x.activity === st.feeds);
    const kept = next ? next.nextInputQty * 2 : 0;
    const left = have - kept - (await botGives(b, view.id, out, have, now));
    if (left > 0)
      await safe(() =>
        tradeWithMarket(db, b.id, { companyId: view.id, product: out, qty: left, side: 'venda' }, opts),
      );
  }
  // Contrata até encher as vagas: a folha só sai do lucro (doc 46).
  if (view.staff.length < view.staffCap) await safe(() => hireStaff(db, b.id, view.id, opts));
  // Treina quem já pode: Automático primeiro, depois Produção (doc 46, seção 4).
  for (const w of view.staff)
    if (w.training && w.training.daysLeft === 0)
      await safe(() =>
        trainStaff(
          db,
          b.id,
          w.id,
          { level: w.skills.length, skill: w.skills.length ? 'producao' : 'automatico' },
          opts,
        ),
      );
  // Compra insumo e começa um ciclo em cada etapa. O que vem da própria empresa não se compra.
  for (const st of view.stages.filter((x) => x.status === 'pronta')) {
    if (st.current && st.auto.today === 0) continue;
    if (st.recipe.input && !st.fedBy) {
      const product = st.recipe.input.product as ProductId;
      // Folga para a produção de quem acabou de ser contratado, e um ciclo a mais para o Automático.
      const need =
        st.nextInputQty * (st.auto.today > 0 ? 2 : 1) +
        (view.staff.length < view.staffCap ? st.recipe.input.qty : 0);
      const have = view.stock[product] ?? 0;
      if (have < need)
        await safe(() =>
          tradeWithMarket(db, b.id, { companyId: view.id, product, qty: need - have, side: 'compra' }, opts),
        );
    }
    if (!st.current) await safe(() => startRun(db, b.id, view.id, { ...opts, activity: st.activity }));
  }
  // Amplia para a frente assim que o caixa cobre a obra (doc 53, etapa 5).
  const grow = EXPAND ? view.expansion.options.at(-1) : undefined;
  if (grow && view.balanceCents > grow.costCents + 200_00)
    await safe(() => expandCompany(db, b.id, view.id, grow.activity, opts));
  // Especuladores reinvestem: sobem de nível quando há caixa.
  if (b.profile === 'especulador' && view.balanceCents > 1500_00) {
    if (view.nextLevel) await safe(() => upgradeCompany(db, b.id, view.id, opts));
  }
}

async function trade(now: Date) {
  if (!PORT) return;
  await portTick(db, { tz: TZ, now });
  await trainTick(db, { tz: TZ, now });
}

// ── Métricas ──
interface Row {
  day: number;
  date: string;
  companies: number;
  recovering: number;
  closed: number;
  employed: number;
  population: number;
  circulationCents: number;
  treasuryCents: number;
  reserveCents: number;
  npcFundCents: number;
  issuedCents: number;
  taxCents: number;
  salaryCents: number;
  careerSalaryCents: number;
  basketCents: number;
  inflationBps: number | null;
  band: string;
  gdpCents: number;
  ledgerOk: boolean;
  techsUnlocked: number;
  researchProjects: number;
  ppActive: number;
  ppPassive: number;
  healthIndex: number;
  researchSpentCents: number;
  researchRewardCents: number;
  townPct: number;
  townValues: string;
  townDone: number;
  townPaidCents: number;
  stages: number;
  breadSold: number;
  goodsSold: string;
  machinesOn: number;
  furniture: number;
  tradeFundCents: number;
  ships: number;
  exportedCents: number;
  byTrain: number;
  flights: number;
  byPlane: number;
  importsCents: number;
}
const rows: Row[] = [];
const violations: string[] = [];

/** Pior caso para o Tesouro: ninguém falha exame nem falta, e as vagas das duas últimas patentes valem. */
async function salaries(date: string, now: Date, d: number) {
  const { minDays, vacancies } = DEFAULT_SETTINGS.find((s) => s.key === 'careers.ranks')!.value as RankRules;
  const players = bots.filter((b) => b.profile !== 'ocioso');
  for (const [i, b] of players.entries()) {
    const career = CAREERS[i % CAREERS.length]!.id;
    if (d === 0)
      await db
        .insert(careerMembers)
        .values({ userId: b.id, career, joinedAt: now, rankSince: now })
        .onConflictDoNothing();
    let rank = 0;
    for (let r = 1, sum = 0; r < minDays.length; r++) {
      sum += minDays[r]!;
      const place = Math.floor(i / CAREERS.length);
      if (d >= sum && (!vacancies[r] || place < vacancies[r]!)) rank = r;
    }
    await db.update(careerMembers).set({ rank }).where(eq(careerMembers.userId, b.id));
    await markActive(db, b.id, TZ, now);
  }
  await payCareerSalaries(db, date);
}

async function metrics(day: number, now: Date): Promise<Row> {
  const q = async (s: ReturnType<typeof sql>) => Number((await db.execute<{ v: string }>(s)).rows[0]?.v ?? 0);
  const ledger = await checkLedger(db);
  const account = (code: string) =>
    q(
      sql`select balance_cents as v from account_balances ab join accounts a on a.id = ab.account_id where a.code = ${code}`,
    );
  const treasury = await account('treasury');
  const negative = await q(
    sql`select count(*) as v from account_balances ab join accounts a on a.id = ab.account_id where ab.balance_cents < 0 and a.kind <> 'bcd_issuance'`,
  );
  const date = gameDate(now, TZ);
  if (!ledger.ok)
    violations.push(
      `${date}: o ledger não fecha (${ledger.mismatchedAccounts.length} contas, emitido ${ledger.issuedCents} × circulando ${ledger.circulatingCents})`,
    );
  if (treasury < 0) violations.push(`${date}: Tesouro negativo (${treasury})`);
  if (negative > 0) violations.push(`${date}: ${negative} conta(s) com saldo negativo`);
  const snap = (
    await db.execute<{ basket: string; infl: string | null; band: string; gdp: string }>(sql`
      select basket_cents as basket, inflation_bps as infl, band, gdp_cents as gdp from econ_snapshots order by day desc limit 1`)
  ).rows[0];
  const town = TOWN ? await townOverview(db, adminId, TZ, true, now) : null;
  return {
    day,
    date,
    companies: await q(sql`select count(*) as v from companies where status = 'ativa'`),
    recovering: await q(sql`select count(*) as v from companies where status = 'recuperacao'`),
    closed: await q(sql`select count(*) as v from companies where status = 'encerrada'`),
    employed: await q(sql`select count(*) as v from company_staff where status = 'ativo'`),
    population: await q(sql`select total as v from population_days order by day desc limit 1`),
    circulationCents: await q(
      sql`select coalesce(sum(ab.balance_cents),0) as v from account_balances ab join accounts a on a.id = ab.account_id where a.kind in ('citizen','business')`,
    ),
    treasuryCents: treasury,
    reserveCents: await account('bcd_reserve'),
    npcFundCents: await account('npc_fund'),
    issuedCents: ledger.issuedCents,
    taxCents: await q(
      sql`select coalesce(sum(amount_cents),0) as v from ledger_entries where reason = 'tax'`,
    ),
    salaryCents: await q(
      sql`select coalesce(sum(amount_cents),0) as v from ledger_entries where reason = 'salary'`,
    ),
    careerSalaryCents: await q(
      sql`select coalesce(sum(amount_cents),0) as v from ledger_entries where reason = 'career_salary'`,
    ),
    basketCents: Number(snap?.basket ?? 0),
    inflationBps: snap?.infl === null || snap?.infl === undefined ? null : Number(snap.infl),
    band: snap?.band ?? '—',
    gdpCents: Number(snap?.gdp ?? 0),
    ledgerOk: ledger.ok,
    techsUnlocked: await q(sql`select count(*) as v from unlocked_technologies`),
    researchProjects: researchStarted,
    ppActive: ppActiveTotal,
    ppPassive: Math.floor(
      (await q(sql`select coalesce(sum(pp_milli),0) as v from research_pp_events where source = 'passivo'`)) /
        1000,
    ),
    healthIndex: (await researchOverview(db, now)).healthIndex,
    researchSpentCents,
    researchRewardCents,
    townPct: town?.bonusPct ?? 0,
    townValues: town ? town.attributes.map((a) => a.value).join(' ') : '',
    townDone: town?.finished.length ?? 0,
    townPaidCents: await q(sql`select coalesce(sum(total_cents),0) as v from town_work_gifts`),
    stages: await q(sql`select count(*) as v from company_stages where status = 'pronta'`),
    tradeFundCents: await account('trade_fund'),
    ships: await q(sql`select count(*) as v from trade_ships where via = 'navio' and status <> 'previsto'`),
    exportedCents: await q(sql`select coalesce(sum(total_cents),0) as v from export_loads`),
    flights: await q(sql`select count(*) as v from trade_ships where via = 'aviao'`),
    byPlane: await q(sql`select coalesce(sum(total_cents),0) as v from export_loads where via = 'aviao'`),
    byTrain: await q(sql`select coalesce(sum(total_cents),0) as v from export_loads where via = 'trem'`),
    importsCents: await q(
      sql`select coalesce(sum(amount_cents),0) as v from ledger_entries where reason = 'import_purchase' and amount_cents > 0`,
    ),
    goodsSold: (
      await db.execute<{ v: string }>(sql`
        select coalesce(string_agg(product || ':' || n, ' ' order by product), '') as v from (
          select product, sum(qty) as n from npc_market_trades
          where product in ('pao_especial','moveis','maquinas') and side = 'venda' and day = ${date} group by product) t`)
    ).rows[0]!.v,
    machinesOn: await q(sql`select count(*) as v from companies where machines_until > ${now.toISOString()}`),
    furniture: await q(sql`select count(*) as v from stock_entries where reason = 'movel'`),
    breadSold: await q(
      sql`select coalesce(sum(qty),0) as v from npc_market_trades where product = 'pao' and side = 'venda' and day = ${date}`,
    ),
  };
}

// ── Laço de dias ──
console.log(`Simulação: ${DAYS} dias, ${BOTS} bots, semente ${SEED}, ${STEPS_PER_DAY} passos por dia.`);
const started = Date.now();
for (let d = 0; d < DAYS; d++) {
  const start = dayStart(d, t0);
  const date = gameDate(start, TZ);
  // Rotina diária (o que os jobs do worker fazem à meia-noite e de hora em hora).
  await payGuaranteedIncome(db, date);
  if (SALARY) await salaries(date, start, d);
  await dailyRewards(date);
  await releaseFromReserve(db, { tz: TZ, now: start });
  await populationDaily(db, { tz: TZ, now: start });
  await updateMarketReferences(db, { tz: TZ, now: start });
  await closeCompanyDays(db, { tz: TZ, now: new Date(start.getTime() + 60_000) });
  await closePropertyTaxPeriods(db, { tz: TZ, now: new Date(start.getTime() + 60_000) });
  await closeIncomeTaxPeriods(db, { tz: TZ, now: new Date(start.getTime() + 60_000) });
  await economySnapshot(db, { tz: TZ, now: new Date(start.getTime() + 60_000) });
  for (let s = 0; s < STEPS_PER_DAY; s++) {
    const now = new Date(start.getTime() + ((s * 24) / STEPS_PER_DAY) * 3_600_000 + 5 * 60_000);
    await completeStages(db, { tz: TZ, now });
    await completeDueRuns(db, now);
    await researchTick(db, now);
    if (TOWN) await townTick(db, { tz: TZ, now });
    await trade(now);
    if (s === 0) await researchAdmin(date, now, d);
    for (const b of bots) {
      await botStep(b, now);
      if (s === 1) {
        await botResearch(b, now, date);
        await botTown(b, now, date);
      }
    }
    // Entre as visitas, o worker conclui os ciclos e a equipe recomeça sozinha.
    for (let h = 1; h < 24 / STEPS_PER_DAY; h++) {
      const t = new Date(now.getTime() + h * 3_600_000);
      await completeDueRuns(db, t);
      if (TOWN) await townTick(db, { tz: TZ, now: t });
      await trade(t);
      await startAutoRuns(db, { tz: TZ, now: t });
    }
  }
  // Fecha o que ainda estiver pendente ao fim do dia (ciclos que terminam na madrugada).
  await completeDueRuns(db, new Date(start.getTime() + 86_400_000 - 60_000));
  const row = await metrics(d, new Date(start.getTime() + 86_400_000 - 60_000));
  rows.push(row);
  if (d % 5 === 4 || d === DAYS - 1)
    console.log(
      `dia ${d + 1}/${DAYS} · empresas ${row.companies} · Tesouro Đ${(row.treasuryCents / 100).toFixed(0)} · inflação ${row.inflationBps ?? '—'} bps (${row.band}) · ${((Date.now() - started) / 1000).toFixed(0)}s`,
    );
}

// ── Saídas ──
mkdirSync(OUT, { recursive: true });
const stem = `sim-${DAYS}d-${BOTS}b-s${SEED}${TAG}`;
const header = Object.keys(rows[0]!).join(',');
writeFileSync(
  resolve(OUT, `${stem}.csv`),
  [header, ...rows.map((r) => Object.values(r).join(','))].join('\n') + '\n',
);
const last = rows.at(-1)!;
const infl = rows.map((r) => r.inflationBps).filter((v): v is number => v !== null);
const bands = new Set(rows.map((r) => r.band));
const summary = {
  days: DAYS,
  bots: BOTS,
  seed: SEED,
  seconds: Math.round((Date.now() - started) / 1000),
  final: last,
  inflationBps: { min: infl.length ? Math.min(...infl) : null, max: infl.length ? Math.max(...infl) : null },
  bandsSeen: [...bands],
  violations,
};
writeFileSync(resolve(OUT, `${stem}.json`), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify({ ...summary, final: undefined }, null, 2));
console.log(`Relatório em ${OUT}/${stem}.{csv,json}`);
await pool.end();
if (violations.length) {
  console.error('INVARIANTES VIOLADAS:\n' + violations.join('\n'));
  process.exit(1);
}
