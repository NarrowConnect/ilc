/**
 * As 40 fases dos Balões da Praça (doc 56). Cada letra do mural é um balão, de cima para baixo, em
 * linhas de 8 e de 7: `.` comum, `#` vazio, `n` amarrado, `c` camaleão, `v` vaso, `p` presente.
 * Tiros, objetivos e estrelas foram acertados com o jogador automático; `baloes.test.ts` mede de novo.
 */
export interface BaloesGoal {
  /** `limpar`: o mural inteiro; `presente`: derrubar; `laco`: desamarrar; `solto`: derrubar sem estourar. */
  kind: 'limpar' | 'presente' | 'laco' | 'solto' | 'cor';
  /** Cor pedida, quando o objetivo é uma cor. */
  color?: number;
  n: number;
}
export interface BaloesPhase {
  colors: number;
  shots: number;
  /** Tiros sem estourar até o teto descer. */
  misses: number;
  /** Chance de o balão repetir a cor de um vizinho: manchas maiores, fase mais fácil. */
  blot: number;
  /** Pontos da segunda e da terceira estrela. */
  stars: [number, number];
  goals: BaloesGoal[];
  map: string[];
}

/** Quatro praças, dez fases cada. */
export const BALOES_PLACES = [
  'Praça do Bairro',
  'Praça da Fonte',
  'Praça do Coreto',
  'Festa da Praça',
] as const;

const cor = (color: number, n: number): BaloesGoal => ({ kind: 'cor', color, n });
const solto = (n: number): BaloesGoal => ({ kind: 'solto', n });
/** Objetivo que conta o que está no mural. */
type Whole = 'limpar' | 'presente' | 'laco';
const COUNT: Record<Whole, RegExp> = { limpar: /[^#]/g, presente: /p/g, laco: /n/g };

function phase(
  colors: number,
  shots: number,
  misses: number,
  blot: number,
  goals: (BaloesGoal | Whole)[],
  drawing: string,
  stars: [number, number],
): BaloesPhase {
  const map = drawing.split('/');
  return {
    ...{ colors, shots, misses, blot, stars, map },
    goals: goals.map((g) =>
      typeof g === 'string' ? { kind: g, n: map.join('').match(COUNT[g])!.length } : g,
    ),
  };
}

export const BALOES_PHASES: BaloesPhase[] = [
  // ── Praça do Bairro: juntar, derrubar, presentes e o primeiro laço ──
  phase(3, 20, 6, 0.6, [cor(0, 18)], '......../......./......../.......', [2400, 3200]),
  phase(3, 22, 6, 0.55, ['limpar'], '......../......./#......#', [2300, 3000]),
  phase(4, 24, 6, 0.55, [cor(1, 16), cor(2, 16)], '......../......./......../......./........', [2700, 3500]),
  phase(4, 24, 6, 0.55, ['presente'], '......../......./..p..p../......./...p....', [2700, 3600]),
  phase(4, 26, 6, 0.55, ['limpar'], '......../......./..####../..###..', [2800, 3700]),
  phase(4, 24, 6, 0.55, [solto(16)], '......../##...##/......../......./........', [2900, 3800]),
  phase(4, 26, 6, 0.55, [cor(3, 26)], '......../......./......../......./........', [3000, 3900]),
  phase(4, 26, 6, 0.55, ['presente'], '......../......./.p....p./.##.##./.p....p./.......', [3000, 3900]),
  phase(4, 28, 6, 0.55, ['laco'], '......../......./.n.nn.n./......./...nn...', [3200, 4200]),
  phase(4, 28, 6, 0.55, ['limpar'], '......../......./......../.##.##./.#....#.', [3100, 4000]),
  // ── Praça da Fonte: vasos e a quinta cor ──
  phase(4, 26, 6, 0.5, [cor(0, 24)], '......../......./..vvvv../......./......../.......', [3000, 4000]),
  phase(4, 27, 6, 0.5, ['presente'], '......../......./.v.pp.v./......./.p.vv.p./.......', [3100, 4100]),
  phase(5, 30, 6, 0.6, [cor(1, 18), cor(4, 18)], '......../......./......../......./........', [2900, 3800]),
  phase(4, 30, 6, 0.5, ['limpar'], '......../#.....#/#.n..n.#/##...##/###..###', [3200, 4200]),
  phase(5, 30, 6, 0.55, ['laco'], '......../......./nn.nn.nn/......./...nn.../.......', [3400, 4500]),
  phase(
    4,
    26,
    6,
    0.5,
    [solto(24)],
    '......../......./#......#/......./......../##...##/........',
    [3300, 4400],
  ),
  phase(
    5,
    30,
    6,
    0.55,
    ['presente'],
    '......../......./..v..v../...p.../.p....p./..v.v../...pp...',
    [3400, 4500],
  ),
  phase(5, 32, 6, 0.6, ['limpar'], '......../......./.##..##./.#...#.', [3400, 4500]),
  phase(
    5,
    30,
    6,
    0.55,
    [cor(2, 22), solto(14)],
    '......../......./......../..v.v../......../.......',
    [3300, 4300],
  ),
  phase(
    5,
    32,
    6,
    0.55,
    ['presente', 'laco'],
    '......../.n...n./..p..p../......./n..pp..n/.......',
    [3600, 4700],
  ),
  // ── Praça do Coreto: camaleões ──
  phase(4, 28, 6, 0.5, [cor(3, 24)], '......../......./.cc..cc./......./...cc.../.......', [3400, 4400]),
  phase(
    5,
    32,
    6,
    0.55,
    ['presente'],
    '......../..c.c../......../.p.c.p./......../..p.p../........',
    [3700, 4900],
  ),
  phase(4, 32, 6, 0.5, ['limpar'], '......../.c...c./......../.#####./.######.', [3400, 4500]),
  phase(5, 32, 5, 0.55, ['laco'], '......../......./n.n..n.n/.c...c./.n.nn.n./.......', [3500, 4500]),
  phase(
    5,
    32,
    5,
    0.55,
    [cor(0, 20), cor(2, 20)],
    '......../......./.c.vv.c./......./......../.......',
    [3800, 5000],
  ),
  phase(
    5,
    30,
    5,
    0.55,
    [solto(28)],
    '......../#.....#/......../#.v.v.#/......../......./........',
    [3700, 4800],
  ),
  phase(
    5,
    33,
    5,
    0.55,
    ['presente'],
    '......../.v...v./..p..p../.v.c.v./..p..p../...v.../.p....p.',
    [3700, 4900],
  ),
  phase(5, 34, 6, 0.6, ['limpar'], '......../#.n.n.#/#......#/##...##/##.cc.##', [3600, 4800]),
  phase(
    5,
    34,
    5,
    0.55,
    ['laco', cor(4, 18)],
    '......../n.....n/..n..n../......./n......n/..n.n..',
    [4000, 5300],
  ),
  phase(
    5,
    35,
    5,
    0.55,
    ['presente', solto(20)],
    '......../......./.p.vv.p./..c.c../.p....p./......./..p..p..',
    [4000, 5200],
  ),
  // ── Festa da Praça: tudo junto ──
  phase(
    5,
    32,
    5,
    0.5,
    [cor(1, 24), cor(3, 24)],
    '......../......./......../......./......../......./........',
    [3600, 4800],
  ),
  phase(
    5,
    38,
    5,
    0.5,
    ['presente'],
    '......../..v.v../.p....p./.n.n.n./...pp.../..v.v../.p....p.',
    [3900, 5200],
  ),
  phase(5, 36, 5, 0.6, ['limpar'], '......../......./#......#/#.n.n.#/##.cc.##', [3900, 5200]),
  phase(5, 34, 5, 0.5, ['laco'], '......../.n.n.n./......../n..v..n/..n..n../......./n......n', [3700, 4900]),
  phase(
    5,
    34,
    5,
    0.5,
    [solto(34)],
    '......../##...##/......../......./.v....v./......./........',
    [4400, 5800],
  ),
  phase(
    5,
    36,
    5,
    0.5,
    ['presente', cor(0, 20)],
    '......../.c...c./..p..p../v.....v/.p.cc.p./......./...pp...',
    [4100, 5400],
  ),
  phase(5, 38, 5, 0.6, ['limpar'], '......../......./.n....n./#.....#/#..cc..#', [4200, 5500]),
  phase(
    5,
    36,
    5,
    0.5,
    ['laco', solto(24)],
    '......../......./n.nvvn.n/..c.c../.n....n./......./..n..n..',
    [3800, 5000],
  ),
  phase(
    5,
    38,
    5,
    0.5,
    ['presente', 'laco'],
    '......../.v...v./.p.nn.p./n..c..n/..p..p../.v.n.v./.p....p.',
    [3900, 5100],
  ),
  phase(5, 42, 5, 0.6, ['limpar'], '......../.n...n./......../..c.c../#.vnnv.#/##...##', [4600, 6100]),
];
