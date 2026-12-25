import { describe, expect, it } from 'vitest';
import { autoRunsOn, autoText, crewEffects, nextTraining, swapCost, type StaffRules } from './staff.js';

const R: StaffRules = {
  daysPerLevel: 7,
  trainingCents: [60_00, 90_00, 120_00],
  productionPct: 20,
  speedPct: 10,
  autoPerDay: 2,
};
const sum = (picks: number, slots: number, days: number) =>
  Array.from({ length: days }, (_, i) =>
    autoRunsOn(new Date(Date.UTC(2026, 11, 26 + i)).toISOString().slice(0, 10), picks, slots, 2),
  ).reduce((a, b) => a + b, 0);

describe('níveis e habilidades dos funcionários (doc 46)', () => {
  it('treino: 7 dias por nível, preço crescente, e o Mestre não tem próximo', () => {
    expect(nextTraining(0, 5, R)).toEqual({ costCents: 60_00, needDays: 7, daysLeft: 2 });
    expect(nextTraining(1, 14, R)).toEqual({ costCents: 90_00, needDays: 14, daysLeft: 0 });
    expect(nextTraining(3, 99, R)).toBeNull();
    expect([swapCost(0, R), swapCost(1, R), swapCost(3, R)]).toEqual([0, 60_00, 120_00]);
  });

  it('efeito: cada escolha vale a sua parte das vagas', () => {
    expect(crewEffects([['producao'], ['rapidez', 'automatico']], 2, 60, R)).toEqual({
      productionPct: 70,
      speedPct: 5,
      autoPicks: 1,
    });
    const full = Array.from({ length: 4 }, () => ['rapidez', 'rapidez', 'rapidez'] as const);
    expect(crewEffects(full, 4, 60, R)).toEqual({ productionPct: 60, speedPct: 30, autoPicks: 0 });
    expect(crewEffects([], 0, 60, R)).toEqual({ productionPct: 0, speedPct: 0, autoPicks: 0 });
  });

  it('automático: a parte quebrada vira um ciclo a cada tantos dias, sem perder nada', () => {
    expect(sum(1, 2, 10)).toBe(10);
    expect(sum(2, 2, 10)).toBe(20);
    expect(sum(1, 4, 10)).toBe(5);
    expect(sum(1, 32, 160)).toBe(10);
    expect(sum(0, 2, 10)).toBe(0);
    expect(autoText(1, 2, 2)).toBe('1 ciclo por dia');
    expect(autoText(1, 32, 2)).toBe('1 ciclo a cada 16 dias');
    expect(autoText(3, 4, 2)).toBe('1,5 ciclos por dia, em média');
  });
});
