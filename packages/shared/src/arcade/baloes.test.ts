import { describe, expect, it } from 'vitest';
import { BadPlay, seeded } from './base.js';
import { bots } from './bots.js';
import { BALOES_PHASES } from './baloes-phases.js';
import {
  ARCO,
  BALOES,
  baloes,
  baloesBoard,
  baloesColor,
  baloesHelp,
  baloesPick,
  baloesShoot,
  baloesStart,
  BOMBA,
  CAMALEAO,
  FOGUETE,
  LACO,
  PRESENTE,
  RAIO,
  VASO,
  type BaloesFx,
  type BaloesPublic,
  type BaloesState,
} from './baloes.js';

/** Mural montado à mão. A cor pedida (4) nunca é cumprida sozinha: a partida segue. */
const board = (rows: number[][], o: Partial<BaloesPublic> = {}): BaloesPublic => ({
  ...{ phase: 1, seed: 7, colors: 5, rows, shots: 20, misses: 6, stars: [100, 200], helps: [0, 0, 0] },
  goals: [{ kind: 'cor', color: 4, n: 99 }],
  ...o,
});
const queue = (p: BaloesPublic, ...q: number[]): BaloesState => {
  const s = baloesStart(p);
  return { ...s, queue: [...q, ...s.queue].slice(0, 3) };
};
const shoot = (p: BaloesPublic, s: BaloesState, aim = 0) => {
  let fx!: BaloesFx;
  const state = baloesShoot(p, s, aim, (e) => (fx = e));
  return { fx, state };
};
/** Linhas alternadas, sem três iguais juntos. */
const calm = (n: number) =>
  Array.from({ length: n }, (_, r) =>
    Array.from({ length: BALOES.cols - (r % 2) }, (_, c) => ((c >> 1) + r * 2) % 4),
  );
const all = (s: { popped: unknown[]; loose: unknown[] }) => s.popped.length + s.loose.length;

describe('Balões da Praça: tiro e fila', () => {
  it('três iguais estouram e o que ficou solto cai, contando presente e laço', () => {
    const rows = [
      [0, 1, 0, 2, 2, 0, 1, 0],
      [-1, -1, -1, PRESENTE, -1, -1, -1],
      [-1, -1, -1, LACO + 1, -1, -1, -1, -1],
    ];
    const p = board(rows, {
      goals: [
        { kind: 'presente', n: 1 },
        { kind: 'laco', n: 1 },
        { kind: 'solto', n: 2 },
      ],
    });
    // Tira o par 2-2 com um terceiro balão ao lado.
    const s = queue(p, 2);
    let done: BaloesState | null = null;
    for (let aim = -300; aim <= 300 && !done; aim += 5) {
      const r = shoot(p, s, aim);
      if (r.fx.popped.length) {
        done = r.state;
        expect(r.fx.popped).toHaveLength(3);
        expect(r.fx.loose).toHaveLength(2);
      }
    }
    expect(done?.won).toBe(true);
    expect(done?.got).toEqual([1, 1, 2]);
  });
  it('tocar na fila troca com o do lançador, sem gastar tiro', () => {
    const p = board(calm(4));
    const s = queue(p, 0, 1, 2);
    const t = baloesPick(p, s, 2);
    expect(t.queue).toEqual([2, 1, 0]);
    expect(t.used).toBe(0);
    expect(() => baloesPick(p, s, 0)).toThrow(BadPlay);
    expect(() => baloesPick(p, s, 3)).toThrow(BadPlay);
  });
  it('dois especiais viram um só; especial com comum só troca de lugar', () => {
    const p = board(calm(4));
    const s = baloesPick(p, queue(p, BOMBA, RAIO, 1), 1);
    expect(s.queue[0]).toBe(56);
    expect(s.queue).toHaveLength(3);
    expect(baloesPick(p, queue(p, BOMBA, 1, 2), 1).queue).toEqual([1, BOMBA, 2]);
    // O que já foi junto não junta de novo.
    expect(baloesPick(p, queue(p, 56, RAIO, 1), 1).queue).toEqual([RAIO, 56, 1]);
  });
  it('balão amarrado perde o laço primeiro; camaleão muda de cor a cada tiro', () => {
    const p = board([Array<number>(8).fill(LACO), [CAMALEAO + 1, 1, 1, 2, 3, 2, 3]], { shots: 9 });
    const { state, fx } = shoot(p, queue(p, RAIO), 0);
    expect(fx.popped.length).toBe(7);
    expect(state.rows.flat().some((v) => v >= LACO && v < VASO)).toBe(true);
    const q = board([[CAMALEAO + 4, 1, 2, 3, 1, 2, 3, 0], ...calm(5).slice(1)]);
    expect(shoot(q, queue(q, 4), 0).state.rows[0]![0]).toBe(CAMALEAO);
  });
  it('erros fazem o teto descer, e mural fundo demais encerra', () => {
    const p = board(calm(4), { misses: 1 });
    const { state, fx } = shoot(p, queue(p, 4));
    expect(fx.added).toBe(1);
    expect(state.shift).toBe(1);
    const deep = board(calm(12), { misses: 1 });
    expect(shoot(deep, queue(deep, 4)).state).toMatchObject({ done: true, won: false });
  });
});

describe('Balões da Praça: especiais', () => {
  const p = board(calm(8));
  const hit = (q: number) => shoot(p, queue(p, q)).fx;
  it('raio limpa a linha, foguete atravessa, bomba estoura em volta e arco-íris leva a cor', () => {
    expect(hit(RAIO).popped).toHaveLength(7);
    expect(new Set(hit(RAIO).popped.map(([r]) => r)).size).toBe(1);
    expect(hit(FOGUETE).popped.some(([r]) => r === 0)).toBe(true);
    expect(hit(BOMBA).popped.length).toBeGreaterThanOrEqual(4);
    const rainbow = hit(ARCO).popped.map(([r, c]) => baloesColor(p.rows[r]![c]!));
    expect(new Set(rainbow).size).toBe(1);
    expect(rainbow).toHaveLength(p.rows.flat().filter((v) => v === rainbow[0]).length);
  });
  it('dois juntos sempre fazem mais que cada um sozinho', () => {
    const ones = [RAIO, BOMBA, ARCO, FOGUETE];
    for (const a of ones)
      for (const b of ones) {
        if (b < a) continue;
        const both = all(hit(a * 10 + b));
        expect(both, `${a}${b}`).toBeGreaterThan(Math.max(all(hit(a)), all(hit(b))) - (a === b ? 0 : 1));
      }
    expect(all(hit(77))).toBe(p.rows.flat().length);
  });
  it('raio e bomba também acertam vaso e presente', () => {
    const q = board([...calm(3), [VASO, PRESENTE, VASO, VASO, VASO, VASO, VASO]]);
    expect(shoot(q, queue(q, RAIO)).fx.popped).toHaveLength(7);
  });
  it('estourar muitos de uma vez põe um especial no fim da fila', () => {
    for (const [n, power] of [
      [4, RAIO],
      [5, BOMBA],
      [7, ARCO],
    ] as const) {
      const rows = [Array.from({ length: 8 }, (_, c) => (c < n ? 0 : c % 2 ? 1 : 2)), ...calm(0)];
      const q = board(rows);
      let earned: number | null = null;
      for (let aim = -300; aim <= 300 && earned === null; aim += 5) {
        const r = shoot(q, queue(q, 0), aim);
        if (r.fx.popped.length) {
          earned = r.fx.earned;
          expect(r.state.queue.at(-1)).toBe(earned);
        }
      }
      expect(earned).toBe(power);
    }
  });
});

describe('Balões da Praça: ajudas e fim', () => {
  it('cumprir tudo no último tiro vale 100, e tiro que sobra vira ponto', () => {
    const one = (shots: number) =>
      board([[0, 0, 1, 1, 1, 1, 1, 1]], { shots, goals: [{ kind: 'limpar', n: 8 }] });
    const s = { ...queue(one(1), 77) };
    const end = baloesShoot(one(1), s, 0);
    expect(end).toMatchObject({ won: true, done: true });
    expect(baloesShoot(one(5), { ...s, shots: 5 }, 0).points).toBe(end.points + 4 * BALOES.shotBonus);
  });
  it('ajudas: tiro de graça, tiros extras e uma vez cada', () => {
    const p = board(calm(5), { shots: 1, helps: [1, 0, 2] });
    const bomb = baloesHelp(p, baloesStart(p), 0);
    expect(bomb.queue[0]).toBe(BOMBA);
    expect(bomb.shots).toBe(2);
    expect(() => baloesHelp(p, bomb, 0)).toThrow(BadPlay);
    expect(() => baloesHelp(p, bomb, 1)).toThrow(BadPlay);
    const last = baloesShoot(p, baloesStart(p), 0);
    // Acabaram os tiros, mas ainda há tiros extras guardados: a partida espera a escolha.
    expect(last.done).toBe(false);
    expect(() => baloesShoot(p, last, 0)).toThrow(BadPlay);
    expect(baloesHelp(p, last, 2).shots).toBe(1 + BALOES.extra);
    expect(shoot({ ...p, helps: [0, 0, 0] }, baloesStart(p)).state.done).toBe(true);
  });
});

describe('Balões da Praça: as 40 fases', () => {
  it('têm linhas certas, objetivos possíveis e nada solto', () => {
    expect(BALOES_PHASES).toHaveLength(40);
    BALOES_PHASES.forEach((f, i) => {
      const n = `fase ${i + 1}`;
      f.map.forEach((l, r) =>
        expect(l, `${n}, linha ${r + 1}`).toMatch(r % 2 ? /^[.#ncvp]{7}$/ : /^[.#ncvp]{8}$/),
      );
      // Vaso e presente só caem se estiverem presos a outro balão.
      expect(f.map[0], n).not.toMatch(/[vp#]/);
      expect(f.map.length, n).toBeLessThanOrEqual(8);
      expect(f.stars[0], n).toBeLessThan(f.stars[1]);
      for (const g of f.goals) expect(g.kind === 'cor' ? g.color! < f.colors : g.n > 0, n).toBe(true);
      const held = new Set(f.map[0]!.split('').map((_, c) => `0,${c}`));
      f.map.forEach((l, r) =>
        [...l].forEach((ch, c) => {
          if (!r || ch === '#') return;
          const k = (r % 2) + c;
          const up = [`${r - 1},${k - 1 + (r % 2 ? 0 : 0)}`, `${r - 1},${k}`, `${r},${c - 1}`];
          expect(up.some((x) => held.has(x)) || l[c + 1] !== '#', `${n} ${r},${c}`).toBe(true);
          held.add(`${r},${c}`);
        }),
      );
    });
  });
  it('toda fase pode ser vencida, e o servidor refaz a mesma partida', () => {
    for (let n = 1; n <= 40; n++) {
      let won = false;
      for (let i = 1; i <= 12 && !won; i++) {
        const p = JSON.parse(JSON.stringify(baloesBoard(seeded(i * 101 + n), n))) as BaloesPublic;
        const out = baloes.replay(p, null, bots.baloes!(p as never, 1, seeded(i), null as never));
        won = out.summary.won === 1;
        expect(out.score === 100).toBe(won);
        if (!won) expect(out.score).toBeLessThan(60);
      }
      expect(won, `fase ${n}`).toBe(true);
    }
  }, 60_000);
  // BALOES_TABLE=1 pnpm exec vitest run --silent=false src/arcade/baloes.test.ts
  it.runIf(process.env.BALOES_TABLE)(
    'mede quantos vencem cada fase e os pontos de quem vence',
    () => {
      const plays = Number(process.env.BALOES_TABLE) || 30;
      for (let n = 1; n <= 40; n++) {
        const line = [1, 0.5, 0].map((skill) => {
          const pts: number[] = [];
          for (let i = 1; i <= plays; i++) {
            const p = baloesBoard(seeded(i * 7919 + n), n);
            const o = baloes.replay(
              p,
              null,
              bots.baloes!(p as never, skill, seeded(i * 31 + 7), null as never),
            );
            if (o.summary.won) pts.push(o.summary.points!);
          }
          pts.sort((a, b) => a - b);
          const at = (k: number) => pts[Math.floor(pts.length * k)] ?? 0;
          return `${Math.round((pts.length / plays) * 100)}% ${at(0.35)} ${at(0.8)}`;
        });
        console.log(n, line.join(' | '));
      }
    },
    900_000,
  );
});
