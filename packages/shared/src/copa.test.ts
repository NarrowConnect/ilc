import { describe, expect, it } from 'vitest';
import { COPA_BANK, COPA_MIX, copaPrizesSchema, quizItemSchema, rankCopa } from './index.js';

describe('Copa Nacional de Inteligência', () => {
  it('banco: itens válidos, sem repetição e com folga em cada dificuldade', () => {
    for (const { code, ...p } of COPA_BANK) {
      expect(quizItemSchema.safeParse(p).success, code).toBe(true);
      expect(new Set(p.options).size, code).toBe(4);
    }
    expect(new Set(COPA_BANK.map((q) => q.question)).size).toBe(COPA_BANK.length);
    for (const d of ['media', 'dificil'] as const)
      expect(COPA_BANK.filter((q) => q.difficulty === d).length).toBeGreaterThanOrEqual(COPA_MIX[d] * 2);
  });
  it('classifica por acertos, depois tempo, depois quem terminou antes', () => {
    const at = (s: number) => new Date(s * 1000);
    const list = [
      { id: 'a', hits: 10, durationMs: 90, finishedAt: at(1) },
      { id: 'b', hits: 12, durationMs: 200, finishedAt: at(9) },
      { id: 'c', hits: 10, durationMs: 80, finishedAt: at(5) },
      { id: 'd', hits: 10, durationMs: 80, finishedAt: at(3) },
    ];
    expect(rankCopa(list).map((x) => x.id)).toEqual(['b', 'd', 'c', 'a']);
  });
  it('prêmio não cresce de uma colocação para a seguinte', () => {
    expect(
      copaPrizesSchema.safeParse([
        { cents: 10, pmc: 1 },
        { cents: 20, pmc: 0 },
      ]).success,
    ).toBe(false);
    expect(copaPrizesSchema.safeParse([]).success).toBe(false);
  });
});
