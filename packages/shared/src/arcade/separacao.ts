import { BadPlay, clampScore, isInt, moveList, roll, type ArcadeGame } from './base.js';

/**
 * Separação Certa (serviço da coleta): cada item que chega na esteira vai para a lixeira da sua cor. A
 * esteira acelera; o item que ninguém separa segue para o aterro.
 */
export const SEPARACAO = {
  /** Tempo em centésimos de segundo. */
  time: 6000,
  /** Do item separado até o próximo ficar na frente. */
  gap: 35,
  items: 80,
  /** Quanto cada item tem a menos de tempo que o anterior. */
  faster: 6,
};
export const SEPARACAO_BINS = ['Papel', 'Plástico', 'Vidro', 'Metal', 'Orgânico'] as const;
/** Cores oficiais da coleta seletiva no Brasil. */
export const SEPARACAO_COLORS = ['#3f74c9', '#d9443c', '#3f9a48', '#edbb35', '#8a5f3d'] as const;
/** O nome de cada item e a lixeira dele. Os dez primeiros são os do nível 1. */
export const SEPARACAO_ITEMS = [
  ['Jornal', 0],
  ['Caixa de papelão', 0],
  ['Garrafa PET', 1],
  ['Copo descartável', 1],
  ['Garrafa de vidro', 2],
  ['Pote de geleia', 2],
  ['Lata de refrigerante', 3],
  ['Lata de conserva', 3],
  ['Casca de banana', 4],
  ['Resto de maçã', 4],
  ['Caderno usado', 0],
  ['Frasco de xampu', 1],
  ['Copo de vidro', 2],
  ['Tampa de panela', 3],
  ['Casca de ovo', 4],
] as const satisfies readonly (readonly [string, number])[];
export interface SeparacaoPublic {
  items: number[];
  /** Tempo do primeiro item na frente e o menor a que se chega. */
  first: number;
  floor: number;
  /** Itens certos que valem a nota cheia. */
  goal: number;
}
/** Quanto tempo o item fica ao alcance, em centésimos. */
export const separacaoTime = (p: SeparacaoPublic, i: number) =>
  Math.max(p.floor, p.first - i * SEPARACAO.faster);
export const separacaoBin = (item: number): number => SEPARACAO_ITEMS[item]![1];

/** Toques: [tempo que o item ficou na frente, lixeira]; -1 quando ninguém separou. */
export const separacao: ArcadeGame<SeparacaoPublic, null> = {
  id: 'separacao',
  title: 'Separação Certa',
  building: 'central_reciclagem',
  grade: 1,
  minSeconds: 40,
  maxSeconds: 60,
  setup(r, level) {
    const [kinds, first, floor, goal] = (
      [
        [10, 420, 200, 24],
        [15, 360, 170, 28],
        [15, 300, 150, 32],
      ] as const
    )[level - 1]!;
    const items: number[] = [];
    while (items.length < SEPARACAO.items) {
      const k = roll(r, kinds);
      if (items[items.length - 1] !== k) items.push(k);
    }
    return { pub: { items, first, floor, goal }, secret: null };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.items.length);
    let [t, hits, wrong, missed] = [0, 0, 0, 0];
    list.forEach((m, i) => {
      if (!Array.isArray(m) || m.length !== 2) throw new BadPlay('toque inválido');
      const [wait, bin] = m as [unknown, unknown];
      const most = separacaoTime(pub, i);
      if (!isInt(wait, 0, most) || !isInt(bin, -1, 4)) throw new BadPlay('toque inválido');
      if (bin < 0 && wait !== most) throw new BadPlay('o item ainda estava na esteira');
      t += wait;
      if (t > SEPARACAO.time) throw new BadPlay('o tempo já tinha acabado');
      t += SEPARACAO.gap;
      if (bin < 0) missed++;
      else if (bin === separacaoBin(pub.items[i]!)) hits++;
      else wrong++;
    });
    return {
      score: clampScore(((hits - (wrong + missed) / 2) / pub.goal) * 100),
      playMs: Math.min(t, SEPARACAO.time) * 10,
      summary: { hits, wrong, missed },
    };
  },
};
