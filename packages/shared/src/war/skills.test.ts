import { describe, expect, it } from 'vitest';
import { DEFAULT_SERVICES } from './rules.js';
import {
  DEFAULT_PROGRESS as R,
  medalsOf,
  serviceTerms,
  SKILL_BRANCHES,
  skillPoints,
  skillProblem,
  SKILLS,
  streakOf,
} from './skills.js';

describe('habilidades militares', () => {
  it('cada ramo tem 4 posições e cada habilidade tem um ícone só dela', () => {
    for (const b of SKILL_BRANCHES)
      expect(SKILLS.filter((s) => s.branch === b.id).map((s) => s.tier)).toEqual([1, 2, 3, 4]);
    expect(new Set(SKILLS.map((s) => s.icon)).size).toBe(SKILLS.length);
  });
  it('exige a anterior e pontos; o saldo nunca fica negativo', () => {
    expect(skillProblem('passo_firme', [], 74, R)).toBe('NO_POINTS');
    expect(skillProblem('passo_firme', [], 75, R)).toBeNull();
    expect(skillProblem('mochila_cheia', [], 999, R)).toBe('SKILL_LOCKED');
    expect(skillProblem('mochila_cheia', ['passo_firme'], 75, R)).toBe('NO_POINTS');
    expect(skillProblem('passo_firme', ['passo_firme'], 999, R)).toBe('SKILL_OWNED');
    expect(skillPoints(0, ['passo_firme'], R).free).toBe(0);
    // A árvore inteira cabe no XP da patente mais alta (1500).
    expect(
      skillPoints(
        1500,
        SKILLS.map((s) => s.id),
        R,
      ),
    ).toEqual({ total: 20, spent: 18, free: 2 });
  });
  it('aplica habilidades e sequência; a chance nunca chega a 100% no risco nem piora', () => {
    const all = SKILLS.map((s) => s.id);
    const p = DEFAULT_SERVICES.patrulha!;
    expect(serviceTerms(p, true, [], 0, R)).toEqual(p);
    expect(serviceTerms(p, true, all, 9, R)).toEqual({
      minutes: 24,
      xp: 41,
      material: 14,
      chancePct: 95,
      hospitalHours: 1,
    });
    expect(serviceTerms({ ...p, chancePct: 100 }, true, all, 0, R).chancePct).toBeLessThanOrEqual(100);
  });
  it('sequência: hoje em aberto não quebra; um dia sem servir, sim', () => {
    expect(streakOf(['2026-12-20', '2026-12-21'], '2026-12-22')).toBe(2);
    expect(streakOf(['2026-12-31', '2027-01-01'], '2027-01-01')).toBe(2);
    expect(streakOf(['2026-12-20'], '2026-12-22')).toBe(0);
  });
  it('medalhas mostram o progresso', () => {
    const m = medalsOf({ services: 26, risky: 2, days: 7, material: 0, orders: 0, skills: 0 });
    expect(m.filter((x) => x.earned).map((x) => x.id)).toEqual(['primeiro', 'dedicacao', 'constancia']);
    expect(m.find((x) => x.id === 'veterano')!.have).toBe(26);
  });
});
