import { BadPlay, clampScore, isInt, moveList, roll, type ArcadeGame } from './base.js';

/**
 * Campo Seguro (militar): abrir um caminho para civis num terreno minado. O número diz quantas minas
 * há em volta. A mina tocada é neutralizada pela equipe: ninguém se fere, mas conta como erro.
 */
export interface CampoPublic {
  w: number;
  h: number;
  /** Casas com mina. A primeira fileira, embaixo, começa aberta. */
  mines: number[];
}
export interface CampoState {
  open: boolean[];
  hits: number;
  /** Caminho aberto até o outro lado. */
  through: boolean;
  /** Fileiras já alcançadas pelo caminho, de baixo para cima. */
  reach: number;
  over: boolean;
}
export const CAMPO_LIVES = 3;
export function campoAround(p: { w: number; h: number }, c: number): number[] {
  const [x, y] = [c % p.w, Math.floor(c / p.w)];
  const out: number[] = [];
  for (let dy = -1; dy < 2; dy++)
    for (let dx = -1; dx < 2; dx++) {
      const [a, b] = [x + dx, y + dy];
      if ((dx || dy) && a >= 0 && b >= 0 && a < p.w && b < p.h) out.push(b * p.w + a);
    }
  return out;
}
export const campoCount = (p: CampoPublic, c: number) =>
  campoAround(p, c).filter((n) => p.mines.includes(n)).length;
/** Só se abre casa encostada numa aberta: a equipe avança a pé. */
export const campoCan = (p: CampoPublic, s: CampoState, c: number) =>
  !s.over && !s.open[c] && campoAround(p, c).some((n) => s.open[n]);

function spread(p: CampoPublic, open: boolean[], from: number) {
  const todo = [from];
  while (todo.length) {
    const c = todo.pop()!;
    if (p.mines.includes(c)) continue;
    if (campoCount(p, c)) continue;
    for (const n of campoAround(p, c))
      if (!open[n]) {
        open[n] = true;
        todo.push(n);
      }
  }
}
function walk(p: CampoPublic, s: CampoState) {
  // Civis andam para os lados e para a frente, nunca na diagonal.
  const seen = new Set<number>();
  const todo: number[] = [];
  for (let x = 0; x < p.w; x++) todo.push((p.h - 1) * p.w + x);
  let top = p.h;
  while (todo.length) {
    const c = todo.pop()!;
    if (seen.has(c) || !s.open[c]) continue;
    seen.add(c);
    const [x, y] = [c % p.w, Math.floor(c / p.w)];
    top = Math.min(top, y);
    if (x) todo.push(c - 1);
    if (x < p.w - 1) todo.push(c + 1);
    if (y) todo.push(c - p.w);
    if (y < p.h - 1) todo.push(c + p.w);
  }
  s.reach = p.h - top;
  s.through = top === 0;
  s.over = s.through || s.hits >= CAMPO_LIVES;
}
export function campoStart(p: CampoPublic): CampoState {
  const open = Array.from({ length: p.w * p.h }, (_, c) => c >= (p.h - 1) * p.w);
  for (let x = 0; x < p.w; x++) spread(p, open, (p.h - 1) * p.w + x);
  const s = { open, hits: 0, through: false, reach: 1, over: false };
  walk(p, s);
  return s;
}
export function campoOpen(p: CampoPublic, s: CampoState, c: number): CampoState {
  const n = { ...s, open: [...s.open] };
  n.open[c] = true;
  if (p.mines.includes(c)) n.hits++;
  else spread(p, n.open, c);
  walk(p, n);
  return n;
}

/** Casas que a lógica prova serem livres, só com o que está à vista. */
export function campoSafe(p: CampoPublic, s: CampoState): number[] {
  type Clue = { cells: number[]; n: number };
  let clues: Clue[] = [];
  s.open.forEach((o, c) => {
    if (!o || p.mines.includes(c)) return;
    const around = campoAround(p, c);
    const cells = around.filter((k) => !s.open[k]);
    if (cells.length)
      clues.push({
        cells,
        n: campoCount(p, c) - around.filter((k) => s.open[k] && p.mines.includes(k)).length,
      });
  });
  const safe = new Set<number>();
  for (let pass = 0; pass < 4; pass++) {
    const more: Clue[] = [];
    for (const a of clues) {
      if (!a.n) a.cells.forEach((c) => safe.add(c));
      for (const b of clues)
        if (a !== b && a.cells.length < b.cells.length && a.cells.every((c) => b.cells.includes(c)))
          more.push({ cells: b.cells.filter((c) => !a.cells.includes(c)), n: b.n - a.n });
    }
    const seen = new Set<string>();
    clues = [...clues, ...more].filter((k) => {
      const id = k.cells.join();
      return !seen.has(id) && seen.add(id);
    });
  }
  return [...safe].filter((c) => campoCan(p, s, c));
}

const SIZE: Record<number, [number, number, number]> = {
  1: [6, 7, 8],
  2: [6, 8, 11],
  3: [7, 9, 15],
  4: [7, 9, 17],
  5: [7, 10, 20],
};
/** Toques: as casas abertas, em ordem. */
export const campo: ArcadeGame<CampoPublic, null> = {
  id: 'campo',
  title: 'Campo Seguro',
  building: 'academia',
  career: 'militar',
  grade: 2,
  minSeconds: 6,
  maxSeconds: 120,
  setup(r, level) {
    const [w, h, n] = SIZE[level]!;
    for (;;) {
      const mines: number[] = [];
      while (mines.length < n) {
        const c = roll(r, w * (h - 1));
        if (!mines.includes(c)) mines.push(c);
      }
      const p = { w, h, mines };
      let s = campoStart(p);
      if (s.reach > h / 2) continue;
      // Só vale o terreno que se vence com lógica, sem chutar, e que pede várias decisões.
      let steps = 0;
      while (!s.over) {
        const safe = campoSafe(p, s);
        if (!safe.length) break;
        s = campoOpen(p, s, Math.min(...safe));
        steps++;
      }
      if (s.through && !s.hits && steps >= 5 + level) return { pub: p, secret: null };
    }
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.w * pub.h);
    let s = campoStart(pub);
    for (const c of list) {
      if (!isInt(c, 0, pub.w * pub.h - 1) || !campoCan(pub, s, c)) throw new BadPlay('casa inválida');
      s = campoOpen(pub, s, c);
    }
    const score = s.through ? 100 - s.hits * 25 : ((s.reach - 1) / pub.h) * 55;
    return {
      score: clampScore(score),
      playMs: list.length * 200,
      summary: { through: s.through ? 1 : 0, errors: s.hits, reach: s.reach, rows: pub.h },
    };
  },
};
