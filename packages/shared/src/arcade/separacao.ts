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
  faster: 4,
  /** Item que aparece pela primeira vez fica mais tempo: em por cento do normal. */
  fresh: 160,
  /** Itens entre uma troca de lugar das lixeiras e outra. */
  turn: 8,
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
  /** Quem demora na primeira vez de um item vê a lixeira certa piscar (níveis 1 e 2). */
  teach?: boolean;
  /** Ordem das lixeiras na tela, trocada a cada `turn` itens; sem o campo, a de sempre. */
  orders?: number[][];
}
/** Em que ordem as lixeiras aparecem para o item `i`. */
export const separacaoOrder = (p: SeparacaoPublic, i: number): readonly number[] =>
  p.orders?.[Math.floor(i / SEPARACAO.turn) % p.orders.length] ?? [0, 1, 2, 3, 4];
/** Quanto tempo o item fica ao alcance, em centésimos. */
export const separacaoTime = (p: SeparacaoPublic, i: number) =>
  Math.floor(
    (Math.max(p.floor, p.first - i * SEPARACAO.faster) * (separacaoFresh(p, i) ? SEPARACAO.fresh : 100)) /
      100,
  );
/** O item aparece pela primeira vez na partida? */
export const separacaoFresh = (p: SeparacaoPublic, i: number) => p.items.indexOf(p.items[i]!) === i;
export const separacaoBin = (item: number): number => SEPARACAO_ITEMS[item]![1];

/** Embaralha os nomes, para o começo não ter sempre os mesmos objetos nem só uma lixeira. */
const MIXED = [0, 2, 4, 6, 8, 1, 3, 5, 7, 9, 12, 10, 13, 11, 14];
const spread = (items: number[]) => items.map((k) => MIXED[k]!);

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
        [10, 600, 340, 17],
        [15, 540, 300, 19],
        [15, 480, 260, 22],
        [15, 460, 250, 22],
        [15, 400, 220, 25],
      ] as const
    )[level - 1]!;
    const items: number[] = [];
    while (items.length < SEPARACAO.items) {
      // Os objetos chegam aos poucos: dá para aprender um antes do seguinte.
      const k = roll(r, level < 4 ? Math.min(kinds, 4 + Math.floor(items.length / 3)) : kinds);
      if (items[items.length - 1] !== k) items.push(k);
    }
    const teach = level < 3 ? { teach: true } : {};
    if (level < 4) return { pub: { items: spread(items), first, floor, goal, ...teach }, secret: null };
    // As lixeiras trocam de lugar: a primeira ordem é a de sempre, e cada troca mexe em duas ou três.
    const orders = [[0, 1, 2, 3, 4]];
    while (orders.length < SEPARACAO.items / SEPARACAO.turn) {
      const o = [...orders.at(-1)!];
      for (let k = 0; k < level - 3; k++) {
        const [a, b] = [roll(r, 5), roll(r, 4)];
        const c = b < a ? b : b + 1;
        [o[a], o[c]] = [o[c]!, o[a]!];
      }
      if (o.join() !== orders.at(-1)!.join()) orders.push(o);
    }
    return { pub: { items, first, floor, goal, orders }, secret: null };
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
