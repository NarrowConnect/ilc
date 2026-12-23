import { describe, expect, it } from 'vitest';
import { flip, newPaper, paperPlan, PAPERS, powerPuzzle, PRESSES, SWITCHES } from './puzzles';

describe('sorteio das tarefas', () => {
  it('energia: nunca começa pronta e se resolve da esquerda para a direita em até três toques', () => {
    for (const linked of [true, false])
      for (let n = 0; n < 500; n++) {
        const p = powerPuzzle(linked);
        let now = p.now;
        expect(now).not.toEqual(p.goal);
        let presses = 0;
        for (let i = 0; i < SWITCHES; i++)
          if (now[i] !== p.goal[i]) {
            now = flip(now, i, linked);
            presses++;
          }
        expect(now).toEqual(p.goal);
        expect(presses).toBe(PRESSES);
      }
  });

  it('carimbos: há sempre o que aprovar e o que recusar, e o defeito aparece no papel', () => {
    for (let n = 0; n < 500; n++) {
      const plan = paperPlan();
      expect(plan).toHaveLength(PAPERS);
      expect(new Set(plan).size).toBe(2);
      const good = newPaper(true);
      const bad = newPaper(false);
      expect(good.flaw).toBe(0);
      expect(good.got).toBe(good.book);
      expect(bad.flaw).toBeGreaterThan(0);
      expect(bad.got).not.toBe(bad.book);
    }
  });
});
