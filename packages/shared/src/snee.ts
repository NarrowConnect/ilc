import { z } from 'zod';
import { PRODUCT_IDS, type ProductId } from './companies.js';

/**
 * Estabilidade econômica (SNEE) — doc 16, F5-11; doc 01 §17.
 * A inflação é a variação de uma cesta de preços transacionados, não da circulação.
 */
export type InflationBand = 'deflacao' | 'estavel' | 'atencao' | 'instabilidade' | 'crise';
export const BAND_LABEL: Record<InflationBand, string> = {
  deflacao: 'Deflação',
  estavel: 'Estável',
  atencao: 'Atenção',
  instabilidade: 'Instabilidade',
  crise: 'Crise',
};

export interface InflationBands {
  stable: number;
  attention: number;
  instability: number;
}
export const inflationBandsSchema = z
  .object({
    stable: z.number().int().min(0),
    attention: z.number().int().min(0),
    instability: z.number().int().min(0),
  })
  .refine((b) => b.stable <= b.attention && b.attention <= b.instability, 'Os limites precisam crescer');

/** Faixa pela inflação do período (pontos-base). Negativa = deflação; acima do último limite = crise. */
export function inflationBand(bps: number, bands: InflationBands): InflationBand {
  if (bps < 0) return 'deflacao';
  if (bps <= bands.stable) return 'estavel';
  if (bps <= bands.attention) return 'atencao';
  if (bps <= bands.instability) return 'instabilidade';
  return 'crise';
}

/** Valor da cesta: soma de preço × peso. */
export function basketValue(prices: Record<ProductId, number>, weights: Record<string, number>): number {
  return Math.round(PRODUCT_IDS.reduce((s, p) => s + (prices[p] ?? 0) * (weights[p] ?? 0), 0));
}

/** Variação em pontos-base (arredondada). Sem base, 0. */
export function changeBps(base: number, now: number): number {
  return base > 0 ? Math.round(((now - base) * 10_000) / base) : 0;
}

/** Eventos econômicos (doc 01 §17.3): cada um é um modificador temporário do preço de um produto. */
export const ECON_EVENT_KINDS = {
  superproducao_agricola: 'Superprodução agrícola',
  crise_energetica: 'Crise energética',
  descoberta_recursos: 'Descoberta de recursos',
  avanco_tecnologico: 'Avanço tecnológico',
  crise_internacional: 'Crise internacional',
  expansao_industrial: 'Expansão industrial',
  escassez_insumos: 'Escassez de insumos',
} as const;
export type EconEventKind = keyof typeof ECON_EVENT_KINDS;
export const ECON_EVENT_KIND_IDS = Object.keys(ECON_EVENT_KINDS) as [EconEventKind, ...EconEventKind[]];

/** Preço de referência com os eventos ativos (soma dos efeitos em bps). Nunca chega a zero. */
export function eventPrice(baseCents: number, effectBps: number): number {
  if (baseCents <= 0) return baseCents;
  return Math.max(0.001, Math.round((baseCents * (10_000 + effectBps)) / 10) / 1000);
}

export const EVENT_EFFECT_MIN_BPS = -9000;
export const EVENT_EFFECT_MAX_BPS = 20000;
