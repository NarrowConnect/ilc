import { DEFAULT_SETTINGS, type ActivityId, type Recipe } from '@nd/shared';
import { describe, expect, it } from 'vitest';
import { freeToSell, lacking, ofStage, stageGain, toStage, type StageLike } from './stage-rules';

const recipes = DEFAULT_SETTINGS.find((s) => s.key === 'cne.activities')!.value as Record<ActivityId, Recipe>;
const market = [
  { product: 'trigo', priceCents: 48, supplyPriceCents: 69 },
  { product: 'farinha', priceCents: 144.5, supplyPriceCents: 187 },
  { product: 'pao', priceCents: 110.5, supplyPriceCents: 143 },
] as const;
const farm: StageLike = {
  activity: 'fazenda',
  status: 'pronta',
  feeds: 'moinho',
  fedBy: null,
  keepPct: 50,
  reservedQty: 60,
  nextInputQty: 0,
};

describe('telas das etapas da empresa', () => {
  it('ampliar para a frente compara o mesmo insumo vendido e transformado, já sem o imposto', () => {
    // Os valores do plano aprovado (doc 52, seção 5): Đ45,60 em trigo e Đ109,82 em farinha.
    expect(stageGain(recipes, market, ['fazenda'], 'moinho', 500)).toEqual({
      product: 'trigo',
      qty: 100,
      before: 45_60,
      after: 109_82,
      kind: 'vender',
    });
    expect(stageGain(recipes, market, ['fazenda', 'moinho'], 'padaria', 500)).toMatchObject({
      product: 'farinha',
      qty: 40,
    });
  });

  it('ampliar para trás mostra a compra que deixa de existir', () => {
    expect(stageGain(recipes, market, ['moinho'], 'fazenda', 500)).toEqual({
      product: 'trigo',
      qty: 100,
      before: 69_00,
      after: 0,
      kind: 'comprar',
    });
  });

  it('a venda sugerida deixa o guardado; sem etapa seguinte, tudo é da venda', () => {
    expect(freeToSell(100, farm)).toBe(40);
    expect(freeToSell(30, farm)).toBe(0);
    expect(freeToSell(100, { ...farm, feeds: null })).toBe(100);
    expect(freeToSell(100, undefined)).toBe(100);
    expect(lacking(30, { ...farm, activity: 'moinho', nextInputQty: 100 })).toBe(70);
    expect(lacking(30, undefined)).toBe(0);
  });

  it('concorda com o nome da etapa', () => {
    expect([toStage('moinho'), toStage('serraria'), ofStage('padaria')]).toEqual([
      'ao moinho',
      'à serraria',
      'da padaria',
    ]);
  });
});
