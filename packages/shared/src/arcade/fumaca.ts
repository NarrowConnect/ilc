import { BadPlay, clampScore, moveList, pick, roll, tuple, type ArcadeGame } from './base.js';

/**
 * Água na Fumaça (serviço dos bombeiros): uma casa de treino com nove janelas. O jato fica na janela tocada;
 * fogo sem água cresce e passa para a janela vizinha. Três focos apagados carregam o jato forte, que molha a
 * janela mirada e as vizinhas de uma vez. Ninguém se machuca: a casa está vazia.
 */
export const FUMACA = {
  tick: 100,
  ticks: 500,
  cols: 3,
  rows: 3,
  full: 100,
  grow: 0.55,
  water: 4,
  charge: 3,
  blast: 5500,
};
/** O toque do jato forte, no lugar de uma janela. */
export const FUMACA_BLAST = 9;
export interface FumacaPublic {
  /** Passo em que cada foco começa e a janela. */
  fires: [number, number][];
  /** Quanto o fogo cresce por passo, em centésimos. */
  grow: number;
  /** Para quantas janelas ele passa de uma vez; sem o campo, uma. */
  jump?: number;
  /** Para que lado o fogo passa quando a janela enche, por ordem de acontecer. */
  wind: number[];
}
export interface FumacaState {
  tick: number;
  aim: number;
  /** Fogo em cada janela, em centésimos de 0 a 10000. */
  heat: number[];
  next: number;
  spread: number;
  /** Janelas que já passaram o fogo adiante. */
  burnt: boolean[];
  /** Soma do fogo em todos os passos. */
  total: number;
  out: number;
  /** Focos apagados desde o último jato forte; com três, ele está pronto. */
  charge: number;
  done: boolean;
}
const CELLS = FUMACA.cols * FUMACA.rows;
export const fumacaStart = (): FumacaState => ({
  tick: 0,
  aim: -1,
  heat: Array<number>(CELLS).fill(0),
  next: 0,
  spread: 0,
  burnt: Array<boolean>(CELLS).fill(false),
  total: 0,
  out: 0,
  charge: 0,
  done: false,
});
export const fumacaReady = (s: FumacaState) => s.charge >= FUMACA.charge && s.heat.some((h) => h > 0);
/** Onde o jato forte cai: na janela mirada ou, com a mangueira desligada, na que tem mais fogo. */
export const fumacaTarget = (s: FumacaState) =>
  s.aim >= 0 ? s.aim : s.heat.reduce((a, h, i) => (h > s.heat[a]! ? i : a), 0);
export function fumacaNeighbours(c: number): number[] {
  const x = c % FUMACA.cols;
  const y = Math.floor(c / FUMACA.cols);
  return [
    [x, y - 1],
    [x + 1, y],
    [x - 1, y],
    [x, y + 1],
  ].flatMap(([a, b]) =>
    a! >= 0 && a! < FUMACA.cols && b! >= 0 && b! < FUMACA.rows ? [b! * FUMACA.cols + a!] : [],
  );
}
const wet = (s: FumacaState, c: number, by: number) => {
  if (!s.heat[c]) return;
  s.heat[c] = Math.max(0, s.heat[c]! - by);
  if (s.heat[c]) return;
  s.out++;
  s.charge++;
  s.burnt[c] = false;
  // Fogo apagado: a mangueira desliga e espera a próxima janela.
  if (c === s.aim) s.aim = -1;
};
/** Solta o jato forte. Os focos que ele apaga já contam para o próximo. */
export function fumacaBlast(s: FumacaState) {
  s.charge = 0;
  const at = fumacaTarget(s);
  for (const c of [at, ...fumacaNeighbours(at)]) wet(s, c, FUMACA.blast);
}
export function fumacaTick(p: FumacaPublic, s: FumacaState) {
  if (s.done) return;
  s.tick++;
  while (s.next < p.fires.length && p.fires[s.next]![0] <= s.tick) {
    const c = p.fires[s.next++]![1];
    s.heat[c] = Math.max(s.heat[c]!, 2500);
  }
  for (let c = 0; c < CELLS; c++) {
    if (!s.heat[c]) continue;
    if (c === s.aim) wet(s, c, FUMACA.water * 100);
    else s.heat[c] = Math.min(10_000, s.heat[c]! + p.grow);
    if (s.heat[c] === 10_000 && !s.burnt[c]) {
      // Cheia: passa o fogo para uma vizinha apagada, uma vez.
      s.burnt[c] = true;
      for (let k = 0; k < (p.jump ?? 1); k++) {
        const free = fumacaNeighbours(c).filter((n) => !s.heat[n]);
        if (free.length) s.heat[free[p.wind[s.spread++ % p.wind.length]! % free.length]!] = 2500;
      }
    }
    s.total += s.heat[c]!;
  }
  if ((s.next >= p.fires.length && s.heat.every((h) => !h)) || s.tick >= FUMACA.ticks) s.done = true;
}
export function fumacaScore(s: FumacaState): number {
  // Fogo médio por foco apagado depressa fica perto de 700 mil; cada milhão a mais custa caro.
  const left = s.heat.filter((h) => h > 0).length;
  return clampScore(118 - s.total / 52_000 - left * 6);
}

/** Toques: [passo, janela ou jato forte], em ordem. */
export const fumaca: ArcadeGame<FumacaPublic, null> = {
  id: 'fumaca',
  title: 'Água na Fumaça',
  building: 'bombeiros',
  grade: 2,
  minSeconds: 10,
  maxSeconds: 65,
  setup(r, level) {
    const n = [8, 11, 13, 14, 16][level - 1]!;
    // Os focos vêm em levas: a cada leva, mais de uma janela acende junto.
    const wave = [2, 3, 3, 3, 4][level - 1]!;
    const fires: FumacaPublic['fires'] = [];
    let last = -1;
    for (let i = 0; i < n; i++) {
      // Longe do anterior: o jato forte precisa de escolha.
      let c = roll(r, CELLS);
      while (c === last || (last >= 0 && fumacaNeighbours(last).includes(c))) c = roll(r, CELLS);
      last = c;
      const turn = Math.floor(i / wave);
      fires.push([turn ? 10 + Math.round(((turn * wave) / n) * 340) + roll(r, 14) : 3, c]);
    }
    fires.sort((a, b) => a[0] - b[0]);
    return {
      pub: {
        fires,
        grow: [66, 86, 100, 112, 122][level - 1]!,
        jump: level > 2 ? 2 : 1,
        wind: Array.from({ length: 12 }, () => pick(r, [0, 1, 2, 3])),
      },
      secret: null,
    };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, FUMACA.ticks);
    const s = fumacaStart();
    let last = -1;
    for (const m of list) {
      const [tick, cell] = tuple(m, [
        [0, FUMACA.ticks - 1],
        [0, FUMACA_BLAST],
      ]) as [number, number];
      if (tick < last) throw new BadPlay('toques fora de ordem');
      last = tick;
      while (s.tick < tick && !s.done) fumacaTick(pub, s);
      if (s.done) throw new BadPlay('o fogo já tinha acabado');
      if (cell < CELLS) s.aim = cell;
      else if (fumacaReady(s)) fumacaBlast(s);
      else throw new BadPlay('o jato forte ainda não carregou');
    }
    while (!s.done) fumacaTick(pub, s);
    return {
      score: fumacaScore(s),
      playMs: s.tick * FUMACA.tick,
      summary: {
        out: s.out,
        left: s.heat.filter((h) => h > 0).length,
        seconds: Math.round((s.tick * FUMACA.tick) / 1000),
      },
    };
  },
};
