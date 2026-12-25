/** Marcos de vendas de uma empresa, em centavos. Só enfeite: não rendem Đ, XP nem vantagem. */
export const SALE_MILESTONES = [
  100_00, 500_00, 1_000_00, 5_000_00, 10_000_00, 50_000_00, 100_000_00, 500_000_00, 1_000_000_00,
];

/** Maior marco que esta venda fez a empresa alcançar, ou null. */
export function milestoneCrossed(beforeCents: number, afterCents: number): number | null {
  return SALE_MILESTONES.filter((m) => beforeCents < m && afterCents >= m).at(-1) ?? null;
}

/** Quantas vendas iguais a esta faltam para juntar um valor. Arredonda para cima; null se não ajuda em nada. */
export function salesToGo(missingCents: number, netCents: number): number | null {
  if (missingCents <= 0) return 0;
  return netCents > 0 ? Math.ceil(missingCents / netCents) : null;
}
