import {
  SPY_MAP_W,
  SPY_ROOMS,
  SPY_RULES,
  SPY_SPEED,
  spyPath,
  spySolid,
  spyTask,
  spyRoomAt,
  SPY_SABOTAGES,
  type SpyPoint,
} from '@nd/shared';
import type { Match, Player } from './match.js';

/**
 * Jogador de teste (doc 39, seção 0.1). Só usa o que uma pessoa saberia: o que está à vista e o que se
 * falou. Serve para testar sozinho e para medir se um lado ganha demais.
 */
export class Bot {
  private path: SpyPoint[] = [];
  private busyUntil = 0;
  private task: string | null = null;
  private suspects = new Map<number, number>();
  private voteAt = 0;
  private spoke = false;
  /** Se vai consertar a sabotagem em curso: decide uma vez para cada uma. */
  private duty: { of: object; go: boolean } | null = null;
  private known = 0;

  reset(m: Match, me: Player, now: number) {
    this.path = [];
    this.task = null;
    this.busyUntil = now + m.rnd() * 2500;
    this.voteAt = now + 8_000 + m.rnd() * 20_000;
    this.spoke = false;
    if (m.stage === 'ronda') this.suspects.clear();
    void me;
  }
  /** Alguém disse "desconfio de". */
  hear(seat: number, weight = 0.6) {
    this.suspects.set(seat, (this.suspects.get(seat) ?? 0) + weight);
  }

  think(m: Match, me: Player, seconds: number, now: number) {
    if (m.stage === 'assembleia') return this.debate(m, me, now);
    if (m.stage !== 'ronda') return;
    if (me.state === 'ativo' && this.react(m, me, now)) return;
    if (me.spy && me.state === 'ativo') this.sabotage(m, me, now);
    // Pista do dossiê: desconfia um pouco de cada pessoa do grupo.
    for (; this.known < me.clues.length; this.known++) {
      const c = me.clues[this.known]!;
      if (c.k === 'grupo') for (const s of c.seats) if (s !== me.seat) this.hear(s, 0.25);
    }
    const s = m.sabotage;
    if (s?.panels.length && !me.spy && me.state === 'ativo' && this.duty?.of !== s) {
      this.duty = { of: s, go: m.rnd() < (s.kind === 'alarme' ? 0.7 : 0.35) };
      if (this.duty.go) {
        this.path = [];
        this.task = null;
        // Leva um instante para perceber e decidir.
        this.busyUntil = now + 1_000 + m.rnd() * 3_000;
      }
    }
    if (now < this.busyUntil) return;
    if (this.task) {
      m.act(me.userId, { t: 'feita', id: this.task }, now);
      this.task = null;
      return;
    }
    if (this.path.length) {
      this.walk(m, me, seconds);
      if (!this.path.length && !this.stopped(m, me)) this.arrive(m, me, now);
      return;
    }
    this.path = spyPath(me, this.goal(m, me), m.closed);
    if (!this.path.length) this.busyUntil = now + 700;
  }

  private react(m: Match, me: Player, now: number): boolean {
    const seen = m.actives().filter((p) => p !== me && m.sees(me, p));
    const body = [...m.players.values()].find((p) => p.body && m.sees(me, p.body));
    if (body && !me.spy) {
      for (const p of seen)
        if (Math.hypot(p.x - body.body!.x, p.y - body.body!.y) < 3) this.suspects.set(p.seat, 1);
      if (m.bodyNear(me)) m.act(me.userId, { t: 'avisar' }, now);
      else if (!this.path.length || this.task) {
        this.task = null;
        this.busyUntil = 0;
        this.path = spyPath(me, body.body!, m.closed);
      }
      return false;
    }
    if (me.spy && now >= me.arrestAt) {
      const guards = seen.filter((p) => !p.spy);
      // Só age sem testemunha.
      if (guards.length !== 1) return false;
      const to = guards[0]!;
      if (Math.hypot(to.x - me.x, to.y - me.y) <= SPY_RULES.arrestRange) {
        m.act(me.userId, { t: 'prender', seat: to.seat }, now);
        this.path = [];
        this.task = null;
        this.busyUntil = 0;
      } else {
        this.task = null;
        this.busyUntil = 0;
        this.path = spyPath(me, to, m.closed);
      }
    }
    return false;
  }

  private sabotage(m: Match, me: Player, now: number) {
    if (m.sabotage || now < m.sabotageAt || !m.rules.sabotage || m.rnd() > 0.01) return;
    const kind = SPY_SABOTAGES[Math.floor(m.rnd() * SPY_SABOTAGES.length)]!;
    const room = spyRoomAt(me.x, me.y)?.id ?? 'salao';
    m.act(me.userId, { t: 'sabotar', kind, room }, now);
  }

  private goal(m: Match, me: Player): SpyPoint {
    if (this.duty?.go && this.duty.of === m.sabotage && m.sabotage.panels.length) {
      const p = m.sabotage.panels.map((id) => spyTask(id)!);
      return p[Math.floor(m.rnd() * p.length)]!;
    }
    const todo = me.spy ? m.spots : me.tasks.filter((t) => !t.done).map((t) => spyTask(t.id)!);
    if (todo.length) return todo[Math.floor(m.rnd() * todo.length)]!;
    for (;;) {
      const r = SPY_ROOMS[Math.floor(m.rnd() * SPY_ROOMS.length)]!;
      const x = r.x + Math.floor(m.rnd() * r.w);
      const y = r.y + Math.floor(m.rnd() * r.h);
      if (!spySolid(x, y)) return { x: x + 0.5, y: y + 0.5 };
    }
  }

  private arrive(m: Match, me: Player, now: number) {
    const panel = m.sabotage?.panels.find(
      (id) => Math.hypot(spyTask(id)!.x - me.x, spyTask(id)!.y - me.y) <= 1,
    );
    if (panel && !me.spy) {
      this.busyUntil = now + SPY_RULES.taskMinMs + 1_000 + m.rnd() * 3_000;
      this.task = panel;
      m.act(me.userId, { t: 'tarefa', id: panel }, now);
      return;
    }
    const t = me.tasks.find(
      (x) => !x.done && Math.hypot(spyTask(x.id)!.x - me.x, spyTask(x.id)!.y - me.y) <= 1,
    );
    // Conferir papéis e as chaves com cabo levam mais tempo que as outras.
    const slow = t && /^(carimbar|energia)/.test(t.id) ? 2_000 : 0;
    this.busyUntil = now + SPY_RULES.taskMinMs + 2_000 + slow + m.rnd() * 6_000;
    if (!t) return;
    this.task = t.id;
    m.act(me.userId, { t: 'tarefa', id: t.id }, now);
  }

  private walk(m: Match, me: Player, seconds: number) {
    let left = SPY_SPEED * seconds;
    while (left > 0 && this.path.length) {
      const next = this.path[0]!;
      // Fecharam uma porta no caminho: procura outro.
      if (m.closed.has(Math.floor(next.y) * SPY_MAP_W + Math.floor(next.x))) {
        this.path = [];
        this.busyUntil = 0;
        return;
      }
      const d = Math.hypot(next.x - me.x, next.y - me.y);
      const k = d > left ? left / d : 1;
      me.x += (next.x - me.x) * k;
      me.y += (next.y - me.y) * k;
      left -= d;
      if (k === 1) this.path.shift();
    }
  }

  /** Parou no meio por causa de uma porta, e não por ter chegado. */
  private stopped(m: Match, me: Player) {
    return m.closed.size > 0 && !this.nearWork(m, me);
  }
  private nearWork(m: Match, me: Player) {
    const near = (id: string) => Math.hypot(spyTask(id)!.x - me.x, spyTask(id)!.y - me.y) <= 1;
    return m.spots.some((t) => near(t.id)) || !!m.sabotage?.panels.some(near);
  }

  private debate(m: Match, me: Player, now: number) {
    if (me.state !== 'ativo' || me.vote !== null) return;
    const others = m.actives().filter((p) => p !== me && !(me.spy && p.spy));
    const [suspect, weight] = [...this.suspects]
      .filter(([s]) => others.some((p) => p.seat === s))
      .sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
    if (!this.spoke && now > this.voteAt - 5_000) {
      this.spoke = true;
      const place = SPY_ROOMS[Math.floor(m.rnd() * SPY_ROOMS.length)]!.id;
      m.act(
        me.userId,
        weight >= 1 ? { t: 'fala', p: 0, seat: suspect } : { t: 'fala', p: m.rnd() < 0.5 ? 3 : 5, place },
        now,
      );
    }
    if (now < this.voteAt) return;
    const any = others[Math.floor(m.rnd() * others.length)]?.seat ?? 0;
    const seat = weight >= 1 || (weight > 0 && m.rnd() < 0.6) ? suspect : m.rnd() < 0.2 ? any : 0;
    m.act(me.userId, { t: 'voto', seat }, now);
  }
}
