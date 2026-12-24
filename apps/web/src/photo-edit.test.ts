import { describe, expect, it } from 'vitest';
import { isMoved, keepInside, matrixOf, NO_EDIT, placeOf } from './photo-edit';

describe('edição da foto', () => {
  it('sem ajuste, a cor não muda', () => {
    matrixOf(NO_EDIT).forEach((v, i) => expect(v).toBeCloseTo(i % 5 === 0 ? 1 : 0, 6));
  });
  it('os filtros mantêm o cinza médio longe do preto e do branco', () => {
    for (const filter of [
      'aurora',
      'litoral',
      'cerrado',
      'nevoa',
      'noturno',
      'arquivo',
      'grafite',
    ] as const) {
      const m = matrixOf({ ...NO_EDIT, filter });
      for (const r of [0, 1, 2]) {
        const v = 0.5 * (m[r * 4]! + m[r * 4 + 1]! + m[r * 4 + 2]!) + m[r * 4 + 3]!;
        expect(v).toBeGreaterThan(0.35);
        expect(v).toBeLessThan(0.65);
      }
    }
  });
  it('a foto entra inteira na moldura e sabe quanto falta para preencher', () => {
    // Foto deitada 2:1 em moldura quadrada: ocupa a largura toda e metade da altura.
    expect(placeOf(200, 100, 1, 0)).toEqual({ w: 1, h: 0.5, cover: 2 });
    // Em pé 9:16, a mesma proporção preenche sem cortar.
    const p = placeOf(900, 1600, 9 / 16, 0);
    expect([p.w, p.h, p.cover].map((v) => +v.toFixed(6))).toEqual([1, 1, 1]);
    // Girada um quarto, a foto deitada cabe pela altura.
    const g = placeOf(200, 100, 1, 1);
    expect([g.w, g.h]).toEqual([1, 0.5]);
  });
  it('na publicação a foto não sai da moldura', () => {
    const out = keepInside({ ...NO_EDIT, s: 2, x: 3, y: 3 }, 200, 100, 1);
    expect(out).toMatchObject({ s: 2, x: 0.5, y: 0 });
    expect(isMoved(keepInside({ ...NO_EDIT, s: 0.2, x: 1 }, 200, 100, 1))).toBe(false);
    // Girada, quem sobra é a altura.
    expect(keepInside({ ...NO_EDIT, s: 2, x: 3, y: 3, quarter: 1 }, 200, 100, 1)).toMatchObject({
      x: 0,
      y: 0.5,
    });
  });
});
