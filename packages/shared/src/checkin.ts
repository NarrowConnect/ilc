import { z } from 'zod';
import { WEEKLY_ORNAMENTS } from './plot-style.js';

/**
 * Check-in diário (doc 34, seção 11): o baú do dia no Mundo e a apresentação à base no Conflito.
 * Cada mapa vale uma vez por dia. Faltar não tira nada: a cartela só soma, de segunda a domingo.
 */
export const CHECKIN_MODES = ['mundo', 'conflito'] as const;
export type CheckinMode = (typeof CHECKIN_MODES)[number];

export const checkinRulesSchema = z.object({
  /** Parcelas de acelerador universal do baú do dia. */
  worldUnits: z.number().int().min(1).max(10),
  /** XP militar da apresentação, para quem é alistado (dentro do teto diário). */
  warXp: z.number().int().min(0).max(100),
  /** Material bélico entregue à nação por apresentação. */
  warMaterial: z.number().min(0).max(200),
  /** Dias completos, com os dois mapas, que valem o prêmio da semana. */
  weekDays: z.number().int().min(1).max(7),
  weekUnits: z.number().int().min(1).max(30),
});
export type CheckinRules = z.infer<typeof checkinRulesSchema>;
export const DEFAULT_CHECKIN_RULES: CheckinRules = {
  worldUnits: 1,
  warXp: 10,
  warMaterial: 10,
  weekDays: 5,
  weekUnits: 5,
};

const DAY = 86_400_000;
const noon = (day: string) => Date.parse(`${day}T12:00:00Z`);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Os sete dias da semana do dia informado, de segunda a domingo. */
export function weekDaysOf(day: string): string[] {
  const t = noon(day);
  const monday = t - ((new Date(t).getUTCDay() + 6) % 7) * DAY;
  return Array.from({ length: 7 }, (_, i) => iso(monday + i * DAY));
}

/** Enfeite exclusivo da semana: a lista roda, uma por semana, igual para todos. */
export function weeklyOrnament(day: string): (typeof WEEKLY_ORNAMENTS)[number] {
  const week = Math.round(noon(weekDaysOf(day)[0]!) / (7 * DAY));
  return WEEKLY_ORNAMENTS[week % WEEKLY_ORNAMENTS.length]!;
}

/** Número estável de um texto: o mesmo dia e a mesma pessoa caem sempre no mesmo prédio. */
export function stableIndex(text: string, size: number): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h ^ (h >>> 15)) >>> 0) % size;
}
