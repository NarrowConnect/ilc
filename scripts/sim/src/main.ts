/**
 * Simulador de economia offline (doc 16, F5-12).
 *
 * Roda N dias simulados com bots, chamando as funções de domínio REAIS (abrir empresa, produzir,
 * negociar com o Mercado, fechar o dia, renda cidadã, população, IPI, retrato da economia).
 * Nada de regra é reimplementado aqui. O banco é temporário (derivado de TEST_DATABASE_URL).
 *
 *   TEST_DATABASE_URL=postgres://nd:nd@localhost:5432/nd_test pnpm sim --days 30 --bots 200
 *
 * Verificações diárias (o script sai com código 1 se alguma falhar):
 *   - o ledger fecha (`checkLedger`) e nenhum Đ nasce fora do BCD;
 *   - o Tesouro nunca fica negativo;
 *   - nenhuma conta (fora a de emissão) fica com saldo negativo.
 */
import {
  bootstrapState,
  checkLedger,
  closeCompanyDays,
  closePropertyTaxMonths,
  completeDueRuns,
  completeOnboarding,
  economySnapshot,
  gameDate,
  hireStaff,
  moveCompanyMoney,
  myCompanies,
  openCompany,
  payGuaranteedIncome,
  citizenAccountId,
  placeObject,
  populationDaily,
  systemAccountId,
  transfer,
  startRun,
  tradeWithMarket,
  upgradeCompany,
} from '@nd/core';
import { createDb, prepareTestDatabase, seedDefaults, users } from '@nd/db';
import { ACTIVITY_IDS, runInput, type ActivityId, type ProductId } from '@nd/shared';
import { sql } from 'drizzle-orm';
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

const url = await prepareTestDatabase(base, 'sim');
const { db, pool } = createDb(url);
await seedDefaults(db);
await bootstrapState(db);

const dayStart = (d: number, t0: Date) => new Date(t0.getTime() + d * 86_400_000);
// 00:00 do dia de jogo de hoje (o Brasil não usa horário de verão: UTC−3).
const t0 = new Date(`${gameDate(new Date(), TZ)}T03:00:00Z`);

const [admin] = await db
  .insert(users)
  .values({ email: 'sim-admin@sim.dev', roles: ['admin'] })
  .returning();
const adminId = admin!.id;

// ── Bots ──
const bots: Bot[] = [];
const lots: { x: number; y: number }[] = [];
for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) lots.push({ x, y });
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

async function walletOf(userId: string): Promise<number> {
  const r = await db.execute<{ b: string }>(sql`
    select ab.balance_cents as b from account_balances ab join accounts a on a.id = ab.account_id
    where a.kind = 'citizen' and a.owner_user_id = ${userId}`);
  return Number(r.rows[0]?.b ?? 0);
}

/**
 * Renda de atividades (quizzes, missões, mini jogos) dos bots. Modelada como uma recompensa
 * diária por perfil, dentro do teto diário real (`rewards.daily_cap`); o servidor real paga
 * pelas partidas, que o simulador não joga.
 */
const REWARD_DAILY: Record<Profile, number> = { ativo: 60_00, especulador: 40_00, ocioso: 10_00 };
async function dailyRewards(date: string) {
  const treasury = await systemAccountId(db, 'treasury');
  for (const b of bots)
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
  } else if (view.balanceCents > 3000_00) {
    await safe(() => moveCompanyMoney(db, b.id, view.id, 'retirar', 500_00, opts));
  }
  // Vende o que produziu.
  const out = view.recipe.output.product as ProductId;
  if ((view.stock[out] ?? 0) > 0)
    await safe(() =>
      tradeWithMarket(
        db,
        b.id,
        { companyId: view.id, product: out, qty: view.stock[out]!, side: 'venda' },
        opts,
      ),
    );
  // Compra insumo e começa um ciclo.
  if (!view.current) {
    if (view.recipe.input) {
      const need = runInput(view.recipe.input.qty, view.multiplier);
      const have = view.stock[view.recipe.input.product as ProductId] ?? 0;
      if (have < need)
        await safe(() =>
          tradeWithMarket(
            db,
            b.id,
            {
              companyId: view.id,
              product: view.recipe.input!.product as ProductId,
              qty: need - have,
              side: 'compra',
            },
            opts,
          ),
        );
    }
    await safe(() => startRun(db, b.id, view.id, opts));
  }
  // Especuladores reinvestem: sobem de nível e contratam quando há caixa.
  if (b.profile === 'especulador' && view.balanceCents > 1500_00) {
    if (view.nextLevel) await safe(() => upgradeCompany(db, b.id, view.id, opts));
    await safe(() => hireStaff(db, b.id, view.id, opts));
  }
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
  issuedCents: number;
  taxCents: number;
  salaryCents: number;
  basketCents: number;
  inflationBps: number | null;
  band: string;
  gdpCents: number;
  ledgerOk: boolean;
}
const rows: Row[] = [];
const violations: string[] = [];

async function metrics(day: number, now: Date): Promise<Row> {
  const q = async (s: ReturnType<typeof sql>) => Number((await db.execute<{ v: string }>(s)).rows[0]?.v ?? 0);
  const ledger = await checkLedger(db);
  const treasury = await q(
    sql`select balance_cents as v from account_balances ab join accounts a on a.id = ab.account_id where a.code = 'treasury'`,
  );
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
    issuedCents: ledger.issuedCents,
    taxCents: await q(
      sql`select coalesce(sum(amount_cents),0) as v from ledger_entries where reason = 'tax'`,
    ),
    salaryCents: await q(
      sql`select coalesce(sum(amount_cents),0) as v from ledger_entries where reason = 'salary'`,
    ),
    basketCents: Number(snap?.basket ?? 0),
    inflationBps: snap?.infl === null || snap?.infl === undefined ? null : Number(snap.infl),
    band: snap?.band ?? '—',
    gdpCents: Number(snap?.gdp ?? 0),
    ledgerOk: ledger.ok,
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
  await dailyRewards(date);
  await populationDaily(db, { tz: TZ, now: start });
  await closeCompanyDays(db, { tz: TZ, now: new Date(start.getTime() + 60_000) });
  await closePropertyTaxMonths(db, { tz: TZ, now: new Date(start.getTime() + 60_000) });
  await economySnapshot(db, { tz: TZ, now: new Date(start.getTime() + 60_000) });
  for (let s = 0; s < STEPS_PER_DAY; s++) {
    const now = new Date(start.getTime() + ((s * 24) / STEPS_PER_DAY) * 3_600_000 + 5 * 60_000);
    await completeDueRuns(db, now);
    for (const b of bots) await botStep(b, now);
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
const stem = `sim-${DAYS}d-${BOTS}b-s${SEED}`;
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
