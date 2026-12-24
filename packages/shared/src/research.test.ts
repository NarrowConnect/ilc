import { describe, expect, it } from 'vitest';
import {
  effectSum,
  consumedShare,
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
    expect(SEED_TECHS.find((t) => t.id === 'medicina_avancada')?.ppGoal).toBe(600);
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
  it('cada vaga tem a produção dela: básica 4, laboratório 8 e universidade 12 PP/h', () => {
    const slots = researchSlots({
      base: 1,
      extra: 1,
      facilities: [
        { id: 'l', kind: 'laboratorio', name: 'Lab' },
        { id: 'u', kind: 'universidade', name: 'Uni' },
      ],
      slotsPerKind: { universidade: 1, laboratorio: 1 },
      ppPerHour: { basica: 4, laboratorio: 8, universidade: 12 },
      speedPct: 0,
    });
    expect(slots.map((x) => [x.name, x.ppPerHour])).toEqual([
      ['Uni', 12],
      ['Lab', 8],
      ['Vaga básica', 4],
      ['Vaga nacional', 4],
    ]);
  });

  it('metas e tempos por complexidade: I a V', () => {
    for (const t of SEED_TECHS)
      expect([t.id, t.ppGoal, t.baseSeconds / 3600]).toEqual([
        t.id,
        { 1: 100, 2: 300, 3: 600, 4: 1200, 5: 2400 }[t.tier],
        { 1: 12, 2: 24, 3: 48, 4: 96, 5: 168 }[t.tier],
      ]);
    expect(new Set(SEED_TECHS.map((t) => t.tier)).size).toBe(5);
  });

  it('parte consumida é a maior entre PP e tempo', () => {
    const p = { ppGoal: 100, baseSeconds: 1000 };
    expect(consumedShare({ ...p, ppMilli: 20_000, elapsedSeconds: 500 })).toBe(0.5);
    expect(consumedShare({ ...p, ppMilli: 90_000, elapsedSeconds: 500 })).toBe(0.9);
    expect(consumedShare({ ...p, ppMilli: 0, elapsedSeconds: 9000 })).toBe(1);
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
