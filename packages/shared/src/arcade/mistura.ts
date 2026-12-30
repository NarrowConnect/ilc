import { BadPlay, clampScore, moveList, roll, tuple, type ArcadeGame } from './base.js';

/**
 * Mistura Certa (cientista): descobrir a ordem secreta de quatro frascos. A cada teste, o laboratório
 * diz quantos estão no lugar e quantos estão na fórmula, mas fora do lugar.
 */
export const MISTURA = { slots: 4, tries: 8 };
export const MISTURA_NAMES = ['Vermelho', 'Amarelo', 'Azul', 'Verde', 'Roxo', 'Laranja'];
export interface MisturaPublic {
  /** Quantas cores podem aparecer. */
  colors: number;
  /** A mesma cor pode aparecer duas vezes. */
  repeat: boolean;
  formula: number[];
  /** Testes disponíveis; sem o campo, são oito. */
  tries?: number;
}
export const misturaTries = (p: MisturaPublic) => p.tries ?? MISTURA.tries;
export function misturaCheck(formula: number[], guess: number[]): { right: number; near: number } {
  let right = 0;
  let both = 0;
  for (let i = 0; i < formula.length; i++) if (formula[i] === guess[i]) right++;
  for (let c = 0; c < MISTURA_NAMES.length; c++)
    both += Math.min(formula.filter((x) => x === c).length, guess.filter((x) => x === c).length);
  return { right, near: both - right };
}
/** Nota por teste em que a fórmula saiu. */
export const MISTURA_SCORE = [100, 100, 100, 100, 90, 78, 66, 55];

/** Toques: as misturas testadas, cada uma com quatro cores. */
export const mistura: ArcadeGame<MisturaPublic, null> = {
  id: 'mistura',
  title: 'Mistura Certa',
  building: 'laboratorio',
  career: 'cientista',
  grade: 2,
  minSeconds: 4,
  maxSeconds: 240,
  setup(r, level) {
    const colors = level === 1 ? 5 : 6;
    const repeat = level >= 3;
    const formula: number[] = [];
    while (formula.length < MISTURA.slots) {
      const c = roll(r, colors);
      if (repeat || !formula.includes(c)) formula.push(c);
    }
    return { pub: { colors, repeat, formula, tries: [8, 8, 8, 7, 6][level - 1]! }, secret: null };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, misturaTries(pub));
    let best = 0;
    let solved = 0;
    list.forEach((m, i) => {
      if (solved) throw new BadPlay('teste depois da resposta');
      const g = tuple(m, Array(MISTURA.slots).fill([0, pub.colors - 1]));
      const c = misturaCheck(pub.formula, g);
      best = Math.max(best, c.right * 10 + c.near * 4);
      if (c.right === MISTURA.slots) solved = i + 1;
    });
    return {
      score: clampScore(solved ? MISTURA_SCORE[solved - 1]! : best),
      playMs: list.length * 1000,
      summary: { solved, tries: list.length },
    };
  },
};
