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
      while (down[0] && down[0].at <= now) me.correct(down.shift()!.p, now, 200);
      far = Math.max(far, Math.hypot(me.pos.x - before.x, me.pos.y - before.y));
    }
    // Sem salto visível: nunca mais que o dobro de um passo normal.
    expect(far).toBeLessThan(0.12);
    expect(Math.hypot(me.pos.x - server.x, me.pos.y - server.y)).toBeLessThan(0.05);
  });
});
