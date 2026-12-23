import { SPY_BELL, SPY_RULES, spyArrestMs, spySpawn, spyTask, type SpyAction } from '@nd/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { Match, type Player } from './match.js';

describe('partida dos espiões', () => {
  let now: number;
  let m: Match;
  const people = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ userId: `u${i + 1}`, nickname: `P${i + 1}`, seat: i + 1 }));
  const start = (n: number) => {
    now = 1_000_000;
    m = new Match(people(n), now);
    pass(SPY_RULES.roleMs);
  };
  const pass = (ms: number) => {
    now += ms;
    m.tick(0.1, now);
  };
  const all = () => [...m.players.values()];
  const spies = () => all().filter((p) => p.spy);
  const guards = () => all().filter((p) => !p.spy);
  const act = (p: Player, a: SpyAction) => m.act(p.userId, a, now);
  const put = (p: Player, at: { x: number; y: number }) => Object.assign(p, { x: at.x, y: at.y });
  const view = (p: Player) => m.view(p.userId, now);
  const doTask = (p: Player, id: string) => {
    put(p, spyTask(id)!);
    act(p, { t: 'tarefa', id });
    now += SPY_RULES.taskMinMs;
    act(p, { t: 'feita', id });
  };
  /** Prende um guarda longe dos outros, no acervo. */
  const jail = (spy: Player, g: Player) => {
    put(spy, { x: 3, y: 15.5 });
    put(g, { x: 3, y: 15 });
    act(spy, { t: 'prender', seat: g.seat });
  };
  beforeEach(() => start(8));

  it('sorteia 1 infiltrado até 7 pessoas e 2 a partir de 8', () => {
    expect(spies()).toHaveLength(2);
    start(7);
    expect(spies()).toHaveLength(1);
  });

  it('oito tipos de tarefa por partida, em lugares sorteados, e cada pessoa com tipos diferentes', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      start(5);
      expect(new Set(m.spots.map((t) => t.kind)).size).toBe(8);
      seen.add(m.spots.map((t) => t.id).join());
      for (const p of all()) {
        expect(new Set(p.tasks.map((t) => spyTask(t.id)!.kind)).size).toBe(SPY_RULES.tasksEach);
        expect(p.tasks.every((t) => m.spots.some((s) => s.id === t.id))).toBe(true);
      }
    }
    expect(seen.size).toBeGreaterThan(20);
  });

  it('nada do que vai ao guarda conta quem é infiltrado nem quem foi preso', () => {
    const [spy, mate] = spies() as [Player, Player];
    const [g, victim] = guards() as [Player, Player];
    expect(view(spy).mates).toEqual([mate.seat]);
    expect(view(g)).toMatchObject({ role: 'guarda', mates: [], arrestIn: null, end: null });
    const before = JSON.stringify(view(g));
    pass(SPY_RULES.firstArrestMs);
    jail(spy, victim);
    expect(victim.state).toBe('preso');
    expect({ ...view(g), left: 0, bellIn: 0 }).toEqual({ ...JSON.parse(before), left: 0, bellIn: 0 });
    // Longe dali, o guarda não recebe a custódia no retrato; perto, recebe.
    put(g, spySpawn(1));
    expect(m.frame(g.userId)!.seen.some(([id]) => id > 100)).toBe(false);
    put(g, { x: 4, y: 15 });
    expect(m.frame(g.userId)!.seen.map((s) => s[0])).toContain(victim.seat + 100);
    // Quem observa não aparece para quem está em ação.
    expect(m.frame(g.userId)!.seen.some(([id]) => id > 200)).toBe(false);
  });

  it('prisão: só infiltrado, perto, com a espera cumprida, e nunca outro infiltrado', () => {
    const [spy, mate] = spies() as [Player, Player];
    const [a, b] = guards() as [Player, Player];
    jail(spy, a);
    expect(a.state).toBe('ativo');
    pass(SPY_RULES.firstArrestMs);
    jail(a, b);
    expect(b.state).toBe('ativo');
    jail(spy, mate);
    expect(mate.state).toBe('ativo');
    put(spy, { x: 3, y: 15 });
    put(a, spySpawn(1));
    act(spy, { t: 'prender', seat: a.seat });
    expect(a.state).toBe('ativo');
    jail(spy, a);
    expect(a.state).toBe('preso');
    jail(spy, b);
    expect(b.state).toBe('ativo');
    pass(spyArrestMs(8));
    jail(spy, b);
    expect(b.state).toBe('preso');
  });

  it('tarefa: precisa estar no lugar e levar o tempo mínimo; a do infiltrado não conta', () => {
    const g = guards()[0]!;
    const id = g.tasks[0]!.id;
    put(g, spyTask(id)!);
    act(g, { t: 'feita', id });
    act(g, { t: 'tarefa', id });
    act(g, { t: 'feita', id });
    expect(view(g).progress[0]).toBe(0);
    now += SPY_RULES.taskMinMs;
    put(g, { x: 20, y: 7 });
    act(g, { t: 'feita', id });
    expect(view(g).progress[0]).toBe(0);
    put(g, spyTask(id)!);
    act(g, { t: 'feita', id });
    expect(view(g).progress).toEqual([1, 6 * SPY_RULES.tasksEach]);
    const spy = spies()[0]!;
    doTask(spy, spy.tasks[0]!.id);
    expect(view(spy).tasks[0]!.done).toBe(true);
    expect(view(g).progress[0]).toBe(1);
  });

  it('aviso abre a assembleia, revela quem está fora, e só quem está em ação vota', () => {
    const spy = spies()[0]!;
    const [victim, g, h] = guards() as [Player, Player, Player];
    pass(SPY_RULES.firstArrestMs);
    jail(spy, victim);
    act(h, { t: 'avisar' });
    expect(m.stage).toBe('ronda');
    put(g, { x: 4, y: 15 });
    act(g, { t: 'avisar' });
    expect(view(h)).toMatchObject({ stage: 'assembleia', out: [victim.seat] });
    expect(view(h).meeting).toMatchObject({ by: g.seat, found: victim.seat });

    act(victim, { t: 'voto', seat: spy.seat });
    act(g, { t: 'voto', seat: victim.seat });
    expect(view(h).meeting!.voted).toEqual([]);
    // Preso só é ouvido por quem também está fora.
    act(victim, { t: 'fala', p: 0, seat: spy.seat });
    const [talk] = m.talks;
    expect(m.hears(g.userId, talk!)).toBe(false);
    expect(m.hears(victim.userId, talk!)).toBe(true);

    for (const p of m.actives()) act(p, { t: 'voto', seat: p === spy ? 0 : spy.seat });
    expect(view(h)).toMatchObject({ stage: 'resultado', result: { seat: spy.seat, wasSpy: true } });
    pass(SPY_RULES.resultMs);
    expect(m.stage).toBe('ronda');
    expect(view(h).end).toBeNull();
  });

  it('sino: espera, uma vez por pessoa; empate e silêncio não afastam ninguém', () => {
    const [a, b] = guards() as [Player, Player];
    put(a, SPY_BELL);
    act(a, { t: 'sino' });
    expect(m.stage).toBe('ronda');
    pass(SPY_RULES.bellAfterMs);
    act(a, { t: 'sino' });
    expect(m.stage).toBe('assembleia');
    act(a, { t: 'voto', seat: b.seat });
    act(a, { t: 'voto', seat: 0 });
    act(b, { t: 'voto', seat: a.seat });
    pass(SPY_RULES.meetingMs);
    // Quem não votou conta como branco.
    expect(view(a).result).toMatchObject({ seat: null });
    pass(SPY_RULES.resultMs + SPY_RULES.bellAfterMs);
    pass(SPY_RULES.bellAfterMs);
    put(a, SPY_BELL);
    act(a, { t: 'sino' });
    expect(m.stage).toBe('ronda');
  });

  it('fins: tarefas, afastados, maioria, tempo e abandono', () => {
    for (const g of guards()) for (const t of g.tasks) doTask(g, t.id);
    expect(m.record()).toMatchObject({ winner: 'guarda', why: 'tarefas', test: false });
    expect(view(spies()[0]!).end!.spies).toHaveLength(2);

    start(5);
    const [spy] = spies();
    for (const g of guards().slice(0, 3)) {
      pass(60_000);
      jail(spy!, g);
    }
    expect(m.record()).toMatchObject({ winner: 'infiltrado', why: 'maioria' });
    expect(m.record()!.players.filter((p) => p.active)).toEqual([
      { userId: spy!.userId, role: 'infiltrado', active: true, stayed: true },
    ]);

    start(5);
    m.tick(SPY_RULES.roundMs / 1000 + 1, now);
    expect(m.record()).toMatchObject({ winner: 'infiltrado', why: 'tempo' });

    start(5);
    const gone = spies()[0]!;
    m.remove(gone.userId, now);
    expect(m.record()).toMatchObject({ winner: 'guarda', why: 'abandono' });
    expect(m.record()!.players.find((p) => p.userId === gone.userId)!.stayed).toBe(false);
  });
});
