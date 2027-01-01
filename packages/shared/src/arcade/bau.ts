import { BadPlay, clampScore, moveList, roll, tuple, type ArcadeGame, type Rand } from './base.js';

/** Carga Encaixada (industrial): encher o baú do caminhão, com as caixas frágeis por cima. */
export interface BauBox {
  w: number;
  h: number;
  color: number;
  fragile: boolean;
}
export interface BauPublic {
  w: number;
  h: number;
  boxes: BauBox[];
}
export interface BauPlaced {
  box: number;
  x: number;
  y: number;
  w: number;
  h: number;
  broken: boolean;
}
export interface BauState {
  /** Caixas na calçada, na ordem: a pessoa escolhe entre as BAU_VIEW primeiras. */
  left: number[];
  placed: BauPlaced[];
  /** Altura de cada coluna. */
  top: number[];
}
export const BAU_VIEW = 3;
export const bauStart = (p: BauPublic): BauState => ({
  left: p.boxes.map((_, i) => i),
  placed: [],
  top: Array.from({ length: p.w }, () => 0),
});
/** Onde a caixa para se for solta na coluna `x`; null = não cabe. */
export function bauLand(p: BauPublic, s: BauState, slot: number, turn: number, x: number): BauPlaced | null {
  const i = s.left[slot];
  if (i === undefined || slot >= BAU_VIEW) return null;
  const b = p.boxes[i]!;
  const [w, h] = turn ? [b.h, b.w] : [b.w, b.h];
  if (x < 0 || x + w > p.w) return null;
  const y = Math.max(...s.top.slice(x, x + w));
  return y + h > p.h ? null : { box: i, x, y, w, h, broken: false };
}
/** Caixas frágeis que ficariam embaixo desta: a tela avisa antes de soltar. */
export const bauCrush = (p: BauPublic, s: BauState, at: BauPlaced): number[] =>
  s.placed
    .filter(
      (o) =>
        !o.broken && p.boxes[o.box]!.fragile && o.y + o.h === at.y && o.x < at.x + at.w && at.x < o.x + o.w,
    )
    .map((o) => o.box);
export function bauDrop(p: BauPublic, s: BauState, slot: number, turn: number, x: number): BauState | null {
  const at = bauLand(p, s, slot, turn, x);
  if (!at) return null;
  // Peso encostado em cima de caixa frágil a amassa.
  const crush = bauCrush(p, s, at);
  return {
    left: s.left.filter((_, k) => k !== slot),
    placed: [...s.placed.map((o) => ({ ...o, broken: o.broken || crush.includes(o.box) })), at],
    top: s.top.map((t, c) => (c >= at.x && c < at.x + at.w ? at.y + at.h : t)),
  };
}
export function bauStuck(p: BauPublic, s: BauState): boolean {
  for (let slot = 0; slot < BAU_VIEW; slot++)
    for (const turn of [0, 1]) for (let x = 0; x < p.w; x++) if (bauLand(p, s, slot, turn, x)) return false;
  return true;
}
export const bauFill = (p: BauPublic, s: BauState) =>
  s.placed.reduce((a, o) => a + (o.broken ? 0 : o.w * o.h), 0) / (p.w * p.h);
/** Encher 60% qualquer um consegue e não vale nada; cheio vale 100. */
export const bauScore = (fill: number) => clampScore((fill - 0.6) * 250);

/** Corta o baú cheio em caixas: sempre existe um jeito de encaixar todas. */
function cut(r: Rand, x: number, y: number, w: number, h: number, out: number[][]) {
  const big = w * h > 6 || w > 3 || h > 3;
  if (!big && (w * h <= 2 || r() < 0.55)) return void out.push([x, y, w, h]);
  if (w > h || (w === h && r() < 0.5)) {
    const k = 1 + roll(r, w - 1);
    cut(r, x, y, k, h, out);
    cut(r, x + k, y, w - k, h, out);
  } else {
    const k = 1 + roll(r, h - 1);
    cut(r, x, y, w, k, out);
    cut(r, x, y + k, w, h - k, out);
  }
}
const SIZE: Record<number, [number, number, number]> = {
  1: [5, 5, 0],
  2: [5, 6, 1],
  3: [6, 6, 2],
  4: [6, 7, 3],
  5: [7, 7, 3],
};

/** Toques: [qual das três caixas, girada?, coluna]. */
export const bau: ArcadeGame<BauPublic, null> = {
  id: 'bau',
  title: 'Carga Encaixada',
  building: 'fabrica',
  career: 'industrial',
  grade: 2,
  minSeconds: 8,
  maxSeconds: 90,
  setup(r, level) {
    const [w, h, fragile] = SIZE[level]!;
    let parts: number[][];
    do {
      parts = [];
      cut(r, 0, 0, w, h, parts);
    } while (
      parts.length < 7 + level ||
      parts.length > 9 + level * 2 ||
      parts.filter(([, y, , ph]) => y! + ph! === h).length < fragile
    );
    // De baixo para cima: soltando nesta ordem, tudo cabe.
    parts.sort((a, b) => a[1]! - b[1]!);
    const roof = parts.filter(([, y, , ph]) => y! + ph! === h).slice(-fragile || parts.length);
    const boxes = parts.map((p, i) => {
      const flip = r() < 0.5;
      return {
        w: flip ? p[3]! : p[2]!,
        h: flip ? p[2]! : p[3]!,
        color: i % 5,
        fragile: fragile > 0 && roof.includes(p),
      };
    });
    return { pub: { w, h, boxes }, secret: null };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.boxes.length);
    let s = bauStart(pub);
    for (const m of list) {
      const [slot, turn, x] = tuple(m, [
        [0, BAU_VIEW - 1],
        [0, 1],
        [0, pub.w - 1],
      ]) as [number, number, number];
      const n = bauDrop(pub, s, slot, turn, x);
      if (!n) throw new BadPlay('caixa não cabe');
      s = n;
    }
    const fill = bauFill(pub, s);
    return {
      score: bauScore(fill),
      playMs: list.length * 350,
      summary: {
        fill: Math.round(fill * 100),
        boxes: s.placed.length,
        broken: s.placed.filter((o) => o.broken).length,
      },
    };
  },
};
