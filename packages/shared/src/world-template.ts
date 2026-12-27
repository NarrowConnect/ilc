import {
  cellsOf,
  placementProblem,
  reservedSite,
  WORLD_SIZE,
  worldKind,
  type WorldPlacement,
} from './world.js';

/** Quadras de terrenos novas, pelo primeiro lote: moradia, recepção de quem mudou e empresas. */
const RECEPTION = [11, 31] as const;
const LOT_BLOCKS = [[1, 31], RECEPTION, [31, 21]] as const;

/**
 * Bairro inicial do piloto. O admin carrega este modelo e ajusta à vontade no editor.
 * Ruas a cada 10 lotes formam quadras de 9×9; cada quadra tem um tema.
 */
export function starterWorld(): WorldPlacement[] {
  const out: WorldPlacement[] = [];
  const put = (kind: string, x: number, y: number, rot = 0) => {
    const p = { kind, x, y, rot };
    if (placementProblem(p, out) === null) out.push(p);
  };

  // Quadras temáticas primeiro (prédios grandes têm prioridade sobre ruas e árvores).
  // Centro cívico (11–19 × 11–19)
  put('palacio', 11, 11);
  put('congresso', 16, 11);
  put('praca', 14, 15);
  put('banco_central', 11, 17);
  put('tribunal', 18, 17, 1);
  for (const [x, y] of [
    [11, 15],
    [12, 15],
    [17, 15],
    [17, 16],
    [14, 18],
    [16, 18],
    [13, 19],
    [17, 19],
  ] as const)
    put(x % 2 ? 'arvore' : 'flores', x, y);

  // Esplanada dos ministérios, escola e museu (21–29 × 11–19)
  put('ministerio', 21, 11);
  put('ministerio', 24, 11);
  put('ministerio', 27, 11);
  put('academia', 21, 14);
  put('diario', 24, 14);
  put('escola', 21, 17);
  put('museu', 25, 17);
  put('fonte', 27, 14);
  for (const [x, y] of [
    [23, 14],
    [26, 14],
    [28, 15],
    [24, 16],
    [28, 17],
    [29, 19],
  ] as const)
    put('arvore', x, y);

  // Residencial com lotes (1–9 × 11–19)
  for (let x = 1; x <= 9; x += 2)
    for (let y = 11; y <= 19; y += 2)
      put((x + y) % 4 === 0 ? 'sobrado' : (x * y) % 3 === 0 ? 'lote' : 'casa', x, y, (x + y) % 4);
  for (let x = 2; x <= 9; x += 2) for (let y = 12; y <= 18; y += 3) put('arvore', x, y);

  // Economia (11–19 × 21–29)
  put('mercado', 11, 21);
  put('fabrica', 17, 27);
  put('residencial', 14, 21);
  put('arquivo', 16, 22);
  for (let x = 11; x <= 19; x += 2) put(x % 4 === 1 ? 'escritorio' : 'loja', x, 24, 2);
  for (const x of [11, 13, 15]) put('loja', x, 27);
  put('poste', 18, 21);

  // Lazer (21–29 × 21–29)
  put('parque', 21, 21);
  put('lago', 25, 22);
  put('quadra', 21, 26);
  put('parque', 27, 26);
  for (const [x, y] of [
    [24, 21],
    [28, 21],
    [23, 24],
    [24, 27],
    [25, 28],
    [29, 24],
  ] as const)
    put(x % 2 ? 'pinheiro' : 'arvore', x, y);

  // Lotes livres para os primeiros cidadãos (1–9 × 21–29)
  for (let x = 1; x <= 9; x += 2) for (let y = 21; y <= 29; y += 2) put('lote', x, y);

  // Quadras novas de terrenos: 25 lotes em cada, com árvores entre eles.
  for (const [bx, by] of LOT_BLOCKS) {
    for (let x = 0; x < 9; x += 2) for (let y = 0; y < 9; y += 2) put('lote', bx + x, by + y);
    for (const [x, y] of [
      [1, 1],
      [7, 1],
      [3, 3],
      [5, 5],
      [1, 7],
      [7, 7],
    ] as const)
      put('arvore', bx + x, by + y);
  }

  // Ruas: grade a cada 10 lotes.
  for (const r of [10, 20, 30, 40]) {
    for (let i = 0; i < WORLD_SIZE; i++) {
      put('rua', i, r);
      put('rua', r, i);
    }
  }

  // Borda verde: bosque ao redor do bairro.
  for (let i = 0; i < WORLD_SIZE; i++) {
    for (const [x, y] of [
      [i, 0],
      [i, WORLD_SIZE - 1],
      [0, i],
      [WORLD_SIZE - 1, i],
    ] as const) {
      if ((x * 7 + y * 3) % 3 !== 0) put((x + y) % 2 ? 'pinheiro' : 'arvore', x, y);
    }
  }
  // Áreas ainda vazias recebem algumas árvores esparsas, para o mapa não parecer um deserto.
  for (let x = 1; x < WORLD_SIZE - 1; x++)
    for (let y = 1; y < WORLD_SIZE - 1; y++) {
      const blockX = Math.floor(x / 10);
      const blockY = Math.floor(y / 10);
      const themed = (blockX === 1 || blockX === 2 || blockX === 0) && (blockY === 1 || blockY === 2);
      const lots = LOT_BLOCKS.some(([bx, by]) => x >= bx && x < bx + 9 && y >= by && y < by + 9);
      if (!themed && !lots && (x * 13 + y * 7) % 11 === 0) put((x * y) % 2 ? 'pinheiro' : 'arvore', x, y);
    }
  return out;
}

/** Lado do mapa antes de crescer. */
const OLD_SIZE = 40;

export interface GrowthObject extends WorldPlacement {
  id: string;
  /** Lote com terreno de cidadão ou de empresa. */
  owned: boolean;
}
export interface GrowthPlan {
  /** Árvores da borda antiga e o que está no caminho das ruas e dos lotes novos. Nunca um lote com dono. */
  remove: string[];
  /** Lotes com dono que estão onde entra uma obra: vão para a Recepção, com o mesmo id. */
  move: { id: string; x: number; y: number }[];
  add: WorldPlacement[];
}

/**
 * Como o mapa de hoje vira o de 50 × 50 sem perder nada (doc 52, seção 7). O que o admin montou fica:
 * só saem árvores no caminho e lotes vazios em lugar guardado. Nulo: a Recepção não tem lugar para todos.
 */
export function planGrowth(current: readonly GrowthObject[]): GrowthPlan | null {
  const cell = (x: number, y: number) => `${x},${y}`;
  const next = starterWorld().filter(
    (p) => p.x >= OLD_SIZE || p.y >= OLD_SIZE || (p.kind === 'lote' && inLotBlock(p)),
  );
  const roads = new Set(next.filter((p) => p.kind === 'rua').map((p) => cell(p.x, p.y)));
  const wanted = new Set(next.filter((p) => p.kind !== 'arvore').map((p) => cell(p.x, p.y)));

  const remove: string[] = [];
  const homeless: GrowthObject[] = [];
  const taken = new Set<string>();
  const unique = new Set<string>();
  for (const o of current) {
    const cells = cellsOf(o).map(([x, y]) => cell(x, y));
    const blocked = !!reservedSite(o.x, o.y) || cells.some((c) => roads.has(c));
    const tree = o.kind === 'arvore' || o.kind === 'pinheiro';
    if (o.kind === 'lote' && blocked) {
      if (o.owned) homeless.push(o);
      else remove.push(o.id);
      continue;
    }
    const oldEdge = o.x === OLD_SIZE - 1 || o.y === OLD_SIZE - 1;
    if (tree && (oldEdge || cells.some((c) => wanted.has(c)))) {
      remove.push(o.id);
      continue;
    }
    for (const c of cells) taken.add(c);
    if (worldKind(o.kind)?.unique) unique.add(o.kind);
  }

  const room = next.filter(
    (p) =>
      p.kind === 'lote' &&
      p.x >= RECEPTION[0] &&
      p.x < RECEPTION[0] + 9 &&
      p.y >= RECEPTION[1] &&
      p.y < RECEPTION[1] + 9 &&
      !taken.has(cell(p.x, p.y)),
  );
  if (homeless.length > room.length) return null;
  const move = homeless.map((o, i) => ({ id: o.id, x: room[i]!.x, y: room[i]!.y }));
  for (const m of move) taken.add(cell(m.x, m.y));

  const add = next.filter((p) => !unique.has(p.kind) && cellsOf(p).every(([x, y]) => !taken.has(cell(x, y))));
  return { remove, move, add };
}

const inLotBlock = (p: WorldPlacement) =>
  LOT_BLOCKS.some(([bx, by]) => p.x >= bx && p.x < bx + 9 && p.y >= by && p.y < by + 9);
