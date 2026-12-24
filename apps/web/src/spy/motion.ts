import { SPY_TICK_MS, spyMove, spyStep, type SpyClosed, type SpyFrame, type SpyPoint } from '@nd/shared';

/**
 * Os outros aparecem com este atraso, para sempre haver dois retratos entre os quais deslizar.
 * Em rede irregular o atraso cresce até o máximo, e volta quando ela se acalma.
 */
const DELAY_MS = 160;
const DELAY_MAX = 420;
const SNAP = 2;

/** Posição dos outros entre um retrato e outro (doc 39, seção 5). */
export class Others {
  private frames: SpyFrame[] = [];
  /** Diferença entre o relógio do celular e o número do retrato. */
  private offset: number | null = null;
  private delay = DELAY_MS;

  push(f: SpyFrame, now: number) {
    const off = now - f.n * SPY_TICK_MS;
    // O retrato mais adiantado diz o ritmo real; os atrasados só puxam aos poucos.
    if (this.offset === null || off < this.offset) this.offset = off;
    else this.offset += (off - this.offset) * 0.02;
    const need = Math.min(DELAY_MAX, off - this.offset + DELAY_MS);
    this.delay += (need - this.delay) * (need > this.delay ? 0.5 : 0.03);
    // Depois da assembleia todos voltam ao salão: não desliza do lugar antigo para o novo.
    if (f.n - (this.frames.at(-1)?.n ?? f.n) > 20) this.frames = [];
    this.frames.push(f);
    if (this.frames.length > 20) this.frames.shift();
  }

  at(now: number): Map<number, SpyPoint> {
    const out = new Map<number, SpyPoint>();
    const last = this.frames.at(-1);
    if (!last || this.offset === null) return out;
    const n = (now - this.offset - this.delay) / SPY_TICK_MS;
    let i = this.frames.length - 1;
    while (i > 0 && this.frames[i]!.n > n) i--;
    const a = this.frames[i]!;
    const b = this.frames[i + 1];
    const k = b ? Math.max(0, Math.min(1, (n - a.n) / (b.n - a.n))) : 0;
    for (const [seat, x, y] of a.seen) {
      const to = b?.seen.find((s) => s[0] === seat);
      out.set(seat, to ? { x: x + (to[1] - x) * k, y: y + (to[2] - y) * k } : { x, y });
    }
    return out;
  }
}

/** O meu boneco anda na hora e é corrigido de leve pela posição que o servidor calculou. */
export class Me {
  pos: SpyPoint;
  /** Portas fechadas por sabotagem: valem como parede também aqui. */
  closed: SpyClosed = new Set();
  private past: { at: number; x: number; y: number }[] = [];

  constructor(first: SpyPoint) {
    this.pos = first;
  }

  step(dx: number, dy: number, seconds: number, now: number) {
    this.pos = spyStep(this.pos, dx, dy, seconds, this.closed);
    this.past.push({ at: now, ...this.pos });
    while (this.past.length > 2 && this.past[1]!.at < now - 2000) this.past.shift();
  }

  /** `lag`: há quanto tempo o servidor estava no ponto que mandou. */
  correct([x, y]: [number, number], now: number, lag: number) {
    let then = this.past[0];
    for (const p of this.past) if (p.at <= now - lag) then = p;
    if (!then) return void (this.pos = { x, y });
    const ex = x - then.x;
    const ey = y - then.y;
    if (Math.hypot(ex, ey) > SNAP) {
      this.pos = { x, y };
      this.past = [];
      return;
    }
    const next = spyMove(this.pos, ex * 0.15, ey * 0.15, this.closed);
    const mx = next.x - this.pos.x;
    const my = next.y - this.pos.y;
    this.pos = next;
    for (const p of this.past) {
      p.x += mx;
      p.y += my;
    }
  }
}
