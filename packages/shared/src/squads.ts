import { z } from 'zod';

/**
 * Esquadrões (doc 34, etapa 6): grupos pequenos com uma meta semanal em comum.
 * A contribuição de cada pessoa é um dia do plano fechado; quem confere é o servidor.
 */
export const squadRulesSchema = z.object({
  /** Pessoas por esquadrão. */
  maxMembers: z.number().int().min(2).max(30),
  /** Dias completos, somando todos, para cumprir a semana. */
  weeklyGoal: z.number().int().min(1).max(210),
  /** Dias que a própria pessoa precisa ter feito para receber. */
  minOwnDays: z.number().int().min(1).max(7),
  /** Parcelas de acelerador universal para cada um que contribuiu. */
  rewardUnits: z.number().int().min(1).max(20),
});
export type SquadRules = z.infer<typeof squadRulesSchema>;
export const DEFAULT_SQUAD_RULES: SquadRules = {
  maxMembers: 10,
  weeklyGoal: 15,
  minOwnDays: 2,
  rewardUnits: 2,
};

export const squadNameSchema = z
  .string()
  .trim()
  .min(3)
  .max(24)
  .regex(/^[\p{L}\p{N} .'-]+$/u, 'Use letras, números, espaço, ponto, hífen ou apóstrofo');
/** Sem 0/O e 1/I, para ditar sem erro. */
export const SQUAD_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SQUAD_CODE_SIZE = 6;

/** Soma dias a uma data `AAAA-MM-DD`. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
