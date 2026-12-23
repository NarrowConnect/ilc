import { describe, expect, it } from 'vitest';
import { SPY_PANELS, SPY_TASK_KINDS, SPY_TASKS } from './spy-game.js';
import {
  SPY_BODY,
  SPY_GRID,
  SPY_MAP_H,
  SPY_MAP_W,
  SPY_ROOMS,
  SPY_SIGHT,
  SPY_SPEED,
  spyClosedCells,
  spyDoorsOf,
  spyInDoor,
  spyPath,
  spyPlaceAt,
  spySees,
  spySolid,
  spySpawn,
  spyStep,
} from './spy-map.js';

describe('mapa do Arquivo', () => {
  it('cada tipo de tarefa tem dois lugares, em chão livre e em salas diferentes', () => {
    for (const kind of SPY_TASK_KINDS) {
      const spots = SPY_TASKS.filter((t) => t.kind === kind);
      expect(spots).toHaveLength(2);
      expect(spyPlaceAt(spots[0]!.x, spots[0]!.y)).not.toBe(spyPlaceAt(spots[1]!.x, spots[1]!.y));
      for (const t of spots) expect(spySolid(Math.floor(t.x), Math.floor(t.y)), t.id).toBe(false);
    }
  });

  it('painéis de conserto ficam em chão livre, longe das tarefas, e os do alarme em lados opostos', () => {
    for (const p of SPY_PANELS) {
      expect(spySolid(Math.floor(p.x), Math.floor(p.y)), p.id).toBe(false);
      for (const t of SPY_TASKS)
        expect(Math.hypot(t.x - p.x, t.y - p.y), `${p.id} ${t.id}`).toBeGreaterThan(1.5);
    }
    const [a, b] = SPY_PANELS.filter((p) => p.of === 'alarme');
    expect(Math.abs(a!.x - b!.x)).toBeGreaterThan(20);
  });

  it('porta fechada barra passo, visão e caminho, e toda sala tem porta', () => {
    for (const r of SPY_ROOMS) expect(spyDoorsOf(r.id).length, r.id).toBeGreaterThan(0);
    const closed = spyClosedCells(spyDoorsOf('cofre'));
    const out = { x: 27.5, y: 4 };
    const inn = { x: 29.6, y: 4 };
    expect(spySees(out, inn)).toBe(true);
    expect(spySees(out, inn, SPY_SIGHT, closed)).toBe(false);
    let p = out;
    for (let i = 0; i < 30; i++) p = spyStep(p, 1, 0, 0.1, closed);
    expect(p.x).toBeLessThan(28);
    expect(spyPath(out, inn).length).toBeGreaterThan(0);
    expect(spyPath(out, inn, closed)).toEqual([]);
    expect(spyInDoor(spyDoorsOf('cofre')[0]!, { x: 28.5, y: 4 })).toBe(true);
  });

  it('é fechado por paredes e todo canto livre é alcançável a pé', () => {
    for (let x = 0; x < SPY_MAP_W; x++) expect(spySolid(x, 0) && spySolid(x, SPY_MAP_H - 1)).toBe(true);
    for (let y = 0; y < SPY_MAP_H; y++) expect(spySolid(0, y) && spySolid(SPY_MAP_W - 1, y)).toBe(true);
    const from = spySpawn(1);
    SPY_GRID.forEach((v, i) => {
      const to = { x: (i % SPY_MAP_W) + 0.5, y: Math.floor(i / SPY_MAP_W) + 0.5 };
      if (v === 0 && Math.hypot(to.x - from.x, to.y - from.y) > 1)
        expect(spyPath(from, to).length, `${to.x},${to.y}`).toBeGreaterThan(0);
    });
    expect(new Set(SPY_ROOMS.map((r) => r.id)).size).toBe(SPY_ROOMS.length);
  });

  it('os dez pontos de partida ficam livres, no Salão', () => {
    for (let s = 1; s <= 10; s++) {
      const p = spySpawn(s);
      expect(spyPlaceAt(p.x, p.y)).toBe('Salão');
      expect(spyStep(p, 0.001, 0.001, 0.001)).not.toEqual(p);
    }
  });

  it('ninguém atravessa parede nem anda mais depressa pedindo mais', () => {
    let p = spySpawn(1);
    const q = spyStep(p, 100, 0, 0.1);
    expect(q.x - p.x).toBeCloseTo(SPY_SPEED * 0.1, 5);
    for (let i = 0; i < 4000; i++) {
      const a = Math.floor(i / 9) * 2.399;
      p = spyStep(p, Math.cos(a), Math.sin(a), 0.25);
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        expect(spySolid(Math.floor(p.x + sx! * SPY_BODY), Math.floor(p.y + sy! * SPY_BODY))).toBe(false);
    }
  });

  it('o passo dá quase o mesmo resultado em ritmos diferentes, inclusive na parede', () => {
    for (const [dx, dy] of [
      [1, 0.4],
      [-0.7, -0.7],
      [0.2, 1],
    ]) {
      let a = spySpawn(3);
      let b = a;
      for (let i = 0; i < 10; i++) a = spyStep(a, dx!, dy!, 0.1);
      for (let i = 0; i < 60; i++) b = spyStep(b, dx!, dy!, 1 / 60);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.12);
    }
  });

  it('parede e estante tapam a visão; mesa e porta não', () => {
    // Dentro do Salão, por cima do sino.
    expect(spySees({ x: 17, y: 12.5 }, { x: 23, y: 12.5 })).toBe(true);
    // Pela porta oeste do Salão e, uma casa acima, através da parede.
    expect(spySees({ x: 17, y: 12 }, { x: 13, y: 12 })).toBe(true);
    expect(spySees({ x: 17, y: 9.5 }, { x: 13, y: 9.5 })).toBe(false);
    // Entre as estantes do Acervo.
    expect(spySees({ x: 2, y: 12 }, { x: 6.5, y: 12 })).toBe(false);
    expect(spySees({ x: 12.5, y: 2 }, { x: 12.5, y: 2 + SPY_SIGHT + 0.1 })).toBe(false);
  });

  it('se um vê o outro pelo centro, o contrário também vale', () => {
    const spots = SPY_ROOMS.map((r) => ({ x: r.x + r.w / 2, y: r.y + r.h - 0.5 }));
    for (const a of spots) for (const b of spots) expect(spySees(a, b)).toBe(spySees(b, a));
  });
});
