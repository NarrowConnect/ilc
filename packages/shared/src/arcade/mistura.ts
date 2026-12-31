import { BadPlay, clampScore, moveList, roll, tuple, type ArcadeGame } from './base.js';

/**
 * Mistura Certa (cientista): descobrir a ordem secreta de quatro frascos. A cada teste, o laboratório
 * diz, frasco por frasco, se está no lugar, se está na fórmula em outro lugar ou se não entra.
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
/** Resposta frasco por frasco, na ordem do teste: 2 no lugar, 1 na fórmula mas em outro lugar, 0 fora dela. */
export function misturaMarks(formula: number[], guess: number[]): (0 | 1 | 2)[] {
  const out = guess.map((n, i): 0 | 1 | 2 => (formula[i] === n ? 2 : 0));
  const left = formula.filter((n, i) => guess[i] !== n);
  guess.forEach((n, i) => {
    if (out[i] || !left.includes(n)) return;
    out[i] = 1;
    left.splice(left.indexOf(n), 1);
  });
  return out;
}
/** Nota por teste em que a fórmula saiu. */
export const MISTURA_SCORE = [100, 100, 95, 85, 75, 66, 60, 55];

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
    return { pub: { colors, repeat, formula, tries: [6, 6, 6, 5, 5][level - 1]! }, secret: null };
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
