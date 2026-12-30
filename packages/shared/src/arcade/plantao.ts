import {
  BadPlay,
  clampScore,
  isInt,
  moveList,
  pick,
  roll,
  type ArcadeGame,
  type ArcadeLevel,
  type Rand,
} from './base.js';

/**
 * Plantão Médico (serviço da saúde): em cada rodada, dizer quem precisa ser atendido primeiro. É a ideia da
 * triagem, com casos de brincadeira: não ensina a tratar ninguém e não é orientação médica.
 */
export const PLANTAO = { rounds: 8 };
const ROUNDS = [8, 8, 8, 8, 10];
/** O que a pessoa sente e a pressa do caso: 3 agora, 2 logo, 1 pode esperar. */
export const PLANTAO_CASES = [
  ['Falta de ar', 3],
  ['Dor forte no peito', 3],
  ['Desmaiou agora há pouco', 3],
  ['Corte que não para de sangrar', 3],
  ['Reação forte a uma picada', 3],
  ['Febre alta', 2],
  ['Braço inchado depois da queda', 2],
  ['Vomitou várias vezes', 2],
  ['Queimadura na mão', 2],
  ['Dor forte na barriga', 2],
  ['Joelho ralado', 1],
  ['Tosse leve', 1],
  ['Nariz escorrendo', 1],
  ['Farpa no dedo', 1],
  ['Dor de garganta leve', 1],
  ['Veio buscar uma receita', 1],
  // Os índices acima não mudam: as poses da cena usam o número do caso.
  ['Engasgou e não consegue falar', 3],
  ['Não acorda direito', 3],
  ['Bateu a cabeça e está confuso', 3],
  ['Convulsão agora há pouco', 3],
  ['Boca torta e fala enrolada', 3],
  ['Tornozelo torcido e inchado', 2],
  ['Dor de ouvido forte', 2],
  ['Tontura desde cedo', 2],
  ['Corte que precisa de ponto', 2],
  ['Dor de dente forte', 2],
  ['Picada de mosquito', 1],
  ['Unha encravada', 1],
  ['Soluço há uma hora', 1],
  ['Quer medir a pressão', 1],
  ['Coceira no braço', 1],
  ['Bolha no pé', 1],
] as const satisfies readonly (readonly [string, 1 | 2 | 3])[];
export const PLANTAO_RUSH = { 3: 'Precisa ser agora', 2: 'Precisa ser logo', 1: 'Pode esperar' } as const;
export const PLANTAO_NAMES = [
  'Caio',
  'Lia',
  'Beto',
  'Nina',
  'Davi',
  'Rosa',
  'Téo',
  'Iara',
  'Ivo',
  'Bia',
  'Saulo',
  'Dora',
] as const;
export interface PlantaoPatient {
  name: number;
  case: number;
  /** Minutos de espera. */
  wait: number;
  /** Aparência, só para a cena. */
  look: number;
  /** Quem tem preferência no empate de pressa; sem o campo, ninguém. */
  first?: PlantaoFirst;
}
export const PLANTAO_FIRST = { crianca: 'Criança', idoso: 'Pessoa idosa', gestante: 'Gestante' } as const;
export type PlantaoFirst = keyof typeof PLANTAO_FIRST;
export interface PlantaoPublic {
  rounds: PlantaoPatient[][];
}
export const plantaoRush = (p: PlantaoPatient): 1 | 2 | 3 => PLANTAO_CASES[p.case]![1];
/** Quem vai primeiro: o caso com mais pressa; no empate, quem tem preferência; depois, quem espera há mais tempo. */
export const plantaoAnswer = (l: readonly PlantaoPatient[]): number => {
  const key = (p: PlantaoPatient) => plantaoRush(p) * 10_000 + (p.first ? 1000 : 0) + p.wait;
  return l.reduce((a, p, i) => (key(p) > key(l[a]!) ? i : a), 0);
};

const shuffle = <T>(r: Rand, l: readonly T[]) => {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) {
    const j = roll(r, i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};
/** Pressas de uma rodada, em cada nível: do nível 2 em diante há empates. */
const MIX: Record<ArcadeLevel, readonly (readonly (1 | 2 | 3)[])[]> = {
  1: [
    [3, 2, 1],
    [3, 1, 1],
    [2, 1, 1],
    [3, 2, 2],
  ],
  2: [
    [3, 3, 1],
    [3, 2, 2],
    [2, 2, 1],
    [3, 3, 2],
    [1, 1, 1],
  ],
  3: [
    [3, 3, 2, 1],
    [2, 2, 2, 1],
    [3, 3, 2, 2],
    [2, 2, 1, 1],
    [3, 3, 3, 1],
  ],
  4: [
    [3, 3, 2, 1],
    [2, 2, 2, 1],
    [3, 3, 3, 2],
    [2, 2, 1, 1],
    [1, 1, 1, 1],
  ],
  5: [
    [3, 3, 3, 2],
    [2, 2, 2, 1],
    [3, 3, 3, 3],
    [2, 2, 2, 2],
    [1, 1, 1, 1],
  ],
};

/** Toques: quem foi chamado em cada rodada. */
export const plantao: ArcadeGame<PlantaoPublic, null> = {
  id: 'plantao',
  title: 'Plantão Médico',
  building: 'pronto_socorro',
  grade: 2,
  minSeconds: 8,
  maxSeconds: 90,
  setup(r, level) {
    const cases = PLANTAO_CASES.map((_, i) => i);
    return {
      pub: {
        rounds: Array.from({ length: ROUNDS[level - 1]! }, () => {
          const mix = shuffle(r, pick(r, MIX[level]));
          const names = shuffle(
            r,
            PLANTAO_NAMES.map((_, i) => i),
          );
          const waits = shuffle(r, [5, 10, 15, 20, 25, 30, 40, 50]);
          const free = shuffle(r, cases);
          // Do nível 4 em diante, uma ou duas pessoas da fila têm preferência.
          const firsts = shuffle(r, Object.keys(PLANTAO_FIRST) as PlantaoFirst[]).slice(0, 1 + roll(r, 2));
          const seats = shuffle(r, [0, 1, 2, 3]);
          return mix.map((rush, i) => ({
            name: names[i]!,
            case: free.splice(
              free.findIndex((c) => PLANTAO_CASES[c]![1] === rush),
              1,
            )[0]!,
            wait: waits[i]!,
            look: roll(r, 1000),
            ...(level >= 4 && firsts[seats[i]!] ? { first: firsts[seats[i]!]! } : {}),
          }));
        }),
      },
      secret: null,
    };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.rounds.length);
    let hits = 0;
    list.forEach((m, i) => {
      if (!isInt(m, 0, pub.rounds[i]!.length - 1)) throw new BadPlay('paciente inválido');
      if (m === plantaoAnswer(pub.rounds[i]!)) hits++;
    });
    const total = pub.rounds.length;
    return {
      score: clampScore((hits / total) * 100),
      playMs: list.length * 700,
      summary: { hits, total },
    };
  },
};
