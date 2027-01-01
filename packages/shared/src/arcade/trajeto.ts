import { BadPlay, clampScore, isInt, moveList, roll, type ArcadeGame } from './base.js';
import { COLETA, coletaBest, coletaNext, coletaStreets, coletaWays, type ColetaWay } from './coleta.js';

/**
 * Linha do Bairro (serviço do ônibus): desenhar a linha que sai do terminal, passa por todos os pontos e
 * volta, com um número certo de quadras. O bairro é o mesmo da Coleta Nacional, mas aqui nada anda
 * enquanto a pessoa pensa: dá para apagar e refazer até abrir a linha.
 */
export interface TrajetoPublic {
  /** Esquina do terminal. */
  start: number;
  /** Esquinas com ponto de ônibus. */
  stops: number[];
  /** Ruas em obra, como na Coleta. */
  shut: [number, 1 | 2][];
  ways?: ColetaWay[];
  /** Quadras que a linha pode ter. */
  most: number;
}
/** O que a linha desenhada até aqui já atende. */
export function trajetoState(p: TrajetoPublic, moves: readonly number[]) {
  const left = new Set(p.stops);
  let at = p.start;
  for (const d of moves) {
    at = coletaNext(p, at, d);
    if (at < 0) return null;
    left.delete(at);
  }
  return { at, served: p.stops.length - left.size, closed: moves.length > 0 && at === p.start };
}

/** Toques: as direções da linha, uma por quadra. */
export const trajeto: ArcadeGame<TrajetoPublic, null> = {
  id: 'trajeto',
  title: 'Linha do Bairro',
  building: 'terminal_onibus',
  grade: 2,
  minSeconds: 5,
  maxSeconds: 90,
  setup(r, level) {
    const [n, closed, spare, single] = (
      [
        [6, 3, 4, 0],
        [8, 6, 2, 0],
        [9, 9, 0, 0],
        [9, 7, 2, 6],
        [10, 9, 0, 9],
      ] as const
    )[level - 1]!;
    const cells = COLETA.cols * COLETA.rows;
    const start = (COLETA.rows - 1) * COLETA.cols + roll(r, COLETA.cols);
    const free = Array.from({ length: cells }, (_, i) => i).filter((i) => i !== start);
    const stops = Array.from({ length: n }, () => free.splice(roll(r, free.length), 1)[0]!);
    const shut = coletaStreets(r, closed);
    const ways = coletaWays(r, shut, single);
    return {
      pub: { start, stops, shut, ways, most: coletaBest({ start, bags: stops, shut, ways }, true) + spare },
      secret: null,
    };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.most);
    if (!list.every((d) => isInt(d, 0, 3))) throw new BadPlay('direção inválida');
    const s = trajetoState(pub, list as number[]);
    if (!s) throw new BadPlay('rua fechada');
    const total = pub.stops.length;
    return {
      // Uma linha qualquer já pega metade dos pontos: a nota conta dali para cima. Sem voltar, perde 30.
      score: clampScore(((2 * s.served) / total - 1) * 100 - (s.closed ? 0 : 30)),
      playMs: list.length * 60,
      summary: { hits: s.served, total, closed: s.closed ? 1 : 0, spare: pub.most - list.length },
    };
  },
};
