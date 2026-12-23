import {
  SPY_HOLD_MS,
  SPY_ROOMS,
  SPY_SPEED,
  spyPath,
  spySees,
  spySolid,
  spySpawn,
  spyStep,
  type SpyFrame,
  type SpyPoint,
} from '@nd/shared';
import { randomInt } from 'node:crypto';

interface Walker extends SpyPoint {
  seat: number;
  dx: number;
  dy: number;
  /** Última notícia da direção. */
  heardAt: number;
  bot: { path: SpyPoint[]; waitUntil: number } | null;
}
const round = (v: number) => Math.round(v * 100) / 100;

/** Uma ronda no Arquivo (doc 39, etapa 2): quem está onde e quem vê quem. Os papéis vêm na etapa 3. */
export class Match {
  private walkers = new Map<string, Walker>();
  private n = 0;

  add(userId: string, seat: number, bot: boolean) {
    this.walkers.set(userId, {
      ...spySpawn(seat),
      seat,
      dx: 0,
      dy: 0,
      heardAt: 0,
      bot: bot ? { path: [], waitUntil: 0 } : null,
    });
  }

  remove(userId: string) {
    this.walkers.delete(userId);
  }

  steer(userId: string, dx: number, dy: number, now: number) {
    const w = this.walkers.get(userId);
    if (w) Object.assign(w, { dx, dy, heardAt: now });
  }

  tick(seconds: number, now: number) {
    this.n++;
    for (const w of this.walkers.values()) {
      if (w.bot) this.wander(w, w.bot, seconds, now);
      else if (now - w.heardAt < SPY_HOLD_MS) Object.assign(w, spyStep(w, w.dx, w.dy, seconds));
    }
  }

  /** O que uma pessoa recebe: a própria posição e a de quem ela enxerga. */
  frame(userId: string): SpyFrame {
    const me = this.walkers.get(userId)!;
    const seen: SpyFrame['seen'] = [];
    for (const w of this.walkers.values())
      if (w !== me && spySees(me, w)) seen.push([w.seat, round(w.x), round(w.y)]);
    return { t: 'q', n: this.n, me: [round(me.x), round(me.y)], seen };
  }

  /** Jogador de teste: escolhe uma sala, vai até lá, espera um pouco e escolhe outra. */
  private wander(w: Walker, bot: NonNullable<Walker['bot']>, seconds: number, now: number) {
    if (now < bot.waitUntil) return;
    if (!bot.path.length) {
      const r = SPY_ROOMS[randomInt(SPY_ROOMS.length)]!;
      const to = { x: r.x + randomInt(r.w) + 0.5, y: r.y + randomInt(r.h) + 0.5 };
      if (!spySolid(Math.floor(to.x), Math.floor(to.y))) bot.path = spyPath(w, to);
    }
    let left = SPY_SPEED * seconds;
    while (left > 0 && bot.path.length) {
      const next = bot.path[0]!;
      const d = Math.hypot(next.x - w.x, next.y - w.y);
      const k = d > left ? left / d : 1;
      w.x += (next.x - w.x) * k;
      w.y += (next.y - w.y) * k;
      left -= d;
      if (k === 1) bot.path.shift();
    }
    if (!bot.path.length) bot.waitUntil = now + randomInt(500, 3000);
  }
}
