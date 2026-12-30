import { BadPlay, clampScore, isInt, moveList, roll, type ArcadeGame, type Rand } from './base.js';

/**
 * Mesa do Banco (economista): oito rodadas para manter preços e empregos na faixa boa. É uma
 * simulação à parte: não mexe na economia do jogo. Tudo em décimos de ponto.
 */
export const BANCO = { rounds: 8, inflation: [20, 50] as const, jobs: 930, reserve: 3 };
export interface BancoMove {
  title: string;
  note: string;
  /** Efeito em inflação, emprego e reserva. */
  inf: number;
  jobs: number;
  reserve: number;
}
export const BANCO_MOVES: BancoMove[] = [
  { title: 'Subir os juros', note: 'Segura os preços, mas esfria o emprego', inf: -14, jobs: -9, reserve: 0 },
  { title: 'Baixar os juros', note: 'Anima o emprego, mas empurra os preços', inf: 10, jobs: 12, reserve: 0 },
  {
    title: 'Trazer produtos de fora',
    note: 'Segura os preços e gasta 1 de reserva',
    inf: -12,
    jobs: 0,
    reserve: -1,
  },
  {
    title: 'Abrir obras públicas',
    note: 'Cria empregos e gasta 1 de reserva',
    inf: 3,
    jobs: 14,
    reserve: -1,
  },
  {
    title: 'Guardar reserva',
    note: 'Junta 1 de reserva e tira um pouco de emprego',
    inf: 0,
    jobs: -3,
    reserve: 1,
  },
  { title: 'Esperar uma rodada', note: 'Não custa nada e não muda nada', inf: 0, jobs: 0, reserve: 0 },
];
export const BANCO_NEWS = [
  { title: 'Safra menor encarece o pão', inf: 14, jobs: 0 },
  { title: 'Safra recorde enche os mercados', inf: -11, jobs: 3 },
  { title: 'Fábrica grande fecha as portas', inf: -2, jobs: -13 },
  { title: 'Lojas contratam para as festas', inf: 7, jobs: 9 },
  { title: 'Combustível fica mais caro', inf: 11, jobs: -5 },
  { title: 'Vendas para fora do país caem', inf: -6, jobs: -10 },
  { title: 'Turistas lotam a capital', inf: 6, jobs: 8 },
  { title: 'Povo gasta menos e guarda mais', inf: -9, jobs: -6 },
] as const;
export interface BancoRound {
  news: number;
  /** Três medidas à mesa. */
  options: number[];
}
export interface BancoPublic {
  start: { inf: number; jobs: number };
  /** Força das notícias, em décimos: 10 é a normal. */
  force: number;
  rounds: BancoRound[];
}
export interface BancoState {
  inf: number;
  jobs: number;
  reserve: number;
}
export const bancoStart = (p: BancoPublic): BancoState => ({ ...p.start, reserve: BANCO.reserve });
export const bancoCan = (s: BancoState, m: number) => s.reserve + BANCO_MOVES[m]!.reserve >= 0;
/** A notícia e a medida somam no fim da rodada. */
export function bancoStep(p: BancoPublic, s: BancoState, round: number, move: number): BancoState {
  const news = BANCO_NEWS[p.rounds[round]!.news]!;
  const m = BANCO_MOVES[move]!;
  const cut = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
  return {
    inf: cut(s.inf + m.inf + Math.round((news.inf * p.force) / 10), -20, 200),
    jobs: cut(s.jobs + m.jobs + Math.round((news.jobs * p.force) / 10), 700, 990),
    reserve: Math.min(5, s.reserve + m.reserve),
  };
}
/** Nota da rodada: cheia com os dois na faixa boa; cai conforme cada um se afasta. */
export function bancoGrade(s: BancoState): number {
  const [a, b] = BANCO.inflation;
  const off = Math.max(0, a - s.inf, s.inf - b) + Math.max(0, BANCO.jobs - s.jobs);
  return Math.max(0, 100 - off * 5);
}
function mix(r: Rand, list: number[]) {
  const l = [...list];
  for (let i = l.length - 1; i > 0; i--) {
    const j = roll(r, i + 1);
    [l[i], l[j]] = [l[j]!, l[i]!];
  }
  return l;
}
/** O melhor que se consegue olhando só a notícia da rodada. */
export function bancoBest(p: BancoPublic, s: BancoState, round: number): number {
  const keep = (n: BancoState) =>
    // Entre medidas de mesma nota, a que deixa folga e reserva para a próxima.
    bancoGrade(n) * 10 - Math.abs(n.inf - 35) - Math.max(0, 945 - n.jobs) + n.reserve * 4;
  return p.rounds[round]!.options.filter((m) => bancoCan(s, m)).reduce((a, m) =>
    keep(bancoStep(p, s, round, m)) > keep(bancoStep(p, s, round, a)) ? m : a,
  );
}

/** Toques: a medida escolhida em cada rodada. */
export const banco: ArcadeGame<BancoPublic, null> = {
  id: 'banco',
  title: 'Mesa do Banco',
  building: 'banco_central',
  career: 'economista',
  grade: 3,
  minSeconds: 8,
  maxSeconds: 180,
  setup(r, level) {
    for (;;) {
      const news = mix(r, [...BANCO_NEWS.keys()]);
      const p: BancoPublic = {
        start: { inf: 38 + roll(r, 25), jobs: 925 + roll(r, 20) },
        force: [10, 12, 14, 15, 16][level - 1]!,
        // Uma medida de graça sempre aparece, para ninguém ficar sem saída.
        rounds: news.map((n) => {
          const free = [0, 1, 4, 5][roll(r, 4)]!;
          return {
            news: n,
            options: mix(r, [
              free,
              ...mix(
                r,
                [0, 1, 2, 3, 4, 5].filter((m) => m !== free),
              ).slice(0, 2),
            ]),
          };
        }),
      };
      let s = bancoStart(p);
      let sum = 0;
      for (let i = 0; i < BANCO.rounds; i++) {
        s = bancoStep(p, s, i, bancoBest(p, s, i));
        sum += bancoGrade(s);
      }
      // Só vale o cenário que se resolve bem lendo uma notícia de cada vez.
      if (sum / BANCO.rounds >= 88) return { pub: p, secret: null };
    }
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, BANCO.rounds);
    let s = bancoStart(pub);
    let sum = 0;
    let good = 0;
    list.forEach((m, i) => {
      if (!isInt(m, 0, BANCO_MOVES.length - 1) || !pub.rounds[i]!.options.includes(m) || !bancoCan(s, m))
        throw new BadPlay('medida inválida');
      s = bancoStep(pub, s, i, m);
      sum += bancoGrade(s);
      if (bancoGrade(s) === 100) good++;
    });
    return {
      score: clampScore(sum / BANCO.rounds),
      playMs: list.length * 900,
      summary: { good, rounds: BANCO.rounds, inf: s.inf, jobs: s.jobs },
    };
  },
};
