import { BadPlay, clampScore, isInt, moveList, pick, roll, type ArcadeGame } from './base.js';

/**
 * Preço Justo (economista): escolher o preço do pão a cada dia. É um exercício: não mexe no Mercado
 * Nacional nem na economia do jogo. Preços em centavos.
 */
export const PRECO = { days: 7, min: 200, max: 800, step: 25, miss: 0.5 };
export const PRECO_SKY = { sol: 'Sol', nublado: 'Nublado', chuva: 'Chuva' } as const;
export const PRECO_NEWS = {
  festa: 'Festa na praça: muito mais gente na rua',
  feriado: 'Feriado: bairro vazio',
  excursao: 'Excursão chegando: gente com fome',
} as const;
export interface PrecoDay {
  sky: keyof typeof PRECO_SKY;
  /** Pães que saíram do forno. O que sobra não serve para amanhã. */
  stock: number;
  /** Preço das duas barracas vizinhas. */
  rivals: [number, number];
  news: keyof typeof PRECO_NEWS | null;
  /** Gente que passaria com o preço igual ao dos vizinhos. */
  crowd: number;
  /** Quanto custa cada pão que sobra, do nível 4 em diante. */
  waste?: number;
}
export interface PrecoPublic {
  days: PrecoDay[];
  /** O que a tela conta antes de abrir: 2 gente e caixa, 1 só a gente; sem o campo, só mais ou menos gente. */
  help?: 1 | 2;
}
const SKY_CROWD = { sol: 40, nublado: 30, chuva: 18 };
const NEWS_CROWD = { festa: 1.6, feriado: 0.55, excursao: 1.4 };

/** Quantas pessoas querem comprar por este preço: cada 1% acima dos vizinhos afasta 1,6% delas. */
export function precoWant(d: PrecoDay, price: number): number {
  const mean = (d.rivals[0] + d.rivals[1]) / 2;
  return Math.max(0, Math.round(d.crowd * Math.min(1.9, 1 - 1.6 * (price / mean - 1))));
}
export function precoSell(d: PrecoDay, price: number) {
  const want = precoWant(d, price);
  const sold = Math.min(want, d.stock);
  const left = d.stock - sold;
  return { want, sold, left, missed: want - sold, cash: sold * price - left * (d.waste ?? 0) };
}
export function precoBest(d: PrecoDay): number {
  let best = -Infinity;
  for (let p = PRECO.min; p <= PRECO.max; p += PRECO.step) best = Math.max(best, precoSell(d, p).cash);
  return best;
}
/** Nota do dia: metade do melhor resultado possível vale zero; o melhor vale 100. */
export function precoGrade(d: PrecoDay, price: number): number {
  // A perda é medida contra o melhor dia sem contar a sobra: dia fraco não vira tudo ou nada.
  const { waste, ...plain } = d;
  const lost = (precoBest(d) - precoSell(d, price).cash) / (waste ? precoBest(plain) : precoBest(d));
  return Math.max(0, 1 - lost / PRECO.miss) * 100;
}

/** Toques: o preço de cada dia, em passos de 25 centavos a partir do mínimo. */
export const preco: ArcadeGame<PrecoPublic, null> = {
  id: 'preco',
  title: 'Preço Justo',
  building: 'mercado',
  career: 'economista',
  grade: 2,
  minSeconds: 10,
  maxSeconds: 180,
  setup(r, level) {
    const days = Array.from({ length: PRECO.days }, (_, i): PrecoDay => {
      const sky = pick(r, ['sol', 'sol', 'nublado', 'chuva'] as const);
      const news =
        level > 1 && i && r() < [0, 0.25, 0.45, 0.55, 0.7][level - 1]!
          ? pick(r, ['festa', 'feriado', 'excursao'] as const)
          : null;
      const near = 350 + roll(r, level === 1 ? 5 : 9) * 25;
      const gap = roll(r, 4) * 25;
      const crowd = SKY_CROWD[sky] * (news ? NEWS_CROWD[news] : 1) * (0.94 + r() * 0.12);
      return {
        sky,
        // Forno e movimento nem sempre combinam: é o que manda subir ou baixar o preço.
        stock: pick(r, level === 1 ? [16, 24, 32, 40] : [12, 18, 24, 32, 42]),
        rivals: [near, near + gap],
        news,
        crowd: Math.round(crowd),
        ...(level > 3 ? { waste: level === 4 ? 100 : 200 } : {}),
      };
    });
    return { pub: { days, ...(level === 1 ? { help: 2 } : level < 4 ? { help: 1 } : {}) }, secret: null };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.days.length);
    let [cash, sold, left, grade] = [0, 0, 0, 0];
    list.forEach((m, i) => {
      if (!isInt(m, 0, (PRECO.max - PRECO.min) / PRECO.step)) throw new BadPlay('preço inválido');
      const d = pub.days[i]!;
      const price = PRECO.min + m * PRECO.step;
      const s = precoSell(d, price);
      cash += s.cash;
      sold += s.sold;
      left += s.left;
      grade += precoGrade(d, price);
    });
    return {
      score: clampScore(grade / pub.days.length),
      playMs: list.length * 900,
      summary: { days: list.length, cash, sold, left },
    };
  },
};
