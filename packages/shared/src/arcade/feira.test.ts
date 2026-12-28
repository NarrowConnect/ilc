import { describe, expect, it } from 'vitest';
import { BadPlay, phaseGift, phaseStars, roll, seeded, type Rand } from './base.js';
import { bots } from './bots.js';
import { FEIRA_PHASES } from './feira-phases.js';
import {
  feira,
  FEIRA_ANTS,
  FEIRA_BASKET,
  FEIRA_COL,
  FEIRA_PARCEL,
  FEIRA_PROMO,
  FEIRA_ROW,
  feiraBoard,
  feiraDone,
  feiraHelp,
  feiraMoves,
  feiraRuns,
  feiraScore,
  feiraSpecial,
  feiraStart,
  feiraSwap,
  type FeiraPublic,
  type FeiraState,
  type FeiraStep,
} from './feira.js';

/** Tabuleiro sem nenhum grupo, para montar cada caso à mão. */
const calm = Array.from({ length: 64 }, (_, i) => ((i % 8) + 2 * Math.floor(i / 8)) % 5);
const board = (o: Partial<FeiraPublic> & { put?: Record<number, number> } = {}): FeiraPublic => {
  const { put = {}, ...rest } = o;
  const grid = [...calm];
  for (const [i, v] of Object.entries(put)) grid[Number(i)] = v;
  const none = Array<number>(64).fill(0);
  return {
    phase: 1,
    seed: 5,
    kinds: 5,
    moves: 20,
    goals: [{ kind: 'points', n: 1e6 }],
    stars: [100, 200],
    holes: Array<boolean>(64).fill(false),
    grid,
    dust: none,
    crate: none,
    net: none,
    helps: [0, 0, 0],
    ...rest,
  };
};
const first = (p: FeiraPublic, cell: number, dir: number) => {
  const steps: FeiraStep[] = [];
  const turn = feiraSwap(p, feiraStart(p), cell, dir, (e) => steps.push(e));
  return { step: steps[0]!, steps, turn };
};
const row = (r: number) => Array.from({ length: 8 }, (_, c) => r * 8 + c);
const col = (c: number) => Array.from({ length: 8 }, (_, r) => r * 8 + c);

describe('Feira Nacional: peças especiais', () => {
  it('o tabuleiro de teste começa parado', () => expect(feiraRuns(calm)).toEqual([]));

  it('quatro iguais: deslizar de lado faz carrinho de linha; de cima para baixo, de coluna', () => {
    // 5 é o aço, que não existe no tabuleiro de teste.
    const side = first(board({ put: { 2: 5, 10: 5, 26: 5, 19: 5 } }), 18, 0);
    expect(side.step.made).toEqual([[18, 5 + 10 * FEIRA_ROW]]);
    const down = first(board({ put: { 16: 5, 17: 5, 19: 5, 10: 5 } }), 10, 1);
    expect(down.step.made).toEqual([[18, 5 + 10 * FEIRA_COL]]);
  });
  it('em L faz cesta; cinco em linha faz promoção', () => {
    const l = first(board({ put: { 2: 5, 10: 5, 19: 5, 20: 5, 17: 5 } }), 17, 0);
    expect(l.step.made).toEqual([[18, 5 + 10 * FEIRA_BASKET]]);
    const five = first(board({ put: { 16: 5, 17: 5, 19: 5, 20: 5, 10: 5 } }), 10, 1);
    expect(five.step.made).toEqual([[18, FEIRA_PROMO]]);
  });

  const combo = (a: number, b: number) => first(board({ put: { 27: a, 28: b } }), 27, 0).step;
  const cart = (k: number) => 5 + 10 * k;
  it('dois carrinhos iguais limpam a linha e a coluna', () => {
    for (const k of [FEIRA_ROW, FEIRA_COL])
      expect(new Set(combo(cart(k), cart(k)).cleared)).toEqual(new Set([...row(3), ...col(4)]));
  });
  it('carrinho com cesta limpa três linhas e três colunas; duas cestas, 5 por 5', () => {
    const wide = combo(cart(FEIRA_ROW), cart(FEIRA_BASKET)).cleared;
    expect(new Set(wide)).toEqual(
      new Set([2, 3, 4, 5].slice(0, 3).flatMap(row).concat([3, 4, 5].flatMap(col))),
    );
    // A troca deixa a peça levada uma casa ao lado, já dentro do 5 por 5.
    expect(combo(cart(FEIRA_BASKET), cart(FEIRA_BASKET)).cleared).toHaveLength(25);
  });
  it('promoção: recolhe todos os iguais, vira especiais ou limpa tudo', () => {
    const same = calm.filter((v) => v === 1).length;
    const p = board({ put: { 27: FEIRA_PROMO } });
    const v = p.grid[28]!;
    expect(first(p, 27, 0).step.cleared).toHaveLength(p.grid.filter((x) => x === v).length + 1);
    const t = combo(FEIRA_PROMO, 1 + 10 * FEIRA_ROW);
    expect(t.turned.length).toBeGreaterThanOrEqual(same - 2);
    expect(t.turned.every(([, x]) => feiraSpecial(x) === FEIRA_ROW || feiraSpecial(x) === FEIRA_COL)).toBe(
      true,
    );
    expect(combo(FEIRA_PROMO, FEIRA_PROMO).cleared).toHaveLength(64);
  });
});

describe('Feira Nacional: obstáculos, ajudas e fim', () => {
  const three = { 16: 5, 17: 5, 10: 5 };
  it('caixote ao lado quebra uma camada; rede solta sem perder o produto; poeira sai', () => {
    const crate = Array<number>(64).fill(0);
    crate[24] = 2;
    const net = Array<number>(64).fill(0);
    net[16] = 1;
    const dust = Array<number>(64).fill(0);
    dust[17] = 1;
    const p = board({ put: { ...three, 24: -1 }, crate, net, dust, goals: [{ kind: 'dust', n: 1 }] });
    const { step, turn } = first(p, 10, 1);
    expect(step.crate[24]).toBe(1);
    expect(step.net[16]).toBe(0);
    expect(step.grid[16]).toBe(5);
    expect(step.dust[17]).toBe(0);
    expect(turn.state.won).toBe(true);
    expect(() => feiraSwap(p, feiraStart(p), 16, 0)).toThrow(BadPlay);
  });
  it('formigas tomam uma casa quando nenhuma sai', () => {
    const crate = Array<number>(64).fill(0);
    crate[63] = FEIRA_ANTS;
    const p = board({ put: { ...three, 63: -1 }, crate });
    const s = first(p, 10, 1).turn.state;
    if (s.crate[63]) expect(s.crate.filter(Boolean)).toHaveLength(2);
    s.crate.forEach((c, i) => c && expect(s.grid[i]).toBe(-1));
  });
  it('encomenda sai ao chegar no fim da coluna', () => {
    const p = board({
      put: { 48: FEIRA_PARCEL, 57: 5, 58: 5, 59: 0, 56: 1, 49: 1, 50: 2, 40: 5 },
      goals: [{ kind: 'parcel', n: 1 }],
    });
    // Martelo embaixo da encomenda: ela desce e é entregue.
    const withHelp = { ...p, helps: [1, 0, 0] as [number, number, number] };
    const t = feiraHelp(withHelp, feiraStart(withHelp), 0, 56);
    expect(t.state.got[0]).toBe(1);
    expect(t.state.won).toBe(true);
    expect(t.state.used).toBe(0);
  });

  it('cumprir tudo na última jogada vale 100', () => {
    const p = board({ put: three, moves: 1, goals: [{ kind: 'good', good: 5, n: 3 }] });
    const out = feira.replay(p, null, [[10, 1]]);
    expect(out).toMatchObject({ score: 100, summary: { won: 1, moves: 1 } });
  });
  it('jogadas que sobram viram carrinhos e dão mais pontos', () => {
    const end = (moves: number) =>
      first(board({ put: three, moves, goals: [{ kind: 'good', good: 5, n: 3 }] }), 10, 1);
    expect(end(10).turn.state.points).toBeGreaterThan(end(1).turn.state.points);
    expect(end(10).steps.some((e) => e.sweep && e.turned.length === 9)).toBe(true);
    expect(end(10).turn.state.grid.some((v) => feiraSpecial(v) > 0)).toBe(false);
  });
  it('jogadas extras: a partida espera a escolha, e cada ajuda vale uma vez', () => {
    const p = board({ put: three, moves: 1, helps: [0, 3, 1] });
    const s = first(p, 10, 1).turn.state;
    expect(s.done).toBe(false);
    const [cell, dir] = feiraMoves(s)[0]!;
    expect(() => feiraSwap(p, s, cell, dir)).toThrow(BadPlay);
    const more = feiraHelp(p, s, 1, 0).state;
    expect(feiraSwap(p, more, cell, dir).state.used).toBe(2);
    expect(() => feiraHelp(p, more, 1, 0)).toThrow(BadPlay);
    expect(() => feiraHelp(p, more, 0, 0)).toThrow(BadPlay);
    expect(feiraRuns(feiraHelp(p, more, 2, 0).state.grid)).toEqual([]);
    // Sem jogadas extras guardadas, acaba na hora.
    expect(first(board({ put: three, moves: 1 }), 10, 1).turn.state.done).toBe(true);
  });
  it('ajudas ganhas: 3 estrelas pela primeira vez e a cada cinco fases', () => {
    const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    expect(sum(phaseGift(7, 0, 2))).toBe(0);
    expect(sum(phaseGift(7, 2, 3))).toBe(1);
    expect(sum(phaseGift(7, 3, 3))).toBe(0);
    expect(phaseGift(10, 0, 1)).toEqual([1, 1, 1]);
    expect(sum(phaseGift(10, 1, 2))).toBe(0);
  });
});

describe('Feira Nacional: as 40 fases', () => {
  it('têm mapa, objetivos possíveis e estrelas em ordem', () => {
    expect(FEIRA_PHASES).toHaveLength(40);
    FEIRA_PHASES.forEach((f, i) => {
      expect(f.map.length === 8 && f.map.every((r) => /^[.#123ndDfe]{8}$/.test(r)), `fase ${i + 1}`).toBe(
        true,
      );
      expect(f.goals.length).toBeGreaterThan(0);
      for (const g of f.goals) {
        expect(g.n, `fase ${i + 1}`).toBeGreaterThan(0);
        if (g.kind === 'good') expect(g.good).toBeLessThan(f.kinds);
      }
      expect(f.stars[0]).toBeLessThan(f.stars[1]);
    });
  });
  it('toda fase começa parada, com jogada, e pode ser vencida', () => {
    for (let n = 1; n <= 40; n++) {
      let won = false;
      for (let i = 1; i <= 12 && !won; i++) {
        const p = JSON.parse(JSON.stringify(feiraBoard(seeded(i * 101 + n), n))) as FeiraPublic;
        expect(feiraRuns(p.grid)).toEqual([]);
        expect(feiraMoves(p).length).toBeGreaterThan(0);
        const moves = bots.feira!(p as never, 1, seeded(i), null as never);
        const out = feira.replay(p, null, moves);
        won = out.summary.won === 1;
        expect(out.score === 100).toBe(won);
        if (!won) expect(out.score).toBeLessThan(60);
      }
      expect(won, `fase ${n}`).toBe(true);
    }
  }, 60_000);
  /** Uma pessoa não calcula tudo: olha `eye` trocas por jogada e fica com a que mais ajuda. */
  const person = (p: FeiraPublic, eye: number, r: Rand) => {
    let s = feiraStart(p);
    const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    while (!s.done) {
      const all = feiraMoves(s);
      const worth = (x: FeiraState) =>
        sum(p.goals.map((g, i) => (feiraDone(p, x)[i]! / g.n) * 100)) +
        (x.points - s.points) / 100 -
        sum(x.dust) -
        sum(x.crate.map((c) => Math.min(c, 3))) +
        // Encomenda mais perto do fim da coluna.
        sum(x.grid.map((v, i) => (v === FEIRA_PARCEL ? 2 * Math.floor(i / 8) : 0)));
      s = Array.from({ length: eye }, () => feiraSwap(p, s, ...all[roll(r, all.length)]!).state)
        .map((x) => ({ x, v: worth(x) }))
        .sort((a, b) => b.v - a.v)[0]!.x;
    }
    return s;
  };
  // FEIRA_TABLE=1 pnpm exec vitest run --silent=false src/arcade/feira.test.ts -t mede
  it.runIf(process.env.FEIRA_TABLE)(
    'mede quantas pessoas vencem cada fase e com quantas estrelas',
    () => {
      for (let n = 1; n <= 40; n++) {
        const stars = [0, 0, 0, 0];
        for (let i = 1; i <= 50; i++) {
          const p = feiraBoard(seeded(i * 7919 + n), n);
          const s = person(p, i % 2 ? 2 : 4, seeded(i * 31 + 7));
          stars[phaseStars(p, s.won, s.points)]!++;
        }
        console.log(n, stars.map((k) => `${k * 2}%`).join(' / '));
      }
    },
    300_000,
  );
  it('perder não dá estrela, por mais pontos que faça', () => {
    const p = board();
    const s = { ...feiraStart(p), points: 9999 };
    expect(phaseStars(p, false, 9999)).toBe(0);
    expect(feiraScore(p, s)).toBeLessThan(60);
  });
});
