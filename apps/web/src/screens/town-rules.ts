import { sellTotal, taxOn, type TownMaterial } from '@nd/shared';

export interface Stock {
  id: string;
  name: string;
  tabua: number;
  aco: number;
}
export interface WorkNeeds {
  tabua: number;
  aco: number;
  work: number;
}

/** O maior material que esta pessoa pode entregar agora, para o botão já vir pronto. */
export function bestGift(
  stocks: Stock[],
  needs: WorkNeeds,
  done: WorkNeeds,
  prices: Record<TownMaterial, number>,
): { company: Stock; product: TownMaterial; qty: number } | null {
  let best: { company: Stock; product: TownMaterial; qty: number } | null = null;
  for (const company of stocks)
    for (const product of ['tabua', 'aco'] as const) {
      const qty = Math.min(company[product], needs[product] - done[product]);
      if (qty > 0 && (!best || qty * prices[product] > best.qty * prices[best.product]))
        best = { company, product, qty };
    }
  return best;
}

/** O que a empresa recebe, já sem o IC: a mesma conta do servidor. */
export function giftNet(unitCents: number, qty: number, icBps: number): number {
  const total = sellTotal(unitCents, qty);
  return total - taxOn(total, icBps);
}

/** "3 dias e 140 tábuas": o que uma pessoa fez pela obra. */
export function helpText(h: { days: number; tabua: number; aco: number }): string {
  const parts = [
    h.days ? `${h.days} ${h.days === 1 ? 'dia' : 'dias'}` : '',
    h.tabua ? `${h.tabua.toLocaleString('pt-BR')} ${h.tabua === 1 ? 'tábua' : 'tábuas'}` : '',
    h.aco ? `${h.aco.toLocaleString('pt-BR')} kg de aço` : '',
  ].filter(Boolean);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts.at(-1)}` : (parts[0] ?? '');
}
