import { QUIZ_BANK } from '@nd/shared';
import { describe, expect, it } from 'vitest';
import { CONSTITUTION } from './constitution-text';

/** Em qual assunto se lê a resposta de cada pergunta do Quiz Constitucional. */
const WHERE: Record<string, number[]> = {
  principios: [4, 14, 37],
  poder: [21, 34, 35],
  moeda: [1, 2, 3, 33, 40, 41, 42],
  renda: [5, 6],
  tributos: [29, 30, 31, 32, 38, 39],
  conduta: [8, 9, 10, 11, 12, 13],
  recursos: [15, 16, 17, 18, 19, 20],
  merito: [7, 22, 23, 24, 25, 26, 27, 28, 36],
};

describe('Constituição', () => {
  it('tudo o que o quiz pergunta tem onde ser lido', () => {
    const covered = Object.values(WHERE)
      .flat()
      .map((n) => `quiz.${String(n).padStart(3, '0')}`);
    expect(covered.sort()).toEqual(QUIZ_BANK.map((q) => q.code).sort());
    expect(Object.keys(WHERE).sort()).toEqual(CONSTITUTION.map((c) => c.id).sort());
  });
  it('números e nomes das respostas aparecem no assunto certo', () => {
    const all = (id: string) => JSON.stringify(CONSTITUTION.find((c) => c.id === id));
    for (const [id, words] of Object.entries({
      principios: ['Đ500 e um terreno'],
      moeda: ['Banco Central Democrata (BCD)', 'Tribunal Nacional de Contas'],
      renda: ['Đ10 por dia'],
      tributos: ['5%', '10%', '0,5% ao mês', 'Đ1.000', 'Đ500'],
      conduta: ['100 pontos', 'Excelência', 'Atenção', 'cinco categorias', 'orientação'],
      recursos: ['15 dias', '30 dias', 'a qualquer momento', '365'],
      merito: ['Cidadão Exemplar', 'Ordem Nacional do Mérito Democrático', 'ICF'],
    }))
      for (const w of words) expect(all(id), `${id}: ${w}`).toContain(w);
  });
});
