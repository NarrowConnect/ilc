import { BadPlay, clampScore, isInt, moveList, roll, type ArcadeGame, type Rand } from './base.js';

/**
 * Rede da Cidade (engenheiro): girar canos até a água do reservatório chegar às três casas sem
 * vazar. Cada peça é um número com as saídas: norte 1, leste 2, sul 4, oeste 8.
 */
export const REDE_SIDES = [
  [1, 0, -1, 4],
  [2, 1, 0, 8],
  [4, 0, 1, 1],
  [8, -1, 0, 2],
] as const;
/** Um quarto de volta no sentido do relógio. */
export const redeTurn = (m: number) => ((m << 1) & 15) | (m >> 3);
export interface RedePublic {
  w: number;
  h: number;
  pipes: number[];
  /** Coluna do reservatório, embaixo. */
  source: number;
  /** Colunas das casas, em cima. */
  homes: number[];
}
export interface RedeSecret {
  solved: number[];
}
export interface RedeFlow {
  wet: boolean[];
  /** Casas com água. */
  homes: boolean[];
  leaks: number;
}
export function redeFlow(p: RedePublic, pipes: number[]): RedeFlow {
  const wet = pipes.map(() => false);
  const start = (p.h - 1) * p.w + p.source;
  const homes = p.homes.map(() => false);
  let leaks = 0;
  // Reservatório sem cano virado para ele: a água nem entra na rede.
  if (!(pipes[start]! & 4)) return { wet, homes, leaks: 1 };
  const todo = [start];
  wet[start] = true;
  while (todo.length) {
    const c = todo.pop()!;
    const [x, y] = [c % p.w, Math.floor(c / p.w)];
    for (const [bit, dx, dy, back] of REDE_SIDES) {
      if (!(pipes[c]! & bit)) continue;
      const [nx, ny] = [x + dx, y + dy];
      if (c === start && bit === 4) continue;
      const home = ny < 0 ? p.homes.indexOf(nx) : -1;
      if (home >= 0) {
        homes[home] = true;
        continue;
      }
      const n = ny * p.w + nx;
      if (nx < 0 || ny < 0 || nx >= p.w || ny >= p.h || !(pipes[n]! & back)) {
        leaks++;
        continue;
      }
      if (!wet[n]) {
        wet[n] = true;
        todo.push(n);
      }
    }
  }
  return { wet, homes, leaks };
}
export const redeDone = (f: RedeFlow) => !f.leaks && f.homes.every(Boolean);

/** Menor caminho do reservatório a cada casa, com ruas de custo sorteado; a união dá a rede. */
function plan(r: Rand, w: number, h: number, source: number, homes: number[], twist: number): number[] {
  const cost = Array.from({ length: w * h }, () => 1 + r() * twist);
  const dist = cost.map(() => Infinity);
  const from = cost.map(() => -1);
  const start = (h - 1) * w + source;
  dist[start] = 0;
  const open = new Set([start]);
  while (open.size) {
    let c = -1;
    for (const o of open) if (c < 0 || dist[o]! < dist[c]!) c = o;
    open.delete(c);
    for (const [, dx, dy] of REDE_SIDES) {
      const [x, y] = [(c % w) + dx, Math.floor(c / w) + dy];
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const n = y * w + x;
      if (dist[c]! + cost[n]! >= dist[n]!) continue;
      dist[n] = dist[c]! + cost[n]!;
      from[n] = c;
      open.add(n);
    }
  }
  const pipes = cost.map(() => 0);
  pipes[start]! |= 4;
  for (const home of homes) {
    let c = home;
    pipes[c]! |= 1;
    while (c !== start) {
      const b = from[c]!;
      const [bit, , , back] = REDE_SIDES.find(([, dx, dy]) => b === c + dx + dy * w)!;
      pipes[c]! |= bit;
      pipes[b]! |= back;
      c = b;
    }
  }
  return pipes;
}

const SIZE: Record<number, [number, number, number]> = {
  1: [5, 5, 1],
  2: [5, 6, 4],
  3: [6, 7, 7],
  4: [6, 8, 9],
  5: [7, 9, 11],
};
export const REDE_TAPS = 400;
/** Toques: a casa do tabuleiro girada, em ordem. */
export const rede: ArcadeGame<RedePublic, RedeSecret> = {
  id: 'rede',
  title: 'Rede da Cidade',
  building: 'universidade',
  career: 'engenheiro',
  grade: 2,
  minSeconds: 6,
  maxSeconds: 90,
  setup(r, level) {
    const [w, h, twist] = SIZE[level]!;
    const source = 1 + roll(r, w - 2);
    const homes = [0, Math.floor(w / 2), w - 1];
    const solved = plan(r, w, h, source, homes, twist).map((m) => m || (r() < 0.6 ? 3 : 5));
    for (;;) {
      const pipes = solved.map((m) => {
        for (let k = roll(r, 4); k > 0; k--) m = redeTurn(m);
        return m;
      });
      const pub = { w, h, pipes, source, homes };
      if (!redeFlow(pub, pipes).homes.some(Boolean)) return { pub, secret: { solved } };
    }
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, REDE_TAPS);
    const pipes = [...pub.pipes];
    for (const c of list) {
      if (!isInt(c, 0, pipes.length - 1)) throw new BadPlay('peça inválida');
      pipes[c] = redeTurn(pipes[c]!);
    }
    const f = redeFlow(pub, pipes);
    const homes = f.homes.filter(Boolean).length;
    // Água nas casas vale 75; os outros 25 pedem a rede sem vazamento.
    const score = homes * 25 + (homes ? (homes / 3) * 25 * Math.max(0, 1 - f.leaks / 4) : 0);
    return {
      score: clampScore(score),
      playMs: list.length * 70,
      summary: { homes, leaks: f.leaks, turns: list.length },
    };
  },
};
