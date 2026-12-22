import { z } from 'zod';

/**
 * Copa Nacional de Inteligência (doc 12, seção 5; doc 31): competição periódica de conhecimentos
 * gerais. Prazo, prêmios e nota mínima ficam em `settings`; aqui só o formato da prova.
 */
export const COPA_ACTIVITY = 'copa.prova';
/** Mesma mistura para todos: a sorte no sorteio não pode decidir a competição. */
export const COPA_MIX = { media: 9, dificil: 6 } as const;
export const COPA_ROUNDS = COPA_MIX.media + COPA_MIX.dificil;
export const COPA_SECONDS_PER_ROUND = 20;
export const COPA_MAX_SECONDS = COPA_ROUNDS * COPA_SECONDS_PER_ROUND;

/** Prêmios do 1º lugar em diante. `cents` em centavos de Đ; `pmc` só é concedido na homologação. */
export const copaPrizesSchema = z
  .array(z.object({ cents: z.number().int().min(0), pmc: z.number().int().min(0).max(500) }))
  .min(1, 'Informe ao menos o prêmio do 1º lugar')
  .max(10, 'No máximo 10 colocações premiadas')
  .refine(
    (l) => l.every((p, i) => i === 0 || (p.cents <= l[i - 1]!.cents && p.pmc <= l[i - 1]!.pmc)),
    'O prêmio não pode crescer de uma colocação para a seguinte',
  );
export type CopaPrize = z.infer<typeof copaPrizesSchema>[number];

export const COPA_MEDAL = ['Ouro', 'Prata', 'Bronze'] as const;
/** Título permanente de cada colocação do pódio. */
export const copaTitle = (rank: number, edition: number) =>
  rank === 1
    ? `Campeão da ${edition}ª Copa Nacional de Inteligência`
    : rank <= 3
      ? `Medalha de ${COPA_MEDAL[rank - 1]} da ${edition}ª Copa Nacional de Inteligência`
      : `${rank}º lugar da ${edition}ª Copa Nacional de Inteligência`;

/** Classificação: mais acertos; empate, menor tempo (medido no servidor); depois, quem terminou antes. */
export function rankCopa<T extends { hits: number; durationMs: number; finishedAt: Date }>(list: T[]): T[] {
  return [...list].sort(
    (a, b) =>
      b.hits - a.hits || a.durationMs - b.durationMs || a.finishedAt.getTime() - b.finishedAt.getTime(),
  );
}
