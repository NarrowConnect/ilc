import { BadPlay, clampScore, isInt, moveList, roll, type ArcadeGame } from './base.js';

/**
 * Raio-X (serviço da saúde): uma fratura em cada imagem ou, nos níveis de cima, nenhuma. É achar a diferença no desenho; não ensina
 * a tratar ninguém e não é orientação médica.
 */
export const RAIOX = { tries: 3 };
/** O que cada tentativa vale na imagem. */
export const RAIOX_WORTH = [100, 50, 20] as const;
export interface RaioxBone {
  name: string;
  /** Linha do osso, num quadro de 100 por 150 com o zero no meio e o alto para cima. */
  line: [number, number][];
  /** Grossura. */
  r: number;
}
const bone = (name: string, r: number, ...line: [number, number][]): RaioxBone => ({ name, r, line });
/** Dedo: ossos em fila, a partir de um ponto e com uma inclinação. */
const finger = (x: number, y: number, lean: number, sizes: number[], r: number): RaioxBone[] => {
  const out: RaioxBone[] = [];
  sizes.forEach((s, i) => {
    const to: [number, number] = [x + lean * s, y + s];
    out.push(bone(i ? 'osso do dedo' : 'osso da palma', r - i * 0.35, [x, y], to));
    [x, y] = [to[0] + lean * 4, to[1] + 4];
  });
  return out;
};
/** Costela: sai da coluna, sobe um pouco e desce pelo lado, em arco. */
const RIB_ARC = [
  [0, 0],
  [0.34, 4.5],
  [0.64, 5.5],
  [0.86, 3],
  [0.98, -2.5],
  [0.98, -9],
  [0.86, -14.5],
] as const;
const rib = (side: number, i: number): RaioxBone => {
  const w = 19 + Math.min(i, 3) * 4;
  return bone(
    'costela',
    2.1,
    ...RIB_ARC.map(([k, y]): [number, number] => [side * (6 + w * k), 44 - i * 13.5 + y]),
  );
};
export const RAIOX_PARTS = {
  mao: {
    name: 'Mão',
    story: 'Prendeu a mão na porta',
    bones: [
      bone('rádio', 5.4, [-8, -70], [-9, -34]),
      bone('ulna', 4.2, [9, -70], [9, -35]),
      ...finger(-15, -20, -0.72, [16, 13, 9], 3.1).map((b, i) => (i ? { ...b, name: 'osso do polegar' } : b)),
      ...finger(-10, -13, -0.2, [25, 16, 11, 8], 3),
      ...finger(-1, -12, -0.02, [26, 18, 13, 9], 3),
      ...finger(8, -14, 0.13, [24, 16, 12, 8], 3),
      ...finger(16, -18, 0.3, [21, 13, 9, 7], 2.8),
    ],
  },
  pe: {
    name: 'Pé',
    story: 'Chutou a trave sem querer',
    bones: [
      ...finger(-15, -12, -0.1, [28, 15, 11], 4.4),
      ...finger(-5, -8, -0.03, [31, 14, 7, 6], 3),
      ...finger(4, -10, 0.05, [30, 12, 6, 5], 2.9),
      ...finger(12, -14, 0.14, [29, 11, 6, 5], 2.8),
      ...finger(20, -20, 0.24, [28, 10, 5, 4], 2.8),
    ].map((b) => (b.name === 'osso da palma' ? { ...b, name: 'osso do pé' } : b)),
  },
  braco: {
    name: 'Braço',
    story: 'Caiu do balanço',
    bones: [
      bone('úmero', 6, [-2, 66], [0, 8]),
      bone('rádio', 4.4, [-6, -4], [-10, -60]),
      bone('ulna', 4, [6, 0], [7, -60]),
    ],
  },
  perna: {
    name: 'Perna',
    story: 'Tropeçou na escada',
    bones: [
      bone('fêmur', 7, [-4, 68], [0, 14]),
      bone('tíbia', 6.2, [-1, -4], [-1, -64]),
      bone('fíbula', 2.8, [12, -10], [11, -64]),
    ],
  },
  costelas: {
    name: 'Costelas',
    story: 'Bateu no guidão da bicicleta',
    bones: [
      bone('clavícula', 2.6, [-5, 60], [-19, 64], [-33, 58]),
      bone('clavícula', 2.6, [5, 60], [19, 64], [33, 58]),
      ...[-1, 1].flatMap((side) => Array.from({ length: 7 }, (_, i) => rib(side, i))),
    ],
  },
} as const satisfies Record<string, { name: string; story: string; bones: RaioxBone[] }>;
export type RaioxPart = keyof typeof RAIOX_PARTS;
export interface RaioxImage {
  part: RaioxPart;
  /** O osso quebrado, ou -1 (RAIOX_FINE) quando está tudo inteiro. */
  broken: number;
  /** Onde ele quebrou, em centésimos do comprimento. */
  at: number;
  /** Fissura: só um risco, sem sair do lugar. */
  thin: boolean;
  /** Imagem espelhada: o outro lado do corpo. */
  flip: boolean;
}
export interface RaioxPublic {
  images: RaioxImage[];
  /** Tentativas por imagem; sem o campo, três. */
  tries?: number;
}
/** A resposta "está tudo inteiro". */
export const RAIOX_FINE = -1;
export const raioxTries = (p: RaioxPublic) => p.tries ?? RAIOX.tries;

/** Toques: em cada imagem, os ossos tentados, até acertar ou acabar as tentativas. */
export const raiox: ArcadeGame<RaioxPublic, null> = {
  id: 'raiox',
  title: 'Raio-X',
  building: 'pronto_socorro',
  grade: 1,
  minSeconds: 5,
  maxSeconds: 60,
  setup(r, level) {
    const parts = Object.keys(RAIOX_PARTS) as RaioxPart[];
    const order: RaioxPart[] = [];
    while (parts.length) order.push(...parts.splice(roll(r, parts.length), 1));
    // No nível 5, uma parte volta numa sexta imagem.
    if (level === 5) order.push(order[0]!);
    const fine = new Set<number>();
    while (fine.size < Math.max(0, level - 3)) fine.add(roll(r, order.length));
    return {
      pub: {
        images: order.map((part, i) => ({
          part,
          broken: fine.has(i) ? RAIOX_FINE : roll(r, RAIOX_PARTS[part].bones.length),
          at: 35 + roll(r, 31),
          // Nível 1 só com quebra à vista; no 2, alternadas; do 3 em diante, só fissura.
          thin: level >= 3 || (level === 2 && i % 2 === 1),
          flip: r() < 0.5,
        })),
        tries: level >= 4 ? 2 : RAIOX.tries,
      },
      secret: null,
    };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.images.length);
    let [sum, hits, first, taps] = [0, 0, 0, 0];
    list.forEach((m, i) => {
      const { part, broken } = pub.images[i]!;
      const tried = moveList(m, raioxTries(pub));
      tried.forEach((b, k) => {
        if (!isInt(b, RAIOX_FINE, RAIOX_PARTS[part].bones.length - 1) || tried.indexOf(b) !== k)
          throw new BadPlay('osso inválido');
        if (k && tried[k - 1] === broken) throw new BadPlay('a imagem já tinha acabado');
        taps++;
      });
      const k = tried.indexOf(broken);
      if (k < 0) return;
      hits++;
      if (!k) first++;
      sum += RAIOX_WORTH[k]!;
    });
    return {
      score: clampScore(sum / pub.images.length),
      playMs: taps * 500,
      summary: { hits, first, total: pub.images.length },
    };
  },
};
