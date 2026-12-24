import { describe, expect, it } from 'vitest';
import {
  attackOf,
  manpowerInUse,
  syncHomeReserve,
  declareWar,
  defenseOf,
  incomePerCycle,
  initialWarState,
  makeTruce,
  orderFortify,
  orderMarch,
  orderRetreat,
  orderTrain,
  relation,
  warCycle,
  type WarState,
} from './engine.js';
import {
  HOME_NATION,
  NATIONS,
  neighborsOf,
  PROVINCES,
  provinceById,
  provincesWithin,
  WAR_GRID,
  WAR_HEXES,
} from './map.js';
import { DEFAULT_DIVISION_SPECS, DEFAULT_WAR_RULES, type WarConfig } from './rules.js';

const cfg: WarConfig = { rules: DEFAULT_WAR_RULES, specs: DEFAULT_DIVISION_SPECS, botAggression: 0 };
const C = cfg.rules.cycleMinutes * 60_000;
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
/** Roda ciclos a partir de `from` e devolve tudo o que aconteceu. */
function run(s: WarState, from: number, n: number, rng = seeded(1), c = cfg) {
  const events = [];
  const finished = [];
  for (let i = 1; i <= n; i++) {
    const r = warCycle(s, c, from + i * C, rng);
    events.push(...r.events);
    finished.push(...r.finished);
    check(s);
  }
  return { events, finished, now: from + n * C };
}
/** O que nunca pode quebrar, em qualquer estado. Lista os problemas de uma vez (é chamado milhares de vezes). */
function check(s: WarState) {
  const bad: string[] = [];
  const must = (ok: boolean, what: string) => ok || bad.push(what);
  for (const n of NATIONS) {
    must(s.nations[n.id]!.material >= 0 && s.nations[n.id]!.reserve >= 0, `recurso negativo: ${n.id}`);
    must(s.provinces[n.capital]!.owner === n.id, `capital perdida: ${n.id}`);
  }
  const battles = new Set(s.battles.map((b) => b.id));
  for (const d of s.divisions) {
    must(d.integrity > 5 && d.org >= 0, `divisão fora da faixa: ${d.id}`);
    must((d.status === 'combate') === !!d.battle && (!d.battle || battles.has(d.battle)), `combate: ${d.id}`);
    must((d.status === 'marchando') === !!d.to, `marcha: ${d.id}`);
    must(d.status !== 'pronta' || s.provinces[d.at]!.owner === d.nation, `em terra alheia: ${d.id}`);
  }
  must(new Set(s.divisions.map((d) => d.id)).size === s.divisions.length, 'divisão repetida');
  must(new Set(s.battles.map((b) => b.province)).size === s.battles.length, 'duas batalhas na província');
  if (bad.length) throw new Error(bad.join('; '));
}

describe('mapa de guerra', () => {
  it('é coerente: linhas iguais, províncias inteiras e fronteiras nos dois sentidos', () => {
    expect(new Set(WAR_GRID.map((l) => l.length)).size).toBe(1);
    expect(new Set(WAR_HEXES.map((h) => h.province))).toEqual(new Set(PROVINCES.map((p) => p.id)));
    for (const p of PROVINCES) {
      expect(neighborsOf(p.id).length, p.name).toBeGreaterThan(0);
      for (const n of neighborsOf(p.id)) expect(neighborsOf(n)).toContain(p.id);
    }
    for (const n of NATIONS) expect(provinceById(n.capital).nation).toBe(n.id);
    expect(provincesWithin('A', 1).size).toBe(neighborsOf('A').length + 1);
    expect(provincesWithin('A', 99).size).toBe(PROVINCES.length);
  });
});

describe('motor da guerra', () => {
  it('em paz: ninguém invade, a produção sustenta o exército e o território não muda', () => {
    const s = initialWarState(cfg, 0);
    const before = structuredClone(s.provinces);
    const dg = s.divisions.find((d) => d.nation === HOME_NATION && d.at !== 'A')!;
    expect(
      orderMarch(
        s,
        cfg,
        dg.id,
        neighborsOf(dg.at).find((n) => s.provinces[n]!.owner !== HOME_NATION)!,
        0,
      ),
    ).toBe('NOT_AT_WAR');
    const { finished } = run(s, 0, 48 * 20);
    expect(finished).toHaveLength(0);
    for (const p of PROVINCES) expect(s.provinces[p.id]!.owner).toBe(before[p.id]!.owner);
    for (const n of NATIONS) {
      const i = incomePerCycle(s, cfg, n.id);
      expect(i.upkeep, n.id).toBeLessThanOrEqual(i.income);
    }
  });

  it('guerra: aviso prévio, marcha com duração, batalha em ciclos e troca de território', () => {
    const s = initialWarState(cfg, 0);
    // Cenário limpo: só o ataque da DG em C contra N, sem divisões adversárias.
    s.divisions = s.divisions.filter((d) => d.nation === HOME_NATION).slice(0, 3);
    for (const d of s.divisions) Object.assign(d, { at: 'C', commander: 'x', orderedAt: 1e15 });
    const ev: never[] = [];
    expect(declareWar(s, cfg, HOME_NATION, 'valoria', 0, ev)).toBeNull();
    expect(declareWar(s, cfg, HOME_NATION, 'valoria', 0, ev)).toBe('RELATION');
    expect(orderMarch(s, cfg, s.divisions[0]!.id, 'N', 0)).toBe('NOT_AT_WAR');
    let now = run(s, 0, 48).now;
    expect(relation(s, HOME_NATION, 'valoria').status).toBe('guerra');
    s.divisions = s.divisions.filter((d) => d.nation === HOME_NATION);
    for (const d of s.divisions.slice(0, 3)) expect(orderMarch(s, cfg, d.id, 'N', now)).toBeNull();
    expect(orderMarch(s, cfg, s.divisions[0]!.id, 'N', now)).toBe('DIVISION_BUSY');
    const r = run(s, now, 40);
    now = r.now;
    expect(s.provinces.N!.owner).toBe(HOME_NATION);
    const b = r.finished.find((x) => x.province === 'N')!;
    expect(b.winner).toBe('ataque');
    expect(b.rounds.length).toBeGreaterThan(3);
    expect(s.divisions.some((d) => d.at === 'N' && d.xp > 0)).toBe(true);
    // Trégua: o território fica, e atacar volta a ser proibido.
    expect(makeTruce(s, cfg, HOME_NATION, 'valoria', now, [], [])).toBeNull();
    expect(relation(s, HOME_NATION, 'valoria').status).toBe('tregua');
    run(s, now, 48 * 4);
    expect(relation(s, HOME_NATION, 'valoria').status).toBe('paz');
  });

  it('número maior não vence sozinho: só a largura da frente luta', () => {
    const s = initialWarState(cfg, 0);
    const d = s.divisions[0]!;
    const many = (n: number) => Array.from({ length: n }, (_, i) => ({ ...d, id: `x${i}` }));
    expect(attackOf(s, cfg, many(12)).total).toBeCloseTo(attackOf(s, cfg, many(4)).total);
    const plain = defenseOf(s, cfg, 'C').total;
    s.provinces.C!.fort = 2;
    expect(defenseOf(s, cfg, 'C').total).toBeCloseTo(plain * 1.4);
  });

  it('formação: vagas, material e reserva limitam; capitais não são atacadas; recuar volta à origem', () => {
    const s = initialWarState(cfg, 0);
    s.nations.dg!.material = 1000;
    expect(orderTrain(s, cfg, 'dg', 'infantaria', ['logistica', 'logistica'], 0)).toBe('BAD_SUPPORT');
    expect(orderTrain(s, cfg, 'dg', 'infantaria', ['engenharia'], 0)).toBeNull();
    expect(s.nations.dg!.material).toBe(1000 - 138);
    expect(orderTrain(s, cfg, 'dg', 'blindada', [], 0)).toBeNull();
    expect(orderTrain(s, cfg, 'dg', 'infantaria', [], 0)).toBe('NO_SLOT');
    expect(orderTrain(s, cfg, 'valoria', 'blindada', [], 0)).toBe('NO_MATERIAL');
    expect(orderFortify(s, cfg, 'dg', 'C', 0)).toBeNull();
    expect(orderFortify(s, cfg, 'dg', 'C', 0)).toBe('FORT_BUSY');
    expect(orderFortify(s, cfg, 'dg', 'N', 0)).toBe('NOT_OWNER');
    s.relations['dg|setentrional'] = { status: 'guerra', until: null, aggressor: 'dg', exhaustion: 0 };
    const d = s.divisions.find((x) => x.nation === 'dg')!;
    d.at = 'F';
    expect(orderMarch(s, cfg, d.id, 'I', 0)).toBe('CAPITAL_PROTECTED');
    expect(orderMarch(s, cfg, d.id, 'J', 0)).toBeNull();
    expect(orderRetreat(s, d.id, 1)).toBeNull();
    expect(d).toMatchObject({ at: 'F', status: 'pronta', to: null });
    run(s, 0, 16);
    expect(s.provinces.C!.fort).toBe(1);
  });

  it('60 dias com bots agressivos: há guerras, elas acabam, ninguém some e a DG se defende sozinha', () => {
    for (const seed of [3, 7, 21]) {
      const c = { ...cfg, botAggression: 3 };
      const s = initialWarState(c, 0);
      const { events } = run(s, 0, 48 * 60, seeded(seed), c);
      expect(events.some((e) => e.text.includes('declarou guerra'))).toBe(true);
      expect(events.some((e) => e.kind === 'tregua')).toBe(true);
      expect(s.divisions.length).toBeLessThan(150);
      const home = PROVINCES.filter((p) => s.provinces[p.id]!.owner === HOME_NATION).length;
      expect(home).toBeGreaterThanOrEqual(3);
    }
  }, 30_000);
});

describe('efetivo da DG vindo da população (doc 40, etapa 5)', () => {
  it('a reserva é a capacidade menos o que as divisões ocupam, e recompor não a gasta', () => {
    const c: WarConfig = { ...cfg, homeCapacity: 600 };
    const s = initialWarState(c, 0);
    syncHomeReserve(s, c);
    const used = manpowerInUse(s, c, HOME_NATION);
    expect(used).toBeGreaterThan(0);
    expect(s.nations[HOME_NATION]!.reserve).toBe(600 - used);
    for (const d of s.divisions.filter((x) => x.nation === HOME_NATION)) d.integrity = 60;
    run(s, 0, 20, seeded(3), c);
    expect(s.nations[HOME_NATION]!.reserve).toBe(600 - manpowerInUse(s, c, HOME_NATION));
  });

  it('sem gente livre não se forma divisão nova', () => {
    const c: WarConfig = { ...cfg, homeCapacity: 0 };
    const s = initialWarState(c, 0);
    syncHomeReserve(s, c);
    s.nations[HOME_NATION]!.material = 10_000;
    expect(s.nations[HOME_NATION]!.reserve).toBe(0);
    expect(orderTrain(s, c, HOME_NATION, 'infantaria', [], 0)).toBe('NO_RESERVE');
  });
});
