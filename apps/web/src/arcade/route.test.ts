import { arcade } from '@nd/shared';
import { describe, expect, it } from 'vitest';
import { cargaRoute } from './route';

describe('Rota da Carga: caminho indicado', () => {
  const rand = arcade.seeded(7);
  it('anda só pelas ruas, chega ao destino e nunca manda dar meia-volta sem precisar', () => {
    for (let i = 0; i < 400; i++) {
      const p = () =>
        [Math.floor(rand() * 5) * 1000 + 500, Math.floor(rand() * 6) * 1000] as [number, number];
      const [a, b] = [p(), p()];
      if (a[0] === b[0] && a[1] === b[1]) continue;
      const r = cargaRoute(a, b, 0);
      expect(r.at(-1)).toEqual(b);
      r.slice(1).forEach(([x, y], k) => {
        const [px, py] = r[k]!;
        expect(px === x || py === y).toBe(true);
        expect((px === x ? x : y) % 1000).toBe(0);
      });
      if (a[1] !== b[1] && b[0] >= a[0]) expect(r[1]![0]).toBeGreaterThan(a[0]);
    }
  });
});
