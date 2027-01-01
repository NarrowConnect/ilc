import { describe, expect, it } from 'vitest';
import { DAILY_QUIZ_BANK } from './daily-quiz-bank.js';
import { DESPACHO_BANK, QUIZ_BANK } from './minigame-bank.js';
import { despachoItemSchema, memoryScore, quizItemSchema } from './minigames.js';

describe('banco inicial dos mini jogos', () => {
  it('todo item é válido e tem código único', () => {
    for (const q of QUIZ_BANK) expect(() => quizItemSchema.parse(q), q.code).not.toThrow();
    for (const d of DESPACHO_BANK) expect(() => despachoItemSchema.parse(d), d.code).not.toThrow();
    const codes = [...QUIZ_BANK, ...DAILY_QUIZ_BANK, ...DESPACHO_BANK].map((x) => x.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const q of DAILY_QUIZ_BANK) expect(() => quizItemSchema.parse(q), q.code).not.toThrow();
    expect(new Set(DAILY_QUIZ_BANK.map((q) => q.question)).size).toBe(100);
    // Os casos de documento faltando precisam render sorteio nos níveis 4 e 5.
    expect(DESPACHO_BANK.filter((d) => d.decision === 'completar').length).toBeGreaterThanOrEqual(6);
    expect(QUIZ_BANK.length).toBeGreaterThanOrEqual(40);
    expect(DESPACHO_BANK.length).toBeGreaterThanOrEqual(20);
  });

  it('quiz sem alternativas repetidas; despacho com os três resultados', () => {
    for (const q of [...QUIZ_BANK, ...DAILY_QUIZ_BANK]) expect(new Set(q.options).size, q.code).toBe(4);
    const decisions = new Set(DESPACHO_BANK.map((d) => d.decision));
    expect(decisions).toEqual(new Set(['deferir', 'indeferir', 'completar']));
  });
});

describe('nota da memória', () => {
  it('perfeito ou quase perfeito = 100; jogadas extras e pares faltando descontam', () => {
    expect(memoryScore(8, 8)).toBe(100);
    expect(memoryScore(8, 12)).toBe(100);
    expect(memoryScore(8, 17)).toBe(80);
    expect(memoryScore(4, 10)).toBe(50);
    expect(memoryScore(8, 60)).toBe(0);
    // Menos pares, mesma proporção; nos níveis com trocas há jogadas livres a mais.
    expect(memoryScore(4, 6, 4)).toBe(100);
    expect(memoryScore(4, 7, 4)).toBe(92);
    expect(memoryScore(8, 16, 8, 4)).toBe(100);
  });
});
