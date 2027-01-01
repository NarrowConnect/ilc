import { BadPlay, clampScore, isInt, moveList, newSeed, seeded, type ArcadeGame } from './base.js';

/** Mestre de Obras: soltar cada andar no momento certo. Medidas em milésimos da largura inicial. */
export const OBRAS = {
  width: 1000,
  reach: 1150,
  /** Folga do encaixe perfeito: a menor, e quantos passos do andar que está descendo. */
  perfect: 28,
  ease: 1.6,
  streak: 3,
  regain: 90,
  target: 20,
  max: 60,
  tickMs: 1000 / 60,
  settle: 24,
};

export interface ObrasPublic {
  seed: number;
  /** Velocidade do primeiro andar e quanto cresce a cada um, em milésimos por passo. */
  speed: number;
  accel: number;
  /** Largura do primeiro andar. */
  width: number;
}
export interface ObrasState {
  /** Centro e largura do topo. */
  x: number;
  w: number;
  floors: number;
  perfects: number;
  streak: number;
  over: boolean;
  /** O que caiu para fora no último andar, para a cena. */
  cut: number;
  ticks: number;
}
export const obrasStart = (pub: ObrasPublic): ObrasState => ({
  x: 0,
  w: pub.width,
  floors: 0,
  perfects: 0,
  streak: 0,
  over: false,
  cut: 0,
  ticks: 0,
});

/** Quanto o andar anda por passo. */
export const obrasPace = (pub: ObrasPublic, floor: number) => pub.speed + pub.accel * Math.min(floor, 30);
/** Distância do meio que ainda é perfeita: cresce com a velocidade, para caber no tempo de um dedo. */
export const obrasPerfect = (pub: ObrasPublic, floor: number) =>
  Math.max(OBRAS.perfect, obrasPace(pub, floor) * OBRAS.ease);

/** Posição do andar no gancho, `tick` passos depois de aparecer: vai e volta em linha reta. */
export function obrasHook(pub: ObrasPublic, floor: number, tick: number): number {
  const v = obrasPace(pub, floor);
  const span = OBRAS.reach * 2;
  const side = seeded(pub.seed + floor * 977)() < 0.5 ? -1 : 1;
  const p = (tick * v) % (span * 2);
  return side * ((p < span ? p : span * 2 - p) - OBRAS.reach);
}

export function obrasDrop(pub: ObrasPublic, s: ObrasState, tick: number): ObrasState {
  if (s.over || s.floors >= OBRAS.max) throw new BadPlay('a obra já terminou');
  const x = obrasHook(pub, s.floors, tick);
  const d = x - s.x;
  const n = { ...s, ticks: s.ticks + tick + OBRAS.settle, cut: 0 };
  if (Math.abs(d) >= s.w) return { ...n, over: true, streak: 0 };
  n.floors++;
  if (Math.abs(d) <= obrasPerfect(pub, s.floors)) {
    n.perfects++;
    n.streak++;
    if (n.streak % OBRAS.streak === 0) n.w = Math.min(pub.width, n.w + OBRAS.regain);
  } else {
    n.streak = 0;
    n.cut = d;
    n.w = s.w - Math.abs(d);
    n.x = s.x + d / 2;
  }
  n.over = n.floors >= OBRAS.max;
  return n;
}

/** Toques: para cada andar, quantos passos (1/60 s) ele balançou antes de ser solto. */
export const obras: ArcadeGame<ObrasPublic, null> = {
  id: 'obras',
  title: 'Mestre de Obras',
  building: 'residencial',
  grade: 2,
  minSeconds: 8,
  maxSeconds: 180,
  setup: (r, level) => ({
    pub: {
      seed: newSeed(r),
      speed: [15, 19, 23, 25, 27][level - 1]!,
      accel: [0.5, 0.7, 0.9, 1, 1.1][level - 1]!,
      width: [1000, 1000, 1000, 800, 650][level - 1]!,
    },
    secret: null,
  }),
  replay(pub, _secret, moves) {
    let s = obrasStart(pub);
    for (const m of moveList(moves, OBRAS.max + 1)) {
      if (!isInt(m, 1, 60 * 60)) throw new BadPlay('toque inválido');
      s = obrasDrop(pub, s, m);
    }
    return {
      score: clampScore((s.floors / OBRAS.target) * 100),
      playMs: s.ticks * OBRAS.tickMs,
      summary: { floors: s.floors, perfects: s.perfects },
    };
  },
};
