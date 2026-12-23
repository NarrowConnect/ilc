import {
  SPY_BELL,
  SPY_HOLD_MS,
  SPY_OBSERVER,
  SPY_PANELS,
  SPY_PRISONER,
  SPY_ROOM_RULES,
  SPY_RULES,
  SPY_SIGHT,
  SPY_SIGHT_DARK,
  SPY_TASK_KINDS,
  SPY_TASKS,
  phraseNeeds,
  spyArrestMs,
  spyClosedCells,
  spyDoorsOf,
  spyInDoor,
  spyInfiltrators,
  spyRoomAt,
  spySees,
  spySpawn,
  spyStep,
  spyTask,
  type SpyAction,
  type SpyClosed,
  type SpyClue,
  type SpyEndReason,
  type SpyFrame,
  type SpyMatchRecord,
  type SpyPoint,
  type SpyPrize,
  type SpyRoomRules,
  type SpySabotage,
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
  clues: SpyClue[];
  /** Painel que está consertando. */
  repair: { id: string; since: number } | null;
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
  /** Sabotagem em curso. `panels` são os consertos que faltam. */
  sabotage: { kind: SpySabotage; until: number; panels: string[]; doors: number[] } | null = null;
  sabotageAt = Infinity;
  closed: SpyClosed = new Set();
  /** Última sala em que cada infiltrado esteve e a última prisão: de onde saem as pistas. */
  private trail = new Map<string, { place: string; at: number }>();
  private jail: { place: string; at: number } | null = null;

  constructor(
    people: MatchPerson[],
    private startedAt: number,
    /** Sorteio de 0 a 1, trocado nos testes. */
    readonly rnd: () => number = Math.random,
    readonly rules: SpyRoomRules = SPY_ROOM_RULES,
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
        clues: [],
        repair: null,
      });
    this.roster = people.map((p) => ({
      userId: p.userId,
      nickname: p.nickname,
      seat: p.seat,
      spy: spies.has(p.userId),
    }));
    this.test = people.some((p) => p.bot || p.test);
    this.arrestMs = spyArrestMs(people.length, rules);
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
      .slice(0, this.rules.tasks)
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
    if (a.t === 'fala' || a.t === 'texto') this.talk(p, a, now);
    else if (this.stage === 'assembleia') {
      if (a.t === 'voto') this.cast(p, a.seat, now);
    } else if (this.stage === 'ronda') {
      if (a.t === 'tarefa' || a.t === 'feita') {
        if (SPY_PANELS.some((x) => x.id === a.id)) this.repair(p, a.t, a.id, now);
        else this.work(p, a.t, a.id, now);
      } else if (p.state !== 'ativo') return;
      else if (a.t === 'sabotar') this.sabotar(p, a.kind, a.room, now);
      else if (a.t === 'prender') this.arrest(p, a.seat, now);
      else if (a.t === 'avisar') {
        const found = this.bodyNear(p);
        if (found) this.callMeeting(p, found.seat, now);
      } else if (a.t === 'sino') {
        // Com o alarme tocando, ninguém ouve o sino.
        if (this.sabotage?.kind === 'alarme') return;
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
    if (!p.spy && p.state === 'ativo' && this.rules.clues && p.tasks.filter((x) => x.done).length % 2 === 0) {
      const clue = this.newClue(p);
      if (clue) p.clues.push(clue);
    }
    this.checkEnd(now);
  }

  /** Uma pista verdadeira de um tipo que a pessoa ainda não tem, se houver. */
  private newClue(p: Player): SpyClue | null {
    const options: SpyClue[] = [];
    const spies = this.shuffle(this.actives().filter((x) => x.spy));
    const seen = spies.map((x) => this.trail.get(x.userId)).find((x) => x);
    if (seen) options.push({ k: 'sala', ...seen });
    if (this.jail) options.push({ k: 'prisao', ...this.jail });
    const guards = this.shuffle(this.actives().filter((x) => !x.spy && x !== p));
    const size = this.roster.length >= 8 ? 4 : 3;
    // Grupo só enquanto ele não entrega ninguém: precisa sobrar gente fora dele.
    if (spies[0] && guards.length > size - 1)
      options.push({
        k: 'grupo',
        seats: [spies[0], ...guards.slice(0, size - 1)].map((x) => x.seat).sort((a, b) => a - b),
      });
    const fresh = options.filter((o) => !p.clues.some((c) => c.k === o.k));
    return this.shuffle(fresh.length ? fresh : options.filter((o) => o.k !== 'grupo'))[0] ?? null;
  }

  // ───────────── Sabotagem ─────────────

  private sabotar(p: Player, kind: SpySabotage, room: string | undefined, now: number) {
    if (!p.spy || !this.rules.sabotage || this.sabotage || now < this.sabotageAt) return;
    let doors: number[] = [];
    if (kind === 'portas') {
      // Porta com alguém no vão não fecha, para ninguém ficar preso na parede.
      doors = spyDoorsOf(room ?? '').filter((d) => ![...this.players.values()].some((x) => spyInDoor(d, x)));
      if (!doors.length) return;
      this.closed = spyClosedCells(doors);
    }
    const last = { luzes: SPY_RULES.lightsMs, portas: SPY_RULES.doorsMs, alarme: SPY_RULES.alarmMs }[kind];
    this.sabotage = {
      kind,
      until: now + last,
      panels: SPY_PANELS.filter((x) => x.of === kind).map((x) => x.id),
      doors,
    };
    p.active = true;
    this.dirty = true;
  }
  private endSabotage(now: number) {
    if (!this.sabotage) return;
    this.sabotage = null;
    this.closed = new Set();
    this.sabotageAt = now + SPY_RULES.sabotageWaitMs;
    for (const x of this.players.values()) x.repair = null;
    this.dirty = true;
  }
  /** Conserto num painel: mesma conta de lugar e tempo das tarefas, só para quem está em ação. */
  private repair(p: Player, what: 'tarefa' | 'feita', id: string, now: number) {
    const s = this.sabotage;
    if (p.state !== 'ativo' || !s?.panels.includes(id) || !near(p, spyTask(id)!, SPY_RULES.useRange)) return;
    if (what === 'tarefa') {
      p.repair = { id, since: now };
      return;
    }
    if (p.repair?.id !== id || now - p.repair.since < SPY_RULES.taskMinMs) return;
    p.active = true;
    s.panels = s.panels.filter((x) => x !== id);
    this.dirty = true;
    if (!s.panels.length) this.endSabotage(now);
  }

  /** Enxerga? Conta portas fechadas e, para os guardas em ação, as luzes apagadas. */
  sees(me: Player, at: SpyPoint) {
    const dark = this.sabotage?.kind === 'luzes' && !me.spy && me.state === 'ativo';
    return spySees(me, at, dark ? SPY_SIGHT_DARK : SPY_SIGHT, this.closed);
  }

  private arrest(p: Player, seat: number, now: number) {
    const to = this.actives().find((x) => x.seat === seat);
    if (!p.spy || now < p.arrestAt || !to || to.spy) return;
    if (!near(p, to, SPY_RULES.arrestRange) || !this.sees(p, to)) return;
    to.state = 'preso';
    to.body = { x: to.x, y: to.y };
    this.jail = { place: spyRoomAt(to.x, to.y)?.id ?? 'corredor', at: this.roundLeft };
    p.arrestAt = now + this.arrestMs;
    p.active = true;
    this.dirty = true;
    this.checkEnd(now);
  }

  bodyNear(p: Player) {
    return [...this.players.values()].find(
      (x) => x.body && near(p, x.body, SPY_RULES.reportRange) && this.sees(p, x.body),
    );
  }

  private callMeeting(p: Player, found: number | null, now: number) {
    p.active = true;
    this.stage = 'assembleia';
    this.until = now + this.rules.meeting * 1000;
    // A assembleia interrompe a sabotagem, inclusive o alarme.
    this.endSabotage(now);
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
  private talk(p: Player, a: Extract<SpyAction, { t: 'fala' | 'texto' }>, now: number) {
    if (!this.canTalk(p.userId, now)) return;
    const need = a.t === 'fala' ? phraseNeeds(a.p) : null;
    if (a.t === 'texto' && !this.rules.text) return;
    if (a.t === 'fala' && need!.person && !this.roster.some((r) => r.seat === a.seat)) return;
    if (a.t === 'fala' && need!.place && !a.place) return;
    p.talkAt = now + SPY_RULES.talkEveryMs;
    this.talks.push({
      t: 'fala',
      from: p.seat,
      ...(a.t === 'texto'
        ? { text: a.text }
        : {
            p: a.p,
            ...(need!.person ? { seat: a.seat } : {}),
            ...(need!.place ? { place: a.place } : {}),
          }),
    });
    if (p.state === 'ativo' && a.t === 'fala' && a.p === 0)
      for (const x of this.players.values()) x.brain?.hear(a.seat!);
  }
  canTalk(userId: string, now: number) {
    const p = this.players.get(userId);
    return !!p && !this.end && now >= p.talkAt && (p.state !== 'ativo' || this.stage === 'assembleia');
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
      if (this.sabotage && now >= this.sabotage.until) {
        if (this.sabotage.kind === 'alarme') return this.finish('infiltrado', 'alarme', now);
        this.endSabotage(now);
      }
    }
    for (const p of this.players.values()) {
      if (p.brain) p.brain.think(this, p, seconds, now);
      else if (this.stage === 'ronda' && now - p.heardAt < SPY_HOLD_MS)
        Object.assign(p, spyStep(p, p.dx, p.dy, seconds, this.closed));
      if (this.end) return;
      if (p.spy && p.state === 'ativo' && this.stage === 'ronda') {
        const place = spyRoomAt(p.x, p.y)?.id;
        if (place) this.trail.set(p.userId, { place, at: this.roundLeft });
      }
    }
  }

  private startRound(now: number) {
    const first = this.stage === 'papel';
    this.stage = 'ronda';
    this.meeting = null;
    this.result = null;
    this.bellAt = now + SPY_RULES.bellAfterMs;
    this.sabotageAt = now + SPY_RULES.sabotageFirstMs;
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
      sabotageIn:
        me.spy && me.state === 'ativo' && this.rules.sabotage && this.stage === 'ronda' && !this.sabotage
          ? wait(this.sabotageAt)
          : null,
      sabotage: this.sabotage && {
        kind: this.sabotage.kind,
        left: wait(this.sabotage.until),
        panels: this.sabotage.panels,
        doors: this.sabotage.doors,
      },
      clues: me.clues,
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
      if (p !== me && this.sees(me, p)) {
        if (p.state === 'ativo') seen.push([p.seat, round(p.x), round(p.y)]);
        else if (me.state !== 'ativo') seen.push([p.seat + SPY_OBSERVER, round(p.x), round(p.y)]);
      }
      if (p.body && this.sees(me, p.body))
        seen.push([p.seat + SPY_PRISONER, round(p.body.x), round(p.body.y)]);
    }
    return { t: 'q', n: this.n, me: [round(me.x), round(me.y)], seen };
  }
}
