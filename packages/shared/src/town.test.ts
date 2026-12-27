import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './settings.js';
import { validateSettingValue } from './setting-rules.js';
import {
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
} from './town.js';
import { placementProblem, RESERVED_SITES, reservedSite, worldKind } from './world.js';
import { starterWorld } from './world-template.js';

const of = (list: ReturnType<typeof townAttributes>, id: string) => list.find((a) => a.id === id)!;

describe('atributos do bairro', () => {
  it('todos começam em 50 e não mexem na produção', () => {
    const a = townAttributes({ population: 100_000, served: {} }, R);
    expect(a.map((x) => x.value)).toEqual([50, 50, 50, 50, 50, 50]);
    expect(townBonusPct(a, R)).toBe(0);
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
    for (const w of TOWN_WORKS) {
      const k = worldKind(w.kind)!;
      expect(k, w.kind).toBeTruthy();
      expect(k.w).toBeLessThanOrEqual(3);
      const site = reservedSite(w.site.x, w.site.y);
      expect(site, w.id).toBeTruthy();
      expect(w.site.x + k.w).toBeLessThanOrEqual(site!.x + site!.w);
      expect(w.site.y + k.h).toBeLessThanOrEqual(site!.y + site!.h);
      // A delegacia entra onde estava o posto do xerife.
      const old = 'replaces' in w ? TOWN_WORKS.find((o) => o.id === w.replaces)! : null;
      if (old)
        map.splice(
          map.findIndex((o) => o.kind === old.kind),
          1,
        );
      const at = { kind: w.kind, ...w.site };
      expect(placementProblem(at, map), w.id).toBeNull();
      map.push(at);
    }
    expect(RESERVED_SITES.length).toBeGreaterThan(7);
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
