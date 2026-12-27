import { sellTotal, taxOn } from './companies.js';

/** Painel "Vale a pena?" (doc 47, seção 3.2): contas de leitura, sem mexer em dinheiro nem estoque. */

/** Dias fechados que entram na conta. */
export const WORTH_DAYS = 7;
/** Com menos dias com movimento do que isto, não dá para prever nada. */
export const WORTH_MIN_DAYS = 3;

/** Lucro de um conjunto de dias, com o imposto sobre o lucro do total: um dia de compra abate o de venda. */
export function weekProfit(results: readonly number[], ileBps: number) {
  const resultCents = results.reduce((a, b) => a + b, 0);
  const ileCents = taxOn(resultCents, ileBps);
  return { resultCents, ileCents, netCents: resultCents - ileCents };
}

/** Quanto entra, sai e sobra por unidade vendida, em centavos com fração. */
export function unitMargin(i: {
  priceCents: number;
  icBps: number;
  /** Preço de cada unidade de insumo; null para quem não usa insumo. */
  inputPriceCents: number | null;
  /** Unidades de insumo para fazer uma de produto. */
  inputPerUnit: number;
}): { inCents: number; outCents: number; leftCents: number } {
  const inCents = (i.priceCents * (10_000 - i.icBps)) / 10_000;
  const outCents = (i.inputPriceCents ?? 0) * i.inputPerUnit;
  return { inCents, outCents, leftCents: inCents - outCents };
}

/** Vender já ao Mercado Nacional, até onde ele ainda compra hoje, ou anunciar tudo pela referência. */
export function compareSales(i: {
  qty: number;
  demandLeft: number;
  marketCents: number;
  referenceCents: number;
  icBps: number;
}): { nowQty: number; nowCents: number; citizensCents: number } {
  const net = (unit: number, qty: number) => {
    const total = sellTotal(unit, qty);
    return total - taxOn(total, i.icBps);
  };
  const nowQty = Math.max(0, Math.min(i.qty, i.demandLeft));
  return {
    nowQty,
    nowCents: net(i.marketCents, nowQty),
    citizensCents: net(i.referenceCents, i.qty),
  };
}

/** Em quantos dias o lucro a mais do próximo nível paga o que ele custa. null quando não há lucro a mais. */
export function paybackDays(
  costCents: number,
  dailyNetCents: number,
  multiplier: number,
  nextMultiplier: number,
): number | null {
  const extra = dailyNetCents * (nextMultiplier / multiplier - 1);
  return extra > 0 ? Math.ceil(costCents / extra - 1e-9) : null;
}
