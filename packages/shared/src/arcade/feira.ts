import {
  BadPlay,
  clampScore,
  moveList,
  newSeed,
  roll,
  seeded,
  tuple,
  type ArcadeGame,
  type Rand,
} from './base.js';

/** Feira Nacional: trocar vizinhos, juntar três iguais e cumprir os pedidos. */
export const FEIRA = { size: 7, moves: 25 };
export const FEIRA_GOODS = ['trigo', 'farinha', 'pao', 'tabua', 'minerio', 'aco'] as const;

/** Produto (0 a 5) + 10 se for carrinho (limpa a linha) ou + 20 se for promoção (recolhe todos os iguais). */
export type FeiraCell = number;
const good = (c: FeiraCell) => c % 10;
export interface FeiraPublic {
  seed: number;
  kinds: number;
  grid: FeiraCell[];
  orders: { good: number; amount: number }[];
}
export interface FeiraState {
  grid: FeiraCell[];
  got: number[];
  used: number;
  /** Ponto do sorteio (`seeded`). */
  rng: number;
  /** Jogadas que sobraram ao cumprir tudo. */
  left: number;
  done: boolean;
}

const N = FEIRA.size;
const at = (r: number, c: number) => r * N + c;

/** Grupos de três ou mais iguais em linha ou coluna. */
export function feiraRuns(g: FeiraCell[]): number[][] {
  const runs: number[][] = [];
  for (const col of [false, true])
    for (let a = 0; a < N; a++) {
      let run: number[] = [];
      for (let b = 0; b <= N; b++) {
        const i = b < N ? (col ? at(b, a) : at(a, b)) : -1;
        if (i >= 0 && run.length && good(g[i]!) === good(g[run[0]!]!)) run.push(i);
        else {
          if (run.length >= 3) runs.push(run);
          run = i >= 0 ? [i] : [];
        }
      }
    }
  return runs;
}
const swapped = (g: FeiraCell[], a: number, b: number) => {
  const n = [...g];
  [n[a], n[b]] = [n[b]!, n[a]!];
  return n;
};
/** Todas as trocas que formam um grupo: [casa, direção], direção 0 = direita, 1 = baixo. */
export function feiraMoves(g: FeiraCell[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < N * N; i++)
    for (const d of [0, 1]) {
      if (d === 0 ? i % N === N - 1 : i >= N * (N - 1)) continue;
      const j = i + (d ? N : 1);
      if (good(g[i]!) !== good(g[j]!) && feiraRuns(swapped(g, i, j)).length) out.push([i, d]);
    }
  return out;
}
/** Tabuleiro sem grupo pronto e com pelo menos uma jogada. */
function fresh(r: Rand, kinds: number): FeiraCell[] {
  for (;;) {
    const g = Array.from({ length: N * N }, () => roll(r, kinds));
    for (let i = 0; i < g.length; i++)
      while (
        (i % N >= 2 && g[i] === g[i - 1] && g[i] === g[i - 2]) ||
        (i >= 2 * N && g[i] === g[i - N] && g[i] === g[i - 2 * N])
      )
        g[i] = (g[i]! + 1) % kinds;
    if (!feiraRuns(g).length && feiraMoves(g).length) return g;
  }
}

export const feiraStart = (p: FeiraPublic): FeiraState => ({
  grid: [...p.grid],
  got: p.orders.map(() => 0),
  used: 0,
  rng: p.seed,
  left: 0,
  done: false,
});

/** Um passo da queda, para a animação: o que saiu, os especiais que ficaram no lugar e o tabuleiro depois. */
export interface FeiraStep {
  cleared: number[];
  made: [cell: number, piece: FeiraCell][];
  grid: FeiraCell[];
  got: number[];
}

/** Faz a troca e resolve as quedas até o tabuleiro parar. `onStep` recebe cada passo, para a animação. */
export function feiraSwap(
  p: FeiraPublic,
  s: FeiraState,
  cell: number,
  dir: number,
  onStep?: (e: FeiraStep) => void,
): FeiraState {
  if (s.done) throw new BadPlay('a feira já fechou');
  if (dir === 0 ? cell % N === N - 1 : cell >= N * (N - 1)) throw new BadPlay('fora do tabuleiro');
  const other = cell + (dir ? N : 1);
  if (good(s.grid[cell]!) === good(s.grid[other]!)) throw new BadPlay('troca de iguais');
  let grid = swapped(s.grid, cell, other);
  let runs = feiraRuns(grid);
  if (!runs.length) throw new BadPlay('a troca não junta três');
  const got = [...s.got];
  const rand = seeded(s.rng);
  let first = true;
  while (runs.length) {
    const gone = new Set<number>();
    const made = new Map<number, FeiraCell>();
    for (const run of runs) {
      run.forEach((i) => gone.add(i));
      if (run.length >= 4) {
        // O especial nasce na casa tocada; nas quedas em cadeia, no meio do grupo.
        const spot =
          (first && run.find((i) => i === cell || i === other)) || run[Math.floor(run.length / 2)]!;
        made.set(spot, good(grid[spot]!) + (run.length >= 5 ? 20 : 10));
      }
    }
    // Especial recolhido dispara, e pode disparar outros.
    const queue = [...gone];
    const add = (i: number) => {
      if (!gone.has(i)) {
        gone.add(i);
        queue.push(i);
      }
    };
    while (queue.length) {
      const i = queue.pop()!;
      const v = grid[i]!;
      if (v >= 20) grid.forEach((x, j) => good(x) === good(v) && add(j));
      else if (v >= 10) for (let c = 0; c < N; c++) add(at(Math.floor(i / N), c));
    }
    for (const i of gone) {
      const k = p.orders.findIndex((o) => o.good === good(grid[i]!));
      if (k >= 0) got[k]!++;
    }
    const next = [...grid];
    for (let c = 0; c < N; c++) {
      const stay: FeiraCell[] = [];
      for (let r = N - 1; r >= 0; r--) {
        const i = at(r, c);
        if (made.has(i)) stay.push(made.get(i)!);
        else if (!gone.has(i)) stay.push(grid[i]!);
      }
      for (let r = N - 1; r >= 0; r--) next[at(r, c)] = stay[N - 1 - r] ?? roll(rand, p.kinds);
    }
    onStep?.({ cleared: [...gone], made: [...made], grid: next, got: [...got] });
    grid = next;
    runs = feiraRuns(grid);
    first = false;
  }
  if (!feiraMoves(grid).length) grid = fresh(rand, p.kinds);
  const used = s.used + 1;
  const all = p.orders.every((o, i) => got[i]! >= o.amount);
  return {
    ...s,
    grid,
    got,
    used,
    rng: rand.state(),
    left: all ? FEIRA.moves - used : 0,
    done: all || used >= FEIRA.moves,
  };
}

/** Toques: [casa, direção] de cada troca. */
export const feira: ArcadeGame<FeiraPublic, null> = {
  id: 'feira',
  title: 'Feira Nacional',
  building: 'mercado',
  grade: 3,
  minSeconds: 12,
  maxSeconds: 240,
  setup(r, level) {
    const kinds = level === 1 ? 5 : 6;
    const goods = Array.from({ length: kinds }, (_, i) => i);
    for (let i = goods.length - 1; i > 0; i--) {
      const j = roll(r, i + 1);
      [goods[i], goods[j]] = [goods[j]!, goods[i]!];
    }
    const amount = [0, 38, 28, 30][level]!;
    return {
      pub: {
        seed: newSeed(r),
        kinds,
        grid: fresh(r, kinds),
        orders: goods.slice(0, 3).map((g) => ({ good: g, amount })),
      },
      secret: null,
    };
  },
  replay(pub, _secret, moves) {
    let s = feiraStart(pub);
    for (const m of moveList(moves, FEIRA.moves)) {
      const [cell, dir] = tuple(m, [
        [0, N * N - 1],
        [0, 1],
      ]);
      s = feiraSwap(pub, s, cell!, dir!);
    }
    const part =
      pub.orders.reduce((a, o, i) => a + Math.min(1, s.got[i]! / o.amount) ** 2, 0) / pub.orders.length;
    return {
      score: clampScore(part * 90 + Math.min(10, s.left * 2)),
      playMs: s.used * 350,
      summary: { orders: pub.orders.filter((o, i) => s.got[i]! >= o.amount).length, moves: s.used },
    };
  },
};
