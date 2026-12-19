import { describe, expect, it } from 'vitest';
import {
  effectSum,
  passivePpPerHour,
  researchSlots,
  RESEARCH_AREA_IDS,
  SEED_TECHS,
  validateTree,
  type TechDef,
} from './research.js';

const clone = (): TechDef[] => structuredClone(SEED_TECHS);

describe('árvore de pesquisa', () => {
  it('a primeira leva é válida e tem o exemplo canônico da Medicina avançada', () => {
    expect(validateTree(SEED_TECHS)).toBeNull();
    expect(SEED_TECHS.find((t) => t.id === 'medicina_avancada')?.ppGoal).toBe(1000);
  });
  it('recusa ciclo, pré-requisito inexistente, id repetido e auto-exigência', () => {
    const a = clone();
    a.find((t) => t.id === 'educacao_basica')!.prereqs = ['medicina_avancada'];
    expect(validateTree(a)).toMatch(/Ciclo/);
    const b = clone();
    b[0]!.prereqs = ['nao_existe'];
    expect(validateTree(b)).toMatch(/inexistente/);
    expect(validateTree([...clone(), clone()[0]!])).toMatch(/repetida/);
    const c = clone();
    c[0]!.prereqs = [c[0]!.id];
    expect(validateTree(c)).toMatch(/a si mesma/);
  });
  it('soma só os efeitos do tipo e do alvo certos', () => {
    const t = SEED_TECHS.filter((x) => ['mecanizacao_agricola', 'automacao_industrial'].includes(x.id));
    expect(effectSum(t, 'production_multiplier_pct', 'fazenda')).toBe(10);
    expect(effectSum(t, 'production_multiplier_pct', 'moinho')).toBe(8);
    expect(effectSum(t, 'production_multiplier_pct', 'madeireira')).toBe(0);
    expect(effectSum([], 'production_multiplier_pct', 'fazenda')).toBe(0);
  });
  it('vagas e PP passivo somam instalações ativas e efeitos', () => {
    expect(researchSlots(1, ['universidade', 'laboratorio'], { universidade: 1, laboratorio: 1 }, 1)).toBe(4);
    expect(
      passivePpPerHour(['universidade', 'laboratorio'], { universidade: 60, laboratorio: 40 }, 10),
    ).toBeCloseTo(110);
  });

  it('a árvore completa cobre as 9 áreas, sem armamento real e com PP crescente por nível', () => {
    expect(SEED_TECHS.length).toBeGreaterThanOrEqual(35);
    for (const a of RESEARCH_AREA_IDS)
      expect(SEED_TECHS.filter((t) => t.area === a).length).toBeGreaterThanOrEqual(3);
    const avg = (tier: number) => {
      const l = SEED_TECHS.filter((t) => t.tier === tier);
      return l.reduce((s, t) => s + t.ppGoal, 0) / l.length;
    };
    expect(avg(1)).toBeLessThan(avg(2));
    expect(avg(2)).toBeLessThan(avg(3));
    // Pesquisa militar e estratégica nunca é civil (não recebe aceleradores).
    for (const t of SEED_TECHS.filter((t) => t.area === 'defesa')) expect(t.regime).not.toBe('civil');
  });
});
