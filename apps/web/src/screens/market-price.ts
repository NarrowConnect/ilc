import { buyTotal, withCut } from '@nd/shared';

interface SupplyPrice {
  referenceCents: number;
  supplyPriceCents: number;
}

/** Quanto custa comprar do Mercado Nacional, com o desconto do economista (a mesma conta do servidor). */
export const supplyTotal = (qty: number, m: SupplyPrice, cutPct: number) =>
  Math.min(
    buyTotal(m.supplyPriceCents, qty),
    Math.max(buyTotal(m.referenceCents, qty), withCut(buyTotal(m.supplyPriceCents, qty), cutPct)),
  );

/** Preço por unidade que o Mercado Nacional cobra desta pessoa, com o desconto dela. */
export const nationSells = (m: SupplyPrice, cutPct: number) =>
  Math.min(m.supplyPriceCents, Math.max(m.referenceCents, (m.supplyPriceCents * (100 - cutPct)) / 100));

/** A maior quantidade até `max` que cabe no dinheiro livre. */
export function affordable(max: number, m: SupplyPrice, cutPct: number, freeCents: number): number {
  let lo = 0;
  let hi = max;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (supplyTotal(mid, m, cutPct) <= freeCents) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
