import { describe, expect, it } from 'vitest';
import { BANNER, bannerText } from './planes.js';
import { SEED_TECHS } from './research.js';
import { TECH_PROPS, techSpots } from './tech-props.js';
import { starterWorld } from './world-template.js';
import { cellsOf, RESERVED_SITES } from './world.js';

describe('pesquisas no mapa', () => {
  it('toda pesquisa de partida tem a sua peça e o seu texto', () => {
    expect(TECH_PROPS.map((t) => t.id).sort()).toEqual(SEED_TECHS.map((t) => t.id).sort());
    for (const t of TECH_PROPS) expect(t.text.endsWith('.')).toBe(true);
    for (const t of TECH_PROPS.filter((x) => x.site))
      expect(RESERVED_SITES.map((s) => s.name)).toContain(t.site);
  });

  it('no bairro inicial, todas cabem no lugar preferido, sem pisar em nada nem em lugar de obra', () => {
    const world = starterWorld();
    const spots = techSpots(world);
    expect(spots.map((s) => [s.id, s.x, s.y])).toEqual(TECH_PROPS.map((t) => [t.id, ...t.at]));
    const hard = new Set(
      world
        .filter((o) => !['arvore', 'pinheiro', 'flores'].includes(o.kind))
        .flatMap((o) => cellsOf(o).map(String)),
    );
    const seen = new Set<string>();
    for (const s of spots)
      for (let x = s.x; x < s.x + s.w; x++)
        for (let y = s.y; y < s.y + s.h; y++) {
          expect(hard.has(`${x},${y}`)).toBe(false);
          expect(seen.has(`${x},${y}`)).toBe(false);
          seen.add(`${x},${y}`);
        }
  });

  it('com o lugar ocupado, a peça vai para o espaço livre mais perto; sem espaço, não aparece', () => {
    const [x, y] = TECH_PROPS[0]!.at;
    const moved = techSpots([...starterWorld(), { kind: 'lote', x, y, rot: 0 }])[0]!;
    expect(moved.id).toBe(TECH_PROPS[0]!.id);
    expect([moved.x, moved.y]).not.toEqual([x, y]);
    expect(Math.max(Math.abs(moved.x - x), Math.abs(moved.y - y))).toBeLessThanOrEqual(4);
    const full = Array.from({ length: 2500 }, (_, i) => ({
      kind: 'lote',
      x: i % 50,
      y: Math.floor(i / 50),
      rot: 0,
    }));
    expect(techSpots(full)).toEqual([]);
  });

  it('a faixa cabe numa linha curta', () => {
    expect(bannerText('  Obra   pronta:\nCreche ')).toBe('Obra pronta: Creche');
    expect(bannerText('a'.repeat(80))).toHaveLength(BANNER.maxText);
  });
});
