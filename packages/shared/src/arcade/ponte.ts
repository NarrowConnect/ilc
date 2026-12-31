import { BadPlay, clampScore, moveList, roll, tuple, type ArcadeGame } from './base.js';

/**
 * Ponte Firme (engenheiro): escolher a grossura de cada viga de uma treliça, com material limitado,
 * e mandar o caminhão. As forças são de verdade: equilíbrio de cada nó, com o peso em cada ponto.
 */
export const PONTE = { tests: 4, sizes: 3, span: 1.6 };
export interface PontePublic {
  /** Altura dos quatro nós de cima. */
  tops: number[];
  /** Vigas enferrujadas: aguentam metade. */
  rust: number[];
  /** Peso do caminhão, em toneladas. */
  load: number;
  /** Material disponível, em metros de viga fina. */
  budget: number;
  /** Quantas dicas a pessoa pode pedir. */
  tips?: number;
}
/** Nós 0 a 4: pista, da esquerda para a direita. Nós 5 a 8: parte de cima. */
export function ponteNodes(p: Pick<PontePublic, 'tops'>): [number, number][] {
  return [
    ...[0, 1, 2, 3, 4].map((i): [number, number] => [(i - 2) * PONTE.span, 0]),
    ...p.tops.map((h, i): [number, number] => [(i - 1.5) * PONTE.span, h]),
  ];
}
export const PONTE_BEAMS: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [5, 6],
  [6, 7],
  [7, 8],
  [0, 5],
  [5, 1],
  [1, 6],
  [6, 2],
  [2, 7],
  [7, 3],
  [3, 8],
  [8, 4],
];
const N = PONTE_BEAMS.length;
export function ponteLengths(p: Pick<PontePublic, 'tops'>): number[] {
  const at = ponteNodes(p);
  return PONTE_BEAMS.map(([a, b]) => {
    const [x, y] = [at[a]![0] - at[b]![0], at[a]![1] - at[b]![1]];
    return Math.sqrt(x * x + y * y);
  });
}
/** Força em cada viga com peso 1 no nó `at` da pista. Positivo puxa, negativo aperta. */
function solve(p: Pick<PontePublic, 'tops'>, at: number): number[] {
  const nodes = ponteNodes(p);
  const len = ponteLengths(p);
  const size = nodes.length * 2;
  // Incógnitas: 15 vigas e 3 apoios (esquerda presa, direita só apoiada).
  const m = Array.from({ length: size }, () => Array<number>(size + 1).fill(0));
  PONTE_BEAMS.forEach(([a, b], k) => {
    const [x, y] = [(nodes[b]![0] - nodes[a]![0]) / len[k]!, (nodes[b]![1] - nodes[a]![1]) / len[k]!];
    m[a * 2]![k] = x;
    m[a * 2 + 1]![k] = y;
    m[b * 2]![k] = -x;
    m[b * 2 + 1]![k] = -y;
  });
  m[0]![N] = 1;
  m[1]![N + 1] = 1;
  m[9]![N + 2] = 1;
  m[at * 2 + 1]![size] = 1;
  for (let c = 0; c < size; c++) {
    let best = c;
    for (let r = c + 1; r < size; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[best]![c]!)) best = r;
    [m[c], m[best]] = [m[best]!, m[c]!];
    for (let r = 0; r < size; r++) {
      if (r === c) continue;
      const k = m[r]![c]! / m[c]![c]!;
      if (k) for (let j = c; j <= size; j++) m[r]![j]! -= k * m[c]![j]!;
    }
  }
  return m.slice(0, N).map((row, i) => row[size]! / row[i]!);
}
/** Quanto cada viga fina sofre, em cada ponto da travessia. 1 é o limite; viga apertada aguenta menos. */
export function ponteStress(p: Pick<PontePublic, 'tops' | 'rust' | 'load'>): number[][] {
  return [0, 1, 2, 3, 4].map((at) =>
    (at % 4 ? solve(p, at) : Array<number>(N).fill(0)).map((f, i) => {
      const strain = ((f < 0 ? -f * 1.3 : f) * p.load) / 10;
      return p.rust.includes(i) ? strain * 2 : strain;
    }),
  );
}
/** Pior momento de cada viga na travessia. */
export const ponteWorst = (p: Pick<PontePublic, 'tops' | 'rust' | 'load'>) => {
  const all = ponteStress(p);
  return PONTE_BEAMS.map((_, i) => Math.max(...all.map((s) => s[i]!)));
};
/** Grossura que basta em cada viga. */
export const ponteNeed = (p: Pick<PontePublic, 'tops' | 'rust' | 'load'>) =>
  ponteWorst(p).map((w) => Math.max(1, Math.ceil(w - 1e-6)));
export const ponteCost = (p: Pick<PontePublic, 'tops'>, sizes: number[]) =>
  ponteLengths(p).reduce((a, l, i) => a + l * sizes[i]!, 0);

/** A viga que mais precisa de reforço agora e a grossura que resolve; nula quando está tudo firme. */
export function ponteTip(p: PontePublic, sizes: number[]): { beam: number; size: number } | null {
  const [worst, need] = [ponteWorst(p), ponteNeed(p)];
  let beam = -1;
  worst.forEach((w, i) => {
    if (sizes[i]! < need[i]! && (beam < 0 || w / sizes[i]! > worst[beam]! / sizes[beam]!)) beam = i;
  });
  return beam < 0 ? null : { beam, size: need[beam]! };
}
/** Uma viga mais grossa do que precisa: afinar devolve material. */
export const ponteSpare = (p: PontePublic, sizes: number[]) => {
  const need = ponteNeed(p);
  return sizes.findIndex((s, i) => s > need[i]!);
};

const SLACK: Record<number, number> = { 1: 1.7, 2: 1.58, 3: 1.46, 4: 1.34, 5: 1.22 };
/** Toques: um item por teste, com a grossura (1 a 3) das 15 vigas. */
export const ponte: ArcadeGame<PontePublic, null> = {
  id: 'ponte',
  title: 'Ponte Firme',
  building: 'universidade',
  career: 'engenheiro',
  grade: 4,
  landscape: true,
  minSeconds: 6,
  maxSeconds: 240,
  setup(r, level) {
    for (;;) {
      const tops = [0, 1, 2, 3].map(() => (level === 1 ? 1.5 : 1.1 + roll(r, 5) * 0.2));
      const rust: number[] = [];
      while (rust.length < Math.max(1, level - 1)) {
        const b = roll(r, N);
        if (!rust.includes(b)) rust.push(b);
      }
      const top = Math.max(...ponteWorst({ tops, rust, load: 10 }));
      const load = Math.floor(((2.5 + r() * 0.4) / top) * 100) / 10;
      const need = ponteNeed({ tops, rust, load });
      if (need.filter((n) => n > 1).length < 5 || !need.includes(3) || Math.max(...need) > 3) continue;
      const budget = Math.round(ponteCost({ tops }, need) * SLACK[level]! * 10) / 10;
      // Engrossar tudo nunca pode ser a saída.
      if (budget > ponteCost({ tops }, Array(N).fill(3)) * 0.92) continue;
      return { pub: { tops, rust, load, budget, tips: [5, 4, 3, 2, 2][level - 1]! }, secret: null };
    }
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, PONTE.tests);
    const need = ponteNeed(pub);
    const least = ponteCost(pub, need);
    let held = 0;
    let sound = 0;
    let used = 0;
    list.forEach((m, i) => {
      if (held) throw new BadPlay('teste depois da travessia');
      const sizes = tuple(m, Array(N).fill([1, PONTE.sizes]));
      used = ponteCost(pub, sizes);
      if (used > pub.budget) throw new BadPlay('material acima do limite');
      const ok = sizes.filter((s, k) => s >= need[k]!).length;
      sound = Math.max(sound, ok);
      if (ok === N) held = i + 1;
    });
    const waste = used / least - 1;
    return {
      score: clampScore(held ? 100 - waste * 70 - (held - 1) * 6 : ((sound - 8) / (N - 8)) * 50),
      playMs: list.length * 1500,
      summary: { held, tests: list.length, used: Math.round((used / pub.budget) * 100), sound },
    };
  },
};
