import { describe, expect, it } from 'vitest';
import {
  LOOK_PART_IDS,
  LOOK_PARTS,
  lookProblem,
  randomLook,
  SPY_LOOK,
  spyLookSchema,
  wholeLook,
  type LookItem,
  type SpyStats,
} from './spy-look.js';

const NONE: SpyStats = {
  matches: 0,
  wins: 0,
  spyWins: 0,
  careers: 0,
  services: 0,
  planDays: 0,
  quizzes: 0,
  builds: 0,
};

describe('aparência do soldado', () => {
  it('cada parte começa livre, sem nome repetido, e tem o que ganhar', () => {
    for (const k of LOOK_PART_IDS) {
      const items: readonly LookItem[] = LOOK_PARTS[k].items;
      expect(items[0]!.id).toBe(SPY_LOOK[k]);
      expect(items[0]!.need).toBeNull();
      expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
      expect(items.some((i) => i.need)).toBe(true);
    }
    expect(lookProblem(SPY_LOOK, NONE)).toBeNull();
  });
  it('item bloqueado diz o que falta', () => {
    const l = { ...SPY_LOOK, head: 'bone', buddy: 'capivara' } as const;
    expect(lookProblem(l, NONE)).toBe('Capivara ainda não está liberado. Conclua uma obra');
    expect(lookProblem(l, { ...NONE, builds: 1 })).toBeNull();
  });
  it('aparência antiga vira cabeça ou costas; valor desconhecido vira o padrão', () => {
    expect(wholeLook({ uniform: 'veterano', accessory: 'bone' })).toEqual({
      ...SPY_LOOK,
      uniform: 'veterano',
      head: 'bone',
    });
    expect(wholeLook({ uniform: 'recruta', accessory: 'bandeira' }).back).toBe('bandeira');
    expect(wholeLook({ ...SPY_LOOK, head: 'inventado' })).toEqual(SPY_LOOK);
    expect(wholeLook(undefined)).toEqual(SPY_LOOK);
  });
  it('sorteio só usa o liberado', () => {
    for (let i = 0; i < 50; i++) {
      const l = randomLook(NONE, Math.random);
      expect(lookProblem(l, NONE)).toBeNull();
      expect(spyLookSchema.safeParse({ ...l, seat: null }).success).toBe(true);
    }
  });
});
