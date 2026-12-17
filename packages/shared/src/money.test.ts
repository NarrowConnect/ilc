import { describe, expect, it } from 'vitest';
import { formatDemocratas, toCents } from './money.js';

describe('moeda', () => {
  it('formata centavos em pt-BR', () => {
    expect(formatDemocratas(128_400)).toBe('Đ 1.284,00');
    expect(formatDemocratas(-10_520)).toBe('− Đ 105,20');
    expect(formatDemocratas(3_000, { sign: true })).toBe('+ Đ 30,00');
  });
  it('converte unidades para centavos sem erro de ponto flutuante', () => {
    expect(toCents(5.1)).toBe(510);
    expect(toCents(892.63)).toBe(89_263);
  });
});
