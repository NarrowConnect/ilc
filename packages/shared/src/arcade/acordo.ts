import { BadPlay, clampScore, moveList, roll, tuple, type ArcadeGame } from './base.js';

/**
 * Acordo na Mesa (jurista): mediar uma briga entre vizinhos. A proposta junta uma saída para cada um
 * dos três assuntos. Cada lado tem um limite escondido, e a reação mostra quanto falta.
 */
export const ACORDO = { tries: 6 };
interface Topic {
  title: string;
  options: [string, string, string];
  /** Inclinação de cada lado por opção, de -2 (detesta) a 2 (adora). O texto deixa isso claro. */
  lean: [[number, number, number], [number, number, number]];
}
export interface AcordoStory {
  title: string;
  wants: [string, string];
  topics: [Topic, Topic, Topic];
}
export const ACORDO_STORIES: AcordoStory[] = [
  {
    title: 'A árvore no muro',
    wants: ['Quer guardar a árvore', 'Não quer varrer folhas'],
    topics: [
      {
        title: 'A árvore',
        options: ['Fica como está', 'Podar o galho', 'Trocar por uma menor'],
        lean: [
          [2, 1, -2],
          [-2, 1, 2],
        ],
      },
      {
        title: 'As folhas',
        options: ['O dono varre', 'Um dia cada um', 'Cada um no seu lado'],
        lean: [
          [-1, 1, 2],
          [2, 1, -2],
        ],
      },
      {
        title: 'As frutas',
        options: ['Ficam com o dono', 'Meio a meio', 'Quem pegar leva'],
        lean: [
          [2, 0, -1],
          [-1, 2, 1],
        ],
      },
    ],
  },
  {
    title: 'O ensaio da banda',
    wants: ['Quer ensaiar em casa', 'Quer dormir cedo'],
    topics: [
      {
        title: 'O horário',
        options: ['Até as 18h', 'Até as 20h', 'Até as 23h'],
        lean: [
          [-1, 1, 2],
          [2, 1, -2],
        ],
      },
      {
        title: 'O som',
        options: ['Volume livre', 'Porta fechada', 'Só com fones'],
        lean: [
          [2, 1, -2],
          [-2, 1, 2],
        ],
      },
      {
        title: 'Os dias',
        options: ['Todo dia', 'Três por semana', 'Só no sábado'],
        lean: [
          [2, 1, -1],
          [-2, 0, 2],
        ],
      },
    ],
  },
  {
    title: 'O cachorro do quintal',
    wants: ['Quer o cachorro solto', 'Quer o jardim inteiro'],
    topics: [
      {
        title: 'O quintal',
        options: ['Solto o dia todo', 'Solto de manhã', 'Sempre na guia'],
        lean: [
          [2, 1, -2],
          [-2, 1, 2],
        ],
      },
      {
        title: 'A cerca',
        options: ['Quem tem o cão paga', 'Os dois pagam', 'Fica sem cerca'],
        lean: [
          [-1, 1, 1],
          [2, 0, -2],
        ],
      },
      {
        title: 'O jardim',
        options: ['Replantar tudo', 'Replantar as flores', 'Pedir desculpas'],
        lean: [
          [-2, 0, 2],
          [2, 1, -1],
        ],
      },
    ],
  },
  {
    title: 'A vaga na rua',
    wants: ['Chega tarde do trabalho', 'Precisa da vaga de dia'],
    topics: [
      {
        title: 'De dia',
        options: ['Vaga de quem chega', 'Reservada à loja', 'Uma hora por carro'],
        lean: [
          [1, -1, 1],
          [-2, 2, 1],
        ],
      },
      {
        title: 'De noite',
        options: ['Livre para todos', 'De quem mora ali', 'Reservada à loja'],
        lean: [
          [0, 2, -2],
          [0, -1, 2],
        ],
      },
      {
        title: 'A placa',
        options: ['A loja paga', 'Dividir o custo', 'Sem placa'],
        lean: [
          [2, 0, 0],
          [-1, 1, -1],
        ],
      },
    ],
  },
  {
    title: 'A reforma barulhenta',
    wants: ['Quer acabar logo a obra', 'Trabalha em casa de manhã'],
    topics: [
      {
        title: 'O horário',
        options: ['O dia inteiro', 'Só à tarde', 'Das 10h às 16h'],
        lean: [
          [2, -1, 1],
          [-2, 2, 0],
        ],
      },
      {
        title: 'O sábado',
        options: ['Com obra', 'Obra sem barulho', 'Sem obra'],
        lean: [
          [2, 1, -2],
          [-1, 1, 2],
        ],
      },
      {
        title: 'O pó',
        options: ['Tapar com lona', 'Limpar no fim', 'Cada um limpa o seu'],
        lean: [
          [-1, 1, 2],
          [2, 1, -2],
        ],
      },
    ],
  },
  {
    title: 'A horta do prédio',
    wants: ['Quer plantar mais', 'Quer lugar para as crianças'],
    topics: [
      {
        title: 'O espaço',
        options: ['Tudo vira horta', 'Metade para cada', 'Só um canteiro'],
        lean: [
          [2, 1, -1],
          [-2, 1, 2],
        ],
      },
      {
        title: 'A rega',
        options: ['Só quem planta', 'Rodízio de todos', 'As crianças ajudam'],
        lean: [
          [-1, 2, 1],
          [1, -1, 2],
        ],
      },
      {
        title: 'A colheita',
        options: ['De quem plantou', 'Dividir com todos', 'Vender e comprar brinquedos'],
        lean: [
          [2, 0, -1],
          [-1, 1, 2],
        ],
      },
    ],
  },
];
const NAMES = ['Beto', 'Dora', 'Caio', 'Lina', 'Nara', 'Gael', 'Iara', 'Davi', 'Rosa', 'Tito'];
export interface AcordoSide {
  name: string;
  look: { skin: number; hair: number; style: number; glasses: boolean };
  /** Quanto cada saída agrada, por assunto. */
  taste: number[][];
}
export interface AcordoPublic {
  story: number;
  sides: [AcordoSide, AcordoSide];
  /** Soma que cada lado exige para aceitar. */
  limit: number;
  /** Propostas disponíveis; sem o campo, são seis. */
  tries?: number;
}
export const acordoTries = (p: AcordoPublic) => p.tries ?? ACORDO.tries;
export const acordoSum = (s: AcordoSide, plan: number[]) => plan.reduce((a, o, t) => a + s.taste[t]![o]!, 0);
/** Reação dos dois: quanto do limite foi atendido (100 aceita) e o assunto que mais incomoda. */
export function acordoReact(p: AcordoPublic, plan: number[]) {
  return p.sides.map((s) => {
    const sum = acordoSum(s, plan);
    const gap = plan.map((o, t) => Math.max(...s.taste[t]!) - s.taste[t]![o]!);
    return {
      mood: Math.max(5, Math.min(100, Math.floor((sum / p.limit) * 100))),
      ok: sum >= p.limit,
      sore: gap.indexOf(Math.max(...gap)),
    };
  }) as [AcordoReaction, AcordoReaction];
}
export interface AcordoReaction {
  mood: number;
  ok: boolean;
  sore: number;
}
export const ACORDO_PLANS = Array.from({ length: 27 }, (_, i) => [
  Math.floor(i / 9),
  Math.floor(i / 3) % 3,
  i % 3,
]);
export const ACORDO_SCORE = [100, 100, 88, 76, 64, 52];

/** Toques: cada proposta, com uma saída por assunto. */
export const acordo: ArcadeGame<AcordoPublic, null> = {
  id: 'acordo',
  title: 'Acordo na Mesa',
  building: 'tribunal',
  career: 'jurista',
  grade: 2,
  minSeconds: 4,
  maxSeconds: 180,
  setup(r, level) {
    for (;;) {
      const story = roll(r, ACORDO_STORIES.length);
      const a = roll(r, NAMES.length);
      const b = (a + 1 + roll(r, NAMES.length - 1)) % NAMES.length;
      const sides = [a, b].map((n, k) => ({
        name: NAMES[n]!,
        look: { skin: roll(r, 4), hair: roll(r, 5), style: roll(r, 4), glasses: r() < 0.3 },
        // O gosto de verdade foge um pouco do que o texto sugere: por isso vale olhar a reação.
        taste: ACORDO_STORIES[story]!.topics.map((t) => t.lean[k]!.map((l) => 20 + l * 6 + roll(r, 13) - 6)),
      })) as [AcordoSide, AcordoSide];
      const fair = ACORDO_PLANS.map((p) => Math.min(acordoSum(sides[0], p), acordoSum(sides[1], p))).sort(
        (x, y) => y - x,
      );
      const many = Math.max(1, 5 - level);
      // Empate no limite mudaria quantas saídas existem.
      if (fair[many - 1] === fair[many] || fair[many - 1]! < 62) continue;
      return {
        pub: { story, sides, limit: fair[many - 1]!, tries: level === 5 ? 5 : ACORDO.tries },
        secret: null,
      };
    }
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, acordoTries(pub));
    let done = 0;
    let best = 0;
    list.forEach((m, i) => {
      if (done) throw new BadPlay('proposta depois do acordo');
      const [a, b] = acordoReact(pub, tuple(m, Array(3).fill([0, 2])));
      best = Math.max(best, Math.min(a.mood, b.mood));
      if (a.ok && b.ok) done = i + 1;
    });
    return {
      score: clampScore(done ? ACORDO_SCORE[done - 1]! : best * 0.45),
      playMs: list.length * 1200,
      summary: { done, tries: list.length, best },
    };
  },
};
