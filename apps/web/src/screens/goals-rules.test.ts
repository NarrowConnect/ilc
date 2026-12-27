import { describe, expect, it } from 'vitest';
import { newGoals, profitBars, shortMoney } from './goals-rules';

describe('metas e painel da empresa', () => {
  it('novidade é só o que foi conquistado depois da última visita', () => {
    const items = [
      { id: 'a', earned: true },
      { id: 'b', earned: true },
      { id: 'c', earned: false },
    ];
    expect(newGoals(items, null)).toEqual([]);
    expect(newGoals(items, '["a"]').map((m) => m.id)).toEqual(['b']);
    expect(newGoals(items, '["a","b"]')).toEqual([]);
    expect(newGoals(items, 'quebrado')).toEqual([]);
  });
  it('barras: positivos sobem e negativos descem da mesma linha', () => {
    expect(profitBars([300, -100, 0])).toEqual({ zero: 75, bars: [75, 25, 0] });
    expect(profitBars([0, 0])).toEqual({ zero: 100, bars: [0, 0] });
  });
  it('valor curto', () => {
    expect(shortMoney(92_40)).toBe('92');
    expect(shortMoney(-35_00)).toBe('−35');
    expect(shortMoney(-20)).toBe('0');
    expect(shortMoney(1_240_00)).toBe('1,2 mil');
    expect(shortMoney(12_400_00)).toBe('12 mil');
  });
});
