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
import { FEIRA_PHASES, type FeiraGoal } from './feira-phases.js';

/**
 * Feira Nacional: trocar vizinhos, juntar três iguais e cumprir os objetivos da fase dentro das
 * jogadas. As 40 fases ficam em `feira-phases.ts`; aqui estão as regras, iguais na tela e no servidor.
 */
export const FEIRA = { size: 8, sweepRounds: 25, moveBonus: 100, extraMoves: 5 };
export const FEIRA_GOODS = ['trigo', 'farinha', 'pao', 'tabua', 'minerio', 'aco'] as const;

/**
 * Casa do tabuleiro: produto (0 a 5) + 10 × tipo. Tipos: 1 carrinho que limpa a linha, 2 carrinho que
 * limpa a coluna, 3 cesta que recolhe em volta. Promoção e encomenda não têm produto. Sem peça: -1.
 */
export type FeiraCell = number;
export const FEIRA_ROW = 1;
export const FEIRA_COL = 2;
export const FEIRA_BASKET = 3;
export const FEIRA_PROMO = 40;
export const FEIRA_PARCEL = 50;
export const FEIRA_EMPTY = -1;
/** Formigas ocupam a casa como um caixote e se espalham quando nenhuma sai na jogada. */
export const FEIRA_ANTS = 9;

/** Ajudas ganhas jogando, na ordem de `FeiraPublic.helps`. Cada uma vale uma vez por partida. */
export const FEIRA_HELPS = ['martelo', 'jogadas', 'mistura'] as const;
export type FeiraHelp = (typeof FEIRA_HELPS)[number];
/** Quantas de cada a pessoa tem: [martelo, jogadas, mistura]. */
export type FeiraHelps = [number, number, number];

export const feiraSpecial = (v: FeiraCell) =>
  v === FEIRA_PROMO ? 4 : v >= 10 && v < 40 ? Math.floor(v / 10) : 0;
export const feiraGood = (v: FeiraCell) => (v >= 0 && v < 40 ? v % 10 : -1);

export interface FeiraPublic {
  phase: number;
  seed: number;
  kinds: number;
  moves: number;
  goals: FeiraGoal[];
  /** Pontos da segunda e da terceira estrela. */
  stars: [number, number];
  holes: boolean[];
  grid: FeiraCell[];
  /** Poeira no chão da casa: camadas. */
  dust: number[];
  /** Caixotes (1 a 3 camadas) ou formigas (9). */
  crate: number[];
  /** Produto preso na rede: não anda; juntar com ele solta a rede. */
  net: number[];
  helps: FeiraHelps;
}
export interface FeiraState {
  grid: FeiraCell[];
  dust: number[];
  crate: number[];
  net: number[];
  got: number[];
  points: number;
  used: number;
  /** Ponto do sorteio (`seeded`). */
  rng: number;
  /** Ajudas já usadas nesta partida (0 ou 1 de cada). */
  helped: FeiraHelps;
  won: boolean;
  done: boolean;
}

const N = FEIRA.size;
const ALL = N * N;
const at = (r: number, c: number) => r * N + c;
const rowOf = (i: number) => Math.floor(i / N);
const colOf = (i: number) => i % N;
const around = (i: number) =>
  [
    rowOf(i) > 0 ? i - N : -1,
    rowOf(i) < N - 1 ? i + N : -1,
    colOf(i) > 0 ? i - 1 : -1,
    colOf(i) < N - 1 ? i + 1 : -1,
  ].filter((j) => j >= 0);

interface Run {
  cells: number[];
  col: boolean;
}
/** Grupos de três ou mais iguais em linha ou coluna. */
function runsOf(g: FeiraCell[]): Run[] {
  const runs: Run[] = [];
  for (const col of [false, true])
    for (let a = 0; a < N; a++) {
      let start = 0;
      for (let b = 1; b <= N; b++) {
        const first = feiraGood(g[col ? at(start, a) : at(a, start)]!);
        if (b < N && first >= 0 && feiraGood(g[col ? at(b, a) : at(a, b)]!) === first) continue;
        if (first >= 0 && b - start >= 3)
          runs.push({
            col,
            cells: Array.from({ length: b - start }, (_, k) => (col ? at(start + k, a) : at(a, start + k))),
          });
        start = b;
      }
    }
  return runs;
}
export const feiraRuns = (g: FeiraCell[]): number[][] => runsOf(g).map((r) => r.cells);

const swapped = (g: FeiraCell[], a: number, b: number) => {
  const n = [...g];
  [n[a], n[b]] = [n[b]!, n[a]!];
  return n;
};
type Board = Pick<FeiraState, 'grid' | 'net'>;
/** Duas peças especiais, ou a promoção com qualquer produto, valem mesmo sem formar grupo. */
const isCombo = (a: FeiraCell, b: FeiraCell) =>
  (feiraSpecial(a) > 0 && feiraSpecial(b) > 0) ||
  (a === FEIRA_PROMO && feiraGood(b) >= 0) ||
  (b === FEIRA_PROMO && feiraGood(a) >= 0);
/** A peça da casa `i` faria parte de um grupo? */
function joins(g: FeiraCell[], i: number): boolean {
  const k = feiraGood(g[i]!);
  if (k < 0) return false;
  const [r, c] = [rowOf(i), colOf(i)];
  let n = 1;
  for (let x = c - 1; x >= 0 && feiraGood(g[at(r, x)]!) === k; x--) n++;
  for (let x = c + 1; x < N && feiraGood(g[at(r, x)]!) === k; x++) n++;
  if (n >= 3) return true;
  n = 1;
  for (let y = r - 1; y >= 0 && feiraGood(g[at(y, c)]!) === k; y--) n++;
  for (let y = r + 1; y < N && feiraGood(g[at(y, c)]!) === k; y++) n++;
  return n >= 3;
}
function canSwap(s: Board, i: number, j: number): boolean {
  const [a, b] = [s.grid[i]!, s.grid[j]!];
  if (a < 0 || b < 0 || s.net[i] || s.net[j]) return false;
  if (isCombo(a, b)) return true;
  const g = swapped(s.grid, i, j);
  return joins(g, i) || joins(g, j);
}
/** Todas as trocas permitidas: [casa, direção], direção 0 = direita, 1 = baixo. */
export function feiraMoves(s: Board): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < ALL; i++)
    for (const d of [0, 1]) {
      if (d === 0 ? colOf(i) === N - 1 : rowOf(i) === N - 1) continue;
      if (canSwap(s, i, i + (d ? N : 1))) out.push([i, d]);
    }
  return out;
}

/** Mistura os produtos soltos até não haver grupo pronto e haver jogada. Nulo: não existe saída. */
function shuffled(r: Rand, s: Board, kinds: number): FeiraCell[] | null {
  const free = s.grid.flatMap((v, i) => (v >= 0 && v < 10 && !s.net[i] ? [i] : []));
  for (let tries = 0; tries < 200; tries++) {
    const g = [...s.grid];
    // Primeiro só troca de lugar; se não der, sorteia produtos novos.
    const bag = free.map((i) => (tries < 60 ? g[i]! : roll(r, kinds)));
    for (let i = bag.length - 1; i > 0; i--) {
      const j = roll(r, i + 1);
      [bag[i], bag[j]] = [bag[j]!, bag[i]!];
    }
    free.forEach((i, k) => (g[i] = bag[k]!));
    // Casa que completou grupo tenta outro produto, para não depender só da sorte.
    if (tries >= 60)
      for (const i of free) for (let k = 0; k < kinds && joins(g, i); k++) g[i] = (g[i]! + 1) % kinds;
    if (!runsOf(g).length && feiraMoves({ grid: g, net: s.net }).length) return g;
  }
  return null;
}

export const feiraStart = (p: FeiraPublic): FeiraState => ({
  grid: [...p.grid],
  dust: [...p.dust],
  crate: [...p.crate],
  net: [...p.net],
  got: p.goals.map(() => 0),
  points: 0,
  used: 0,
  rng: p.seed,
  helped: [0, 0, 0],
  won: false,
  done: false,
});

/** O que uma peça especial atingiu, para a tela desenhar o efeito. */
export interface FeiraFire {
  cell: number;
  kind: 'row' | 'col' | 'basket' | 'promo';
  /** Alcance: linhas a mais de cada lado, ou o raio da cesta. */
  wide: number;
}
/** Um passo da queda, para a animação. */
export interface FeiraStep {
  cleared: number[];
  made: [cell: number, piece: FeiraCell][];
  fires: FeiraFire[];
  /** Peças que viraram especiais antes de disparar (promoção com carrinho, e o Feirão do fim). */
  turned: [cell: number, piece: FeiraCell][];
  /** De onde veio a peça de cada casa: casa de antes, ou -1 se caiu de fora. */
  from: number[];
  grid: FeiraCell[];
  dust: number[];
  crate: number[];
  net: number[];
  got: number[];
  points: number;
  /** Pontos só deste passo. */
  gain: number;
  chain: number;
  sweep: boolean;
}

class Table {
  grid: FeiraCell[];
  dust: number[];
  crate: number[];
  net: number[];
  got: number[];
  points: number;
  antsHit = false;
  chain = 0;
  sweep = false;
  rand: ReturnType<typeof seeded>;
  constructor(
    readonly p: FeiraPublic,
    s: FeiraState,
    readonly onStep?: (e: FeiraStep) => void,
  ) {
    this.grid = [...s.grid];
    this.dust = [...s.dust];
    this.crate = [...s.crate];
    this.net = [...s.net];
    this.got = [...s.got];
    this.points = s.points;
    this.rand = seeded(s.rng);
  }
  private count(kind: FeiraGoal['kind'], good = -1) {
    this.p.goals.forEach((g, k) => {
      if (g.kind === kind && (kind !== 'good' || g.good === good)) this.got[k]!++;
    });
  }
  /** Produto mais comum, para a promoção atingida por outra peça. */
  private common(): number {
    const n = Array<number>(this.p.kinds).fill(0);
    for (const v of this.grid) if (feiraGood(v) >= 0) n[feiraGood(v)]!++;
    return n.indexOf(Math.max(...n));
  }

  /**
   * Um passo: recolhe os grupos (`runs`) e as casas atingidas (`hits`), dispara as especiais que
   * estavam nelas, quebra o que está em volta e deixa as peças caírem.
   */
  step(o: {
    runs?: Run[];
    hits?: number[];
    fires?: FeiraFire[];
    turned?: [number, FeiraCell][];
    /** Especiais já usadas na combinação: somem sem disparar de novo. */
    spent?: number[];
    swap?: { cells: number[]; dir: number };
  }) {
    this.chain++;
    const { p, grid } = this;
    const before = this.points;
    const fires = [...(o.fires ?? [])];
    for (const [i, v] of o.turned ?? []) grid[i] = v;
    const gone = new Set<number>();
    const touched = new Set<number>();
    const queue: number[] = [];
    const spent = new Set(o.spent ?? []);
    const hit = (i: number) => {
      if (touched.has(i) || p.holes[i]) return;
      touched.add(i);
      if (this.crate[i]) {
        if (this.crate[i] === FEIRA_ANTS) {
          this.crate[i] = 0;
          this.antsHit = true;
          this.count('ants');
        } else if (!--this.crate[i]!) this.count('crate');
        this.points += 20;
        return;
      }
      if (this.net[i]) {
        this.net[i] = 0;
        this.points += 20;
        return;
      }
      if (grid[i]! < 0 || grid[i] === FEIRA_PARCEL) return;
      gone.add(i);
      if (feiraSpecial(grid[i]!) && !spent.has(i)) queue.push(i);
    };

    // Peças novas: 5 em linha dá promoção; L ou T dá cesta; 4 dá carrinho.
    const made = new Map<number, FeiraCell>();
    const runs = o.runs ?? [];
    const used = new Set<Run>();
    const place = (cells: number[], v: FeiraCell, prefer?: number) => {
      const ok = (i: number | undefined) =>
        i !== undefined && !this.net[i] && !made.has(i) && feiraSpecial(grid[i]!) === 0;
      const spot = [
        o.swap?.cells.find((i) => cells.includes(i)),
        prefer,
        cells[Math.floor(cells.length / 2)],
        ...cells,
      ].find(ok);
      if (spot !== undefined) made.set(spot, v);
    };
    for (const r of runs)
      if (r.cells.length >= 5) {
        used.add(r);
        place(r.cells, FEIRA_PROMO);
      }
    for (const a of runs)
      for (const b of runs) {
        if (a.col || !b.col || used.has(a) || used.has(b)) continue;
        const cross = a.cells.find((i) => b.cells.includes(i));
        if (cross === undefined) continue;
        used.add(a);
        used.add(b);
        place([...a.cells, ...b.cells], feiraGood(grid[cross]!) + 10 * FEIRA_BASKET, cross);
      }
    for (const r of runs)
      if (r.cells.length === 4 && !used.has(r)) {
        const line = o.swap ? o.swap.dir === 0 : r.col;
        place(r.cells, feiraGood(grid[r.cells[0]!]!) + 10 * (line ? FEIRA_ROW : FEIRA_COL));
      }
    for (const v of made.values()) this.points += [0, 40, 40, 60, 100][feiraSpecial(v)]!;

    const near = new Set<number>();
    for (const r of runs)
      for (const i of r.cells) {
        hit(i);
        for (const j of around(i)) if (this.crate[j]) near.add(j);
      }
    near.forEach(hit);
    for (const f of fires) feiraReach(f, f.kind === 'promo' ? -1 : 0, grid).forEach(hit);
    (o.hits ?? []).forEach(hit);
    while (queue.length) {
      const i = queue.pop()!;
      const kind = (['row', 'col', 'basket', 'promo'] as const)[feiraSpecial(grid[i]!) - 1]!;
      const f: FeiraFire = { cell: i, kind, wide: kind === 'basket' ? 1 : 0 };
      fires.push(f);
      feiraReach(f, kind === 'promo' ? this.common() : 0, grid).forEach(hit);
    }

    const times = Math.min(8, this.chain);
    for (const i of gone) {
      this.points += 10 * times;
      if (feiraGood(grid[i]!) >= 0) this.count('good', feiraGood(grid[i]!));
      if (this.dust[i] && !--this.dust[i]!) this.count('dust');
    }
    const from = this.fall(gone, made);
    this.emit([...gone], made, fires, o.turned ?? [], from, before);
    this.deliver();
  }

  /** As peças caem por cima de buracos, caixotes e redes, que ficam no lugar. */
  private fall(gone: Set<number>, made: Map<number, FeiraCell>): number[] {
    const { p, grid } = this;
    const next = [...grid];
    const from = grid.map((_, i) => i);
    for (let c = 0; c < N; c++) {
      const slots: number[] = [];
      const stay: [FeiraCell, number][] = [];
      for (let r = N - 1; r >= 0; r--) {
        const i = at(r, c);
        if (p.holes[i] || this.crate[i] || this.net[i]) continue;
        slots.push(i);
        if (made.has(i)) stay.push([made.get(i)!, i]);
        else if (!gone.has(i) && grid[i]! >= 0) stay.push([grid[i]!, i]);
      }
      slots.forEach((i, k) => {
        const [v, was] = stay[k] ?? [roll(this.rand, p.kinds), -1];
        next[i] = v;
        from[i] = was;
      });
    }
    this.grid = next;
    return from;
  }

  /** Encomenda que chegou ao fim da coluna sai do tabuleiro. */
  private deliver() {
    const out: number[] = [];
    for (let c = 0; c < N; c++) {
      let r = N - 1;
      while (r >= 0 && this.p.holes[at(r, c)]) r--;
      if (r >= 0 && this.grid[at(r, c)] === FEIRA_PARCEL) out.push(at(r, c));
    }
    if (!out.length) return;
    const before = this.points;
    for (const _ of out) {
      this.points += 300;
      this.count('parcel');
    }
    const from = this.fall(new Set(out), new Map());
    this.emit(out, new Map(), [], [], from, before);
    this.deliver();
  }

  private emit(
    cleared: number[],
    made: Map<number, FeiraCell>,
    fires: FeiraFire[],
    turned: [number, FeiraCell][],
    from: number[],
    before: number,
  ) {
    this.onStep?.({
      cleared,
      made: [...made],
      fires,
      turned,
      from,
      grid: [...this.grid],
      dust: [...this.dust],
      crate: [...this.crate],
      net: [...this.net],
      got: [...this.got],
      points: this.points,
      gain: this.points - before,
      chain: this.chain,
      sweep: this.sweep,
    });
  }
  settle() {
    for (let runs = runsOf(this.grid); runs.length; runs = runsOf(this.grid)) this.step({ runs });
  }

  /** Troca de duas especiais, ou da promoção com um produto. `b` é a casa para onde a peça foi levada. */
  combo(a: number, b: number) {
    const [va, vb] = [this.grid[a]!, this.grid[b]!];
    const [sa, sb] = [feiraSpecial(va), feiraSpecial(vb)];
    const spent = [a, b];
    const hits = [a, b];
    if (sa === 4 && sb === 4) {
      this.points += 500;
      this.step({
        hits: this.grid.map((_, i) => i),
        spent: this.grid.map((_, i) => i),
        fires: [{ cell: b, kind: 'promo', wide: N }],
      });
    } else if (sa === 4 || sb === 4) {
      const [promo, other] = sa === 4 ? [a, b] : [b, a];
      const v = this.grid[other]!;
      const same = this.grid.flatMap((x, i) => (feiraGood(x) === feiraGood(v) ? [i] : []));
      const s = feiraSpecial(v);
      // Todos os iguais viram a mesma especial; os carrinhos alternam linha e coluna.
      const turned = s
        ? same
            .filter((i) => !feiraSpecial(this.grid[i]!) && !this.net[i])
            .map((i, k): [number, FeiraCell] => [
              i,
              feiraGood(v) + 10 * (s === FEIRA_BASKET ? FEIRA_BASKET : k % 2 ? FEIRA_COL : FEIRA_ROW),
            ])
        : [];
      this.step({
        hits: [promo, ...same],
        turned,
        spent: [promo],
        fires: [{ cell: promo, kind: 'promo', wide: 0 }],
      });
    } else {
      const baskets = (sa === FEIRA_BASKET ? 1 : 0) + (sb === FEIRA_BASKET ? 1 : 0);
      const fires: FeiraFire[] =
        baskets === 2
          ? [{ cell: b, kind: 'basket', wide: 2 }]
          : (['row', 'col'] as const).map((kind) => ({ cell: b, kind, wide: baskets }));
      this.step({ hits, spent, fires });
    }
  }

  /** Formigas: sem nenhuma recolhida na jogada, tomam uma casa vizinha. */
  spread() {
    if (this.antsHit) return;
    const free = [
      ...new Set(
        this.crate.flatMap((v, i) =>
          v === FEIRA_ANTS
            ? around(i).filter((j) => this.grid[j]! >= 0 && this.grid[j]! < 10 && !this.net[j])
            : [],
        ),
      ),
    ];
    if (!free.length) return;
    const i = free[roll(this.rand, free.length)]!;
    this.crate[i] = FEIRA_ANTS;
    this.grid[i] = FEIRA_EMPTY;
  }

  /** Feirão: cada jogada que sobrou vira um carrinho, e tudo que é especial dispara. */
  finale(left: number) {
    this.sweep = true;
    this.chain = 0;
    this.points += left * FEIRA.moveBonus;
    const plain = this.grid.flatMap((v, i) => (v >= 0 && v < 10 ? [i] : []));
    const turned: [number, FeiraCell][] = [];
    for (let k = 0; k < left && plain.length; k++) {
      const [i] = plain.splice(roll(this.rand, plain.length), 1);
      turned.push([i!, this.grid[i!]! + 10 * (roll(this.rand, 2) ? FEIRA_ROW : FEIRA_COL)]);
    }
    for (let round = 0; round < FEIRA.sweepRounds; round++) {
      const first = round === 0 ? turned : [];
      const hits = [...first.map(([i]) => i), ...this.grid.flatMap((v, i) => (feiraSpecial(v) ? [i] : []))];
      if (!hits.length) break;
      this.step({ hits, turned: first });
      this.settle();
    }
  }
}

/** Casas que um disparo alcança. Para a promoção, `good` é o produto recolhido (-1: nenhum a mais). */
export function feiraReach(f: FeiraFire, good: number, grid: FeiraCell[]): number[] {
  if (f.kind === 'promo') return good < 0 ? [] : grid.flatMap((v, i) => (feiraGood(v) === good ? [i] : []));
  const [r, c] = [rowOf(f.cell), colOf(f.cell)];
  const out: number[] = [];
  for (let i = 0; i < ALL; i++) {
    const [dr, dc] = [Math.abs(rowOf(i) - r), Math.abs(colOf(i) - c)];
    if (f.kind === 'row' ? dr <= f.wide : f.kind === 'col' ? dc <= f.wide : Math.max(dr, dc) <= f.wide)
      out.push(i);
  }
  return out;
}

/** Jogadas que ainda restam. */
export const feiraLeft = (p: FeiraPublic, s: Pick<FeiraState, 'used' | 'helped'>) =>
  p.moves + s.helped[1] * FEIRA.extraMoves - s.used;
export const feiraCanHelp = (p: FeiraPublic, s: FeiraState, help: number) =>
  !s.done && !s.helped[help] && p.helps[help]! > 0;

export interface FeiraTurn {
  state: FeiraState;
  /** As bancas foram trocadas porque não havia mais jogada. */
  shuffled: boolean;
}

/** Faz a troca e resolve tudo até o tabuleiro parar. `onStep` recebe cada passo, para a animação. */
export function feiraSwap(
  p: FeiraPublic,
  s: FeiraState,
  cell: number,
  dir: number,
  onStep?: (e: FeiraStep) => void,
): FeiraTurn {
  if (s.done || feiraLeft(p, s) <= 0) throw new BadPlay('a feira já fechou');
  if (dir === 0 ? colOf(cell) === N - 1 : rowOf(cell) === N - 1) throw new BadPlay('fora do tabuleiro');
  const other = cell + (dir ? N : 1);
  if (!canSwap(s, cell, other)) throw new BadPlay('a troca não junta três');
  const t = new Table(p, s, onStep);
  const both = isCombo(t.grid[cell]!, t.grid[other]!);
  t.grid = swapped(t.grid, cell, other);
  if (both) t.combo(cell, other);
  else t.step({ runs: runsOf(t.grid), swap: { cells: [cell, other], dir } });
  t.settle();

  return close(p, t, s.used + 1, s.helped, true);
}

/** Usa uma ajuda (posição em `FEIRA_HELPS`), sem gastar jogada. O martelo recolhe a casa tocada. */
export function feiraHelp(
  p: FeiraPublic,
  s: FeiraState,
  help: number,
  cell: number,
  onStep?: (e: FeiraStep) => void,
): FeiraTurn {
  if (!feiraCanHelp(p, s, help)) throw new BadPlay('ajuda indisponível');
  const helped = s.helped.map((n, i) => (i === help ? 1 : n)) as FeiraHelps;
  const t = new Table(p, s, onStep);
  let mixed = false;
  if (help === 0) {
    if (p.holes[cell] || s.grid[cell] === FEIRA_PARCEL) throw new BadPlay('nada para o martelo aqui');
    t.step({ hits: [cell] });
    t.settle();
  } else if (help === 2) {
    const g = shuffled(t.rand, t, p.kinds);
    if (!g) throw new BadPlay('não há como misturar');
    t.grid = g;
    mixed = true;
  }
  const turn = close(p, t, s.used, helped, false);
  return { ...turn, shuffled: mixed || turn.shuffled };
}

/** Fecha a jogada: vitória com o Feirão, formigas, bancas trocadas e fim das jogadas. */
function close(p: FeiraPublic, t: Table, used: number, helped: FeiraHelps, moved: boolean): FeiraTurn {
  const left = feiraLeft(p, { used, helped });
  const won = p.goals.every((g, i) => (g.kind === 'points' ? t.points : t.got[i]!) >= g.n);
  let mixed = false;
  let stuck = false;
  if (won) t.finale(left);
  else {
    if (moved) t.spread();
    if (!feiraMoves(t).length) {
      const g = shuffled(t.rand, t, p.kinds);
      if (g) {
        t.grid = g;
        mixed = true;
      } else stuck = true;
    }
  }
  // Sem jogadas, a partida só continua se a pessoa ainda tiver as jogadas extras para usar.
  const over = left <= 0 && (helped[1] > 0 || p.helps[1] <= 0);
  return {
    shuffled: mixed,
    state: {
      grid: t.grid,
      dust: t.dust,
      crate: t.crate,
      net: t.net,
      got: t.got,
      points: t.points,
      used,
      helped,
      rng: t.rand.state(),
      won,
      done: won || stuck || over,
    },
  };
}

/** Quanto de cada objetivo já foi feito, sem passar da meta. */
export const feiraDone = (p: FeiraPublic, s: Pick<FeiraState, 'got' | 'points'>): number[] =>
  p.goals.map((g, i) => Math.min(g.n, g.kind === 'points' ? s.points : s.got[i]!));

/** Estrelas de uma partida vencida: 1, 2 ou 3 pelos pontos. Sem vencer, zero. */
export const feiraStars = (p: Pick<FeiraPublic, 'stars'>, won: boolean, points: number): 0 | 1 | 2 | 3 =>
  !won ? 0 : points >= p.stars[1] ? 3 : points >= p.stars[0] ? 2 : 1;

/** Nota: cumprir tudo vale 100, mesmo na última jogada; perder fica sempre abaixo da nota mínima. */
export function feiraScore(p: FeiraPublic, s: FeiraState): number {
  if (s.won) return 100;
  const done = feiraDone(p, s).reduce((a, v, i) => a + (v / p.goals[i]!.n) ** 2, 0) / p.goals.length;
  return clampScore(done * 55);
}

/** Monta o tabuleiro da fase. */
export function feiraBoard(r: Rand, phase: number): FeiraPublic {
  const d = FEIRA_PHASES[phase - 1]!;
  const map = d.map.join('');
  const is = (ch: string) => [...map].map((x) => x === ch);
  const holes = is('#');
  const crate = [...map].map((x) => ('123'.includes(x) ? Number(x) : x === 'f' ? FEIRA_ANTS : 0));
  const net = is('n').map(Number);
  const dust = [...map].map((x) => (x === 'd' ? 1 : x === 'D' ? 2 : 0));
  const blank = [...map].map((x, i) => (holes[i] || crate[i] ? FEIRA_EMPTY : x === 'e' ? FEIRA_PARCEL : 0));
  // O sorteio inicial preenche também as casas com rede; por isso ela só entra depois.
  const grid = shuffled(r, { grid: blank, net: net.map(() => 0) }, d.kinds);
  if (!grid) throw new Error(`fase ${phase} sem tabuleiro possível`);
  const pub: FeiraPublic = {
    phase,
    seed: newSeed(r),
    kinds: d.kinds,
    moves: d.moves,
    goals: d.goals,
    stars: d.stars,
    holes,
    grid,
    dust,
    crate,
    net,
    helps: [0, 0, 0],
  };
  // Com as redes no lugar ainda precisa haver jogada; se não houver, sorteia de novo.
  return feiraMoves(pub).length ? pub : feiraBoard(r, phase);
}

/** Toques: [casa, direção] de cada troca, ou [casa, 2 + ajuda] para usar uma ajuda. */
export const feira: ArcadeGame<FeiraPublic, null> = {
  id: 'feira',
  title: 'Feira Nacional',
  building: 'mercado',
  grade: 3,
  phases: FEIRA_PHASES.length,
  minSeconds: 5,
  maxSeconds: 900,
  setup: (r, level) => ({ pub: feiraBoard(r, level), secret: null }),
  replay(pub, _secret, moves) {
    // Partida aberta antes da troca de versão tem outro formato.
    if (!pub.phase) throw new BadPlay('partida de uma versão anterior');
    let s = feiraStart(pub);
    for (const m of moveList(moves, pub.moves + FEIRA.extraMoves + FEIRA_HELPS.length)) {
      const [cell, dir] = tuple(m, [
        [0, ALL - 1],
        [0, 1 + FEIRA_HELPS.length],
      ]);
      s = (dir! < 2 ? feiraSwap(pub, s, cell!, dir!) : feiraHelp(pub, s, dir! - 2, cell!)).state;
    }
    const done = feiraDone(pub, s);
    return {
      score: feiraScore(pub, s),
      playMs: s.used * 350,
      summary: {
        phase: pub.phase,
        won: s.won ? 1 : 0,
        stars: feiraStars(pub, s.won, s.points),
        points: s.points,
        goals: pub.goals.filter((g, i) => done[i]! >= g.n).length,
        total: pub.goals.length,
        moves: s.used,
        martelo: s.helped[0],
        jogadas: s.helped[1],
        mistura: s.helped[2],
      },
    };
  },
};

/**
 * Ajudas que a fase rende, na ordem de `FEIRA_HELPS`: uma na primeira vez com 3 estrelas, e uma de
 * cada ao vencer pela primeira vez uma fase múltipla de 5. `before` são as estrelas que já tinha.
 */
export function feiraGift(phase: number, before: number, now: number): FeiraHelps {
  const gift: FeiraHelps = [0, 0, 0];
  if (now >= 3 && before < 3) gift[phase % 3]!++;
  if (now > 0 && !before && phase % 5 === 0) gift.forEach((n, i) => (gift[i] = n + 1));
  return gift;
}
