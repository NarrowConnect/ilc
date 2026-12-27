import { expect, it } from 'vitest';
import { ACHIEVEMENTS, achievementsOf, companyGoals, goalText, nearestGoals } from './achievements.js';

const items = (over: Record<string, number>) =>
  achievementsOf({
    ...(Object.fromEntries(ACHIEVEMENTS.map((a) => [a.metric, 0])) as Parameters<typeof achievementsOf>[0]),
    ...over,
  });

it('metas da empresa: as mais perto de concluir primeiro, sem as conquistadas', () => {
  const goals = companyGoals(
    items({ companies: 1, runs: 24, unitsProduced: 8140, staffLevel: 2, builds: 9 }),
  );
  expect(goals.some((g) => g.id === 'construtor')).toBe(false);
  expect(nearestGoals(goals, 3).map((g) => g.id)).toEqual(['produtor', 'dez_mil', 'primeiro_mestre']);
});
it('progresso em texto: dinheiro, nível e quantidade', () => {
  expect(goalText({ metric: 'salesCents', have: 632_099, goal: 1_000_000 })).toBe('Đ\u00a06.320 de 10.000');
  expect(goalText({ metric: 'companyLevel', have: 1, goal: 2 })).toBe('nível 1 de 2');
  expect(goalText({ metric: 'staffLevel', have: 2, goal: 3 })).toBe('2 de 3 treinos');
  expect(goalText({ metric: 'unitsProduced', have: 8140, goal: 10_000 })).toBe('8.140 de 10.000');
});
