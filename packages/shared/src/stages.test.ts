import { describe, expect, it } from 'vitest';
import {
  ACTIVITY_IDS,
  chainYield,
  CHAINS,
  DEFAULT_SETTINGS,
  expansionFor,
  growthOptions,
  inChainOrder,
  machinesNeeded,
  madeBy,
  makerOf,
  recipesChainError,
  validateSettingValue,
  type ActivityId,
  type MachineRules,
  type Recipe,
  type SpecialRecipes,
} from './index.js';

const value = <T>(key: string) => DEFAULT_SETTINGS.find((s) => s.key === key)!.value as T;
const recipes = value<Record<ActivityId, Recipe>>('cne.activities');

describe('empresa que cresce', () => {
  it('toda atividade está em uma cadeia, e só em uma', () => {
    expect(CHAINS.flat().sort()).toEqual([...ACTIVITY_IDS].sort());
  });

  it('só dá para construir a etapa vizinha, para a frente ou para trás', () => {
    expect(growthOptions(['fazenda'])).toEqual(['moinho']);
    expect(growthOptions(['moinho'])).toEqual(['fazenda', 'padaria']);
    expect(growthOptions(['moinho', 'fazenda'])).toEqual(['padaria']);
    expect(growthOptions(['fazenda', 'moinho', 'padaria'])).toEqual([]);
    expect(growthOptions(['siderurgica'])).toEqual(['mineradora', 'fabrica_maquinas']);
    const list = (['padaria', 'fazenda', 'moinho'] as const).map((activity) => ({ activity }));
    expect(inChainOrder(list).map((s) => s.activity)).toEqual(['fazenda', 'moinho', 'padaria']);
  });

  it('preço da ampliação segue o número de etapas', () => {
    const list = value<{ costCents: number; seconds: number }[]>('cne.expansions');
    expect(expansionFor(list, 1)).toEqual({ costCents: 2_500_00, seconds: 24 * 3600 });
    expect(expansionFor(list, 2)).toEqual({ costCents: 4_500_00, seconds: 48 * 3600 });
    expect(expansionFor(list, 9)).toEqual(expansionFor(list, 2));
  });

  it('a receita não pode quebrar a cadeia', () => {
    expect(recipesChainError(recipes)).toBeNull();
    const broken = { ...recipes, moinho: { ...recipes.moinho, output: { product: 'pao', qty: 1 } } };
    expect(validateSettingValue('cne.activities', broken, recipes)).toMatch('farinha');
    const noInput = { ...recipes, padaria: { ...recipes.padaria, input: null } };
    expect(validateSettingValue('cne.activities', noInput, recipes)).toMatch('farinha');
  });

  it('a receita especial usa o mesmo insumo e faz outro produto', () => {
    const specials = value<SpecialRecipes>('cne.special_recipes');
    expect(specials.padaria!.input?.product).toBe(recipes.padaria.input?.product);
    expect(makerOf('pao_especial')).toBe('padaria');
    expect(madeBy({ activity: 'padaria' })).toBe('pao');
    expect(madeBy({ activity: 'padaria', special: true })).toBe('pao_especial');
    expect(madeBy({ activity: 'moinho', special: true })).toBe('farinha');
    expect(makerOf('moveis')).toBe('marcenaria');
    const wrong = { padaria: { ...specials.padaria!, input: { product: 'trigo', qty: 1 } } };
    expect(validateSettingValue('cne.special_recipes', wrong, specials)).toMatch('farinha');
  });

  it('máquinas pedem mais em empresa maior', () => {
    const rules = value<MachineRules>('cne.machines');
    expect(machinesNeeded(rules, 1, 1)).toBe(5);
    expect(machinesNeeded(rules, 2, 3)).toBe(30);
  });

  it('100 kg de trigo viram 80 kg de farinha ou 200 pães', () => {
    expect(chainYield(recipes, 'fazenda', 'fazenda', 100)).toBe(100);
    expect(chainYield(recipes, 'fazenda', 'moinho', 100)).toBe(80);
    expect(chainYield(recipes, 'fazenda', 'padaria', 100)).toBe(200);
  });
});
