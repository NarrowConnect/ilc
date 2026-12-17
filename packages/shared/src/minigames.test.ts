import { describe, expect, it } from 'vitest';
import { DESPACHO_BANK, QUIZ_BANK } from './minigame-bank.js';
import { despachoItemSchema, memoryScore, quizItemSchema } from './minigames.js';

describe('banco inicial dos mini jogos', () => {
  it('todo item é válido e tem código único', () => {
    for (const q of QUIZ_BANK) expect(() => quizItemSchema.parse(q), q.code).not.toThrow();
    for (const d of DESPACHO_BANK) expect(() => despachoItemSchema.parse(d), d.code).not.toThrow();
    const codes = [...QUIZ_BANK, ...DESPACHO_BANK].map((x) => x.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(QUIZ_BANK.length).toBeGreaterThanOrEqual(40);
    expect(DESPACHO_BANK.length).toBeGreaterThanOrEqual(20);
  });

  it('quiz sem alternativas repetidas; despacho com os dois resultados', () => {
    for (const q of QUIZ_BANK) expect(new Set(q.options).size, q.code).toBe(4);
    const decisions = new Set(DESPACHO_BANK.map((d) => d.decision));
    expect(decisions).toEqual(new Set(['deferir', 'indeferir']));
  });
});

describe('nota da memória', () => {
  it('perfeito ou quase perfeito = 100; jogadas extras e pares faltando descontam', () => {
    expect(memoryScore(8, 8)).toBe(100);
    expect(memoryScore(8, 12)).toBe(100);
    expect(memoryScore(8, 17)).toBe(80);
    expect(memoryScore(4, 10)).toBe(50);
    expect(memoryScore(8, 60)).toBe(0);
  });
});
