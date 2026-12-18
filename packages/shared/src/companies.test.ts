import { describe, expect, it } from 'vitest';
import { dailyDemand, runInput, runOutput, supplyPrice } from './companies.js';
import { validateSettingValue } from './setting-rules.js';
import { DEFAULT_SETTINGS } from './settings.js';

describe('empresas (regras puras)', () => {
  it('todos os parâmetros padrão passam na validação da Configuração', () => {
    for (const d of DEFAULT_SETTINGS)
      expect([d.key, validateSettingValue(d.key, d.value, d.value)]).toEqual([d.key, null]);
  });

  it('produção, insumo, demanda e preço de compra', () => {
    expect(runOutput(100, 1, 0)).toBe(100);
    expect(runOutput(100, 2, 20)).toBe(240);
    expect(runOutput(80, 1, 20)).toBe(96);
    expect(runInput(40, 4)).toBe(160);
    expect(dailyDemand(100_000, 20)).toBe(2000);
    expect(dailyDemand(1_500, 10)).toBe(15);
    expect(supplyPrice(20, 2000)).toBe(24);
    expect(supplyPrice(50, 2000)).toBe(60);
  });

  it('receita sem a padaria ou preço sem produto é recusado', () => {
    expect(
      validateSettingValue(
        'cne.activities',
        { fazenda: { input: null, output: { product: 'trigo', qty: 1 }, seconds: 60 } },
        {},
      ),
    ).toMatch(/Falta a receita/);
    expect(validateSettingValue('market.reference_prices', { trigo: 1 }, {})).toMatch(/Falta algum produto/);
    expect(
      validateSettingValue('cne.levels', [{ level: 1, name: 'Micro', costCents: 1, multiplier: 0.5 }], []),
    ).toMatch(/multiplicador mínimo/);
  });
});
