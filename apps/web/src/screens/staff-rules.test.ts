import { describe, expect, it } from 'vitest';
import { awayRuns, daysGained, levelProgress, teamChange } from './staff-rules';

const r = {
  daysPerLevel: 7,
  trainingCents: [6000, 9000, 12000],
  productionPct: 20,
  speedPct: 10,
  autoPerDay: 2,
};

describe('tela da equipe', () => {
  it('o anel anda dentro do nível e fica cheio quando pode treinar ou é Mestre', () => {
    expect(levelProgress(0, 0, r)).toBe(0);
    expect(levelProgress(0, 9, r)).toBe(1);
    expect(levelProgress(1, 9, r)).toBeCloseTo(2 / 7);
    expect(levelProgress(3, 0, r)).toBe(1);
  });
  it('só mostra dias ganhos quando já houve uma visita', () => {
    expect(daysGained(5, undefined)).toBe(0);
    expect(daysGained(5, 3)).toBe(2);
    expect(daysGained(5, 5)).toBe(0);
  });
  it('mostra só o que muda na empresa', () => {
    expect(teamChange([[], []], 0, ['producao'], 2, 60, r)).toEqual([
      { skill: 'producao', before: 60, after: 70 },
    ]);
    expect(teamChange([['automatico'], []], 0, ['rapidez'], 2, 60, r)).toEqual([
      { skill: 'rapidez', before: 0, after: 5 },
      { skill: 'automatico', before: 1, after: 0 },
    ]);
  });
  it('soma os ciclos automáticos novos e avisa quando a lista pode estar cortada', () => {
    const run = (h: number, auto: boolean, status = 'concluida') => ({
      auto,
      status,
      finishAt: new Date(h * 3_600_000).toISOString(),
      outputQty: 10,
    });
    const at = 5 * 3_600_000;
    expect(awayRuns([run(9, true, 'em_producao'), run(8, true), run(6, false), run(4, true)], at)).toEqual({
      runs: 1,
      qty: 10,
      more: false,
    });
    expect(awayRuns([run(8, true), run(6, true)], at)).toEqual({ runs: 2, qty: 20, more: true });
    expect(awayRuns([], at).more).toBe(false);
  });
});
