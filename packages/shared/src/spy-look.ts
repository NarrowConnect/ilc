import { z } from 'zod';

/**
 * Aparência do guarda nos Infiltrados (doc 39, seção 4). É só aparência: não muda visão, passo nem prêmio,
 * e nada aqui se compra.
 */
export interface SpyStats {
  /** Partidas que valeram, vitórias, e vitórias como infiltrado. */
  matches: number;
  wins: number;
  spyWins: number;
  /** Carreiras em que a pessoa está. */
  careers: number;
}
interface LookItem<T extends string> {
  id: T;
  name: string;
  need: { of: keyof SpyStats; n: number; text: string } | null;
}
export const SPY_UNIFORMS: readonly LookItem<'recruta' | 'veterano' | 'comandante'>[] = [
  { id: 'recruta', name: 'Recruta', need: null },
  { id: 'veterano', name: 'Veterano', need: { of: 'matches', n: 5, text: 'Termine 5 partidas' } },
  { id: 'comandante', name: 'Comandante', need: { of: 'matches', n: 25, text: 'Termine 25 partidas' } },
];
export const SPY_ACCESSORIES: readonly LookItem<
  'nenhum' | 'bone' | 'mochila' | 'capelo' | 'chapeu' | 'bandeira' | 'louros'
>[] = [
  { id: 'nenhum', name: 'Nenhum', need: null },
  { id: 'bone', name: 'Boné', need: { of: 'matches', n: 1, text: 'Termine 1 partida' } },
  { id: 'mochila', name: 'Mochila', need: { of: 'matches', n: 10, text: 'Termine 10 partidas' } },
  { id: 'capelo', name: 'Capelo', need: { of: 'careers', n: 1, text: 'Entre numa carreira' } },
  { id: 'chapeu', name: 'Chapéu', need: { of: 'spyWins', n: 3, text: 'Vença 3 vezes como infiltrado' } },
  { id: 'bandeira', name: 'Bandeira', need: { of: 'wins', n: 10, text: 'Vença 10 partidas' } },
  { id: 'louros', name: 'Louros', need: { of: 'wins', n: 30, text: 'Vença 30 partidas' } },
];
export type SpyUniform = (typeof SPY_UNIFORMS)[number]['id'];
export type SpyAccessory = (typeof SPY_ACCESSORIES)[number]['id'];
export interface SpyLook {
  uniform: SpyUniform;
  accessory: SpyAccessory;
}
export const SPY_LOOK: SpyLook = { uniform: 'recruta', accessory: 'nenhum' };
const ids = <T extends string>(l: readonly { id: T }[]) => l.map((x) => x.id) as [T, ...T[]];
export const spyLookSchema = z.object({
  uniform: z.enum(ids(SPY_UNIFORMS)),
  accessory: z.enum(ids(SPY_ACCESSORIES)),
  /** Número e cor que a pessoa prefere, se estiverem livres na sala. */
  seat: z.number().int().min(1).max(10).nullable(),
});
export type SpyLookChoice = z.infer<typeof spyLookSchema>;

export const lookOpen = (item: Pick<LookItem<string>, 'need'>, s: SpyStats) =>
  !item.need || s[item.need.of] >= item.need.n;
/** O que falta para usar uma escolha, ou nulo quando está liberada. */
export function lookProblem(l: SpyLook, s: SpyStats): string | null {
  const items = [
    SPY_UNIFORMS.find((u) => u.id === l.uniform)!,
    SPY_ACCESSORIES.find((a) => a.id === l.accessory)!,
  ];
  const locked = items.find((i) => !lookOpen(i, s));
  return locked ? `${locked.name} ainda não está liberado. ${locked.need!.text}` : null;
}
