import { describe, expect, it } from 'vitest';
import { finaleOf } from './finale-rules';

const base = { passScore: 60, previousBest: null };
describe('fim de partida (doc 45)', () => {
  it('estrelas acompanham a nota', () => {
    const stars = (score: number) => finaleOf({ ...base, score, passed: score >= 60 }).stars;
    expect([0, 59, 60, 79, 80, 94, 95, 100].map(stars)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
  it('festa só quando há motivo', () => {
    expect(finaleOf({ ...base, score: 70, passed: true }).party).toBeNull();
    expect(finaleOf({ ...base, score: 70, passed: true, previousBest: 65 }).party).toBe('pequeno');
    expect(finaleOf({ ...base, score: 80, passed: true, levelUpScore: 80 }).party).toBe('grande');
    expect(finaleOf({ ...base, score: 100, passed: true }).party).toBe('grande');
  });
  it('repetir a melhor nota, a primeira partida e perder não são recorde', () => {
    expect(finaleOf({ ...base, score: 90, passed: true, previousBest: 90 }).record).toBe(false);
    expect(finaleOf({ ...base, score: 90, passed: true }).record).toBe(false);
    expect(finaleOf({ ...base, score: 50, passed: false, previousBest: 10 }).record).toBe(false);
  });
  it('diz só o próximo passo mais perto, com a conta certa', () => {
    expect(finaleOf({ ...base, score: 59, passed: false }).next).toBe(
      'Falta 1 ponto para a primeira estrela',
    );
    expect(finaleOf({ ...base, score: 70, passed: true, levelUpScore: 80 }).next).toBe(
      'Faltam 10 pontos para abrir o próximo nível',
    );
    expect(finaleOf({ ...base, score: 85, passed: true }).next).toBe('Faltam 10 pontos para 3 estrelas');
    expect(finaleOf({ ...base, score: 100, passed: true }).next).toBeNull();
    expect(finaleOf({ ...base, score: 0, passed: false }).next).toBeNull();
  });
  it('num quiz, o que falta é dito em acertos', () => {
    expect(finaleOf({ ...base, score: 40, passed: false, rounds: 5 }).next).toBe(
      'Falta 1 acerto para a primeira estrela',
    );
    expect(finaleOf({ ...base, score: 80, passed: true, rounds: 5 }).next).toBe(
      'Falta 1 acerto para 3 estrelas',
    );
  });
});
describe('meio-termo entre passar e o perfeito (doc 45)', () => {
  it('o título acompanha a nota, e só 100 é perfeito', () => {
    const title = (score: number) => finaleOf({ ...base, score, passed: score >= 60 }).title;
    expect([20, 40, 60, 79, 80, 94, 95, 99, 100].map(title)).toEqual([
      'Valeu o treino',
      'Quase!',
      'Bom!',
      'Bom!',
      'Muito bem!',
      'Muito bem!',
      'Quase perfeito!',
      'Quase perfeito!',
      'Perfeito!',
    ]);
  });
  it('com três estrelas, ainda diz quanto falta para o perfeito', () => {
    expect(finaleOf({ ...base, score: 97, passed: true }).next).toBe('Faltam 3 pontos para o perfeito');
  });
});
