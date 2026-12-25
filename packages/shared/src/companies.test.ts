import { describe, expect, it } from 'vitest';
import {
  dailyDemand,
  dayIle,
  dayResult,
  maxStaff,
  laborPool,
  npcSupply,
  populationAt,
  runInput,
  runOutput,
  staffBonus,
  supplyPrice,
  taxOn,
} from './companies.js';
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

  it('tributos: IC por venda e ILE só sobre lucro (doc 01, 14.1)', () => {
    expect(taxOn(2400, 500)).toBe(120); // Đ24 de venda → Đ1,20 de IC
    expect(taxOn(19, 500)).toBe(0); // arredonda a favor do contribuinte
    expect(taxOn(-100, 500)).toBe(0);
    // Exemplo do doc 01 (sem salários): receita Đ1.000, insumos Đ200, IC 5%.
    const f = { revenueCents: 100_000, salesTaxCents: 5_000, inputsCents: 20_000, salariesCents: 0 };
    expect(dayResult(f)).toBe(75_000);
    expect(dayIle(f, 1000)).toBe(7_500);
    expect(
      dayIle({ revenueCents: 1_000, salesTaxCents: 50, inputsCents: 5_000, salariesCents: 0 }, 1000),
    ).toBe(0);
  });

  it('alíquota de tributo não passa de 100%', () => {
    expect(validateSettingValue('tax.ic_bps', 10_001, 500)).toMatch(/máximo/);
    expect(validateSettingValue('tax.ile_bps', 0, 1000)).toBeNull();
  });

  it('catálogo de settings não repete chave', () => {
    const keys = DEFAULT_SETTINGS.map((d) => d.key);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
  });
});

describe('funcionários (F5-1)', () => {
  it('salários entram no resultado e reduzem o ILE', () => {
    const f = { revenueCents: 100_000, salesTaxCents: 5_000, inputsCents: 20_000, salariesCents: 30_000 };
    expect(dayResult(f)).toBe(45_000);
    expect(dayIle(f, 1000)).toBe(4_500);
    expect(dayIle({ ...f, salariesCents: 200_000 }, 1000)).toBe(0);
  });
  it('vagas por nível e bônus', () => {
    expect(maxStaff([2, 4, 8], 1)).toBe(2);
    expect(maxStaff([2, 4, 8], 3)).toBe(8);
    expect(maxStaff([2, 4, 8], 9)).toBe(8);
    // Equipe completa rende +60% em qualquer nível; cada um responde pela sua parte das vagas.
    expect([staffBonus(1, 2, 60), staffBonus(2, 2, 60), staffBonus(1, 8, 60)]).toEqual([30, 60, 7.5]);
    expect([staffBonus(-1, 2, 60), staffBonus(3, 2, 60), staffBonus(1, 0, 60)]).toEqual([0, 60, 0]);
    // O insumo acompanha a equipe, sem perder nem ganhar uma unidade por arredondamento.
    expect([runInput(100, 1, 60), runInput(100, 1.5, 7.5), runInput(100, 1)]).toEqual([160, 162, 100]);
  });
});

describe('oferta do Mercado Nacional que recua (F5-5)', () => {
  it('cai com a produção dos jogadores e respeita o piso', () => {
    expect(npcSupply(2000, 0, 500, 20)).toBe(2000);
    expect(npcSupply(2000, 1000, 500, 20)).toBe(1500);
    expect(npcSupply(2000, 2000, 500, 20)).toBe(1000);
    expect(npcSupply(2000, 1_000_000, 500, 20)).toBe(400); // piso de 20%
    expect(npcSupply(0, 5000, 500, 20)).toBe(0);
  });
});

describe('população virtual (F5-6)', () => {
  it('4 dias valem 1 ano de crescimento composto', () => {
    expect(populationAt(100_000, 0, 200, 4)).toBe(100_000);
    expect(populationAt(100_000, 4, 200, 4)).toBe(102_000);
    expect(populationAt(100_000, 8, 200, 4)).toBe(104_040);
    // Cresce no fim de cada ano virtual, não um pouco por dia.
    expect(populationAt(100_000, 3, 200, 4)).toBe(100_000);
    expect(populationAt(100_000, 7, 200, 4)).toBe(102_000);
    expect(populationAt(100_000, 3, 0, 4)).toBe(100_000);
  });
  it('mão de obra é a fatia ativa', () => {
    expect(laborPool(100_000, 60)).toBe(60_000);
    expect(laborPool(99, 50)).toBe(49);
  });
});
