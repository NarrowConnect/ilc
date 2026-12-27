import { z } from 'zod';

/** Mercado entre jogadores (doc 14, seção 7): contas da tela antes de enviar. Quem decide é o servidor. */

/** Prazos oferecidos para um anúncio, em dias, do menor para o maior. */
export const orderDaysSchema = z
  .array(z.number({ error: 'Valor inválido' }).int('Use números inteiros').min(1).max(90))
  .min(1, 'Informe ao menos um prazo')
  .max(4, 'No máximo quatro prazos')
  .refine((d) => d.every((x, i) => !i || x > d[i - 1]!), 'Coloque os prazos em ordem, sem repetir');

/** Ofertas de um mesmo preço. `mine` é a parte da própria pessoa, que nunca casa com as ordens dela. */
export interface OfferLevel {
  priceCents: number;
  qty: number;
  mine: number;
}
export type TradeSide = 'venda' | 'compra';

/** O que uma ordem negocia na hora com as ofertas do outro lado, e o que fica esperando. */
export function matchPreview(
  side: TradeSide,
  offers: readonly OfferLevel[],
  qty: number,
  limitCents: number,
): { nowQty: number; nowCents: number; restQty: number } {
  const sorted = [...offers].sort((a, b) =>
    side === 'compra' ? a.priceCents - b.priceCents : b.priceCents - a.priceCents,
  );
  let nowQty = 0;
  let nowCents = 0;
  for (const o of sorted) {
    if (side === 'compra' ? o.priceCents > limitCents : o.priceCents < limitCents) break;
    const take = Math.min(qty - nowQty, o.qty - o.mine);
    nowQty += take;
    nowCents += take * o.priceCents;
  }
  return { nowQty, nowCents, restQty: qty - nowQty };
}

/** Preço de partida: a referência ou, se for melhor para a pessoa, a melhor oferta do outro lado. */
export function suggestedPrice(
  side: TradeSide,
  book: { referenceCents: number; minCents: number; maxCents: number },
  best: number | null,
): number {
  const clamp = (v: number) => Math.min(book.maxCents, Math.max(book.minCents, v));
  const ref = clamp(Math.round(book.referenceCents));
  if (best === null) return ref;
  return clamp(side === 'venda' ? Math.max(ref, best) : Math.min(ref, best));
}
