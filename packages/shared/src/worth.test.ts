import { describe, expect, it } from 'vitest';
import { compareSales, paybackDays, unitMargin, weekProfit } from './worth.js';

describe('vale a pena?', () => {
  it('lucro da semana: o dia de compra abate o de venda antes do imposto', () => {
    expect(weekProfit([-50_00, 150_00], 1000)).toEqual({
      resultCents: 100_00,
      ileCents: 10_00,
      netCents: 90_00,
    });
    expect(weekProfit([-50_00], 1000)).toEqual({ resultCents: -50_00, ileCents: 0, netCents: -50_00 });
    expect(weekProfit([], 1000).netCents).toBe(0);
  });
  it('sobra por unidade, com e sem insumo', () => {
    const m = unitMargin({ priceCents: 110, icBps: 500, inputPriceCents: 170, inputPerUnit: 0.5 });
    expect(m.inCents).toBeCloseTo(104.5);
    expect(m.outCents).toBe(85);
    expect(m.leftCents).toBeCloseTo(19.5);
    expect(unitMargin({ priceCents: 60, icBps: 500, inputPriceCents: null, inputPerUnit: 0 }).leftCents).toBe(
      57,
    );
  });
  it('vender agora para onde a demanda do dia acaba; o anúncio vale para tudo', () => {
    const base = { qty: 300, marketCents: 110, referenceCents: 130, icBps: 500 };
    expect(compareSales({ ...base, demandLeft: 1000 })).toEqual({
      nowQty: 300,
      nowCents: 330_00 - 16_50,
      citizensCents: 390_00 - 19_50,
    });
    expect(compareSales({ ...base, demandLeft: 100 })).toMatchObject({
      nowQty: 100,
      nowCents: 110_00 - 5_50,
    });
    expect(compareSales({ ...base, demandLeft: 0 })).toMatchObject({ nowQty: 0, nowCents: 0 });
  });
  it('retorno do nível: só o lucro a mais conta', () => {
    expect(paybackDays(2_500_00, 100_00, 1, 2)).toBe(25);
    expect(paybackDays(2_500_00, 99_00, 1, 2)).toBe(26);
    expect(paybackDays(10_000_00, 100_00, 2, 4)).toBe(100);
    expect(paybackDays(2_500_00, 0, 1, 2)).toBeNull();
    expect(paybackDays(2_500_00, -5, 1, 2)).toBeNull();
  });
});
