import { BadPlay, clampScore, isInt, moveList, roll, type ArcadeGame } from './base.js';

/** Linha de Montagem (industrial): tirar da esteira as peças com defeito, com a esteira acelerando. */
export const LINHA = { ms: 60_000, gap: 1.7, length: 12 };
export const LINHA_FLAWS = ['', 'dente quebrado', 'ferrugem', 'sem furo', 'amassada'] as const;
export interface LinhaPiece {
  /** 0: boa. Os demais seguem LINHA_FLAWS. */
  flaw: number;
  /** Posição na largura da esteira, em centésimos. */
  x: number;
  /** Giro da peça, em graus. */
  r: number;
}
export interface LinhaPublic {
  /** Velocidade no começo e no fim, em medidas da esteira por segundo. */
  speed: [number, number];
  pieces: LinhaPiece[];
}
/** Quanto a esteira já andou. */
export function linhaDist(p: LinhaPublic, ms: number): number {
  const t = Math.min(ms, LINHA.ms) / 1000;
  return p.speed[0] * t + (((p.speed[1] - p.speed[0]) / (LINHA.ms / 1000)) * t * t) / 2;
}
/** Posição da peça na esteira: 0 é a entrada; além de `length`, já saiu. */
export const linhaAt = (p: LinhaPublic, i: number, ms: number) => linhaDist(p, ms) - i * LINHA.gap;

const SPEED: Record<number, [number, number]> = {
  1: [1.3, 2],
  2: [1.5, 2.6],
  3: [1.8, 3.2],
  4: [2, 3.6],
  5: [2.2, 4],
};
/** Toques: as peças tiradas da esteira, em ordem. */
export const linha: ArcadeGame<LinhaPublic, null> = {
  id: 'linha',
  title: 'Linha de Montagem',
  building: 'fabrica',
  career: 'industrial',
  grade: 3,
  minSeconds: 58,
  maxSeconds: 75,
  setup(r, level) {
    const speed = SPEED[level]!;
    const n = Math.floor((linhaDist({ speed, pieces: [] }, LINHA.ms) - LINHA.length) / LINHA.gap);
    // Uma em cada três ou quatro tem defeito, sem combinar um ritmo que dê para decorar.
    const pieces = Array.from({ length: n }, (_, i) => ({
      flaw: i && r() < 0.3 ? 1 + roll(r, Math.min(4, level)) : 0,
      x: roll(r, 61) - 30,
      r: roll(r, 360),
    }));
    if (!pieces.some((p) => p.flaw)) pieces[3]!.flaw = 1;
    return { pub: { speed, pieces }, secret: null };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.pieces.length);
    const out = new Set<number>();
    for (const m of list) {
      if (!isInt(m, 0, pub.pieces.length - 1) || out.has(m)) throw new BadPlay('peça inválida');
      out.add(m);
    }
    const total = pub.pieces.filter((p) => p.flaw).length;
    const caught = [...out].filter((i) => pub.pieces[i]!.flaw).length;
    const wrong = out.size - caught;
    return {
      score: clampScore((caught / total) * 100 - wrong * 7),
      playMs: 0,
      summary: { caught, total, wrong },
    };
  },
};
