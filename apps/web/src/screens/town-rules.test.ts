import { describe, expect, it } from 'vitest';
import { bestGift, giftNet, helpText } from './town-rules';

const prices = { tabua: 137, aco: 90 };
const needs = { tabua: 600, aco: 300, work: 30 };
const firm = (id: string, tabua: number, aco: number) => ({ id, name: id, tabua, aco });

describe('entrega para a obra', () => {
  it('sugere o que vale mais, sem passar do que falta nem do que a empresa tem', () => {
    const done = { tabua: 550, aco: 0, work: 0 };
    const b = bestGift([firm('a', 400, 0), firm('b', 0, 80)], needs, done, prices);
    expect(b).toMatchObject({ company: { id: 'b' }, product: 'aco', qty: 80 });
    expect(bestGift([firm('a', 400, 0)], needs, done, prices)).toMatchObject({ qty: 50 });
    expect(bestGift([firm('a', 400, 0)], needs, { ...done, tabua: 600 }, prices)).toBeNull();
    expect(bestGift([], needs, done, prices)).toBeNull();
  });
  it('desconta o IC sobre o total', () => {
    expect(giftNet(137.275, 80, 500)).toBe(10982 - 549);
  });
  it('conta o que cada um fez', () => {
    expect(helpText({ days: 3, tabua: 1400, aco: 0 })).toBe('3 dias e 1.400 tábuas');
    expect(helpText({ days: 1, tabua: 1, aco: 20 })).toBe('1 dia, 1 tábua e 20 kg de aço');
  });
});
