import {
  BadPlay,
  clampScore,
  isInt,
  moveList,
  newSeed,
  phaseStars,
  pick,
  roll,
  seeded,
  tuple,
  type ArcadeGame,
  type PhaseHelps,
  type Rand,
} from './base.js';
import { BALOES_PHASES, type BaloesGoal } from './baloes-phases.js';

/** Balões da Praça: mirar, juntar três iguais e derrubar os soltos (doc 56). As 40 fases ficam em `baloes-phases.ts`. */
export const BALOES = {
  cols: 8,
  d: 100,
  rowH: 87,
  colors: 5,
  lastRow: 12,
  /** Sem a meta de limpar, o mural nunca fica com menos linhas que isto, nem que as do começo. */
  minRows: 5,
  shooterX: 400,
  shooterY: 1180,
  aim: 300,
  /** Quantos balões da fila dá para ver e escolher. */
  queue: 3,
  /** Tiros que a ajuda de tiros extras soma. */
  extra: 5,
  shotBonus: 150,
};

/**
 * Casa do mural: 0 a 4 é a cor; 10 + cor é balão amarrado (a primeira vez só solta o laço);
 * 30 + cor é camaleão (muda de cor a cada tiro). -1 é vazio.
 */
export const VASO = 20;
export const PRESENTE = 21;
export const LACO = 10;
export const CAMALEAO = 30;
/** Cor da casa, ou -1 para o que não junta com nada. */
export const baloesColor = (v: number) => (v < 0 || (v >= 20 && v < 30) ? -1 : v % 10);

/** Balões especiais, na fila: 5 a 8. Dois juntos viram um só, com os dois números (56 = raio + bomba). */
export const RAIO = 5;
export const BOMBA = 6;
export const ARCO = 7;
export const FOGUETE = 8;
export const baloesPowers = (q: number): number[] =>
  q < RAIO ? [] : q < 10 ? [q] : [Math.floor(q / 10), q % 10];

/** Ajudas ganhas jogando, na ordem de `BaloesPublic.helps`. Cada uma vale uma vez por partida. */
export const BALOES_HELPS = ['bomba', 'arco', 'tiros'] as const;
const HELP_BALL = [BOMBA, ARCO];

export interface BaloesPublic {
  phase: number;
  seed: number;
  colors: number;
  /** Linhas de cima para baixo. */
  rows: number[][];
  shots: number;
  /** Tiros sem estourar até o teto descer. */
  misses: number;
  goals: BaloesGoal[];
  /** Pontos da segunda e da terceira estrela. */
  stars: [number, number];
  helps: PhaseHelps;
}
export interface BaloesState {
  rows: number[][];
  /** Qual linha começa deslocada meia casa: muda quando o teto desce. */
  shift: 0 | 1;
  queue: number[];
  /** Ponto do sorteio (`seeded`). */
  rng: number;
  used: number;
  shots: number;
  misses: number;
  popped: number;
  points: number;
  /** Tiros seguidos que estouraram algo. */
  streak: number;
  got: number[];
  /** Ajudas já usadas nesta partida (0 ou 1 de cada). */
  helped: PhaseHelps;
  done: boolean;
  won: boolean;
}
/** O que um tiro fez, nas casas de antes dele, para a animação. */
export interface BaloesFx {
  row: number;
  col: number;
  /** Força usada; vazio é balão comum. */
  powers: number[];
  popped: [number, number][];
  loose: [number, number][];
  untied: [number, number][];
  /** Linhas novas no alto. */
  added: number;
  /** Especial ganho, que entrou no fim da fila. */
  earned: number | null;
  points: number;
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
const COLOR_GOALS = (p: BaloesPublic) => p.goals.flatMap((g) => (g.kind === 'cor' ? [g.color] : []));
const clears = (p: BaloesPublic) => p.goals.some((g) => g.kind === 'limpar');
const count = (rows: number[][]) => rows.flat().filter((v) => v >= 0).length;
const colorsIn = (rows: number[][]) =>
  [...new Set(rows.flat().map(baloesColor))].filter((k) => k >= 0).sort((a, b) => a - b);
/** Só sai cor que ainda está no mural. */
const draw = (rows: number[][], colors: number, rand: Rand): number => {
  const alive = colorsIn(rows);
  return alive.length ? alive[roll(rand, alive.length)]! : roll(rand, colors);
};
export function baloesStart(p: BaloesPublic): BaloesState {
  const rand = seeded(p.seed);
  const queue = Array.from({ length: BALOES.queue }, () => draw(p.rows, p.colors, rand));
  return {
    rows: p.rows.map((r) => [...r]),
    shift: 0,
    queue,
    rng: rand.state(),
    used: 0,
    shots: p.shots,
    misses: 0,
    popped: 0,
    points: 0,
    streak: 0,
    got: p.goals.map(() => 0),
    helped: [0, 0, 0],
    done: false,
    won: false,
  };
}

/** Caminho do balão até a casa em que para. `aim`: desvio lateral para cada 100 de subida. */
export function baloesPath(
  s: BaloesState,
  aim: number,
): { path: [number, number][]; row: number; col: number; hit: [number, number] | null } {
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
    let touch: { at: [number, number]; d: number } | null = null;
    for (let a = Math.max(0, near - 1); a <= near + 2 && !hit; a++)
      for (let c = 0; c < cols(s, a); c++) {
        if (cellAt(s, a, c) < 0) continue;
        const [ex, ey] = [baloesX(s, a, c) - x, baloesY(a) - y];
        // Um pouco menos que o diâmetro, para passar por frestas.
        const d = ex * ex + ey * ey;
        if (d >= 84 * 84) continue;
        hit = true;
        if (!touch || d < touch.d) touch = { at: [a, c], d };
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
    return { path, row: best.row, col: best.col, hit: touch?.at ?? null };
  }
}

/** Tudo o que o foguete atravessa até o teto. */
function pierce(s: BaloesState, aim: number, wide: number): { path: [number, number][]; cells: string[] } {
  const len = Math.sqrt(aim * aim + 10000);
  const [dy, r, width] = [-1200 / len, BALOES.d / 2, BALOES.cols * BALOES.d];
  let dx = (aim * 12) / len;
  let [x, y] = [BALOES.shooterX as number, BALOES.shooterY as number];
  const path: [number, number][] = [[x, y]];
  const cells = new Set<string>();
  while (y > r) {
    x += dx;
    y += dy;
    if (x < r || x > width - r) {
      x = x < r ? 2 * r - x : 2 * (width - r) - x;
      dx = -dx;
    }
    path.push([x, y]);
    within(s, x, y, wide).forEach((k) => cells.add(k));
  }
  return { path, cells: [...cells] };
}
export const baloesRocket = (s: BaloesState, aim: number) => pierce(s, aim, 84).path;

const key = (r: number, c: number) => `${r},${c}`;
const cellOf = (k: string) => k.split(',').map(Number) as [number, number];
function within(s: BaloesState, x: number, y: number, far: number): string[] {
  const out: string[] = [];
  const [top, end] = [Math.floor((y - far) / BALOES.rowH) - 1, Math.ceil((y + far) / BALOES.rowH)];
  for (let r = Math.max(0, top); r <= end && r < s.rows.length; r++)
    s.rows[r]!.forEach((v, c) => {
      const [ex, ey] = [baloesX(s, r, c) - x, baloesY(r) - y];
      if (v >= 0 && ex * ex + ey * ey < far * far) out.push(key(r, c));
    });
  return out;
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

/** As casas que um balão especial atinge. */
function blast(
  s: BaloesState,
  powers: number[],
  aim: number,
): { row: number; col: number; cells: Set<string> } {
  const cells = new Set<string>();
  const add = (l: string[]) => l.forEach((k) => cells.add(k));
  const [a, b] = powers as [number, number | undefined];
  const has = (k: number) => a === k || b === k;
  const twin = a === b;
  const { row, col, hit } = baloesPath(s, aim);
  const [hr, hc] = hit ?? [row, col];
  const line = (r: number) => s.rows[r]?.forEach((v, c) => v >= 0 && cells.add(key(r, c)));
  const all = () => s.rows.forEach((_, r) => line(r));
  if (has(FOGUETE)) {
    add(pierce(s, aim, b && !twin && b !== a && !has(ARCO) ? 150 : 84).cells);
    if (twin)
      for (const side of [-70, 70])
        add(pierce(s, Math.max(-BALOES.aim, Math.min(BALOES.aim, aim + side)), 84).cells);
  }
  if (has(RAIO)) {
    line(hr);
    if (twin) {
      const x = baloesX(s, hr, hc);
      s.rows.forEach((l, r) =>
        l.forEach((v, c) => v >= 0 && Math.abs(baloesX(s, r, c) - x) <= 60 && cells.add(key(r, c))),
      );
    }
    if (has(BOMBA)) [hr - 1, hr + 1].forEach(line);
  }
  if (has(BOMBA)) add(within(s, baloesX(s, row, col), baloesY(row), twin ? 320 : 185));
  if (has(ARCO)) {
    if (twin) all();
    else {
      // Vale a cor em que encostou; em vaso ou presente, a cor que mais aparece no mural.
      let color = baloesColor(cellAt(s, hr, hc));
      if (color < 0) {
        const n = colorsIn(s.rows).map((k) => [k, s.rows.flat().filter((v) => baloesColor(v) === k).length]);
        color = n.sort((x, y) => y[1]! - x[1]! || x[0]! - y[0]!)[0]?.[0] ?? -1;
      }
      s.rows.forEach((l, r) =>
        l.forEach((v, c) => {
          if (color < 0 || baloesColor(v) !== color) return;
          if (has(BOMBA)) add(within(s, baloesX(s, r, c), baloesY(r), 110));
          else cells.add(key(r, c));
        }),
      );
    }
  }
  return { row, col, cells };
}

/** Especial que o tiro rendeu: 5 iguais dão raio, 6 dão bomba, 7 dão arco-íris, 9 soltos dão foguete. */
export const BALOES_EARN = { raio: 5, bomba: 6, arco: 7, foguete: 9 };
const earn = (same: number, loose: number) =>
  same >= BALOES_EARN.arco
    ? ARCO
    : loose >= BALOES_EARN.foguete
      ? FOGUETE
      : same >= BALOES_EARN.bomba
        ? BOMBA
        : same >= BALOES_EARN.raio
          ? RAIO
          : null;

export function baloesShoot(
  p: BaloesPublic,
  old: BaloesState,
  aim: number,
  onFx?: (e: BaloesFx) => void,
): BaloesState {
  if (old.done || old.used >= old.shots) throw new BadPlay('os balões acabaram');
  const s: BaloesState = {
    ...old,
    rows: old.rows.map((r) => [...r]),
    queue: [...old.queue],
    got: [...old.got],
    used: old.used + 1,
  };
  const rand = seeded(s.rng);
  const ball = s.queue.shift()!;
  const powers = baloesPowers(ball);
  const fx: BaloesFx = {
    ...{ row: 0, col: 0, powers, popped: [], loose: [], untied: [], added: 0, earned: null, points: 0 },
  };
  const goal = (kind: BaloesGoal['kind'], color = -1) =>
    p.goals.forEach((g, i) => g.kind === kind && (g.kind !== 'cor' || g.color === color) && s.got[i]!++);
  /** Tira a casa do mural, ou só o laço dela. */
  const strike = (k: string, falls = false) => {
    const [r, c] = cellOf(k);
    const v = s.rows[r]![c]!;
    const tied = v >= LACO && v < VASO;
    if (tied) goal('laco');
    if (tied && !falls) {
      s.rows[r]![c] = v - LACO;
      return void fx.untied.push([r, c]);
    }
    s.rows[r]![c] = -1;
    s.popped++;
    if (v === PRESENTE) goal('presente');
    else goal('cor', baloesColor(v));
    if (falls) goal('solto');
    (falls ? fx.loose : fx.popped).push([r, c]);
  };
  let same = 0;
  if (powers.length) {
    const b = blast(s, powers, aim);
    [fx.row, fx.col] = [b.row, b.col];
    b.cells.forEach((k) => strike(k));
  } else {
    const { row, col } = baloesPath(old, aim);
    [fx.row, fx.col] = [row, col];
    while (s.rows.length <= row) s.rows.push(Array<number>(cols(s, s.rows.length)).fill(-1));
    s.rows[row]![col] = ball;
    const set = group(s, [[row, col]], (v) => baloesColor(v) === ball);
    if (set.size >= 3) {
      same = set.size;
      set.forEach((k) => strike(k));
    }
  }
  const hit = fx.popped.length + fx.untied.length > 0;
  if (hit) {
    const held = group(
      s,
      (s.rows[0] ?? []).map((_, c) => [0, c] as [number, number]),
      (v) => v >= 0,
    );
    const loose: string[] = [];
    s.rows.forEach((l, r) => l.forEach((v, c) => v >= 0 && !held.has(key(r, c)) && loose.push(key(r, c))));
    loose.forEach((k) => strike(k, true));
    s.streak++;
    fx.points = Math.round(
      ((fx.popped.length * 10 + fx.untied.length * 10 + fx.loose.length * 20) *
        (10 + 2 * Math.min(5, s.streak - 1))) /
        10,
    );
    s.points += fx.points;
    fx.earned = earn(same, fx.loose.length);
  } else s.streak = 0;
  const descend = () => {
    s.shift = s.shift ? 0 : 1;
    // Linha nova nunca deixa faltar a cor pedida.
    const want = COLOR_GOALS(p);
    s.rows.unshift(
      Array.from({ length: cols(s, 0) }, () =>
        want.length && roll(rand, 4) === 0 ? want[roll(rand, want.length)]! : roll(rand, p.colors),
      ),
    );
    fx.added++;
  };
  const trim = () => {
    while (s.rows.length && s.rows.at(-1)!.every((v) => v < 0)) s.rows.pop();
  };
  if (!hit && !powers.length && ++s.misses % p.misses === 0) descend();
  trim();
  p.goals.forEach((g, i) => {
    if (g.kind === 'limpar') s.got[i] = s.rows.length ? Math.max(0, g.n - count(s.rows)) : g.n;
  });
  s.won = p.goals.every((g, i) => (g.kind === 'limpar' ? !s.rows.length : s.got[i]! >= g.n));
  if (!s.won && !clears(p)) while (s.rows.length < Math.min(BALOES.minRows, p.rows.length)) descend();
  // Sem tiros, a partida só continua se a pessoa ainda tiver tiros extras para usar.
  const over = s.used >= s.shots && (s.helped[2] > 0 || p.helps[2] <= 0);
  s.done = s.won || over || s.rows.length > BALOES.lastRow;
  if (s.won) s.points += (s.shots - s.used) * BALOES.shotBonus;
  s.rows = s.rows.map((l) => l.map((v) => (v >= CAMALEAO ? CAMALEAO + (((v % 10) + 1) % p.colors) : v)));
  while (s.queue.length < BALOES.queue) s.queue.push(draw(s.rows, p.colors, rand));
  if (fx.earned !== null) s.queue[s.queue.length - 1] = fx.earned;
  // Cor que sumiu do mural também sai da fila.
  const alive = new Set(colorsIn(s.rows));
  s.queue = s.queue.map((q) => (q >= RAIO || alive.has(q) ? q : draw(s.rows, p.colors, rand)));
  s.rng = rand.state();
  onFx?.(fx);
  return s;
}

/** Os dois balões tocados viram um só? Só especial com especial, e uma vez. */
export const baloesJoins = (a: number, b: number) => a >= RAIO && b >= RAIO && a < 10 && b < 10;
/** Tocar num balão da fila: troca com o do lançador ou, com dois especiais, junta os dois. Não gasta tiro. */
export function baloesPick(p: BaloesPublic, old: BaloesState, i: number): BaloesState {
  if (old.done) throw new BadPlay('os balões acabaram');
  const [now, other] = [old.queue[0]!, old.queue[i]];
  if (i < 1 || other === undefined) throw new BadPlay('balão fora da fila');
  const queue = [...old.queue];
  if (!baloesJoins(now, other)) {
    [queue[0], queue[i]] = [other, now];
    return { ...old, queue };
  }
  queue[0] = Math.min(now, other) * 10 + Math.max(now, other);
  queue.splice(i, 1);
  const rand = seeded(old.rng);
  while (queue.length < BALOES.queue) queue.push(draw(old.rows, p.colors, rand));
  return { ...old, queue, rng: rand.state() };
}

export const baloesCanHelp = (p: BaloesPublic, s: BaloesState, help: number) =>
  !s.done && !s.helped[help] && p.helps[help]! > 0 && (help === 2 || s.used < s.shots);
/** Bomba e arco-íris entram no lançador com o tiro delas de graça; a terceira soma tiros. */
export function baloesHelp(p: BaloesPublic, old: BaloesState, help: number): BaloesState {
  if (!baloesCanHelp(p, old, help)) throw new BadPlay('ajuda indisponível');
  const helped = old.helped.map((n, i) => (i === help ? 1 : n)) as PhaseHelps;
  if (help === 2) return { ...old, helped, shots: old.shots + BALOES.extra };
  return { ...old, helped, shots: old.shots + 1, queue: [HELP_BALL[help]!, ...old.queue] };
}

/** Quanto de cada objetivo já foi feito, sem passar da meta. */
export const baloesDone = (p: BaloesPublic, s: Pick<BaloesState, 'got'>): number[] =>
  p.goals.map((g, i) => Math.min(g.n, s.got[i]!));

/** Nota: cumprir tudo vale 100, mesmo no último tiro; perder fica sempre abaixo da nota mínima. */
export function baloesScore(p: BaloesPublic, s: BaloesState): number {
  if (s.won) return 100;
  const done = baloesDone(p, s).reduce((a, v, i) => a + (v / p.goals[i]!.n) ** 2, 0) / p.goals.length;
  return clampScore(done * 55);
}

/** Monta o mural da fase. As cores são sorteadas em manchas, para sempre haver grupos a formar. */
export function baloesBoard(r: Rand, phase: number): BaloesPublic {
  const d = BALOES_PHASES[phase - 1]!;
  const rows: number[][] = [];
  d.map.forEach((line, a) => {
    rows.push([]);
    [...line].forEach((ch, c) => {
      const near = [rows[a]![c - 1], ...(a ? [rows[a - 1]![c], rows[a - 1]![c - 1 + 2 * (a % 2)]] : [])]
        .map((v) => baloesColor(v ?? -1))
        .filter((v) => v >= 0);
      const k = near.length && r() < d.blot ? pick(r, near) : roll(r, d.colors);
      rows[a]!.push(
        ch === '#'
          ? -1
          : ch === 'v'
            ? VASO
            : ch === 'p'
              ? PRESENTE
              : k + (ch === 'n' ? LACO : ch === 'c' ? CAMALEAO : 0),
      );
    });
  });
  return {
    phase,
    seed: newSeed(r),
    colors: d.colors,
    rows,
    shots: d.shots,
    misses: d.misses,
    goals: d.goals,
    stars: d.stars,
    helps: [0, 0, 0],
  };
}

/** Toques: a mira de cada tiro (-300 a 300); [0, lugar na fila] para escolher; [1, ajuda] para usar uma. */
export const baloes: ArcadeGame<BaloesPublic, null> = {
  id: 'baloes',
  title: 'Balões da Praça',
  building: 'praca',
  grade: 3,
  phases: BALOES_PHASES.length,
  minSeconds: 5,
  maxSeconds: 900,
  setup: (r, level) => ({ pub: baloesBoard(r, level), secret: null }),
  replay(pub, _secret, moves) {
    // Partida aberta antes da troca de versão tem outro formato.
    if (!pub.phase) throw new BadPlay('partida de uma versão anterior');
    let s = baloesStart(pub);
    for (const m of moveList(moves, 600)) {
      if (isInt(m, -BALOES.aim, BALOES.aim)) s = baloesShoot(pub, s, m);
      else {
        const [what, i] = tuple(m, [
          [0, 1],
          [0, BALOES.queue],
        ]);
        s = what ? baloesHelp(pub, s, i!) : baloesPick(pub, s, i!);
      }
    }
    const done = baloesDone(pub, s);
    return {
      score: baloesScore(pub, s),
      playMs: s.used * 300,
      summary: {
        phase: pub.phase,
        won: s.won ? 1 : 0,
        stars: phaseStars(pub, s.won, s.points),
        points: s.points,
        goals: pub.goals.filter((g, i) => done[i]! >= g.n).length,
        total: pub.goals.length,
        shots: s.used,
        popped: s.popped,
        helped0: s.helped[0],
        helped1: s.helped[1],
        helped2: s.helped[2],
      },
    };
  },
};
