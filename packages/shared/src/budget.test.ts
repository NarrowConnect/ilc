import { describe, expect, it } from 'vitest';
import { allocationSchema, DEFAULT_ALLOCATION_BPS, MINISTRY_IDS, splitAllocation } from './budget.js';
import { DEFAULT_SETTINGS } from './settings.js';

describe('orçamento público', () => {
  it('a dotação padrão soma 100% e é a mesma do catálogo', () => {
    expect(allocationSchema.safeParse(DEFAULT_ALLOCATION_BPS).success).toBe(true);
    expect(DEFAULT_SETTINGS.find((d) => d.key === 'budget.allocation_bps')?.value).toEqual(
      DEFAULT_ALLOCATION_BPS,
    );
  });
  it('recusa dotação que não soma 100% ou com ministério faltando', () => {
    expect(allocationSchema.safeParse({ ...DEFAULT_ALLOCATION_BPS, defesa: 0 }).success).toBe(false);
    const { saude: _s, ...sem } = DEFAULT_ALLOCATION_BPS;
    expect(allocationSchema.safeParse(sem).success).toBe(false);
  });
  it('a divisão fecha exatamente no total, com a sobra na reserva', () => {
    for (const total of [1, 7, 1001, 100_000_00]) {
      const parts = splitAllocation(total, DEFAULT_ALLOCATION_BPS);
      expect(MINISTRY_IDS.reduce((s, id) => s + parts[id], 0)).toBe(total);
    }
    expect(splitAllocation(100_00, DEFAULT_ALLOCATION_BPS).defesa).toBe(15_00);
  });
});
