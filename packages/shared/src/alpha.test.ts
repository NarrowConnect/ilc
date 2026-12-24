import { describe, expect, it } from 'vitest';
import { ALPHA_CHECKLIST, ALPHA_KEYS, SURVEY, surveyAnswersSchema, surveyDue } from './alpha.js';
import {
  buybackPrice,
  buyTotal,
  marginPayroll,
  priceBand,
  referencePrice,
  sellTotal,
  supplyPrice,
  taxOn,
} from './companies.js';
import { taxPeriodAt, taxPeriodOf } from './rules/tax-period.js';
import { DEFAULT_SETTINGS } from './settings.js';

const value = <T>(key: string) => DEFAULT_SETTINGS.find((s) => s.key === key)!.value as T;

describe('Alpha 1.0: valores das etapas (doc 40)', () => {
  it('todo parâmetro das etapas existe e está aprovado', () => {
    for (const k of ALPHA_KEYS)
      expect([k, DEFAULT_SETTINGS.find((s) => s.key === k)?.status]).toEqual([k, 'aprovado']);
    expect(new Set(ALPHA_KEYS).size).toBe(ALPHA_KEYS.length);
  });

  it('toda cadeia dá lucro mesmo comprando do Mercado Nacional e vendendo para ele', () => {
    const recipes =
      value<
        Record<
          string,
          { input: { product: string; qty: number } | null; output: { product: string; qty: number } }
        >
      >('cne.activities');
    const ref = value<Record<string, number>>('market.reference_prices');
    const cat = value<Record<string, 'common' | 'essential' | 'strategic'>>('market.product_categories');
    const margin = value<Record<string, number>>('market.npc_margins_bps');
    const ic = value<number>('tax.ic_bps');
    for (const [id, r] of Object.entries(recipes)) {
      const sell = sellTotal(
        buybackPrice(ref[r.output.product]!, margin[cat[r.output.product]!]!),
        r.output.qty,
      );
      const cost = r.input
        ? buyTotal(supplyPrice(ref[r.input.product]!, margin[cat[r.input.product]!]!), r.input.qty)
        : 0;
      expect([id, sell - taxOn(sell, ic) - cost > 0]).toEqual([id, true]);
    }
  });

  it('comprar do Mercado Nacional e revender para ele nunca dá lucro', () => {
    const ref = value<Record<string, number>>('market.reference_prices');
    const cat = value<Record<string, 'common' | 'essential' | 'strategic'>>('market.product_categories');
    const margin = value<Record<string, number>>('market.npc_margins_bps');
    for (const [p, price] of Object.entries(ref))
      for (const qty of [1, 3, 7, 1000]) {
        const m = margin[cat[p]!]!;
        expect(sellTotal(buybackPrice(price, m), qty)).toBeLessThan(buyTotal(supplyPrice(price, m), qty));
      }
  });

  it('faixas por categoria e referência com passo máximo', () => {
    expect(priceBand(20, 30)).toEqual({ min: 14, max: 26 });
    const trades = Array.from({ length: 20 }, () => ({ qty: 10, totalCents: 400 }));
    expect(referencePrice(trades, 20, { minTrades: 20, maxStepPct: 5 })).toBe(21);
    expect(referencePrice(trades.slice(1), 20, { minTrades: 20, maxStepPct: 5 })).toBe(20);
  });

  it('folha: até 60% da margem, sem repetir o que já foi pago e sem passar da referência', () => {
    expect(marginPayroll(100_00, 0, 90_00, 60)).toBe(60_00);
    expect(marginPayroll(100_00, 50_00, 90_00, 60)).toBe(10_00);
    expect(marginPayroll(1000_00, 0, 90_00, 60)).toBe(90_00);
    expect(marginPayroll(-5_00, 0, 90_00, 60)).toBe(0);
  });

  it('períodos fiscais de 30 dias a partir da âncora', () => {
    expect(taxPeriodAt(0, '2026-12-24', 30)).toMatchObject({ start: '2026-12-24', end: '2027-01-22' });
    expect(taxPeriodOf('2027-01-23', '2026-12-24', 30)).toMatchObject({ index: 1, start: '2027-01-23' });
    expect(taxPeriodOf('2026-12-23', '2026-12-24', 30).index).toBe(-1);
  });
});

describe('questionário e checklist da Alpha', () => {
  const ok = { diversao: 'Sim', velocidade: 'Lenta', continuaria: 'Talvez', nota: 8 };
  it('8 perguntas; escolhas e nota obrigatórias, textos opcionais', () => {
    expect(SURVEY.questions).toHaveLength(8);
    expect(ALPHA_CHECKLIST).toHaveLength(12);
    const first = SURVEY.questions[0] as { id: string; options: readonly string[] };
    const answers = { ...ok, [first.id]: first.options[0]! };
    expect(surveyAnswersSchema.safeParse(answers).success).toBe(true);
    expect(surveyAnswersSchema.safeParse({ ...answers, nota: 11 }).success).toBe(false);
    expect(surveyAnswersSchema.safeParse({ ...answers, extra: 'x' }).success).toBe(false);
    const { nota: _nota, ...without } = answers;
    expect(surveyAnswersSchema.safeParse(without).success).toBe(false);
  });
  it('convida a cada dois dias de uso, contando da última resposta', () => {
    expect([1, 2, 3].map((d) => surveyDue(d, 0, 2))).toEqual([false, true, true]);
    expect([3, 4].map((d) => surveyDue(d, 2, 2))).toEqual([false, true]);
  });
});
