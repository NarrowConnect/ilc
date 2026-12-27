import { z } from 'zod';
import { IMPORT_IDS, type ImportId } from './port.js';

/**
 * Móveis no terreno (doc 53, etapa 8): o dono de uma empresa usa os móveis do depósito para montar um
 * enfeite. Fica no mesmo baú dos enfeites de fora, e cada terreno mostra um por vez.
 */
export const FURNITURE = [
  { id: 'banco', name: 'Banco de jardim', about: 'Para ver o movimento da rua.' },
  { id: 'mesa', name: 'Mesa de piquenique', about: 'Cabe a família inteira.' },
  { id: 'balanco', name: 'Balanço de madeira', about: 'Vai e volta com o vento.' },
  { id: 'pergolado', name: 'Pergolado com flores', about: 'A sombra mais bonita do bairro.' },
] as const;
export type FurnitureId = (typeof FURNITURE)[number]['id'];
export const FURNITURE_IDS = FURNITURE.map((f) => f.id) as [FurnitureId, ...FurnitureId[]];
export const furnitureById = (id: string) => FURNITURE.find((f) => f.id === id);

/** Tudo que enfeita um terreno. */
export type OrnamentId = ImportId | FurnitureId;
export const ORNAMENT_IDS = [...IMPORT_IDS, ...FURNITURE_IDS] as [OrnamentId, ...OrnamentId[]];

const qty = z.number().int().min(1).max(100_000);
export const furnitureCostsSchema = z.object(
  Object.fromEntries(FURNITURE_IDS.map((i) => [i, qty])) as Record<FurnitureId, typeof qty>,
);
/** Móveis que cada um gasta. */
export const DEFAULT_FURNITURE_COSTS: Record<FurnitureId, number> = {
  banco: 20,
  mesa: 40,
  balanco: 70,
  pergolado: 120,
};
