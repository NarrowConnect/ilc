import { describe, expect, it } from 'vitest';
import { affordable, nationSells, supplyTotal } from './market-price';

const m = { referenceCents: 170, supplyPriceCents: 200 };

describe('preço do Mercado Nacional', () => {
  it('o desconto nunca passa da referência', () => {
    expect(supplyTotal(20, m, 0)).toBe(4000);
    expect(supplyTotal(20, m, 10)).toBe(3600);
    expect(supplyTotal(20, m, 50)).toBe(3400);
    expect(nationSells(m, 50)).toBe(170);
  });

  it('sugere só o que o caixa paga', () => {
    expect(affordable(20, m, 0, 100_00)).toBe(20);
    expect(affordable(20, m, 0, 10_00)).toBe(5);
    expect(affordable(20, m, 0, 1_99)).toBe(0);
    expect(affordable(0, m, 0, 100_00)).toBe(0);
  });
});
