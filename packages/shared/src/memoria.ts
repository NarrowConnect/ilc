import { seeded } from './arcade/base.js';

/**
 * Memória dos Emblemas em cinco níveis: mais pares a cada passo e, nos níveis 4 e 5, duas cartas fechadas
 * trocam de lugar. As regras são as mesmas na tela e no servidor.
 */
export const MEMORIA_LEVELS = [
  { pairs: 4, seconds: 60, every: 0, slack: 0 },
  { pairs: 6, seconds: 75, every: 0, slack: 0 },
  { pairs: 6, seconds: 60, every: 0, slack: 0 },
  { pairs: 8, seconds: 90, every: 5, slack: 2 },
  { pairs: 8, seconds: 90, every: 3, slack: 4 },
] as const;
/** Tempo em que as cartas aparecem abertas, antes de começar. */
export const MEMORIA_PEEK_MS = 1600;

/**
 * Lugares que trocam entre si depois da jogada `move`, ou nada. Só carta ainda fechada troca, e nunca
 * quando restam menos de dois pares.
 */
export function memoriaSwap(
  seed: number,
  move: number,
  every: number,
  cards: number,
  matched: ReadonlySet<number>,
): [number, number] | null {
  if (!every || move % every) return null;
  const shut = Array.from({ length: cards }, (_, i) => i).filter((i) => !matched.has(i));
  if (shut.length < 4) return null;
  const r = seeded(seed + move * 977);
  const a = Math.floor(r() * shut.length);
  const b = (a + 1 + Math.floor(r() * (shut.length - 1))) % shut.length;
  return [shut[a]!, shut[b]!];
}
