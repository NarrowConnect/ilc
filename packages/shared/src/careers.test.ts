import { describe, expect, it } from 'vitest';
import { rankTimeLeft } from './careers.js';

const MIN = 60_000;
const H = 60 * MIN;

describe('tempo que falta para a promoção', () => {
  it('mostra dias e horas e, no último dia, horas e minutos', () => {
    expect(rankTimeLeft(31 * H)).toBe('1 dia e 7 h');
    expect(rankTimeLeft(48 * H)).toBe('2 dias');
    expect(rankTimeLeft(7 * H + 20 * MIN)).toBe('7 h 20 min');
    expect(rankTimeLeft(3 * H)).toBe('3 h');
    expect(rankTimeLeft(40 * MIN)).toBe('40 min');
  });
  it('só diz "agora" quando o tempo acabou de verdade', () => {
    expect(rankTimeLeft(1)).toBe('1 min');
    expect(rankTimeLeft(24 * H - 1)).toBe('1 dia');
    expect(rankTimeLeft(0)).toBe('agora');
    expect(rankTimeLeft(-5)).toBe('agora');
  });
});
