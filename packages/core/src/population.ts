import { populationDays, type Db } from '@nd/db';
import { laborPool, populationAt } from '@nd/shared';
import { asc, desc } from 'drizzle-orm';
import { employedNow } from './companies.js';
import { getSettings } from './settings.js';
import { gameDate } from './time.js';

/**
 * População virtual (doc 16, F5-6). O primeiro dia gravado fixa a base (`pop.size`); depois
 * ela cresce de forma composta a cada ano virtual completo (`pop.growth_bps_per_year`,
 * `pop.days_per_year` dias = 1 ano).
 * O job `pop.daily` é idempotente (chave = dia) e recupera dias atrasados.
 */

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const diffDays = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

export async function populationDaily(db: Db, opts: { tz: string; now?: Date }): Promise<number> {
  const today = gameDate(opts.now ?? new Date(), opts.tz);
  const s = await getSettings(db, [
    'pop.size',
    'pop.growth_bps_per_year',
    'pop.days_per_year',
    'pop.active_share_pct',
  ]);
  const [first] = await db.select().from(populationDays).orderBy(asc(populationDays.day)).limit(1);
  const [last] = await db.select().from(populationDays).orderBy(desc(populationDays.day)).limit(1);
  const startDay = first?.day ?? today;
  const base = first?.total ?? (s['pop.size'] as number);
  const employed = await employedNow(db);
  let written = 0;
  for (let day = last ? addDays(last.day, 1) : today; day <= today; day = addDays(day, 1)) {
    const total = populationAt(
      base,
      diffDays(startDay, day),
      s['pop.growth_bps_per_year'] as number,
      s['pop.days_per_year'] as number,
    );
    const res = await db
      .insert(populationDays)
      .values({
        day,
        total,
        active: laborPool(total, s['pop.active_share_pct'] as number),
        employed,
      })
      .onConflictDoNothing();
    written += res.rowCount ?? 0;
  }
  return written;
}

export interface PopulationReport {
  total: number;
  active: number;
  employed: number;
  unemployed: number;
  history: { day: string; total: number; employed: number }[];
}

/** Painel do admin: população, empregados e desemprego (ao vivo), mais o histórico recente. */
export async function populationReport(db: Db): Promise<PopulationReport> {
  const s = await getSettings(db, ['pop.size', 'pop.active_share_pct']);
  const rows = await db.select().from(populationDays).orderBy(desc(populationDays.day)).limit(14);
  const total = rows[0]?.total ?? (s['pop.size'] as number);
  const active = laborPool(total, s['pop.active_share_pct'] as number);
  const employed = await employedNow(db);
  return {
    total,
    active,
    employed,
    unemployed: Math.max(0, active - employed),
    history: rows.map((r) => ({ day: r.day, total: r.total, employed: r.employed })),
  };
}
