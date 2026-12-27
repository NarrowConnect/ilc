import type { ProductId } from '@nd/shared';

/** Uma venda como o servidor manda (doc 14, seção 12). */
export interface Sale {
  id: string;
  at: string;
  product: ProductId;
  qty: number;
  buyer: 'mercado' | 'cidadao' | 'obra' | 'navio' | 'aviao';
  unitCents: number;
  grossCents: number;
  taxCents: number;
  netCents: number;
  first: boolean;
  record: boolean;
  milestoneCents: number | null;
  referenceCents: number | null;
  inputCents: number | null;
}
export interface SalesData {
  count: number;
  netCents: number;
  sales: Sale[];
}

/** Uma ordem pode ser atendida por vários compradores: o recibo mostra a soma. A mais nova vem primeiro. */
export function mergeSales(list: Sale[]): Sale | null {
  const [head] = list;
  if (!head) return null;
  const same = list.filter((s) => s.product === head.product && s.buyer === head.buyer);
  const sum = (f: (s: Sale) => number) => same.reduce((t, s) => t + f(s), 0);
  const qty = sum((s) => s.qty);
  return {
    ...head,
    qty,
    unitCents: same.length > 1 ? sum((s) => s.grossCents) / qty : head.unitCents,
    grossCents: sum((s) => s.grossCents),
    taxCents: sum((s) => s.taxCents),
    netCents: sum((s) => s.netCents),
    first: same.some((s) => s.first),
    record: same.some((s) => s.record),
    milestoneCents: Math.max(0, ...same.map((s) => s.milestoneCents ?? 0)) || null,
    inputCents: same.some((s) => s.inputCents === null) ? null : sum((s) => s.inputCents!),
  };
}
