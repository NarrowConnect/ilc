import { assertCents, type Cents } from '../money.js';

/**
 * IR progressivo mensal (STN, seção 14.2 do planejamento). Valores ILUSTRATIVOS:
 * os limites e alíquotas reais vêm de `settings` (tax.ir_brackets) quando a economia for balanceada.
 * Cada faixa: até `upTo` centavos (null = sem teto), alíquota marginal em pontos-base (1% = 100 bps).
 */
export interface TaxBracket {
  upTo: Cents | null;
  rateBps: number;
}

export const DEFAULT_IR_BRACKETS: readonly TaxBracket[] = [
  { upTo: 1_000_00, rateBps: 0 },
  { upTo: 3_000_00, rateBps: 500 },
  { upTo: 10_000_00, rateBps: 1000 },
  { upTo: null, rateBps: 1500 },
];

/** Imposto devido sobre a renda tributável do mês (centavos, arredondado para baixo no total). */
export function progressiveTax(income: Cents, brackets: readonly TaxBracket[] = DEFAULT_IR_BRACKETS): Cents {
  assertCents(income);
  if (income <= 0) return 0;
  let lower = 0;
  let taxTimesBps = 0;
  for (const b of brackets) {
    const upper = b.upTo ?? Number.MAX_SAFE_INTEGER;
    if (income > lower) {
      const slice = Math.min(income, upper) - lower;
      taxTimesBps += slice * b.rateBps;
    }
    if (income <= upper) break;
    lower = upper;
  }
  return Math.floor(taxTimesBps / 10_000);
}
