import { BadPlay, clampScore, moveList, pick, roll, tuple, type ArcadeGame } from './base.js';

/**
 * Troco Certo (serviço do táxi): montar o troco de cada corrida com notas e moedas. O dinheiro é de
 * brincadeira: nada sai nem entra na carteira de ninguém. Valores em centavos.
 */
export const TROCO = {
  time: 60,
  /** Notas e moedas da gaveta, da maior para a menor. */
  cash: [2000, 1000, 500, 200, 100, 50, 25] as const,
  rounds: 30,
  /** Mais que isso não cabe na bandeja. */
  tray: 12,
};
export interface TrocoRound {
  fare: number;
  paid: number;
}
export interface TrocoPublic {
  rounds: TrocoRound[];
  /** Corridas certas que valem a nota cheia. */
  goal: number;
}
export const trocoDue = (q: TrocoRound) => q.paid - q.fare;
/** Soma da bandeja: quantas peças há de cada valor. */
export const trocoSum = (tray: readonly number[]) => tray.reduce((a, n, i) => a + n * TROCO.cash[i]!, 0);
/** O troco com menos peças, para mostrar depois de um erro. */
export function trocoBest(due: number): number[] {
  const out: number[] = [];
  TROCO.cash.forEach((v, i) => {
    for (; due >= v; due -= v) out.push(i);
  });
  return out;
}

/** Toques: a bandeja entregue em cada corrida, com quantas peças de cada valor da gaveta. */
export const troco: ArcadeGame<TrocoPublic, null> = {
  id: 'troco',
  title: 'Troco Certo',
  building: 'ponto_taxi',
  grade: 2,
  minSeconds: 40,
  maxSeconds: TROCO.time,
  setup(r, level) {
    const [step, goal] = (
      [
        [100, 9],
        [50, 9],
        [25, 9],
      ] as const
    )[level - 1]!;
    const rounds: TrocoRound[] = [];
    while (rounds.length < TROCO.rounds) {
      const paid = pick(r, level === 1 ? [1000, 2000] : level === 2 ? [1000, 2000, 5000] : [2000, 5000]);
      const least = paid / 4;
      const fare = least + roll(r, (paid - least) / step) * step;
      // No nível 3, às vezes o passageiro junta o quebrado para facilitar.
      const help = level === 3 && fare % 100 && r() < 0.5 ? fare % 100 : 0;
      const due = paid + help - fare;
      if (due === rounds.map(trocoDue).at(-1) || trocoBest(due).length > 6) continue;
      rounds.push({ fare, paid: paid + help });
    }
    return { pub: { rounds, goal }, secret: null };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.rounds.length);
    let [hits, pieces] = [0, 0];
    list.forEach((m, i) => {
      const tray = tuple(
        m,
        TROCO.cash.map((): [number, number] => [0, TROCO.tray]),
      );
      const n = tray.reduce((a, b) => a + b, 0);
      if (!n || n > TROCO.tray) throw new BadPlay('troco inválido');
      pieces += n;
      if (trocoSum(tray) === trocoDue(pub.rounds[i]!)) hits++;
    });
    const wrong = list.length - hits;
    return {
      score: clampScore(((hits - wrong / 2) / pub.goal) * 100),
      playMs: pieces * 120 + list.length * 400,
      summary: { hits, wrong },
    };
  },
};
