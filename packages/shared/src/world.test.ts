import { ALL_ARCADE } from './arcade/index.js';
import { describe, expect, it } from 'vitest';
import { starterWorld } from './world-template.js';
import { cellsOf, footprint, placementProblem, WORLD_KINDS, WORLD_SIZE } from './world.js';

describe('mundo: regras de posicionamento', () => {
  it('rotação ímpar troca largura e profundidade', () => {
    expect(footprint({ kind: 'escola', x: 0, y: 0, rot: 0 })).toEqual({ w: 3, h: 2 });
    expect(footprint({ kind: 'escola', x: 0, y: 0, rot: 1 })).toEqual({ w: 2, h: 3 });
    expect(cellsOf({ kind: 'ministerio', x: 5, y: 5, rot: 0 })).toHaveLength(4);
  });

  it('recusa fora do mapa, sobreposição, duplicata de prédio único e tipo desconhecido', () => {
    const palacio = { kind: 'palacio', x: 0, y: 0, rot: 0 };
    expect(placementProblem({ kind: 'escola', x: WORLD_SIZE - 2, y: 0, rot: 0 }, [])).toBe('OUT_OF_BOUNDS');
    expect(placementProblem({ kind: 'escola', x: WORLD_SIZE - 2, y: 0, rot: 1 }, [])).toBeNull();
    expect(placementProblem({ kind: 'casa', x: -1, y: 0, rot: 0 }, [])).toBe('OUT_OF_BOUNDS');
    expect(placementProblem({ kind: 'casa', x: 2, y: 2, rot: 0 }, [palacio])).toBe('OVERLAP');
    expect(placementProblem({ kind: 'casa', x: 3, y: 0, rot: 0 }, [palacio])).toBeNull();
    expect(placementProblem({ kind: 'palacio', x: 10, y: 10, rot: 0 }, [palacio])).toBe('UNIQUE_TAKEN');
    expect(placementProblem({ kind: 'disco_voador', x: 0, y: 0, rot: 0 }, [])).toBe('UNKNOWN_KIND');
    expect(placementProblem({ kind: 'casa', x: 0, y: 0, rot: 4 }, [])).toBe('BAD_ROTATION');
  });

  it('o bairro inicial é válido e tem as instituições com mini jogo', () => {
    const w = starterWorld();
    w.forEach((p, i) => expect(placementProblem(p, w.slice(0, i))).toBeNull());
    const kinds = new Set(w.map((p) => p.kind));
    for (const k of [
      'palacio',
      'congresso',
      'ministerio',
      'escola',
      'museu',
      'banco_central',
      'praca',
      'lote',
      'rua',
    ])
      expect(kinds).toContain(k);
    expect(w.filter((p) => p.kind === 'arquivo')).toHaveLength(1);
    expect(w.length).toBeGreaterThan(200);
    expect(w.length).toBeLessThan(700);
    expect(WORLD_KINDS.filter((k) => 'minigames' in k).map((k) => k.kind)).toEqual([
      'ministerio',
      'escola',
      'museu',
      'banco_central',
      'tribunal',
      'academia',
      'universidade',
      'laboratorio',
      'diario',
      'residencial',
      'mercado',
      'fabrica',
      'praca',
    ]);
    // Todo jogo novo tem o seu prédio, e o prédio aponta de volta para ele.
    for (const g of ALL_ARCADE)
      expect(WORLD_KINDS.find((k) => k.kind === g.building)?.minigames).toContain(g.id);
  });
});
