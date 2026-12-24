import { describe, expect, it } from 'vitest';
import { WORLD_KINDS } from '../world.js';
import {
  ALL_ARCADE,
  ARCADE_GAMES,
  ARCADE_LEVELS,
  BadPlay,
  baloes,
  baloesShoot,
  baloesStart,
  feira,
  feiraMoves,
  feiraStart,
  feiraSwap,
  seeded,
} from './index.js';
import { bots } from './bots.js';

/** Poucas partidas bastam para o teste; a tabela do doc 42 usa mais. */
const PLAYS = process.env.ARCADE_TABLE ? 100 : 8;
const run = (id: string, level: 1 | 2 | 3, skill: number, seed: number) => {
  const g = ALL_ARCADE.find((x) => x.id === id)!;
  const { pub, secret } = g.setup(seeded(seed), level);
  // O que o servidor guarda passa pelo banco como JSON.
  const wire = JSON.parse(JSON.stringify({ pub, secret })) as { pub: unknown; secret: unknown };
  const moves = bots[id]!(pub as never, skill, seeded(seed * 31 + 7), secret as never);
  return { g, ...wire, moves, out: g.replay(wire.pub, wire.secret, moves) };
};
const mean = (id: string, level: 1 | 2 | 3, skill: number) => {
  let sum = 0;
  for (let i = 1; i <= PLAYS; i++) sum += run(id, level, skill, i * 7919).out.score;
  return sum / PLAYS;
};

describe('novos mini jogos: regras (doc 41)', () => {
  it('cada jogo abre num prédio que existe no Mundo', () => {
    const kinds = new Set(WORLD_KINDS.map((k) => k.kind));
    for (const g of ALL_ARCADE) expect(kinds.has(g.building), g.id).toBe(true);
    expect(new Set(ALL_ARCADE.map((g) => g.id)).size).toBe(12);
  });

  for (const g of ALL_ARCADE) {
    it(`${g.title}: refazer os mesmos toques dá a mesma nota`, () => {
      const a = run(g.id, 2, 0.8, 42);
      expect(a.g.replay(a.pub, a.secret, JSON.parse(JSON.stringify(a.moves)))).toEqual(a.out);
      expect(a.out.playMs / 1000).toBeLessThan(g.maxSeconds);
    });

    it(`${g.title}: quem joga com atenção passa, e quem se distrai rende menos`, () => {
      const table = ARCADE_LEVELS.map((l) => [mean(g.id, l, 1), mean(g.id, l, 0)]);
      if (process.env.ARCADE_TABLE)
        console.log(g.id, table.map((r) => r.map(Math.round).join('/')).join('  '));
      for (const [good, bad] of table) {
        // Folga sobre a nota mínima (60): com 8 partidas a média oscila alguns pontos.
        expect(good).toBeGreaterThanOrEqual(66);
        expect(bad).toBeLessThan(good!);
      }
    }, 90_000);

    it(`${g.title}: recusa toque impossível e formato estranho`, () => {
      const { pub, secret } = run(g.id, 1, 1, 9);
      for (const bad of [
        null,
        {},
        'x',
        [[1, 2, 3, 4, 5]],
        ['a'],
        [{ score: 100 }],
        [1e9],
        Array(5000).fill(0),
      ])
        expect(() => g.replay(pub, secret, bad), JSON.stringify(bad)?.slice(0, 30)).toThrow(BadPlay);
    });
  }

  it('Posto de Fronteira: responder sempre igual não chega à nota mínima', () => {
    const g = ARCADE_GAMES[0]!;
    for (let i = 1; i < 200; i++) {
      const { pub, secret } = g.setup(seeded(i), 3);
      for (const all of [0, 1]) expect(g.replay(pub, secret, Array(7).fill(all)).score).toBeLessThan(60);
      expect(JSON.stringify(pub)).not.toContain('broken');
    }
  });

  it('simular uma jogada não muda o resto da partida', () => {
    const p = baloes.setup(seeded(3), 2).pub;
    const s = baloesStart(p);
    const once = baloesShoot(p, s, 40);
    baloesShoot(p, s, -90);
    expect(baloesShoot(p, s, 40)).toEqual(once);
    const f = feira.setup(seeded(3), 2).pub;
    const t = feiraStart(f);
    const [cell, dir] = feiraMoves(t.grid)[0]!;
    expect(feiraSwap(f, t, cell, dir)).toEqual(feiraSwap(f, t, cell, dir));
  });

  it('não fazer nada não rende nota', () => {
    for (const [id, moves] of [
      ['obras', []],
      ['feira', []],
      ['baloes', []],
      ['corrida', [[7800, -1]]],
      ['carga', [[5100, 0, 9]]],
    ] as const) {
      const { g, pub, secret } = run(id, 1, 1, 5);
      expect(g.replay(pub, secret, moves).score, id).toBeLessThan(60);
    }
  });
});
