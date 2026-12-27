import {
  buyTotal,
  chainYield,
  CHAINS,
  MAKES,
  nextStage,
  previousStage,
  sellTotal,
  taxOn,
  type ActivityId,
  type ProductId,
  type Recipe,
} from '@nd/shared';

/** Contas da tela das etapas (doc 53, etapa 5). Preço, prazo e cobrança são sempre do servidor. */

export interface StageLike {
  activity: ActivityId;
  status: 'em_obra' | 'pronta';
  feeds: ActivityId | null;
  fedBy: ActivityId | null;
  keepPct: number;
  reservedQty: number;
  nextInputQty: number;
}

const NAMES: Record<ActivityId, string> = {
  fazenda: 'a fazenda',
  moinho: 'o moinho',
  padaria: 'a padaria',
  madeireira: 'a madeireira',
  serraria: 'a serraria',
  mineradora: 'a mineradora',
  siderurgica: 'a siderúrgica',
  marcenaria: 'a marcenaria',
  fabrica_maquinas: 'a fábrica de máquinas',
};
/** "o moinho", "a padaria". */
export const theStage = (a: ActivityId) => NAMES[a];
/** "ao moinho", "à padaria". */
export const toStage = (a: ActivityId) => NAMES[a].replace(/^o /, 'ao ').replace(/^a /, 'à ');
/** "do moinho", "da padaria". */
export const ofStage = (a: ActivityId) => `d${NAMES[a]}`;

/** Concorda com a etapa: "Parado" para o moinho, "Parada" para a padaria. */
export const agree = (a: ActivityId, stem: string) => stem + (NAMES[a].startsWith('o ') ? 'o' : 'a');

export const chainOf = (a: ActivityId) => CHAINS.find((c) => c.includes(a))!;

/** O que sobra para vender depois do que está guardado para a etapa seguinte. */
export const freeToSell = (stock: number, made: StageLike | undefined) =>
  Math.max(0, stock - (made?.feeds ? made.reservedQty : 0));

/** Quanto falta de um insumo para o próximo ciclo de quem o usa. */
export const lacking = (stock: number, user: StageLike | undefined) =>
  user ? Math.max(0, user.nextInputQty - stock) : 0;

type Price = { product: ProductId; priceCents: number; supplyPriceCents: number };

/**
 * O que muda com a etapa nova, para o mesmo insumo de um ciclo: para a frente, vender como está ou já
 * transformado; para trás, comprar o insumo ou fazê-lo em casa.
 */
export function stageGain(
  recipes: Record<ActivityId, Recipe>,
  market: readonly Price[],
  owned: readonly ActivityId[],
  next: ActivityId,
  icBps: number,
): { product: ProductId; qty: number; before: number; after: number; kind: 'vender' | 'comprar' } | null {
  const of = (p: ProductId) => market.find((m) => m.product === p);
  const net = (p: ProductId, qty: number) => {
    const total = sellTotal(of(p)?.priceCents ?? 0, qty);
    return total - taxOn(total, icBps);
  };
  const from = previousStage(next);
  if (from && owned.includes(from)) {
    const qty = recipes[next].input?.qty ?? 0;
    return {
      product: MAKES[from],
      qty,
      before: net(MAKES[from], qty),
      after: net(MAKES[next], chainYield(recipes, from, next, qty)),
      kind: 'vender',
    };
  }
  const user = nextStage(next);
  const qty = user ? (recipes[user].input?.qty ?? 0) : 0;
  if (!qty) return null;
  return {
    product: MAKES[next],
    qty,
    before: buyTotal(of(MAKES[next])?.supplyPriceCents ?? 0, qty),
    after: 0,
    kind: 'comprar',
  };
}
