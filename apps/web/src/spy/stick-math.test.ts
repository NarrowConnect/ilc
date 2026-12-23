import { describe, expect, it } from 'vitest';
import { DEAD, follow, STICK } from './stick-math';

describe('direcional', () => {
  it('dentro do alcance a base fica parada', () => {
    const m = follow({ x: 100, y: 100 }, { x: 120, y: 100 });
    expect([m.x, m.y, m.dx]).toEqual([100, 100, 20]);
  });
  it('além do alcance a base segue o dedo, e voltar pouco já inverte', () => {
    const far = follow({ x: 100, y: 100 }, { x: 300, y: 100 });
    expect(far.x).toBeCloseTo(300 - STICK);
    expect(far.sx).toBeCloseTo(1);
    const back = follow(far, { x: far.x - STICK * DEAD - 1, y: 100 });
    expect(back.x).toBeCloseTo(far.x);
    expect(back.sx).toBeLessThan(-DEAD);
  });
});
