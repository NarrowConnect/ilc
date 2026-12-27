import { describe, expect, it } from 'vitest';
import { matchPreview, orderDaysSchema, suggestedPrice } from './trade.js';

describe('mercado entre jogadores: prévia da tela', () => {
  const asks = [
    { priceCents: 22, qty: 60, mine: 0 },
    { priceCents: 24, qty: 50, mine: 20 },
    { priceCents: 26, qty: 10, mine: 0 },
  ];
  it('compra do mais barato para o mais caro, até o limite, sem contar as próprias ofertas', () => {
    expect(matchPreview('compra', asks, 100, 25)).toEqual({
      nowQty: 90,
      nowCents: 60 * 22 + 30 * 24,
      restQty: 10,
    });
    expect(matchPreview('compra', asks, 10, 21)).toEqual({ nowQty: 0, nowCents: 0, restQty: 10 });
    expect(matchPreview('compra', asks, 60, 26)).toEqual({ nowQty: 60, nowCents: 1320, restQty: 0 });
  });
  it('vende primeiro a quem paga mais', () => {
    const bids = [
      { priceCents: 18, qty: 40, mine: 0 },
      { priceCents: 21, qty: 30, mine: 0 },
    ];
    expect(matchPreview('venda', bids, 50, 18)).toEqual({ nowQty: 50, nowCents: 990, restQty: 0 });
    expect(matchPreview('venda', bids, 50, 20)).toEqual({ nowQty: 30, nowCents: 630, restQty: 20 });
    expect(matchPreview('venda', [], 50, 20).restQty).toBe(50);
  });
  it('preço sugerido: a melhor oferta quando ganha da referência, sempre dentro da faixa', () => {
    const book = { referenceCents: 20.4, minCents: 14, maxCents: 26 };
    expect(suggestedPrice('venda', book, null)).toBe(20);
    expect(suggestedPrice('venda', book, 24)).toBe(24);
    expect(suggestedPrice('venda', book, 15)).toBe(20);
    expect(suggestedPrice('compra', book, 18)).toBe(18);
    expect(suggestedPrice('compra', book, 25)).toBe(20);
    expect(suggestedPrice('compra', book, 9)).toBe(14);
  });
  it('prazos do anúncio: em ordem, sem repetir e ao menos um', () => {
    const ok = (v: unknown) => orderDaysSchema.safeParse(v).success;
    expect(ok([1, 3, 7])).toBe(true);
    for (const v of [[], [3, 1], [1, 1], [0], [1.5], [1, 2, 3, 4, 5]]) expect(ok(v)).toBe(false);
  });
});
