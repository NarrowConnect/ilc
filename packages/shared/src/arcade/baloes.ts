import {
  BadPlay,
  clampScore,
  isInt,
  moveList,
  newSeed,
  roll,
  seeded,
  type ArcadeGame,
  type Rand,
} from './base.js';

/** Balões da Praça: mirar, juntar três iguais e derrubar os soltos. */
export const BALOES = {
  cols: 8,
  d: 100,
  rowH: 87,
  shots: 30,
  misses: 6,
  lastRow: 12,
  shooterX: 400,
  shooterY: 1180,
  aim: 300,
};

export interface BaloesPublic {
  seed: number;
  colors: number;
  /** Linhas de cima para baixo; -1 é vazio. */
  rows: number[][];
  /** Quantos estourar para a nota cheia; limpar o mural também dá a nota cheia. */
  goal: number;
}
export interface BaloesState {
  rows: number[][];
  /** Qual linha começa deslocada meia casa: muda quando o teto desce. */
  shift: 0 | 1;
  queue: number[];
  /** Ponto do sorteio (`seeded`). */
  rng: number;
  used: number;
  misses: number;
  popped: number;
  done: boolean;
  cleared: boolean;
}
const cols = (s: { shift: number }, r: number) => BALOES.cols - ((r + s.shift) % 2);
export const baloesX = (s: { shift: number }, r: number, c: number) =>
  BALOES.d / 2 + c * BALOES.d + ((r + s.shift) % 2) * (BALOES.d / 2);
export const baloesY = (r: number) => BALOES.d / 2 + r * BALOES.rowH;

function around(s: { shift: number }, r: number, c: number): [number, number][] {
  const k = (r + s.shift) % 2;
  return (
    [
      [r, c - 1],
      [r, c + 1],
      [r - 1, c - 1 + k],
      [r - 1, c + k],
      [r + 1, c - 1 + k],
      [r + 1, c + k],
    ] as [number, number][]
  ).filter(([a, b]) => a >= 0 && b >= 0 && b < cols(s, a));
}
const cellAt = (s: BaloesState, r: number, c: number) => s.rows[r]?.[c] ?? -1;
const draw = (s: BaloesState, colors: number, rand: Rand): number => {
  // Só sai cor que ainda está no mural.
  const alive = [...new Set(s.rows.flat().filter((x) => x >= 0))].sort((a, b) => a - b);
  return alive.length ? alive[roll(rand, alive.length)]! : roll(rand, colors);
};
export function baloesStart(p: BaloesPublic): BaloesState {
  const s: BaloesState = {
    rows: p.rows.map((r) => [...r]),
    shift: 0,
    queue: [],
    rng: p.seed,
    used: 0,
    misses: 0,
    popped: 0,
    done: false,
    cleared: false,
  };
  const rand = seeded(p.seed);
  s.queue = [draw(s, p.colors, rand), draw(s, p.colors, rand), draw(s, p.colors, rand)];
  s.rng = rand.state();
  return s;
}

/** Caminho do balão até a casa em que para. `aim`: desvio lateral para cada 100 de subida. */
export function baloesPath(
  s: BaloesState,
  aim: number,
): { path: [number, number][]; row: number; col: number } {
  const len = Math.sqrt(aim * aim + 10000);
  const [dy, r] = [-1200 / len, BALOES.d / 2];
  let dx = (aim * 12) / len;
  let [x, y] = [BALOES.shooterX as number, BALOES.shooterY as number];
  const width = BALOES.cols * BALOES.d;
  const path: [number, number][] = [[x, y]];
  for (;;) {
    x += dx;
    y += dy;
    if (x < r || x > width - r) {
      x = x < r ? 2 * r - x : 2 * (width - r) - x;
      dx = -dx;
    }
    path.push([x, y]);
    const near = Math.floor((y - r) / BALOES.rowH);
    let hit = y <= r;
    for (let a = Math.max(0, near - 1); a <= near + 2 && !hit; a++)
      for (let c = 0; c < cols(s, a); c++) {
        if (cellAt(s, a, c) < 0) continue;
        const [ex, ey] = [baloesX(s, a, c) - x, baloesY(a) - y];
        // Um pouco menos que o diâmetro, para passar por frestas.
        if (ex * ex + ey * ey < 84 * 84) hit = true;
      }
    if (!hit) continue;
    let best: { row: number; col: number; d: number } | null = null;
    for (let a = Math.max(0, near - 1); a <= near + 2; a++)
      for (let c = 0; c < cols(s, a); c++) {
        if (cellAt(s, a, c) >= 0) continue;
        if (a > 0 && !around(s, a, c).some(([p, q]) => cellAt(s, p, q) >= 0)) continue;
        const [ex, ey] = [baloesX(s, a, c) - x, baloesY(a) - y];
        const d = ex * ex + ey * ey;
        if (!best || d < best.d) best = { row: a, col: c, d };
      }
    if (!best) throw new BadPlay('o balão não tem onde parar');
    return { path, row: best.row, col: best.col };
  }
}

function group(s: BaloesState, start: [number, number][], ok: (v: number) => boolean): Set<string> {
  const seen = new Set<string>();
  const queue = [...start];
  while (queue.length) {
    const [r, c] = queue.pop()!;
    const k = `${r},${c}`;
    if (seen.has(k) || !ok(cellAt(s, r, c))) continue;
    seen.add(k);
    queue.push(...around(s, r, c));
  }
  return seen;
}

export function baloesShoot(p: BaloesPublic, old: BaloesState, aim: number): BaloesState {
  if (old.done) throw new BadPlay('os balões acabaram');
  const { row, col } = baloesPath(old, aim);
  const s: BaloesState = {
    ...old,
    rows: old.rows.map((r) => [...r]),
    queue: [...old.queue],
    used: old.used + 1,
  };
  const rand = seeded(s.rng);
  while (s.rows.length <= row) s.rows.push(Array<number>(cols(s, s.rows.length)).fill(-1));
  const color = s.queue.shift()!;
  s.rows[row]![col] = color;
  const same = group(s, [[row, col]], (v) => v === color);
  const kill = (set: Set<string>) =>
    set.forEach((k) => {
      const [r, c] = k.split(',').map(Number);
      s.rows[r!]![c!] = -1;
      s.popped++;
    });
  if (same.size >= 3) {
    kill(same);
    const held = group(
      s,
      s.rows[0]!.map((_, c) => [0, c] as [number, number]),
      (v) => v >= 0,
    );
    const loose = new Set<string>();
    s.rows.forEach((l, r) => l.forEach((v, c) => v >= 0 && !held.has(`${r},${c}`) && loose.add(`${r},${c}`)));
    kill(loose);
  } else if (++s.misses % BALOES.misses === 0) {
    s.shift = s.shift ? 0 : 1;
    s.rows.unshift(Array.from({ length: cols(s, 0) }, () => roll(rand, p.colors)));
  }
  while (s.rows.length && s.rows.at(-1)!.every((v) => v < 0)) s.rows.pop();
  s.cleared = !s.rows.length;
  s.done = s.cleared || s.used >= BALOES.shots || s.rows.length > BALOES.lastRow;
  s.queue.push(draw(s, p.colors, rand));
  // Cor que sumiu do mural também sai da fila.
  const alive = new Set(s.rows.flat());
  s.queue = s.queue.map((q) => (alive.has(q) ? q : draw(s, p.colors, rand)));
  s.rng = rand.state();
  return s;
}

/** Toques: o desvio de cada tiro, de -300 (esquerda) a 300 (direita). */
export const baloes: ArcadeGame<BaloesPublic, null> = {
  id: 'baloes',
  title: 'Balões da Praça',
  building: 'praca',
  grade: 3,
  minSeconds: 12,
  maxSeconds: 240,
  setup(r, level) {
    const colors = [0, 4, 5, 5][level]!;
    const rows = Array.from({ length: [0, 5, 5, 6][level]! }, (_, a) =>
      Array.from({ length: BALOES.cols - (a % 2) }, () => roll(r, colors)),
    );
    return {
      pub: { seed: newSeed(r), colors, rows, goal: Math.round(rows.flat().length * 1.5) },
      secret: null,
    };
  },
  replay(pub, _secret, moves) {
    let s = baloesStart(pub);
    for (const m of moveList(moves, BALOES.shots)) {
      if (!isInt(m, -BALOES.aim, BALOES.aim)) throw new BadPlay('mira inválida');
      s = baloesShoot(pub, s, m);
    }
    const left = s.rows.flat().filter((v) => v >= 0).length;
    return {
      score: s.cleared ? 100 : clampScore((s.popped / pub.goal) * 100),
      playMs: s.used * 300,
      summary: { popped: s.popped, left, shots: s.used },
    };
  },
};
