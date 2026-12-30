import { BadPlay, clampScore, isInt, moveList, roll, type ArcadeGame } from './base.js';

/**
 * Ponto a Ponto (serviço do ônibus): acelerar, soltar e frear para a porta parar dentro da faixa de cada
 * ponto. Freando cedo, o ônibus para antes e precisa andar mais um pouco; freando tarde, ele ainda para, mas
 * com um tranco que os passageiros sentem; tarde demais, passa do ponto.
 * O tempo anda em passos fixos, então a conta é a mesma no aparelho e no servidor.
 */
export const PONTO = {
  /** Passos por segundo e na partida inteira. */
  hz: 50,
  ticks: 3000,
  /** Metros por segundo, e o ganho por segundo ao acelerar. */
  max: 11,
  gas: 3.4,
  drag: 0.35,
  /** Tempo com a porta aberta, em passos. */
  board: 70,
};
export interface PontoPublic {
  /** Metros do começo até a faixa de cada ponto, e quantas pessoas esperam nele. */
  stops: { at: number; people: number }[];
  /** Metros que a porta pode errar para cada lado. */
  zone: number;
  /** Desaceleração do freio macio e do freio todo: ônibus mais pesado demora mais. */
  soft: number;
  brake: number;
  /** Pista molhada: só para a cena, porque o freio mais fraco já está em `soft` e `brake`. */
  rain?: boolean;
}
/** 0: solto; 1: acelerar; 2: frear. */
export type PontoPedal = 0 | 1 | 2;
export interface PontoState {
  t: number;
  x: number;
  v: number;
  /** Ponto em que está indo. */
  next: number;
  /** Passos que faltam para a porta fechar. */
  doors: number;
  /** Freou forte neste trecho. */
  jolt: boolean;
  /** Um por ponto: 2 na faixa, 1 na faixa com freada forte, 0 passou direto. */
  marks: number[];
}
export const pontoStart = (): PontoState => ({
  t: 0,
  x: 0,
  v: 0,
  next: 0,
  doors: 0,
  jolt: false,
  marks: [],
});
export const pontoOver = (p: PontoPublic, s: PontoState) => s.t >= PONTO.ticks || s.next >= p.stops.length;
/** Um passo, mexendo em `s`. */
export function pontoTick(p: PontoPublic, s: PontoState, pedal: PontoPedal): void {
  s.t++;
  if (s.doors > 0) {
    if (--s.doors === 0) {
      s.next++;
      s.jolt = false;
    }
    return;
  }
  // O freio só aperta mais que o macio quando, sem isso, a porta passaria da faixa.
  const need = pedal === 2 ? pontoNeed(p, s, p.zone * 0.6) : 0;
  const hold = pedal === 2 ? Math.min(p.brake, Math.max(p.soft, need)) : 0;
  if (hold > p.soft * 1.12 && s.v > 1.5) s.jolt = true;
  const push = pedal === 1 ? PONTO.gas : 0;
  s.v = Math.max(0, Math.min(PONTO.max, s.v + (push - hold - PONTO.drag) / PONTO.hz));
  s.x += s.v / PONTO.hz;
  const stop = p.stops[s.next]!;
  if (s.x > stop.at + p.zone) {
    s.marks.push(0);
    s.next++;
    s.jolt = false;
  } else if (s.v === 0 && s.x >= stop.at - p.zone) {
    s.marks.push(s.jolt ? 1 : 2);
    s.doors = PONTO.board;
  }
}
/** Desaceleração que para a porta a `over` metros depois do meio da faixa. */
export const pontoNeed = (p: PontoPublic, s: PontoState, over = 0) =>
  (s.v * s.v) / 2 / Math.max(0.05, p.stops[s.next]!.at + over - s.x);

/** Toques: [passo, pedal], só quando o pedal muda. */
export const ponto: ArcadeGame<PontoPublic, null> = {
  id: 'ponto',
  title: 'Ponto a Ponto',
  building: 'terminal_onibus',
  grade: 2,
  minSeconds: 25,
  maxSeconds: 60,
  setup(r, level) {
    const [zone, soft, brake] = (
      [
        [1.6, 3.4, 7],
        [1.2, 3, 6],
        [0.9, 2.6, 5],
        [0.8, 2.3, 4.4],
        [0.65, 2.1, 4],
      ] as const
    )[level - 1]!;
    let at = 0;
    const stops = Array.from({ length: level === 5 ? 6 : 5 }, () => ({
      at: (at += 40 + roll(r, level === 5 ? 12 : 24)),
      people: 2 + roll(r, 4),
    }));
    return { pub: { stops, zone, soft, brake, rain: level >= 4 }, secret: null };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, 600);
    const s = pontoStart();
    let pedal: PontoPedal = 0;
    let from = -1;
    for (const m of [...list, null]) {
      if (m === null) {
        while (!pontoOver(pub, s)) pontoTick(pub, s, pedal);
        break;
      }
      if (!Array.isArray(m) || m.length !== 2) throw new BadPlay('toque inválido');
      const [t, k] = m as [unknown, unknown];
      if (!isInt(t, from + 1, PONTO.ticks) || !isInt(k, 0, 2)) throw new BadPlay('toque inválido');
      while (s.t < t) {
        if (pontoOver(pub, s)) throw new BadPlay('a linha já tinha acabado');
        pontoTick(pub, s, pedal);
      }
      pedal = k as PontoPedal;
      from = t;
    }
    const sum = s.marks.reduce((a, m) => a + m, 0);
    return {
      score: clampScore((sum / 2 / pub.stops.length) * 100),
      playMs: (s.t * 1000) / PONTO.hz,
      summary: {
        hits: s.marks.filter((m) => m > 0).length,
        total: pub.stops.length,
        hard: s.marks.filter((m) => m === 1).length,
        people: pub.stops.reduce((a, q, i) => a + (s.marks[i] ? q.people : 0), 0),
      },
    };
  },
};
