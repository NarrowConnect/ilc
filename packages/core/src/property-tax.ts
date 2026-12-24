import { companies, plots, propertyTaxStatements, type Db } from '@nd/db';
import { taxPeriodAt, taxPeriodOf } from '@nd/shared';
import { and, asc, desc, eq, ne } from 'drizzle-orm';
import { balanceOf, citizenAccountId, systemAccountId, transfer } from './ledger.js';
import { getSettings } from './settings.js';
import { gameDate } from './time.js';

/**
 * IPI — Imposto sobre Patrimônio Imobiliário (doc 16, F5-9; doc 01 §14.1).
 * Uma vez por período fiscal (30 dias reais, doc 40), sobre o valor de referência do imóvel: 0,5%
 * (`tax.ipi_monthly_bps`).
 * - Residencial: valor = custo acumulado dos níveis construídos (`cnp.build_levels`).
 *   A primeira residência do cidadão é isenta.
 * - Empresa: valor = preço do lote + custo acumulado das melhorias de nível (`cne.levels`).
 * O comprovante é um por terreno e período. Sem saldo cobra-se o que houver e a pendência fica
 * registrada: o imóvel nunca é confiscado (doc 01 §13.3) e a carteira nunca fica negativa.
 */

/** Quantos períodos encerrados o job recupera de uma vez (depois de uma parada longa). */
const CATCH_UP = 3;

export const ipiDue = (baseCents: number, bps: number) => Math.floor((baseCents * bps) / 10_000);

interface Clock {
  anchor: string;
  days: number;
}
export const taxClock = async (db: Db): Promise<Clock> => {
  const s = await getSettings(db, ['tax.period_anchor', 'tax.period_days']);
  return { anchor: s['tax.period_anchor'] as string, days: s['tax.period_days'] as number };
};

interface Cost {
  level: number;
  costCents: number;
}
const cumulative = (levels: Cost[], upTo: number, from = 1) =>
  levels.filter((l) => l.level >= from && l.level <= upTo).reduce((s, l) => s + l.costCents, 0);

interface Taxable {
  userId: string;
  plotId: string;
  purpose: 'residencial' | 'empresa';
  baseCents: number;
  /** Primeira residência: isenta. */
  exempt: boolean;
  /** Primeiro período cobrável: o seguinte ao da criação do terreno. */
  firstPeriod: number;
}

async function taxables(db: Db, tz: string, clock: Clock, userId?: string): Promise<Taxable[]> {
  const s = await getSettings(db, ['cnp.build_levels', 'cne.levels', 'cne.lot_price']);
  const houseLevels = s['cnp.build_levels'] as Cost[];
  const coLevels = s['cne.levels'] as Cost[];
  const lotPrice = s['cne.lot_price'] as number;
  const out: Taxable[] = [];
  const after = (at: Date) => Math.max(0, taxPeriodOf(gameDate(at, tz), clock.anchor, clock.days).index + 1);

  const houses = await db
    .select()
    .from(plots)
    .where(and(eq(plots.purpose, 'residencial'), userId ? eq(plots.ownerUserId, userId) : undefined))
    .orderBy(asc(plots.createdAt), asc(plots.id));
  const seen = new Set<string>();
  for (const p of houses) {
    if (!p.ownerUserId) continue;
    const first = !seen.has(p.ownerUserId);
    seen.add(p.ownerUserId);
    out.push({
      userId: p.ownerUserId,
      plotId: p.id,
      purpose: 'residencial',
      baseCents: cumulative(houseLevels, p.level),
      exempt: first,
      firstPeriod: after(p.createdAt),
    });
  }

  const cos = await db
    .select({ co: companies, plot: plots })
    .from(companies)
    .innerJoin(plots, eq(plots.id, companies.plotId))
    .where(and(ne(companies.status, 'encerrada'), userId ? eq(companies.ownerUserId, userId) : undefined));
  for (const { co, plot } of cos) {
    out.push({
      userId: co.ownerUserId,
      plotId: plot.id,
      purpose: 'empresa',
      baseCents: lotPrice + cumulative(coLevels, co.level, 2),
      exempt: false,
      firstPeriod: after(plot.createdAt),
    });
  }
  return out;
}

/** Fecha os períodos já encerrados: um comprovante por terreno e período. Devolve quantos gerou. */
export async function closePropertyTaxPeriods(db: Db, opts: { tz: string; now?: Date }): Promise<number> {
  const today = gameDate(opts.now ?? new Date(), opts.tz);
  const clock = await taxClock(db);
  const last = taxPeriodOf(today, clock.anchor, clock.days).index - 1;
  if (last < 0) return 0;
  const bps = (await getSettings(db, ['tax.ipi_monthly_bps']))['tax.ipi_monthly_bps'] as number;
  const treasury = await systemAccountId(db, 'treasury');
  let written = 0;

  for (const t of await taxables(db, opts.tz, clock)) {
    if (t.exempt || t.baseCents <= 0) continue;
    const done = new Set(
      (
        await db
          .select({ month: propertyTaxStatements.month })
          .from(propertyTaxStatements)
          .where(eq(propertyTaxStatements.plotId, t.plotId))
      ).map((r) => r.month),
    );
    for (let i = Math.max(t.firstPeriod, last - CATCH_UP + 1); i <= last; i++) {
      const p = taxPeriodAt(i, clock.anchor, clock.days);
      const m = p.start;
      if (done.has(m)) continue;
      const due = ipiDue(t.baseCents, bps);
      if (due <= 0) continue;
      try {
        await db.transaction(async (tx) => {
          const account = (await citizenAccountId(tx, t.userId))!;
          const paid = Math.min(due, await balanceOf(tx, account));
          let entryId: number | null = null;
          if (paid > 0) {
            const r = await transfer(tx, {
              from: account,
              to: treasury,
              amountCents: paid,
              reason: 'tax',
              description: `IPI de ${p.start} a ${p.end}`,
              idempotencyKey: `ipi:${t.plotId}:${m}`,
              refType: 'plot',
              refId: t.plotId,
              meta: { tax: 'IPI', bps, baseCents: t.baseCents, periodStart: p.start, periodEnd: p.end },
            });
            entryId = r.entryId;
          }
          await tx.insert(propertyTaxStatements).values({
            userId: t.userId,
            plotId: t.plotId,
            month: m,
            purpose: t.purpose,
            baseCents: t.baseCents,
            bps,
            dueCents: due,
            paidCents: paid,
            ledgerEntryId: entryId,
          });
        });
        written++;
      } catch (e) {
        // Concorrência: outro job já lançou este período (índice único). Qualquer outro erro sobe.
        if ((e as { code?: string; cause?: { code?: string } }).cause?.code !== '23505') throw e;
      }
    }
  }
  return written;
}

export interface PropertyTaxView {
  bps: number;
  properties: {
    plotId: string;
    purpose: 'residencial' | 'empresa';
    baseCents: number;
    exempt: boolean;
    dueCents: number;
  }[];
  statements: {
    /** Primeiro dia do período (ou o mês, nos comprovantes de antes da Alpha). */
    month: string;
    plotId: string;
    purpose: 'residencial' | 'empresa';
    baseCents: number;
    dueCents: number;
    paidCents: number;
    pendingCents: number;
  }[];
}

/** O que o cidadão paga de IPI: imóveis, valor por período e comprovantes. */
export async function myPropertyTax(db: Db, userId: string, tz: string): Promise<PropertyTaxView> {
  const bps = (await getSettings(db, ['tax.ipi_monthly_bps']))['tax.ipi_monthly_bps'] as number;
  const items = await taxables(db, tz, await taxClock(db), userId);
  const rows = await db
    .select()
    .from(propertyTaxStatements)
    .where(eq(propertyTaxStatements.userId, userId))
    .orderBy(desc(propertyTaxStatements.month), desc(propertyTaxStatements.id))
    .limit(60);
  return {
    bps,
    properties: items.map((t) => ({
      plotId: t.plotId,
      purpose: t.purpose,
      baseCents: t.baseCents,
      exempt: t.exempt,
      dueCents: t.exempt ? 0 : ipiDue(t.baseCents, bps),
    })),
    statements: rows.map((r) => ({
      month: r.month,
      plotId: r.plotId,
      purpose: r.purpose,
      baseCents: r.baseCents,
      dueCents: r.dueCents,
      paidCents: r.paidCents,
      pendingCents: r.dueCents - r.paidCents,
    })),
  };
}
