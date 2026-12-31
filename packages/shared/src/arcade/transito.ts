import { BadPlay, clampScore, moveList, newSeed, roll, seeded, tuple, type ArcadeGame } from './base.js';

/**
 * Trânsito Livre (serviço da polícia): um cruzamento com quatro ruas. O policial abre uma de cada vez;
 * quem espera demais desiste. A ambulância precisa passar logo.
 */
export const TRANSITO = {
  tick: 100,
  ticks: 450,
  /** Tempo entre fechar uma rua e a outra andar. */
  change: 7,
  /** Passos que um carro leva até chegar à faixa. */
  reach: 8,
  /** Um carro a cada tantos passos na rua aberta. */
  gap: 5,
  /** Fila cheia: o próximo carro desiste. */
  room: 6,
  /** Passos que a ambulância espera sem perder pontos. */
  rush: 45,
  /** O ônibus vale por três carros e leva mais tempo para passar. */
  bus: 3,
  busGap: 9,
};
export const TRANSITO_ROADS = ['norte', 'leste', 'sul', 'oeste'] as const;
export interface TransitoPublic {
  seed: number;
  /** Passo em que cada carro chega, a rua, e o que é: 0 carro, 1 ambulância, 2 ônibus. Em ordem. */
  cars: [number, number, 0 | 1 | 2][];
}
export interface TransitoState {
  tick: number;
  open: number;
  /** Passos que faltam para a rua aberta andar. */
  wait: number;
  next: number;
  /** Fila de cada rua: índice do carro, do primeiro ao último. */
  queues: number[][];
  passed: number;
  lost: number;
  /** Ambulâncias que passaram a tempo. */
  quick: number;
  done: boolean;
}
export const transitoStart = (): TransitoState => ({
  tick: 0,
  open: -1,
  wait: 0,
  next: 0,
  queues: [[], [], [], []],
  passed: 0,
  lost: 0,
  quick: 0,
  done: false,
});
/** Quanto cada um vale na conta de quem passou. */
export const transitoWorth = (c: TransitoPublic['cars'][number]) => (c[2] === 2 ? TRANSITO.bus : 1);
/** Abre uma rua. Tocar na que já está aberta não muda nada. */
export function transitoOpen(s: TransitoState, road: number) {
  if (road === s.open) return;
  s.open = road;
  s.wait = TRANSITO.change;
}
/** Um passo. Devolve o carro que passou e os que desistiram, para a cena. */
export function transitoTick(p: TransitoPublic, s: TransitoState) {
  const out = { went: null as number | null, left: [] as number[] };
  if (s.done) return out;
  s.tick++;
  while (s.next < p.cars.length && p.cars[s.next]![0] <= s.tick) {
    const [, road, rush] = p.cars[s.next]!;
    const q = s.queues[road]!;
    // Todos abrem espaço para a ambulância.
    if (rush === 1) q.unshift(s.next);
    else if (q.length < TRANSITO.room) q.push(s.next);
    else {
      s.lost += transitoWorth(p.cars[s.next]!);
      out.left.push(s.next);
    }
    s.next++;
  }
  if (s.open >= 0 && --s.wait <= 0) {
    const q = s.queues[s.open]!;
    // Só passa quem já chegou à faixa: ninguém cruza a rua que acabou de abrir.
    const car = q.length && s.tick - p.cars[q[0]!]![0] >= TRANSITO.reach ? q.shift() : undefined;
    if (car !== undefined) {
      s.passed += transitoWorth(p.cars[car]!);
      if (p.cars[car]![2] === 1 && s.tick - p.cars[car]![0] <= TRANSITO.rush) s.quick++;
      s.wait = p.cars[car]![2] === 2 ? TRANSITO.busGap : TRANSITO.gap;
      out.went = car;
    } else s.wait = 1;
  }
  if (s.tick >= TRANSITO.ticks) s.done = true;
  return out;
}
export const transitoTotal = (p: TransitoPublic) => p.cars.reduce((a, c) => a + transitoWorth(c), 0);
export function transitoScore(p: TransitoPublic, s: TransitoState): number {
  const rush = p.cars.filter((c) => c[2] === 1).length;
  // Girar sem olhar já passa mais da metade dos carros: a nota mede o que vem depois disso.
  const flow = Math.max(0, Math.min(1, (s.passed / transitoTotal(p) - 0.6) / 0.32));
  return clampScore(flow * (rush ? 80 : 100) + (rush ? (s.quick / rush) * 20 : 0));
}

/** Toques: [passo, rua], em ordem. */
export const transito: ArcadeGame<TransitoPublic, null> = {
  id: 'transito',
  title: 'Trânsito Livre',
  building: 'delegacia',
  grade: 3,
  minSeconds: 40,
  maxSeconds: 60,
  setup(r, level) {
    const seed = newSeed(r);
    const g = seeded(seed);
    const total = [60, 66, 70, 66, 70][level - 1]!;
    const cars: TransitoPublic['cars'] = [];
    // Chegam em ondas: por alguns segundos, uma rua enche mais que as outras.
    let busy = roll(g, 4);
    let left = 0;
    for (let i = 0; i < total; i++) {
      if (!left--) {
        busy = (busy + 1 + roll(g, 3)) % 4;
        left = 6 + roll(g, 5);
      }
      const at = 1 + Math.floor((i / total) * (TRANSITO.ticks - 40)) + roll(g, 6);
      cars.push([at, g() < 0.72 ? busy : roll(g, 4), 0]);
    }
    // Do nível 4 em diante, alguns dos carros são ônibus.
    const buses = [0, 0, 0, 5, 7][level - 1]!;
    for (let i = 0; i < buses; i++) cars[Math.floor(((i + 0.2 + g() * 0.6) / buses) * total)]![2] = 2;
    const calls = Math.min(4, level);
    for (let i = 0; i < calls; i++) {
      const at = Math.floor(((i + 0.5) / calls) * (TRANSITO.ticks - 110)) + roll(g, 40);
      cars.push([at + 10, roll(g, 4), 1]);
    }
    cars.sort((a, b) => a[0] - b[0]);
    return { pub: { seed, cars }, secret: null };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, TRANSITO.ticks);
    const s = transitoStart();
    let last = -1;
    for (const m of list) {
      const [tick, road] = tuple(m, [
        [0, TRANSITO.ticks - 1],
        [0, 3],
      ]) as [number, number];
      if (tick < last) throw new BadPlay('toques fora de ordem');
      last = tick;
      while (s.tick < tick) transitoTick(pub, s);
      transitoOpen(s, road);
    }
    while (!s.done) transitoTick(pub, s);
    const rush = pub.cars.filter((c) => c[2] === 1).length;
    return {
      score: transitoScore(pub, s),
      playMs: TRANSITO.ticks * TRANSITO.tick,
      summary: { passed: s.passed, total: transitoTotal(pub), quick: s.quick, rush },
    };
  },
};
