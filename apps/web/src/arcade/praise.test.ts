import { arcade } from '@nd/shared';
import { describe, expect, it } from 'vitest';
import { praiseCut, praiseOf, praiseStop, praiseTry } from './praise';

describe('elogio da jogada (doc 45)', () => {
  it('acompanha a nota, e jogada fraca não ganha elogio', () => {
    expect([100, 99, 85, 84, 60, 59, 40, 39, 0].map(praiseOf)).toEqual([
      'perfeito',
      'quase',
      'quase',
      'bom',
      'bom',
      'pouco',
      'pouco',
      null,
      null,
    ]);
  });
  it('tentativas: só a primeira é perfeita', () => {
    expect([1, 2, 3].map(praiseTry)).toEqual(['perfeito', 'bom', 'pouco']);
  });
  it('Mestre de Obras: perfeito é o da regra, e o resto piora com a sobra', () => {
    const slack = arcade.OBRAS.perfect;
    expect([0, slack + 1, -200, 400].map((c) => praiseCut(c, slack, 1000))).toEqual([
      'perfeito',
      'quase',
      'bom',
      'pouco',
    ]);
  });
  it('Ponto a Ponto: mede a distância do meio, para os dois lados', () => {
    expect([0, -0.5, 0.95].map((o) => praiseStop(o, 1))).toEqual(['perfeito', 'quase', 'bom']);
  });
});
