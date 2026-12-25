import { describe, expect, it } from 'vitest';
import { milestoneCrossed, salesToGo } from './sales.js';

describe('recibo de venda', () => {
  it('marco aparece só na venda que passa por ele, e vale o maior', () => {
    expect(milestoneCrossed(0, 99_99)).toBeNull();
    expect(milestoneCrossed(99_99, 100_00)).toBe(100_00);
    expect(milestoneCrossed(100_00, 200_00)).toBeNull();
    expect(milestoneCrossed(50_00, 1_200_00)).toBe(1_000_00);
  });
  it('vendas que faltam para o objetivo', () => {
    expect(salesToGo(100_00, 30_00)).toBe(4);
    expect(salesToGo(0, 30_00)).toBe(0);
    expect(salesToGo(10, 0)).toBeNull();
  });
});
