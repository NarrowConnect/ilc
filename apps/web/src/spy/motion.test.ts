import { spySpawn, spyStep, type SpyFrame } from '@nd/shared';
import { describe, expect, it } from 'vitest';
import { Me, Others } from './motion';

describe('movimento na tela', () => {
  it('os outros deslizam entre retratos e somem quando saem de vista', () => {
    const o = new Others();
    const f = (n: number, seen: SpyFrame['seen']): SpyFrame => ({ t: 'q', n, me: [0, 0], seen });
    o.push(f(1, [[2, 0, 0]]), 100);
    o.push(f(2, [[2, 1, 0]]), 200);
    o.push(f(3, []), 300);
    expect(o.at(310).get(2)!.x).toBeCloseTo(0.5);
    expect(o.at(450).get(2)!.x).toBe(1);
    expect(o.at(470).size).toBe(0);
  });

  it('com rede lenta e irregular, o meu boneco anda na hora e termina onde o servidor diz', () => {
    const me = new Me(spySpawn(1));
    let server = spySpawn(1);
    let dir = [0, 0];
    const up: { at: number; dir: number[] }[] = [];
    const down: { at: number; p: [number, number] }[] = [];
    let far = 0;
    for (let now = 0; now < 8000; now += 16) {
      const want = now < 1500 ? [1, 0.3] : now < 3000 ? [-0.6, 0.8] : now < 5000 ? [0.2, -1] : [0, 0];
      if (now % 96 === 0) up.push({ at: now + 70 + (now % 7) * 6, dir: want });
      while (up[0] && up[0].at <= now) dir = up.shift()!.dir;
      if (now % 96 === 0) {
        server = spyStep(server, dir[0]!, dir[1]!, 0.096);
        down.push({ at: now + 70 + (now % 5) * 8, p: [server.x, server.y] });
      }
      const before = me.pos;
      me.step(want[0]!, want[1]!, 0.016, now);
      while (down[0] && down[0].at <= now) me.correct(down.shift()!.p, now, 180);
      far = Math.max(far, Math.hypot(me.pos.x - before.x, me.pos.y - before.y));
    }
    // Sem salto visível: nunca mais que o dobro de um passo normal.
    expect(far).toBeLessThan(0.12);
    expect(Math.hypot(me.pos.x - server.x, me.pos.y - server.y)).toBeLessThan(0.05);
  });

  it('com 40 ms de resposta, andar e virar não dá tranco a cada retrato do servidor', () => {
    const start = { x: 12.5, y: 9 };
    const me = new Me(start);
    let server = start;
    let dir = [0, 0];
    const up: { at: number; dir: number[] }[] = [];
    const down: { at: number; p: [number, number] }[] = [];
    const frame = 1000 / 120;
    let tick = 0;
    let sent = [0, 0];
    let worst = 0;
    for (let i = 0; i < 120 * 12; i++) {
      const now = i * frame;
      // Vira a cada 0,7 segundo, em volta do mesmo lugar.
      const a = Math.floor(now / 700) * 1.9;
      const want = [Math.cos(a), Math.sin(a)];
      if (want[0] !== sent[0]) up.push({ at: now + 20 + (i % 5), dir: (sent = want) });
      while (up[0] && up[0].at <= now) dir = up.shift()!.dir;
      if (now >= tick) {
        server = spyStep(server, dir[0]!, dir[1]!, 0.1);
        down.push({ at: now + 20 + (i % 7), p: [server.x, server.y] });
        tick += 100;
      }
      const from = me.pos;
      while (down[0] && down[0].at <= now) me.correct(down.shift()!.p, now, 40);
      const free = spyStep(from, want[0]!, want[1]!, frame / 1000);
      me.step(want[0]!, want[1]!, frame / 1000, now);
      worst = Math.max(worst, Math.hypot(me.pos.x - free.x, me.pos.y - free.y));
    }
    // Um passo tem 0,03 casa. Aplicada de uma vez, a correção era quase outro passo no mesmo quadro.
    expect(worst).toBeLessThan(0.03 * 0.4);
  });
});
