import { describe, expect, it } from 'vitest';
import { CHALLENGE_OF } from './challenges.js';
import { DEFAULT_SERVICES, SERVICES, servicesSchema } from './rules.js';
import { buildTouch, TOUCHES, touchRight, touchXp, type Gesture } from './touch.js';

describe('serviços militares', () => {
  it('são quatro por patente, cada um com valores e ajuda; os de risco têm desafio', () => {
    for (let rank = 0; rank < 5; rank++) expect(SERVICES.filter((s) => s.minRank === rank)).toHaveLength(4);
    for (const s of SERVICES) {
      expect(DEFAULT_SERVICES[s.id], s.id).toBeTruthy();
      expect(TOUCHES[s.id], s.id).toBeTruthy();
      expect(!!CHALLENGE_OF[s.id], s.id).toBe(s.risk);
    }
  });
  it('tabela gravada com menos serviços é completada', () => {
    const v = servicesSchema.parse({ guarda: { ...DEFAULT_SERVICES.guarda!, xp: 99 } });
    expect(v.guarda!.xp).toBe(99);
    expect(v.cozinha).toEqual(DEFAULT_SERVICES.cozinha);
  });
  it('a ajuda: alvo certo vale, longe não vale, e o bônus só soma', () => {
    for (const g of ['tempo', 'arrastar', 'girar', 'segurar', 'escolher'] as Gesture[])
      for (let i = 0; i < 50; i++) {
        const targets = buildTouch(g, Math.random);
        expect(targets).toHaveLength(3);
        for (const t of targets) {
          expect(touchRight(g, t, t)).toBe(true);
          expect(touchRight(g, t, g === 'escolher' ? t + 1 : t - 25)).toBe(false);
          expect(touchRight(g, t, null)).toBe(false);
        }
      }
    expect(touchXp(10, 10)).toBe(11);
    expect(touchXp(3, 10)).toBe(4);
    expect(touchXp(10, 0)).toBe(10);
  });
});
