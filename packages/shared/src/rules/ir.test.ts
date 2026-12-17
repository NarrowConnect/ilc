import { describe, expect, it } from 'vitest';
import { progressiveTax } from './ir.js';

describe('IR progressivo (exemplos da seção 14.2)', () => {
  it('isenta até Đ1.000', () => {
    expect(progressiveTax(0)).toBe(0);
    expect(progressiveTax(1_000_00)).toBe(0);
  });
  it('renda de Đ5.000 paga Đ300', () => {
    expect(progressiveTax(5_000_00)).toBe(300_00);
  });
  it('renda de Đ30.000 paga Đ3.800', () => {
    expect(progressiveTax(30_000_00)).toBe(3_800_00);
  });
  it('recusa valores não inteiros', () => {
    expect(() => progressiveTax(10.5)).toThrow(RangeError);
  });
});
