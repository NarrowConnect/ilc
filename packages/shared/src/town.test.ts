import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './settings.js';
import { validateSettingValue } from './setting-rules.js';
import {
  countsForPhase,
  DEFAULT_TOWN_RULES as R,
  DEFAULT_TOWN_WORKS,
  quizPoints,
  TOWN_WORKS,
  townAttributes,
  townBonusPct,
  townNeeds,
  townPhase,
  townProgress,
  townSiteStage,
  townIndex,
  townSources,
  townWork,
  workBefore,
  workLevel,
  type TownWorkDef,
} from './town.js';
import { SEED_TECHS } from './research.js';
import { baseKind, cellsOf, placementProblem, RESERVED_SITES, reservedSite, worldKind } from './world.js';
import { starterWorld } from './world-template.js';

const of = (list: ReturnType<typeof townAttributes>, id: string) => list.find((a) => a.id === id)!;

describe('atributos do bairro', () => {
  it('todos começam em 50 e não mexem na produção', () => {
    const a = townAttributes({ population: 100_000, served: {} }, R);
    expect(a.map((x) => x.value)).toEqual([50, 50, 50, 50, 50, 50]);
    expect(townBonusPct(a, R)).toBe(0);
  });

  it('as partes de cada índice somam o número da tela, sem contar o que passa de 100', () => {
    const works = [
      { work: 'caixa', people: 30_000 },
      { work: 'tratamento', people: 50_000 },
      { work: 'posto', people: 30_000 },
      { work: 'hospital', people: 50_000 },
      { work: 'coreto', people: 30_000 },
      { work: 'porto', people: 0 },
    ];
    for (const population of [83_457, 100_000, 137_111, 400_000]) {
      const points = { saude: 10, educacao: 3 };
      const a = townAttributes(
        { population, served: { agua: 80_000, saude: 80_000, lazer: 30_000 }, points },
        R,
      );
      const src = townSources({ population, works, points }, R);
      for (const x of a)
        expect(
          src[x.id].reduce((n, s) => n + s.points, 0),
          x.id,
        ).toBe(x.value);
    }
    const src = townSources({ population: 100_000, works }, R);
    // 50 de antes, 30 do posto e só 20 dos 50 do hospital: o índice para em 100.
    expect(src.saude.map((s) => [s.id, s.points])).toEqual([
      ['base', 50],
      ['posto', 30],
      ['hospital', 20],
      ['extra', 0],
    ]);
  });

  it('o número geral é a média dos seis', () => {
    expect(townIndex([{ value: 80 }, { value: 50 }, { value: 51 }])).toBe(60);
  });

  it('água e esgoto é a média das duas contas, e só o par chega à faixa alta', () => {
    const one = townAttributes({ population: 100_000, served: { agua: 30_000 } }, R);
    expect(of(one, 'agua_esgoto')).toMatchObject({ value: 65, band: 'normal' });
    const both = townAttributes({ population: 100_000, served: { agua: 30_000, esgoto: 30_000 } }, R);
    expect(of(both, 'agua_esgoto')).toMatchObject({ value: 80, band: 'alta', pct: 2 });
    // Felicidade: metade dos outros cinco (56), metade do lazer (50).
    expect(of(both, 'felicidade').value).toBe(53);
  });

  it('sem obra, a população cresce e a produção cai até o limite', () => {
    const near = townAttributes({ population: 121_000, served: {} }, R);
    expect(near.every((x) => x.value === 41 && x.nearLow && x.pct === 0)).toBe(true);
    const low = townAttributes({ population: 130_000, served: {} }, R);
    expect(low.every((x) => x.band === 'baixa')).toBe(true);
    expect(townBonusPct(low, R)).toBe(-18);
  });

  it('as sete obras somam no máximo 12% e nada passa de 100', () => {
    const served = Object.fromEntries(TOWN_WORKS.map((w) => [w.service, 30_000]));
    const all = townAttributes({ population: 100_000, served, points: { saude: 50 } }, R);
    expect(of(all, 'saude').value).toBe(100);
    expect(townBonusPct(all, R)).toBe(12);
  });

  it('dez quizzes valem um ponto, até dez por dia', () => {
    expect([9, 10, 99, 100, 5000].map((n) => quizPoints(n, R))).toEqual([0, 1, 9, 10, 10]);
  });
});

describe('fase do bairro', () => {
  it('sobe com 7, 16 e 20 obras', () => {
    expect(townPhase(0, R)).toEqual({ level: 1, name: 'Vila', next: { name: 'Bairro', works: 7 } });
    expect(townPhase(7, R)).toMatchObject({ level: 2, name: 'Bairro', next: { works: 16 } });
    expect(townPhase(20, R)).toEqual({ level: 4, name: 'Metrópole', next: null });
  });
});

describe('pedido da obra', () => {
  it('acompanha os jogadores ativos, com piso e teto', () => {
    const spec = DEFAULT_TOWN_WORKS.caixa;
    expect(townNeeds(spec, 20, R)).toEqual({ tabua: 600, aco: 300, work: 30 });
    expect(townNeeds(spec, 90, R)).toEqual({ tabua: 2700, aco: 1350, work: 135 });
    expect(townNeeds(spec, 0, R)).toEqual({ tabua: 150, aco: 80, work: 8 });
    expect(townNeeds(spec, 100_000, R).tabua).toBe(6000);
  });

  it('o andamento pesa igual tábua, aço e trabalho', () => {
    const needs = { tabua: 600, aco: 300, work: 30 };
    expect(townProgress({ tabua: 0, aco: 0, work: 0 }, needs)).toBe(0);
    expect(townProgress({ tabua: 600, aco: 0, work: 0 }, needs)).toBeCloseTo(1 / 3);
    expect(townProgress(needs, needs)).toBe(1);
    expect([0, 0.33, 0.5, 0.79, 0.8, 1].map(townSiteStage)).toEqual([1, 1, 2, 2, 3, 3]);
  });
});

describe('catálogo das obras', () => {
  it('cada prédio existe no Mundo, cabe no lugar guardado e não encosta em nada', () => {
    // A vegetação do lugar sai quando a obra abre; aqui só conta o que fica.
    const map = starterWorld().filter((o) => worldKind(o.kind)?.category !== 'natureza');
    for (const w of TOWN_WORKS as readonly TownWorkDef[]) {
      const k = worldKind(w.kind)!;
      expect(k, w.kind).toBeTruthy();
      const site = reservedSite(w.site.x, w.site.y);
      expect(site, w.id).toBeTruthy();
      expect(w.site.x + k.w).toBeLessThanOrEqual(site!.x + site!.w);
      expect(w.site.y + k.h).toBeLessThanOrEqual(site!.y + site!.h);
      // A delegacia entra onde estava o posto do xerife; os níveis II e III, no lugar do anterior.
      const old = workBefore(w) ? townWork(workBefore(w)!)! : null;
      if (old)
        map.splice(
          map.findIndex((o) => o.kind === old.kind),
          1,
        );
      const at = { kind: w.kind, ...w.site };
      // O aeroporto cobre o fim das ruas que passa pela pista.
      if (w.paves) {
        const under = new Set(cellsOf(at).map(String));
        const roads = map.filter((o) => o.kind === 'rua' && under.has(String([o.x, o.y])));
        expect(roads.length).toBeGreaterThan(0);
        for (const r of roads) map.splice(map.indexOf(r), 1);
      }
      expect(placementProblem(at, map), w.id).toBeNull();
      map.push(at);
    }
    expect(RESERVED_SITES.length).toBeGreaterThan(7);
  });

  it('vinte obras fazem a Metrópole, e os níveis II e III vêm em ordem, cada um com a sua pesquisa', () => {
    const works = TOWN_WORKS as readonly TownWorkDef[];
    expect(works.filter((w) => countsForPhase(w.id)).length).toBeGreaterThanOrEqual(R.phases[2]);
    const ups = works.filter((w) => w.upgrades);
    expect(ups).toHaveLength(4);
    for (const w of ups) {
      expect(workLevel(w.upgrades!, new Set([w.upgrades!]))).toBe(1);
      expect(DEFAULT_TOWN_WORKS[w.id as 'porto_2']).toEqual(DEFAULT_TOWN_WORKS[w.upgrades as 'porto']);
      expect(baseKind(w.kind)).toBe(townWork(w.upgrades!)!.kind);
    }
    expect(workBefore(townWork('porto_3')!)).toBe('porto_2');
    expect(workLevel('porto', new Set(['porto', 'porto_2', 'aeroporto_2']))).toBe(2);
    expect(workLevel('aeroporto', new Set())).toBe(0);
    for (const w of works.filter((x) => x.tech))
      expect(
        SEED_TECHS.some((t) => t.id === w.tech),
        w.id,
      ).toBe(true);
  });

  it('os parâmetros do catálogo passam na própria validação', () => {
    const defs = DEFAULT_SETTINGS.filter((d) => d.key.startsWith('town.'));
    expect(defs.map((d) => d.key).sort()).toEqual([
      'town.attributes',
      'town.incidents',
      'town.incidents_open',
      'town.open',
      'town.plane_minutes',
      'town.vote_days',
      'town.works',
    ]);
    for (const d of defs) expect(validateSettingValue(d.key, d.value, d.value), d.key).toBeNull();
    expect(validateSettingValue('town.works', { nada: DEFAULT_TOWN_WORKS.caixa }, {})).toContain('Obra');
    expect(validateSettingValue('town.attributes', { ...R, low: 80 }, R)).toContain('faixa');
    expect(validateSettingValue('town.open', 2, 0)).toContain('1 para ligar');
  });
});
