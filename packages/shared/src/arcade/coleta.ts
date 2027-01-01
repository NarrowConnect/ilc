import { BadPlay, clampScore, isInt, moveList, roll, type ArcadeGame, type Rand } from './base.js';

/**
 * Coleta Nacional (serviço da coleta): recolher os sacos de lixo do bairro antes que o combustível acabe.
 * O caminhão anda de esquina em esquina, e as ruas em obra não deixam passar. O combustível é o do melhor
 * caminho mais uma folga, então sempre dá para recolher tudo. Nos níveis de cima há ruas de mão única.
 */
export const COLETA = { cols: 5, rows: 8 };
const N = COLETA.cols * COLETA.rows;
/** Norte, leste, sul e oeste. */
export const COLETA_DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
export type ColetaWay = [number, 1 | 2, 0 | 1];
export type ColetaStreets = Pick<ColetaPublic, 'shut' | 'ways'>;
export interface ColetaPublic {
  /** Esquina em que o caminhão começa. */
  start: number;
  /** Esquinas com saco de lixo. */
  bags: number[];
  /** Ruas em obra: a esquina e a direção, sempre leste (1) ou sul (2). */
  shut: [number, 1 | 2][];
  /** Ruas de mão única: a esquina, a direção (leste ou sul) e o sentido, 1 para lá e 0 de volta. */
  ways?: ColetaWay[];
  /** Quadras que o combustível aguenta. */
  fuel: number;
}
/** Esquina ao lado, ou -1 quando o bairro acaba ali, a rua está em obra ou é contramão. */
export function coletaNext(p: ColetaStreets, at: number, dir: number): number {
  const [dx, dy] = COLETA_DIRS[dir]!;
  const x = (at % COLETA.cols) + dx;
  const y = Math.floor(at / COLETA.cols) + dy;
  if (x < 0 || y < 0 || x >= COLETA.cols || y >= COLETA.rows) return -1;
  const to = y * COLETA.cols + x;
  const [from, side] = dir === 0 ? [to, 2] : dir === 3 ? [to, 1] : [at, dir];
  if (p.shut.some(([c, d]) => c === from && d === side)) return -1;
  const go = from === at ? 1 : 0;
  return p.ways?.some(([c, d, w]) => c === from && d === side && w !== go) ? -1 : to;
}
/** Quadras de uma esquina até todas as outras. */
export function coletaFar(p: ColetaStreets, from: number): number[] {
  const far = Array<number>(N).fill(-1);
  far[from] = 0;
  const line = [from];
  for (const at of line)
    for (let d = 0; d < 4; d++) {
      const to = coletaNext(p, at, d);
      if (to >= 0 && far[to]! < 0) {
        far[to] = far[at]! + 1;
        line.push(to);
      }
    }
  return far;
}
/** Quadras de cada esquina até uma só: diferente da ida quando há mão única. */
export const coletaTo = (p: ColetaStreets, to: number) =>
  coletaFar({ shut: p.shut, ways: (p.ways ?? []).map(([c, d, w]): ColetaWay => [c, d, w ? 0 : 1]) }, to);
/** Quadras do menor caminho que passa por todos os sacos; com `back`, ele ainda volta ao começo. */
export function coletaBest(p: Omit<ColetaPublic, 'fuel'>, back = false): number {
  const n = p.bags.length;
  const between = p.bags.map((b) => {
    const far = coletaFar(p, b);
    return p.bags.map((c) => far[c]!);
  });
  const first = coletaFar(p, p.start);
  const home = back ? coletaTo(p, p.start) : [];
  const best = new Int16Array(n << n).fill(9999);
  for (let i = 0; i < n; i++) best[(1 << i) * n + i] = first[p.bags[i]!]!;
  for (let set = 1; set < 1 << n; set++)
    for (let i = 0; i < n; i++) {
      const c = best[set * n + i]!;
      if (c === 9999) continue;
      for (let j = 0; j < n; j++) {
        if (set & (1 << j)) continue;
        const k = (set | (1 << j)) * n + j;
        const v = c + between[i]![j]!;
        if (v < best[k]!) best[k] = v;
      }
    }
  return Math.min(...p.bags.map((b, i) => best[((1 << n) - 1) * n + i]! + (back ? home[b]! : 0)));
}

/** Sorteia as ruas em obra sem isolar nenhuma esquina. */
export function coletaStreets(r: Rand, closed: number): ColetaPublic['shut'] {
  const all: ColetaPublic['shut'] = [];
  for (let c = 0; c < N; c++) {
    if (c % COLETA.cols < COLETA.cols - 1) all.push([c, 1]);
    if (c < N - COLETA.cols) all.push([c, 2]);
  }
  const shut: ColetaPublic['shut'] = [];
  while (shut.length < closed) {
    const s = all.splice(roll(r, all.length), 1)[0]!;
    // Nenhuma esquina fica isolada.
    if (coletaFar({ shut: [...shut, s] }, 0).every((d) => d >= 0)) shut.push(s);
  }
  return shut;
}

/** Sorteia as ruas de mão única. De qualquer esquina ainda se chega a todas as outras. */
export function coletaWays(r: Rand, shut: ColetaPublic['shut'], n: number): ColetaWay[] {
  const all: [number, 1 | 2][] = [];
  for (let c = 0; c < N; c++)
    for (const d of [1, 2] as const) if (coletaNext({ shut }, c, d) >= 0) all.push([c, d]);
  const ways: ColetaWay[] = [];
  while (ways.length < n) {
    const [c, d] = all.splice(roll(r, all.length), 1)[0]!;
    const next: ColetaWay[] = [...ways, [c, d, roll(r, 2) as 0 | 1]];
    // Vai e volta: basta que a primeira esquina alcance todas e que todas a alcancem.
    const p = { shut, ways: next };
    if ([...coletaFar(p, 0), ...coletaTo(p, 0)].every((k) => k >= 0)) ways.push(next.at(-1)!);
  }
  return ways;
}

/** Toques: as direções, uma por quadra. */
export const coleta: ArcadeGame<ColetaPublic, null> = {
  id: 'coleta',
  title: 'Coleta Nacional',
  building: 'central_reciclagem',
  grade: 2,
  minSeconds: 6,
  maxSeconds: 90,
  setup(r, level) {
    const [bags, closed, spare, single] = (
      [
        [6, 2, 6, 0],
        [8, 4, 6, 0],
        [9, 6, 5, 0],
        [10, 6, 4, 4],
        [11, 8, 4, 6],
      ] as const
    )[level - 1]!;
    const start = (COLETA.rows - 1) * COLETA.cols + roll(r, COLETA.cols);
    const free = Array.from({ length: N }, (_, i) => i).filter((i) => i !== start);
    const sacks = Array.from({ length: bags }, () => free.splice(roll(r, free.length), 1)[0]!);
    const shut = coletaStreets(r, closed);
    const p = { start, bags: sacks, shut, ways: coletaWays(r, shut, single) };
    return { pub: { ...p, fuel: coletaBest(p) + spare }, secret: null };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.fuel);
    const left = new Set(pub.bags);
    let at = pub.start;
    for (const d of list) {
      if (!isInt(d, 0, 3)) throw new BadPlay('direção inválida');
      if (!left.size) throw new BadPlay('a coleta já tinha acabado');
      at = coletaNext(pub, at, d);
      if (at < 0) throw new BadPlay('rua fechada');
      left.delete(at);
    }
    const total = pub.bags.length;
    const hits = total - left.size;
    return {
      // Rodar sem rumo já passa por um terço dos sacos: a nota conta dali para cima.
      score: clampScore(((1.5 * hits) / total - 0.5) * 100),
      playMs: list.length * 200,
      summary: { hits, total, spare: pub.fuel - list.length },
    };
  },
};
