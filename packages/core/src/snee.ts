import {
  accountBalances,
  accounts,
  auditLog,
  companies,
  econEvents,
  econSnapshots,
  marketTrades,
  townWorkGifts,
  npcMarketTrades,
  type Db,
} from '@nd/db';
import {
  basketValue,
  changeBps,
  ECON_EVENT_KINDS,
  EVENT_EFFECT_MAX_BPS,
  EVENT_EFFECT_MIN_BPS,
  inflationBand,
  type EconEventKind,
  type InflationBand,
  type InflationBands,
  type ProductId,
} from '@nd/shared';
import { and, asc, desc, eq, gt, gte, inArray, lte, ne, sql } from 'drizzle-orm';
import { companyConfig } from './companies.js';
import { DomainError } from './errors.js';
import { balanceOf, systemAccountId } from './ledger.js';
import { getSettings } from './settings.js';
import { gameDate } from './time.js';

/**
 * Estabilidade econômica — SNEE (doc 16, F5-11; doc 01 §17).
 * - Retrato diário (`econ_snapshots`): circulação, PIB virtual, cesta, inflação, faixa, empresas e Tesouro.
 * - Inflação: variação da cesta (preço de referência × peso, `snee.basket`) sobre o retrato mais
 *   antigo dos últimos 30 dias. A faixa vem de `econ.inflation_bands_bps`.
 * - Mudança de faixa gera alerta (auditoria). Não há reajuste automático, confisco nem punição.
 * - Eventos econômicos (`econ_events`) são modificadores temporários do preço de referência do
 *   Mercado Nacional; expiram sozinhos. Medidas pré-autorizadas ficam para depois.
 */

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Tira o retrato do dia, uma vez. Devolve true quando gravou. */
export async function economySnapshot(db: Db, opts: { tz: string; now?: Date }): Promise<boolean> {
  const now = opts.now ?? new Date();
  const today = gameDate(now, opts.tz);
  const [done] = await db.select().from(econSnapshots).where(eq(econSnapshots.day, today));
  if (done) return false;

  const s = await getSettings(db, ['snee.basket', 'econ.inflation_bands_bps', 'market.prices_since']);
  const weights = s['snee.basket'] as Record<string, number>;
  const bands = s['econ.inflation_bands_bps'] as InflationBands;
  const cfg = await companyConfig(db);
  const basket = basketValue(cfg.prices, weights);

  const [from] = await db
    .select()
    .from(econSnapshots)
    .where(
      and(
        gte(econSnapshots.day, addDays(today, -30)),
        // A cesta recomeça a contagem quando a tabela de preços muda (doc 46, seção 7).
        gte(econSnapshots.createdAt, new Date(s['market.prices_since'] as string)),
      ),
    )
    .orderBy(asc(econSnapshots.day))
    .limit(1);
  const [prev] = await db.select().from(econSnapshots).orderBy(desc(econSnapshots.day)).limit(1);
  const inflation = from ? changeBps(from.basketCents, basket) : null;
  const band = inflationBand(inflation ?? 0, bands);

  const [circ] = await db
    .select({ total: sql<number>`coalesce(sum(${accountBalances.balanceCents}), 0)::bigint` })
    .from(accountBalances)
    .innerJoin(accounts, eq(accounts.id, accountBalances.accountId))
    .where(inArray(accounts.kind, ['citizen', 'business']));
  const yesterday = addDays(today, -1);
  const [npc] = await db
    .select({ t: sql<number>`coalesce(sum(${npcMarketTrades.totalCents}), 0)::bigint` })
    .from(npcMarketTrades)
    .where(eq(npcMarketTrades.day, yesterday));
  const [pl] = await db
    .select({ t: sql<number>`coalesce(sum(${marketTrades.totalCents}), 0)::bigint` })
    .from(marketTrades)
    .where(eq(marketTrades.day, yesterday));
  const [works] = await db
    .select({ t: sql<number>`coalesce(sum(${townWorkGifts.totalCents}), 0)::bigint` })
    .from(townWorkGifts)
    .where(eq(townWorkGifts.day, yesterday));
  const [active] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(companies)
    .where(ne(companies.status, 'encerrada'));
  const treasury = await balanceOf(db, await systemAccountId(db, 'treasury'));

  const inserted = await db
    .insert(econSnapshots)
    .values({
      day: today,
      circulationCents: Number(circ?.total ?? 0),
      gdpCents: Number(npc?.t ?? 0) + Number(pl?.t ?? 0) + Number(works?.t ?? 0),
      basketCents: basket,
      inflationBps: inflation,
      band,
      companiesActive: active?.n ?? 0,
      treasuryCents: treasury,
    })
    .onConflictDoNothing()
    .returning({ day: econSnapshots.day });
  if (inserted.length === 0) return false;

  // Alerta: a faixa mudou em relação ao retrato anterior.
  if (prev && prev.band !== band)
    await db.insert(auditLog).values({
      actorKind: 'system',
      action: 'snee.band_changed',
      entity: 'econ',
      entityId: today,
      oldData: { band: prev.band, inflationBps: prev.inflationBps },
      newData: { band, inflationBps: inflation },
    });
  return true;
}

export interface EconomyStatus {
  day: string | null;
  band: InflationBand | null;
  inflationBps: number | null;
}

/** Selo público: faixa atual e inflação, sem números de circulação. */
export async function economyStatus(db: Db): Promise<EconomyStatus> {
  const [r] = await db.select().from(econSnapshots).orderBy(desc(econSnapshots.day)).limit(1);
  return { day: r?.day ?? null, band: r?.band ?? null, inflationBps: r?.inflationBps ?? null };
}

/** Painel do BCD (admin): série dos últimos dias e eventos. */
export async function economyPanel(db: Db, opts: { days: number }) {
  const series = await db.select().from(econSnapshots).orderBy(desc(econSnapshots.day)).limit(opts.days);
  const events = await db.select().from(econEvents).orderBy(desc(econEvents.startsAt)).limit(30);
  const now = Date.now();
  return {
    series: series.reverse(),
    events: events.map((e) => ({
      id: e.id,
      kind: e.kind,
      kindLabel: ECON_EVENT_KINDS[e.kind as EconEventKind] ?? e.kind,
      product: e.product,
      effectBps: e.effectBps,
      startsAt: e.startsAt.toISOString(),
      endsAt: e.endsAt.toISOString(),
      note: e.note,
      active: e.startsAt.getTime() <= now && e.endsAt.getTime() > now,
    })),
  };
}

export async function createEconEvent(
  db: Db,
  actorId: string,
  input: {
    kind: EconEventKind;
    product: ProductId;
    effectBps: number;
    days: number;
    note?: string;
    now?: Date;
  },
) {
  if (!(input.kind in ECON_EVENT_KINDS)) throw new DomainError('BAD_EVENT', 'Evento inválido', 400);
  if (
    !Number.isInteger(input.effectBps) ||
    input.effectBps < EVENT_EFFECT_MIN_BPS ||
    input.effectBps > EVENT_EFFECT_MAX_BPS ||
    input.effectBps === 0
  )
    throw new DomainError('BAD_EVENT', 'Efeito fora do limite permitido', 400);
  if (!Number.isInteger(input.days) || input.days < 1 || input.days > 90)
    throw new DomainError('BAD_EVENT', 'A duração vai de 1 a 90 dias', 400);
  const startsAt = input.now ?? new Date();
  const endsAt = new Date(startsAt.getTime() + input.days * 86_400_000);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(econEvents)
      .values({
        kind: input.kind,
        product: input.product,
        effectBps: input.effectBps,
        startsAt,
        endsAt,
        note: input.note ?? '',
        createdBy: actorId,
      })
      .returning();
    await tx.insert(auditLog).values({
      actorId,
      actorKind: 'user',
      action: 'snee.event_created',
      entity: 'econ_event',
      entityId: row!.id,
      newData: { kind: input.kind, product: input.product, effectBps: input.effectBps, days: input.days },
    });
    return { id: row!.id, endsAt: endsAt.toISOString() };
  });
}

/** Encerra um evento antes do prazo. */
export async function endEconEvent(db: Db, actorId: string, id: string, now: Date = new Date()) {
  return db.transaction(async (tx) => {
    const [e] = await tx
      .select()
      .from(econEvents)
      .where(and(eq(econEvents.id, id), gt(econEvents.endsAt, now), lte(econEvents.startsAt, now)))
      .for('update');
    if (!e) throw new DomainError('EVENT_NOT_ACTIVE', 'Evento não encontrado ou já encerrado', 404);
    await tx
      .update(econEvents)
      .set({
        endsAt: sql`greatest(${econEvents.startsAt} + interval '1 millisecond', ${now.toISOString()}::timestamptz)`,
      })
      .where(eq(econEvents.id, id));
    await tx.insert(auditLog).values({
      actorId,
      actorKind: 'user',
      action: 'snee.event_ended',
      entity: 'econ_event',
      entityId: id,
      oldData: { endsAt: e.endsAt.toISOString() },
      newData: { endsAt: now.toISOString() },
    });
    return { ok: true };
  });
}
