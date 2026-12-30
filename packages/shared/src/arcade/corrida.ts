import { BadPlay, clampScore, moveList, pick, roll, tuple, type ArcadeGame } from './base.js';

/** Entrega do Diário: correr em três faixas, desviar e entregar jornais. Passos de 1/60 s. */
export const CORRIDA = { lanes: 3, tickMs: 1000 / 60, gap: 1000, air: 34, change: 7, falls: 3, slow: 45 };

/** O que há em cada faixa: nada, cone (pular), faixa alta (abaixar), carrinho (desviar), jornal, caixa de correio, coração (desconta um tropeço). */
export const CORRIDA_THINGS = ['livre', 'cone', 'barra', 'carrinho', 'jornal', 'correio', 'coracao'] as const;
export type CorridaThing = (typeof CORRIDA_THINGS)[number];
export interface CorridaPublic {
  /** Uma fileira a cada `gap` de distância. */
  rows: CorridaThing[][];
  /** Avanço por passo no começo e no fim do percurso. */
  v0: number;
  v1: number;
}
export type CorridaAction = 0 | 1 | 2 | 3;
export interface CorridaState {
  tick: number;
  dist: number;
  row: number;
  lane: number;
  /** Passos que faltam para terminar o pulo, a abaixada, a troca de faixa e o tropeço. */
  jump: number;
  duck: number;
  moving: number;
  slow: number;
  falls: number;
  papers: number;
  deliveries: number;
  done: boolean;
}
export const corridaStart = (): CorridaState => ({
  tick: 0,
  dist: 0,
  row: 0,
  lane: 1,
  jump: 0,
  duck: 0,
  moving: 0,
  slow: 0,
  falls: 0,
  papers: 0,
  deliveries: 0,
  done: false,
});

/** Esquerda, direita, pular, abaixar. Um gesto fora de hora é ignorado, como no aparelho. */
export function corridaAct(s: CorridaState, a: CorridaAction): void {
  if (a < 2) {
    const to = s.lane + (a ? 1 : -1);
    if (s.moving || to < 0 || to >= CORRIDA.lanes) return;
    s.lane = to;
    s.moving = CORRIDA.change;
  } else if (!s.jump && !s.duck) {
    if (a === 2) s.jump = CORRIDA.air;
    else s.duck = CORRIDA.air;
  }
}
export function corridaTick(p: CorridaPublic, s: CorridaState): void {
  const len = p.rows.length * CORRIDA.gap;
  const v = p.v0 + ((p.v1 - p.v0) * s.dist) / len;
  s.dist += s.slow ? v / 2 : v;
  s.tick++;
  if (s.dist >= (s.row + 1) * CORRIDA.gap) {
    const what = p.rows[s.row]![s.lane]!;
    s.row++;
    const hit = (what === 'cone' && !s.jump) || (what === 'barra' && !s.duck) || what === 'carrinho';
    if (hit) {
      s.falls++;
      s.slow = CORRIDA.slow;
    } else if (what === 'jornal') s.papers++;
    else if (what === 'coracao') s.falls = Math.max(0, s.falls - 1);
    else if (what === 'correio' && s.papers) {
      s.papers--;
      s.deliveries++;
    }
    s.done = s.falls >= CORRIDA.falls || s.row >= p.rows.length;
  }
  for (const k of ['jump', 'duck', 'moving', 'slow'] as const) if (s[k]) s[k]--;
}

/** Toques: [passo, ação], em ordem de tempo; o último é [passo final, -1]. */
export const corrida: ArcadeGame<CorridaPublic, null> = {
  id: 'corrida',
  title: 'Entrega do Diário',
  building: 'diario',
  grade: 4,
  minSeconds: 8,
  maxSeconds: 130,
  setup(r, level) {
    const rows: CorridaThing[][] = [];
    const total = [70, 85, 100, 115, 130][level - 1]!;
    let open = 1;
    for (let i = 0; i < total; i++) {
      const row: CorridaThing[] = ['livre', 'livre', 'livre'];
      // Três primeiras fileiras livres; depois, uma de cada duas traz obstáculos.
      if (i >= 3 && i % 2) {
        // Sempre há passagem na faixa `open`, que anda no máximo uma casa por vez.
        open = Math.max(0, Math.min(2, open + roll(r, 3) - 1));
        const full = r() < Math.min(0.85, 0.25 * level);
        row.forEach((_, l) => {
          if (l === open) row[l] = full ? pick(r, ['cone', 'barra'] as const) : 'livre';
          else if (r() < Math.min(0.9, 0.45 + 0.12 * level))
            row[l] = pick(r, ['cone', 'barra', 'carrinho'] as const);
        });
      } else if (i >= 3) {
        const l = roll(r, 3);
        // Um coração a cada 24 fileiras, sempre na faixa de alguém que teria de sair do caminho livre.
        row[l] = i % 8 === 6 ? 'correio' : i % 24 === 20 ? 'coracao' : 'jornal';
        if (row[l] === 'correio') {
          row[l] = 'livre';
          row[r() < 0.5 ? 0 : 2] = 'correio';
        }
      }
      rows.push(row);
    }
    return {
      pub: { rows, v0: [17, 19, 21, 23, 25][level - 1]!, v1: [25, 29, 33, 36, 39][level - 1]! },
      secret: null,
    };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, 1500);
    const s = corridaStart();
    let last = 0;
    list.forEach((m, i) => {
      const [t, a] = tuple(m, [
        [last, 60 * 130],
        [-1, 3],
      ]) as [number, number];
      if ((a === -1) !== (i === list.length - 1)) throw new BadPlay('fim da corrida fora de lugar');
      while (s.tick < t && !s.done) corridaTick(pub, s);
      if (s.done && a !== -1) throw new BadPlay('gesto depois do fim');
      if (a >= 0) corridaAct(s, a as CorridaAction);
      last = t;
    });
    const boxes = pub.rows.flat().filter((x) => x === 'correio').length;
    return {
      score: clampScore((s.row / pub.rows.length) * 70 + (s.deliveries / Math.max(1, boxes)) * 30),
      playMs: s.tick * CORRIDA.tickMs,
      summary: { distance: Math.round(s.dist / 100), deliveries: s.deliveries, boxes, falls: s.falls },
    };
  },
};
