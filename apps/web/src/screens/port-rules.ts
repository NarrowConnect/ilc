import { PRODUCTS, type ProductId, type TrainResult } from '@nd/shared';

interface Stocked {
  stock: Record<ProductId, number>;
  reserved: Partial<Record<ProductId, number>>;
}

/** O que a empresa tem fora do que guardou para a próxima etapa. */
export const freeStock = (c: Stocked, p: ProductId) => Math.max(0, c.stock[p] - (c.reserved[p] ?? 0));

/** Empresa que já vem escolhida: a que tem mais do produto livre, ou a que tem mais dele. */
export function bestLoad<T extends Stocked>(firms: T[], p: ProductId): T | undefined {
  return firms
    .filter((c) => c.stock[p] > 0)
    .sort((a, b) => freeStock(b, p) - freeStock(a, p) || b.stock[p] - a.stock[p])[0];
}

/** O que aconteceu numa viagem de hoje. */
export function tripText(t: { result: TrainResult; product: ProductId | null; qty: number }): string {
  if (t.result === 'levou' && t.product)
    return `Levou ${t.qty.toLocaleString('pt-BR')} ${PRODUCTS[t.product].unit} de ${PRODUCTS[t.product].name.toLowerCase()}`;
  if (t.result === 'sem_estoque') return 'Passou, mas o depósito não tinha o que levar';
  if (t.result === 'cheio') return 'Passou, mas a sua parte no navio já tinha ido';
  return 'Nenhum navio comprava o que esta empresa faz';
}

/** Quando a viagem marcada acontece de novo. */
export const hourText = (h: number, next: { hour: number; tomorrow: boolean }) =>
  next.tomorrow || h < next.hour ? 'Sai amanhã' : 'Sai hoje';

/** Se a pessoa pode mandar um pedido do avião agora e, se não, o que falta. */
export function flightState(
  firms: Stocked[],
  f: { product: ProductId; qty: number },
  left: number,
): { ok: true } | { ok: false; why: string } {
  const have = Math.max(0, ...firms.map((c) => c.stock[f.product]));
  const { unit, name } = PRODUCTS[f.product];
  const n = (x: number) => `${x.toLocaleString('pt-BR')} ${unit}`;
  if (left <= 0) return { ok: false, why: 'Você já mandou o que podia hoje. Amanhã tem mais.' };
  if (have >= f.qty) return { ok: true };
  return {
    ok: false,
    why: have
      ? `Faltam ${n(f.qty - have)} no depósito: você tem ${n(have)} de ${name.toLowerCase()}.`
      : `Nenhuma empresa sua tem ${name.toLowerCase()} no depósito.`,
  };
}
