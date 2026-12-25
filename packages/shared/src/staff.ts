import { z } from 'zod';
import { staffBonus } from './companies.js';

/**
 * Níveis e habilidades dos funcionários (doc 46, seção 4). A cada nível o dono paga um treino e escolhe uma
 * habilidade, que pode se repetir. O nível é o número de habilidades: nunca é gravado à parte.
 */
export const STAFF_SKILLS = ['automatico', 'producao', 'rapidez'] as const;
export type StaffSkill = (typeof STAFF_SKILLS)[number];
export const staffSkillSchema = z.enum(STAFF_SKILLS, { error: 'Habilidade inválida' });
export const STAFF_SKILL_NAMES: Record<StaffSkill, string> = {
  automatico: 'Automático',
  producao: 'Produção',
  rapidez: 'Rapidez',
};
const LEVEL_NAMES = ['Aprendiz', 'Oficial', 'Especialista', 'Mestre'];
export const staffLevelName = (skills: number) => LEVEL_NAMES[skills] ?? `Nível ${skills + 1}`;

export interface StaffRules {
  /** Dias trabalhados para cada nível. */
  daysPerLevel: number;
  /** Preço de cada treino, em centavos. O tamanho da lista é o máximo de habilidades. */
  trainingCents: number[];
  /** Efeito se a equipe completa escolher a habilidade uma vez. */
  productionPct: number;
  speedPct: number;
  autoPerDay: number;
}
export const trainingCostsSchema = z
  .array(z.number({ error: 'Valor inválido' }).int('Use números inteiros').min(0, 'Sem negativos'))
  .min(1, 'Informe ao menos um treino')
  .max(3, 'São no máximo três treinos');

/** Próximo treino de um funcionário, ou null se ele já é Mestre. `daysLeft` 0 quer dizer pronto. */
export function nextTraining(
  skills: number,
  workedDays: number,
  r: StaffRules,
): { costCents: number; needDays: number; daysLeft: number } | null {
  const costCents = r.trainingCents[skills];
  if (costCents === undefined) return null;
  const needDays = r.daysPerLevel * (skills + 1);
  return { costCents, needDays, daysLeft: Math.max(0, needDays - workedDays) };
}

/** Trocar uma habilidade custa de novo o último treino pago. */
export const swapCost = (skills: number, r: StaffRules): number =>
  skills > 0 ? (r.trainingCents[Math.min(skills, r.trainingCents.length) - 1] ?? 0) : 0;

/** O que a equipe ativa soma: produção (com o insumo na mesma medida) e tempo a menos, em %. */
export function crewEffects(
  crew: readonly (readonly StaffSkill[])[],
  slots: number,
  teamPct: number,
  r: StaffRules,
): { productionPct: number; speedPct: number; autoPicks: number } {
  const picks = (s: StaffSkill) => crew.reduce((n, w) => n + w.filter((x) => x === s).length, 0);
  const each = slots > 0 ? 1 / slots : 0;
  return {
    productionPct: staffBonus(crew.length, slots, teamPct) + r.productionPct * picks('producao') * each,
    speedPct: r.speedPct * picks('rapidez') * each,
    autoPicks: picks('automatico'),
  };
}

/** Número do dia de jogo (AAAA-MM-DD), para espalhar os ciclos automáticos. */
export const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

/**
 * Quantos ciclos a equipe pode começar sozinha num dia. A equipe completa com um Automático cada começa
 * `perDay`; com menos escolhas, a parte quebrada vira um ciclo a cada tantos dias, sem perder nada.
 */
export function autoRunsOn(day: string, picks: number, slots: number, perDay: number): number {
  if (slots <= 0 || picks <= 0) return 0;
  const n = dayNumber(day);
  const upTo = (d: number) => Math.floor((perDay * picks * d) / slots);
  return upTo(n + 1) - upTo(n);
}

/** "2 ciclos por dia", "1 ciclo a cada 4 dias". */
export function autoText(picks: number, slots: number, perDay: number): string {
  const rate = slots > 0 ? (perDay * picks) / slots : 0;
  if (rate <= 0) return 'nenhum ciclo';
  if (rate < 1 && Number.isInteger(1 / rate)) return `1 ciclo a cada ${1 / rate} dias`;
  const n = rate.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return `${n} ${rate === 1 ? 'ciclo' : 'ciclos'} por dia${Number.isInteger(rate) ? '' : ', em média'}`;
}
