import {
  SPY_BELL,
  SPY_HOLD_MS,
  SPY_OBSERVER,
  SPY_PRISONER,
  SPY_RULES,
  SPY_TASK_KINDS,
  SPY_TASKS,
  phraseNeeds,
  spyArrestMs,
  spyInfiltrators,
  spySees,
  spySpawn,
  spyStep,
  spyTask,
  type SpyAction,
  type SpyEndReason,
  type SpyFrame,
  type SpyMatchRecord,
  type SpyPoint,
  type SpyPrize,
  type SpySide,
  type SpyStage,
  type SpyTalk,
  type SpyTaskSpot,
  type SpyView,
} from '@nd/shared';
import { randomUUID } from 'node:crypto';
import { Bot } from './bot.js';

export interface MatchPerson {
  userId: string;
  nickname: string;
  seat: number;
  bot?: boolean;
  test?: boolean;
}
export interface Player extends SpyPoint, MatchPerson {
  spy: boolean;
  state: SpyView['state'];
  /** Onde ficou preso, até a próxima assembleia. */
  body: SpyPoint | null;
  /** Fora de ação e já anunciado a todos. */
  announced: boolean;
  dx: number;
  dy: number;
  heardAt: number;
  tasks: { id: string; done: boolean; since: number }[];
  arrestAt: number;
  bells: number;
  vote: number | null;
  talkAt: number;
  /** Fez algo que conta como jogar: tarefa, prisão, aviso ou voto. */
  active: boolean;
  brain: Bot | null;
}
const near = (a: SpyPoint, b: SpyPoint, d: number) => Math.hypot(a.x - b.x, a.y - b.y) <= d;
const round = (v: number) => Math.round(v * 100) / 100;

/**
 * Uma partida no Arquivo (doc 39, etapa 3). Tudo se decide aqui: o celular só pede. O que cada um pode
 * saber sai por `view` e `frame`, e só por eles.
 */
export class Match {
  readonly id = randomUUID();
  readonly players = new Map<string, Player>();
  stage: SpyStage = 'papel';
  /** Onde fica cada um dos oito tipos de tarefa nesta partida. */
  readonly spots: SpyTaskSpot[];
  meeting: { by: number; found: number | null } | null = null;
  talks: SpyTalk[] = [];
  /** Mudou algo que as telas mostram. */
  dirty = true;
  prizes = new Map<string, SpyPrize>();
  private roster: { userId: string; nickname: string; seat: number; spy: boolean }[];
  private result: SpyView['result'] = null;
  private end: { winner: SpySide; why: SpyEndReason; at: number } | null = null;
  private until: number;
  private roundLeft: number = SPY_RULES.roundMs;
  private bellAt = 0;
  private n = 0;
  private test: boolean;
  private arrestMs: number;

  constructor(
    people: MatchPerson[],
    private startedAt: number,
    /** Sorteio de 0 a 1, trocado nos testes. */
    readonly rnd: () => number = Math.random,
  ) {
    this.spots = SPY_TASK_KINDS.map((k) => this.shuffle(SPY_TASKS.filter((t) => t.kind === k))[0]!);
    const spies = new Set(
      this.shuffle(people)
        .slice(0, spyInfiltrators(people.length))
        .map((p) => p.userId),
    );
    for (const p of people)
      this.players.set(p.userId, {
        ...p,
        ...spySpawn(p.seat),
        spy: spies.has(p.userId),
        state: 'ativo',
        body: null,
        announced: false,
        dx: 0,
        dy: 0,
        heardAt: 0,
        tasks: this.drawTasks(),
        arrestAt: 0,
        bells: SPY_RULES.bellsEach,
        vote: null,
        talkAt: 0,
        active: false,
        brain: p.bot ? new Bot() : null,
      });
    this.roster = people.map((p) => ({
      userId: p.userId,
      nickname: p.nickname,
      seat: p.seat,
      spy: spies.has(p.userId),
    }));
    this.test = people.some((p) => p.bot || p.test);
    this.arrestMs = spyArrestMs(people.length);
    this.until = startedAt + SPY_RULES.roleMs;
  }

  shuffle<T>(list: readonly T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.rnd() * (i + 1));
      [out[i], out[j]] = [out[j]!, out[i]!];
    }
    return out;
  }
  /** As tarefas da pessoa: tipos diferentes entre os oito da partida, em ordem sorteada. */
  private drawTasks() {
    return this.shuffle(this.spots)
      .slice(0, SPY_RULES.tasksEach)
      .map((t) => ({ id: t.id, done: false, since: 0 }));
  }

  get over() {
    return this.end !== null;
  }
  /** O resultado já ficou tempo bastante na tela. */
  finished(now: number) {
    return !!this.end && now >= this.end.at + SPY_RULES.endMs;
  }
  actives() {
    return [...this.players.values()].filter((p) => p.state === 'ativo');
  }

  /** Quem saiu da sala ou não voltou a tempo. As tarefas da pessoa saem da conta. */
  remove(userId: string, now: number) {
    if (!this.players.delete(userId) || this.end) return;
    this.dirty = true;
    this.checkEnd(now, 'abandono');
    if (this.stage === 'assembleia') this.checkVotes(now);
  }

  steer(userId: string, dx: number, dy: number, now: number) {
    const p = this.players.get(userId);
    if (p) Object.assign(p, { dx, dy, heardAt: now });
  }

  // ───────────── Ações ─────────────

  act(userId: string, a: SpyAction, now: number) {
    const p = this.players.get(userId);
    if (!p || this.end) return;
    if (a.t === 'fala') this.talk(p, a, now);
    else if (this.stage === 'assembleia') {
      if (a.t === 'voto') this.cast(p, a.seat, now);
    } else if (this.stage === 'ronda') {
      if (a.t === 'tarefa' || a.t === 'feita') this.work(p, a.t, a.id, now);
      else if (p.state !== 'ativo') return;
      else if (a.t === 'prender') this.arrest(p, a.seat, now);
      else if (a.t === 'avisar') {
        const found = this.bodyNear(p);
        if (found) this.callMeeting(p, found.seat, now);
      } else if (a.t === 'sino') {
        if (p.bells < 1 || now < this.bellAt || !near(p, SPY_BELL, SPY_RULES.reportRange)) return;
        p.bells--;
        this.callMeeting(p, null, now);
      }
    }
  }

  private work(p: Player, what: 'tarefa' | 'feita', id: string, now: number) {
    const t = p.tasks.find((x) => x.id === id);
    const spot = spyTask(id);
    if (!t || t.done || !spot || !near(p, spot, SPY_RULES.useRange)) return;
    if (what === 'tarefa') {
      t.since = now;
      return;
    }
    if (!t.since || now - t.since < SPY_RULES.taskMinMs) return;
    // Para o infiltrado a tarefa é fingida: some da lista dele e não entra na conta.
    t.done = true;
    p.active = true;
    this.dirty = true;
    this.checkEnd(now);
  }

  private arrest(p: Player, seat: number, now: number) {
    const to = this.actives().find((x) => x.seat === seat);
    if (!p.spy || now < p.arrestAt || !to || to.spy) return;
    if (!near(p, to, SPY_RULES.arrestRange) || !spySees(p, to)) return;
    to.state = 'preso';
    to.body = { x: to.x, y: to.y };
    p.arrestAt = now + this.arrestMs;
    p.active = true;
    this.dirty = true;
    this.checkEnd(now);
  }

  bodyNear(p: Player) {
    return [...this.players.values()].find(
      (x) => x.body && near(p, x.body, SPY_RULES.reportRange) && spySees(p, x.body),
    );
  }

  private callMeeting(p: Player, found: number | null, now: number) {
    p.active = true;
    this.stage = 'assembleia';
    this.until = now + SPY_RULES.meetingMs;
    this.meeting = { by: p.seat, found };
    for (const x of this.players.values()) {
      x.vote = null;
      x.body = null;
      x.dx = x.dy = 0;
      for (const t of x.tasks) t.since = 0;
      if (x.state !== 'ativo') x.announced = true;
      x.brain?.reset(this, x, now);
    }
    this.dirty = true;
  }

  private cast(p: Player, seat: number, now: number) {
    if (p.state !== 'ativo' || p.vote !== null) return;
    if (seat && !this.actives().some((x) => x.seat === seat)) return;
    p.vote = seat;
    p.active = true;
    this.dirty = true;
    this.checkVotes(now);
  }
  private checkVotes(now: number) {
    if (!this.end && this.actives().every((p) => p.vote !== null)) this.count(now);
  }

  private count(now: number) {
    const votes = new Map<number, number>();
    for (const p of this.actives()) votes.set(p.vote ?? 0, (votes.get(p.vote ?? 0) ?? 0) + 1);
    const top = Math.max(...votes.values());
    const first = [...votes].filter(([, n]) => n === top).map(([s]) => s);
    // Empate ou branco na frente: ninguém sai.
    const seat = first.length === 1 && first[0] ? first[0] : null;
    const out = this.actives().find((p) => p.seat === seat);
    if (out) {
      out.state = 'afastado';
      out.announced = true;
    }
    this.result = {
      seat: out?.seat ?? null,
      wasSpy: !!out?.spy,
      counts: [...votes].sort((a, b) => b[1] - a[1] || a[0] - b[0]),
      tie: first.length > 1,
    };
    this.stage = 'resultado';
    this.until = now + SPY_RULES.resultMs;
    this.dirty = true;
  }

  /** Só repassa a quem pode ouvir: os de ação entre si, na assembleia; os observadores, entre eles. */
  private talk(p: Player, a: Extract<SpyAction, { t: 'fala' }>, now: number) {
    if (now < p.talkAt || (p.state === 'ativo' && this.stage !== 'assembleia')) return;
    const need = phraseNeeds(a.p);
    if (need.person && !this.roster.some((r) => r.seat === a.seat)) return;
    if (need.place && !a.place) return;
    p.talkAt = now + SPY_RULES.talkEveryMs;
    this.talks.push({
      t: 'fala',
      from: p.seat,
      p: a.p,
      ...(need.person ? { seat: a.seat } : {}),
      ...(need.place ? { place: a.place } : {}),
    });
    if (p.state === 'ativo' && need.person && a.p === 0)
      for (const x of this.players.values()) x.brain?.hear(a.seat!);
  }
  hears(userId: string, talk: SpyTalk) {
    const me = this.players.get(userId);
    const from = [...this.players.values()].find((p) => p.seat === talk.from);
    return !!me && !!from && (from.state === 'ativo' || me.state !== 'ativo');
  }

  // ───────────── Tempo ─────────────

  tick(seconds: number, now: number) {
    this.n++;
    if (this.end) return;
    if (this.stage === 'papel' && now >= this.until) this.startRound(now);
    else if (this.stage === 'assembleia' && now >= this.until) this.count(now);
    else if (this.stage === 'resultado' && now >= this.until) {
      this.checkEnd(now, 'afastados');
      if (!this.end) this.startRound(now);
    }
    if (this.stage === 'ronda') {
      this.roundLeft -= seconds * 1000;
      if (this.roundLeft <= 0) return this.finish('infiltrado', 'tempo', now);
    }
    for (const p of this.players.values()) {
      if (p.brain) p.brain.think(this, p, seconds, now);
      else if (this.stage === 'ronda' && now - p.heardAt < SPY_HOLD_MS)
        Object.assign(p, spyStep(p, p.dx, p.dy, seconds));
      if (this.end) return;
    }
  }

  private startRound(now: number) {
    const first = this.stage === 'papel';
    this.stage = 'ronda';
    this.meeting = null;
    this.result = null;
    this.bellAt = now + SPY_RULES.bellAfterMs;
    for (const p of this.players.values()) {
      Object.assign(p, spySpawn(p.seat), { dx: 0, dy: 0 });
      p.arrestAt = now + (first ? SPY_RULES.firstArrestMs : this.arrestMs);
      p.brain?.reset(this, p, now);
    }
    this.dirty = true;
  }

  private progress(): [number, number] {
    let done = 0;
    let total = 0;
    for (const p of this.players.values())
      if (!p.spy) {
        total += p.tasks.length;
        done += p.tasks.filter((t) => t.done).length;
      }
    return [done, total];
  }

  private checkEnd(now: number, why?: SpyEndReason) {
    const alive = this.actives();
    const spies = alive.filter((p) => p.spy).length;
    const [done, total] = this.progress();
    if (!spies) this.finish('guarda', why ?? 'afastados', now);
    else if (spies >= alive.length - spies)
      this.finish('infiltrado', why === 'abandono' ? why : 'maioria', now);
    else if (done === total) this.finish('guarda', 'tarefas', now);
  }
  private finish(winner: SpySide, why: SpyEndReason, now: number) {
    this.end = { winner, why, at: now };
    this.stage = 'fim';
    this.until = now + SPY_RULES.endMs;
    this.dirty = true;
  }

  record(): SpyMatchRecord | null {
    if (!this.end) return null;
    return {
      id: this.id,
      startedAt: new Date(this.startedAt),
      endedAt: new Date(this.end.at),
      winner: this.end.winner,
      why: this.end.why,
      people: this.roster.length,
      test: this.test,
      players: this.test
        ? []
        : this.roster.map((r) => {
            const p = this.players.get(r.userId);
            return {
              userId: r.userId,
              role: r.spy ? 'infiltrado' : 'guarda',
              active: !!p?.active,
              stayed: !!p,
            };
          }),
    };
  }

  // ───────────── O que cada um sabe ─────────────

  view(userId: string, now: number): SpyView {
    const me = this.players.get(userId)!;
    const wait = (at: number) => Math.max(0, at - now);
    const everyone = [...this.players.values()];
    return {
      t: 'jogo',
      stage: this.stage,
      left: this.stage === 'ronda' ? Math.max(0, this.roundLeft) : wait(this.until),
      role: me.spy ? 'infiltrado' : 'guarda',
      mates: me.spy ? this.roster.filter((r) => r.spy && r.userId !== userId).map((r) => r.seat) : [],
      state: me.state,
      tasks: me.tasks.map(({ id, done }) => ({ id, done })),
      progress: this.progress(),
      arrestIn: me.spy && me.state === 'ativo' ? wait(me.arrestAt) : null,
      bellIn: me.bells > 0 && me.state === 'ativo' ? wait(this.bellAt) : null,
      out: everyone.filter((p) => p.announced).map((p) => p.seat),
      meeting: this.meeting && {
        ...this.meeting,
        voted: everyone.filter((p) => p.vote !== null && p.state === 'ativo').map((p) => p.seat),
        mine: me.vote,
      },
      result: this.result,
      end: this.end && {
        winner: this.end.winner,
        why: this.end.why,
        spies: this.roster.filter((r) => r.spy).map(({ seat, nickname }) => ({ seat, nickname })),
      },
      prize: this.prizes.get(userId) ?? null,
    };
  }

  /** Quem a pessoa enxerga agora. Observadores só são vistos por outros observadores. */
  frame(userId: string): SpyFrame | null {
    if (this.stage !== 'ronda' && this.stage !== 'papel') return null;
    const me = this.players.get(userId)!;
    const seen: SpyFrame['seen'] = [];
    for (const p of this.players.values()) {
      if (p !== me && spySees(me, p)) {
        if (p.state === 'ativo') seen.push([p.seat, round(p.x), round(p.y)]);
        else if (me.state !== 'ativo') seen.push([p.seat + SPY_OBSERVER, round(p.x), round(p.y)]);
      }
      if (p.body && spySees(me, p.body)) seen.push([p.seat + SPY_PRISONER, round(p.body.x), round(p.body.y)]);
    }
    return { t: 'q', n: this.n, me: [round(me.x), round(me.y)], seen };
  }
}
