import { describe, expect, it } from 'vitest';
import { stableIndex, weekDaysOf } from './checkin.js';
import { buildConvoyRound, buildMessageRounds } from './war/challenges.js';

describe('regras preparadas para o check-in e os desafios', () => {
  it('a semana vai de segunda a domingo', () => {
    const w = weekDaysOf('2026-12-23');
    expect(w[0]).toBe('2026-12-21');
    expect(w[6]).toBe('2026-12-27');
    expect(weekDaysOf('2026-12-27')).toEqual(w);
  });
  it('o prédio do dia é sempre o mesmo para a mesma pessoa e dia', () => {
    const at = stableIndex('pessoa:2026-12-23', 9);
    expect(stableIndex('pessoa:2026-12-23', 9)).toBe(at);
    expect(at).toBeGreaterThanOrEqual(0);
    expect(at).toBeLessThan(9);
  });
  it('os desafios se montam a partir do sorteio', () => {
    expect(buildConvoyRound(Math.random)).toBeTruthy();
    expect(buildMessageRounds(Math.random).length).toBeGreaterThan(0);
  });
});
