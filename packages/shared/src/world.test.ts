import { ALL_ARCADE } from './arcade/index.js';
import { describe, expect, it } from 'vitest';
import { planGrowth, starterWorld, type GrowthObject } from './world-template.js';
import {
  cellsOf,
  footprint,
  placementProblem,
  RESERVED_SITES,
  reservedSite,
  WORLD_KINDS,
  WORLD_SIZE,
} from './world.js';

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
    expect(w.length).toBeLessThan(1100);
    expect(w.filter((p) => p.kind === 'lote')).toHaveLength(106);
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
      'posto_saude',
      'posto_xerife',
      'delegacia',
      'bombeiros',
      'central_reciclagem',
      'pronto_socorro',
      'terminal_onibus',
      'ponto_taxi',
      'hospital',
    ]);
    // Todo jogo novo tem o seu prédio, e o prédio aponta de volta para ele.
    for (const g of ALL_ARCADE)
      expect(WORLD_KINDS.find((k) => k.kind === g.building)?.minigames).toContain(g.id);
  });
});

describe('mundo: o mapa cresce', () => {
  let n = 0;
  const obj = (kind: string, x: number, y: number, owned = false): GrowthObject => ({
    id: `o${++n}`,
    kind,
    x,
    y,
    rot: 0,
    owned,
  });
  const after = (list: GrowthObject[]) => {
    const plan = planGrowth(list)!;
    const moved = new Map(plan.move.map((m) => [m.id, m]));
    return {
      plan,
      map: [
        ...list.filter((o) => !plan.remove.includes(o.id)).map((o) => ({ ...o, ...moved.get(o.id) })),
        ...plan.add,
      ],
    };
  };
  /** O mapa de 40 × 40 de hoje, com a borda de árvores antiga. */
  const today = () => [
    ...starterWorld()
      .filter((p) => p.x < 39 && p.y < 39 && !(p.kind === 'lote' && (p.x > 9 || p.y > 29)))
      .map((p) => obj(p.kind, p.x, p.y, p.kind === 'lote' && p.x < 6)),
    ...Array.from({ length: 38 }, (_, i) => obj('pinheiro', i, 39)),
  ];

  it('não apaga nem move nenhum lote com dono que está num lugar comum', () => {
    const list = today();
    const { plan, map } = after(list);
    for (const o of list.filter((x) => x.owned)) expect(map).toContainEqual(expect.objectContaining(o));
    expect(plan.move).toEqual([]);
    // Só a borda antiga sai; prédio e rua do admin ficam.
    const gone = list.filter((o) => plan.remove.includes(o.id));
    expect(new Set(gone.map((o) => o.kind))).toEqual(new Set(['pinheiro']));
    const cells = map.flatMap((p) => cellsOf(p).map(String));
    expect(new Set(cells).size).toBe(cells.length);
    expect(map.filter((p) => p.kind === 'lote')).toHaveLength(106);
  });

  it('quem está onde entra uma obra vai para a Recepção; lote vazio ali sai', () => {
    const mine = obj('lote', 22, 32, true);
    const empty = obj('lote', 26, 33);
    const { plan, map } = after([...today().filter((o) => o.x < 20), mine, empty]);
    expect(plan.move).toEqual([{ id: mine.id, x: 11, y: 31 }]);
    expect(plan.remove).toContain(empty.id);
    expect(map.filter((p) => p.x === 11 && p.y === 31)).toHaveLength(1);
  });

  it('sem lugar para todos na Recepção, a troca não começa', () => {
    const many = Array.from({ length: 26 }, (_, i) => obj('lote', 1 + i, 41, true));
    expect(planGrowth(many)).toBeNull();
    expect(planGrowth(many.slice(1))!.move).toHaveLength(25);
  });

  it('nenhum lote do modelo cai num lugar guardado, e o servidor recusa pôr um ali', () => {
    for (const p of starterWorld().filter((x) => x.kind === 'lote'))
      expect(reservedSite(p.x, p.y)).toBeUndefined();
    for (const s of RESERVED_SITES)
      expect(placementProblem({ kind: 'lote', x: s.x, y: s.y, rot: 0 }, [])).toBe('RESERVED');
    expect(placementProblem({ kind: 'arvore', x: 21, y: 2, rot: 0 }, [])).toBeNull();
  });
});
