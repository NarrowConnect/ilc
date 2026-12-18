/**
 * Aceleradores proporcionais (doc 12, cap. 04; decisão do dono de 18/12/2026).
 *
 * A unidade é a **parcela**: cada uma tira 1/15 da duração original de uma atividade
 * elegível (`accelerators.parcel_divisor`). Cinco parcelas = um terço, que é também o
 * teto por projeto (`accelerators.max_parcels_per_project`). Não são moeda, não são
 * vendidos e não valem em combate.
 */
export const ACCELERATOR_KINDS = [
  'universal',
  'construcao',
  'producao',
  'pesquisa',
  'producao_militar',
] as const;
export type AcceleratorKind = (typeof ACCELERATOR_KINDS)[number];

export const ACCELERATOR_LABEL: Record<AcceleratorKind, string> = {
  universal: 'Universal',
  construcao: 'Construção',
  producao: 'Produção',
  pesquisa: 'Pesquisa',
  producao_militar: 'Produção militar',
};

/** Áreas de atividade que aceitam aceleradores. O universal vale em todas. */
export type AccelerableArea = Exclude<AcceleratorKind, 'universal'>;

export function kindFitsArea(kind: AcceleratorKind, area: AccelerableArea): boolean {
  return kind === 'universal' || kind === area;
}

/** Segundos que `parcels` parcelas tiram de uma atividade de `baseSeconds` (fração exata, arredonda para baixo). */
export function reductionSeconds(baseSeconds: number, parcels: number, divisor = 15): number {
  if (parcels <= 0 || baseSeconds <= 0) return 0;
  return Math.floor((baseSeconds * parcels) / divisor);
}

/** Quantas parcelas ainda cabem num projeto que já recebeu `used`. */
export function parcelsRoom(used: number, maxPerProject = 5): number {
  return Math.max(0, maxPerProject - used);
}
