/**
 * Arquivo Nacional, o mapa do jogo dos espiões (doc 39, seção 1). Uma casa da grade vale 1. O celular e o
 * servidor usam as mesmas contas de parede, passo e visão: o celular prevê, o servidor decide.
 */
export const SPY_MAP_W = 40;
export const SPY_MAP_H = 25;
/** Meia largura do boneco para esbarrar. */
export const SPY_BODY = 0.32;
/** Casas por segundo. */
export const SPY_SPEED = 3.6;
/** Até onde se enxerga. */
export const SPY_SIGHT = 6.5;
/** Até onde o guarda enxerga com as luzes apagadas. */
export const SPY_SIGHT_DARK = 2.6;
/** O servidor calcula e avisa neste ritmo. */
export const SPY_TICK_MS = 100;
/** O celular repete a direção enquanto anda; sem notícia por este tempo, o boneco para. */
export const SPY_HOLD_MS = 1200;

export interface MapRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface SpyRoom extends MapRect {
  id: string;
  name: string;
  floor: string;
}

export const SPY_ROOMS: readonly SpyRoom[] = [
  { id: 'leitura', name: 'Sala de leitura', x: 1, y: 1, w: 10, h: 6, floor: '#5b7a6a' },
  { id: 'radio', name: 'Rádio', x: 15, y: 1, w: 10, h: 4, floor: '#4e6f8c' },
  { id: 'cofre', name: 'Cofre', x: 29, y: 1, w: 10, h: 6, floor: '#8a7650' },
  { id: 'acervo', name: 'Acervo', x: 1, y: 8, w: 10, h: 8, floor: '#7a5f4b' },
  { id: 'salao', name: 'Salão', x: 15, y: 9, w: 10, h: 7, floor: '#8b8f9c' },
  { id: 'vigilancia', name: 'Vigilância', x: 29, y: 8, w: 10, h: 8, floor: '#54637c' },
  { id: 'carimbos', name: 'Carimbos', x: 1, y: 17, w: 10, h: 7, floor: '#7d5560' },
  { id: 'fichario', name: 'Fichário', x: 15, y: 20, w: 10, h: 4, floor: '#6c6a86' },
  { id: 'deposito', name: 'Depósito', x: 29, y: 17, w: 10, h: 7, floor: '#66705a' },
];
export const SPY_HALLS: readonly MapRect[] = [
  { x: 12, y: 1, w: 2, h: 23 },
  { x: 26, y: 1, w: 2, h: 23 },
  { x: 14, y: 6, w: 12, h: 2 },
  { x: 14, y: 17, w: 12, h: 2 },
];
export const SPY_DOORS: readonly MapRect[] = [
  { x: 11, y: 3, w: 1, h: 2 },
  { x: 11, y: 11, w: 1, h: 2 },
  { x: 11, y: 20, w: 1, h: 2 },
  { x: 28, y: 3, w: 1, h: 2 },
  { x: 28, y: 11, w: 1, h: 2 },
  { x: 28, y: 20, w: 1, h: 2 },
  { x: 19, y: 5, w: 2, h: 1 },
  { x: 19, y: 19, w: 2, h: 1 },
  { x: 19, y: 8, w: 2, h: 1 },
  { x: 19, y: 16, w: 2, h: 1 },
  { x: 14, y: 11, w: 1, h: 2 },
  { x: 25, y: 11, w: 1, h: 2 },
  // Passagens entre salas vizinhas: o caminho curto que não se vê do corredor.
  { x: 4, y: 7, w: 2, h: 1 },
  { x: 34, y: 16, w: 2, h: 1 },
];
export type SpyPropKind = 'estante' | 'mesa' | 'cofre' | 'radio' | 'telas' | 'caixas' | 'sino' | 'arquivo';
/** Móveis. Os altos também tapam a visão. */
export const SPY_PROPS: readonly (MapRect & { kind: SpyPropKind })[] = [
  { kind: 'mesa', x: 3, y: 3, w: 2, h: 1 },
  { kind: 'mesa', x: 7, y: 3, w: 2, h: 1 },
  { kind: 'estante', x: 1, y: 1, w: 9, h: 1 },
  { kind: 'radio', x: 16, y: 1, w: 3, h: 1 },
  { kind: 'mesa', x: 21, y: 1, w: 3, h: 1 },
  { kind: 'cofre', x: 33, y: 1, w: 2, h: 2 },
  { kind: 'caixas', x: 37, y: 5, w: 2, h: 2 },
  { kind: 'estante', x: 3, y: 9, w: 1, h: 5 },
  { kind: 'estante', x: 5, y: 10, w: 1, h: 6 },
  { kind: 'estante', x: 7, y: 9, w: 1, h: 5 },
  { kind: 'sino', x: 19, y: 12, w: 2, h: 1 },
  { kind: 'telas', x: 32, y: 8, w: 4, h: 1 },
  { kind: 'mesa', x: 32, y: 12, w: 3, h: 1 },
  { kind: 'mesa', x: 3, y: 19, w: 5, h: 1 },
  { kind: 'arquivo', x: 1, y: 23, w: 5, h: 1 },
  { kind: 'arquivo', x: 15, y: 23, w: 4, h: 1 },
  { kind: 'arquivo', x: 21, y: 23, w: 4, h: 1 },
  { kind: 'caixas', x: 30, y: 18, w: 2, h: 2 },
  { kind: 'caixas', x: 35, y: 21, w: 3, h: 2 },
  { kind: 'estante', x: 33, y: 18, w: 1, h: 4 },
];
const TALL: readonly SpyPropKind[] = ['estante', 'cofre'];

/** 0 livre, 1 parede, 2 móvel baixo, 3 móvel alto. */
export const SPY_GRID: Uint8Array = (() => {
  const g = new Uint8Array(SPY_MAP_W * SPY_MAP_H).fill(1);
  const put = (r: MapRect, v: number) => {
    for (let y = r.y; y < r.y + r.h; y++) g.fill(v, y * SPY_MAP_W + r.x, y * SPY_MAP_W + r.x + r.w);
  };
  for (const r of [...SPY_ROOMS, ...SPY_HALLS, ...SPY_DOORS]) put(r, 0);
  for (const p of SPY_PROPS) put(p, TALL.includes(p.kind) ? 3 : 2);
  return g;
})();
const cell = (cx: number, cy: number) =>
  cx < 0 || cy < 0 || cx >= SPY_MAP_W || cy >= SPY_MAP_H ? 1 : SPY_GRID[cy * SPY_MAP_W + cx]!;
export const spySolid = (cx: number, cy: number) => cell(cx, cy) !== 0;
/** Paredes e móveis altos tapam a visão. */
export const spyOpaque = (cx: number, cy: number) => (cell(cx, cy) & 1) === 1;

const inside = (r: MapRect, x: number, y: number) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
export const spyRoomAt = (x: number, y: number) => SPY_ROOMS.find((r) => inside(r, x, y));
export const spyPlaceAt = (x: number, y: number) => spyRoomAt(x, y)?.name ?? 'Corredor';

/** Casas fechadas por uma sabotagem: valem como parede enquanto durar. */
export type SpyClosed = ReadonlySet<number>;
const OPEN: SpyClosed = new Set();
const cellId = (cx: number, cy: number) => cy * SPY_MAP_W + cx;
/** Portas (posição em `SPY_DOORS`) que dão para uma sala. */
export const spyDoorsOf = (roomId: string): number[] => {
  const r = SPY_ROOMS.find((x) => x.id === roomId);
  if (!r) return [];
  return SPY_DOORS.flatMap((d, i) =>
    d.x <= r.x + r.w && d.x + d.w >= r.x && d.y <= r.y + r.h && d.y + d.h >= r.y ? [i] : [],
  );
};
export const spyClosedCells = (doors: readonly number[]): SpyClosed => {
  const out = new Set<number>();
  for (const i of doors) {
    const d = SPY_DOORS[i];
    if (d) for (let y = d.y; y < d.y + d.h; y++) for (let x = d.x; x < d.x + d.w; x++) out.add(cellId(x, y));
  }
  return out;
};
/** Alguém está no vão: esta porta não pode fechar. */
export const spyInDoor = (door: number, p: SpyPoint) => {
  const d = SPY_DOORS[door]!;
  return (
    p.x > d.x - SPY_BODY && p.x < d.x + d.w + SPY_BODY && p.y > d.y - SPY_BODY && p.y < d.y + d.h + SPY_BODY
  );
};

export interface SpyPoint {
  x: number;
  y: number;
}
const blocked = (x: number, y: number, closed: SpyClosed) => {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  return spySolid(cx, cy) || closed.has(cellId(cx, cy));
};
const free = (x: number, y: number, closed: SpyClosed) =>
  !blocked(x - SPY_BODY, y - SPY_BODY, closed) &&
  !blocked(x + SPY_BODY, y - SPY_BODY, closed) &&
  !blocked(x - SPY_BODY, y + SPY_BODY, closed) &&
  !blocked(x + SPY_BODY, y + SPY_BODY, closed);

/** Desloca sem atravessar nada, deslizando pelas paredes. Em passos curtos, para o resultado não depender do ritmo. */
export function spyMove(p: SpyPoint, mx: number, my: number, closed = OPEN): SpyPoint {
  const n = Math.max(1, Math.ceil(Math.hypot(mx, my) / 0.05));
  let { x, y } = p;
  for (let i = 0; i < n; i++) {
    if (free(x + mx / n, y, closed)) x += mx / n;
    if (free(x, y + my / n, closed)) y += my / n;
  }
  return { x, y };
}
/** Um passo na direção pedida. Direção maior que 1 não anda mais depressa. */
export function spyStep(p: SpyPoint, dx: number, dy: number, seconds: number, closed = OPEN): SpyPoint {
  const len = Math.hypot(dx, dy);
  if (!len) return p;
  const k = (SPY_SPEED * seconds) / Math.max(1, len);
  return spyMove(p, dx * k, dy * k, closed);
}

/** Distância livre a partir de um ponto, numa direção de tamanho 1. */
export function spyRay(x: number, y: number, dx: number, dy: number, max: number, closed = OPEN): number {
  let cx = Math.floor(x);
  let cy = Math.floor(y);
  const sx = dx > 0 ? 1 : -1;
  const sy = dy > 0 ? 1 : -1;
  const ix = dx ? Math.abs(1 / dx) : Infinity;
  const iy = dy ? Math.abs(1 / dy) : Infinity;
  let tx = dx ? (dx > 0 ? cx + 1 - x : x - cx) * ix : Infinity;
  let ty = dy ? (dy > 0 ? cy + 1 - y : y - cy) * iy : Infinity;
  for (;;) {
    const t = Math.min(tx, ty);
    if (t >= max) return max;
    if (tx < ty) {
      cx += sx;
      tx += ix;
    } else {
      cy += sy;
      ty += iy;
    }
    if (spyOpaque(cx, cy) || closed.has(cellId(cx, cy))) return t;
  }
}
/** Enxerga se o centro ou um dos ombros estiver à vista. */
export function spySees(a: SpyPoint, b: SpyPoint, range = SPY_SIGHT, closed = OPEN): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d > range) return false;
  if (d < 0.01) return true;
  for (const s of [0, SPY_BODY, -SPY_BODY]) {
    const ex = dx - (dy / d) * s;
    const ey = dy + (dx / d) * s;
    const e = Math.hypot(ex, ey);
    if (spyRay(a.x, a.y, ex / e, ey / e, e, closed) >= e) return true;
  }
  return false;
}

/** Ponto de partida de cada lugar, em volta do sino do Salão. */
export function spySpawn(seat: number): SpyPoint {
  const a = ((seat - 1) / 10) * Math.PI * 2 + 0.3;
  return { x: 20 + Math.cos(a) * 3.2, y: 12.5 + Math.sin(a) * 2.3 };
}

/** Caminho mais curto, casa a casa, sem a casa de partida. Vazio quando não há. */
export function spyPath(from: SpyPoint, to: SpyPoint, closed = OPEN): SpyPoint[] {
  const at = (p: SpyPoint) => Math.floor(p.y) * SPY_MAP_W + Math.floor(p.x);
  const start = at(from);
  const goal = at(to);
  if (SPY_GRID[goal] !== 0 || closed.has(goal)) return [];
  const prev = new Int32Array(SPY_GRID.length).fill(-1);
  prev[start] = start;
  const queue = [start];
  for (let i = 0; i < queue.length && prev[goal] === -1; i++) {
    const c = queue[i]!;
    // A borda do mapa é toda parede: os vizinhos nunca saem da grade.
    for (const n of [c + 1, c - 1, c + SPY_MAP_W, c - SPY_MAP_W])
      if (SPY_GRID[n] === 0 && prev[n] === -1 && !closed.has(n)) {
        prev[n] = c;
        queue.push(n);
      }
  }
  if (prev[goal] === -1) return [];
  const out: SpyPoint[] = [];
  for (let c = goal; c !== start; c = prev[c]!)
    out.push({ x: (c % SPY_MAP_W) + 0.5, y: Math.floor(c / SPY_MAP_W) + 0.5 });
  return out.reverse();
}
