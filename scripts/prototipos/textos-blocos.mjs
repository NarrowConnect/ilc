// Valores de exemplo do plano da cidade com um bloco por cidadão (doc 58). Fonte única do PDF e das telas.
/** Parcelas pagas, da terceira à nona: preço em Đ, tijolos e horas de obra. */
export const PARCELAS = [
  [100, 10, 2],
  [200, 20, 6],
  [350, 30, 12],
  [500, 45, 24],
  [700, 60, 36],
  [950, 80, 48],
  [1200, 100, 72],
];
export const TOTAL_D = PARCELAS.reduce((s, p) => s + p[0], 0);
export const TOTAL_T = PARCELAS.reduce((s, p) => s + p[1], 0);
/** Uma olaria rende 4 tijolos a cada 8 horas. */
export const TIJOLOS = 4;
/** O que uma pessoa pode receber por dia do bloco, com casa grande e lojinha. */
export const DIA_D = 25;
/** Donos de bloco que cabem com `n` faixas em volta do centro 4 × 2 (três lados; o sul é a costa). */
export const cabem = (n) => (4 + 2 * n) * (2 + n) - 8;
/** Moradores que cada construção traz e pessoas que cada serviço atende, no exemplo das telas. */
export const EXEMPLO = {
  moradores: [
    ['Casa grande', 12],
    ['Empresa com duas etapas', 12],
    ['Lojinha', 2],
  ],
  atende: [
    ['Postinho', 10],
    ['Pracinha', 6],
    ['Dois jardins', 4],
  ],
  cuidado: 82,
  obrasSaude: 74,
  blocosSaude: 61,
};
const soma = (l) => l.reduce((s, x) => s + x[1], 0);
export const SAUDE = Math.round((soma(EXEMPLO.atende) / soma(EXEMPLO.moradores)) * 100);
export const NOTA = Math.round((SAUDE + EXEMPLO.cuidado) / 2);
export const SAUDE_CIDADE = Math.round(EXEMPLO.obrasSaude * 0.7 + EXEMPLO.blocosSaude * 0.3);
