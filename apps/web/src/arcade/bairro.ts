import { arcade } from '@nd/shared';
import { bake, box, C, mesh, put, Scene3D, THREE, town, type Placed } from './kit';

/** O bairro visto de cima, em quadras: o mesmo na Coleta Nacional e na Linha do Bairro. */
const { COLETA, COLETA_DIRS, coletaNext } = arcade;
export const STEP = 3;
export const at = (c: number): [number, number] => [
  ((c % COLETA.cols) - (COLETA.cols - 1) / 2) * STEP,
  (Math.floor(c / COLETA.cols) - (COLETA.rows - 1) / 2) * STEP,
];
const [ex, ez] = [((COLETA.cols - 1) / 2) * STEP + 0.8, ((COLETA.rows - 1) / 2) * STEP + 0.8];
const HOUSES = ['casa', 'sobrado', 'loja', 'casa', 'casa_grande', 'sobrado'];

export const frameBlocks = (s: Scene3D, bottom = 22) =>
  s.fit(
    [0, 1, 0.3],
    [
      [-ex, 0, -ez],
      [ex, 0, -ez],
      [-ex, 0, ez],
      [ex, 0, ez],
    ],
    72,
    bottom,
    32,
  );

/** Ruas, casas e cavaletes. */
export function blocks(p: arcade.ColetaStreets & { start: number }): THREE.Object3D[] {
  const g = new THREE.Group();
  put(box(80, 0.3, 80, C.grass), 0, -0.17, 0, g);
  for (let i = 0; i < COLETA.cols; i++) put(box(0.98, 0.05, ez * 2, C.asphalt, 0.02), at(i)[0], 0, 0, g);
  for (let i = 0; i < COLETA.rows; i++)
    put(box(ex * 2, 0.052, 0.98, C.asphalt, 0.02), 0, 0, at(i * COLETA.cols)[1], g);
  const houses: Placed[] = [];
  let n = p.start;
  for (let c = 0; c < COLETA.cols * COLETA.rows; c++) {
    const [x, z] = at(c);
    const [right, down] = [c % COLETA.cols < COLETA.cols - 1, c < COLETA.cols * (COLETA.rows - 1)];
    for (const k of [-0.5, 0, 0.5]) {
      if (right) put(box(0.34, 0.01, 0.07, C.line, 0.004), x + STEP / 2 + k, 0.034, z, g);
      if (down) put(box(0.07, 0.01, 0.34, C.line, 0.004), x, 0.034, z + STEP / 2 + k, g);
    }
    if (!right || !down) continue;
    put(box(STEP - 0.98, 0.1, STEP - 0.98, C.sidewalk, 0.03), x + STEP / 2, 0.02, z + STEP / 2, g);
    put(box(STEP - 1.2, 0.11, STEP - 1.2, C.grassDark, 0.03), x + STEP / 2, 0.02, z + STEP / 2, g);
    for (const [a, b] of [
      [-0.45, -0.45],
      [0.45, -0.45],
      [-0.45, 0.45],
      [0.45, 0.45],
    ] as const) {
      n = (n * 7 + 3) % 97;
      const kind = n % 4 ? HOUSES[n % HOUSES.length]! : 'arvore';
      houses.push({ kind, x: x + STEP / 2 + a, z: z + STEP / 2 + b, y: 0.06, s: 0.98 });
    }
  }
  for (const [c, d] of p.shut) {
    const [x, z] = at(c);
    const o = new THREE.Group();
    put(box(1.25, 0.3, 0.12, C.orange), 0, 0.5, 0, o);
    for (const k of [-0.4, 0, 0.4]) put(box(0.17, 0.31, 0.13, '#fff', 0.01), k, 0.5, 0, o);
    for (const k of [-0.45, 0.45]) put(box(0.12, 0.5, 0.3, C.dark), k, 0.25, 0, o);
    put(box(0.8, 0.02, 0.8, C.dirt), 0, 0.03, 0, o);
    o.position.set(x + (d === 1 ? STEP / 2 : 0), 0, z + (d === 2 ? STEP / 2 : 0));
    // De frente para quem olha, em qualquer rua.
    if (d === 1) o.rotation.y = Math.PI / 3;
    g.add(o);
  }
  // Mão única: placa azul no meio da quadra, com a seta para onde se pode ir.
  const arrow = new THREE.Shape(
    (
      [
        [0.62, 0],
        [0.1, 0.42],
        [0.1, 0.17],
        [-0.6, 0.17],
        [-0.6, -0.17],
        [0.1, -0.17],
        [0.1, -0.42],
      ] as const
    ).map(([x, y]) => new THREE.Vector2(x, y)),
  );
  for (const [c, d, go] of p.ways ?? []) {
    const [x, z] = at(c);
    const o = new THREE.Group();
    put(box(1.62, 0.03, 0.94, '#2f62b8', 0.01), 0, 0.045, 0, o);
    put(mesh(new THREE.ShapeGeometry(arrow), '#fff'), 0, 0.068, 0, o).rotation.x = -Math.PI / 2;
    o.position.set(x + (d === 1 ? STEP / 2 : 0), 0, z + (d === 2 ? STEP / 2 : 0));
    o.rotation.y = (d === 1 ? 0 : -Math.PI / 2) + (go ? 0 : Math.PI);
    g.add(o);
  }
  // Mata em volta do bairro.
  for (let i = 0; i < 26; i++) {
    const [x, z] = [((i * 5.3) % 17) - 8.5, ez + 1.6 + (i % 3) * 1.3];
    houses.push({ kind: i % 3 ? 'pinheiro' : 'arvore', x, z: i % 2 ? z : -z - 0.4, s: 1.5 });
  }
  return [bake(g), town(houses)];
}

/** Esquina sob o dedo, ou -1 no meio da quadra, em que ele ainda não escolheu. */
export function cornerAt(s: Scene3D, e: { clientX: number; clientY: number }): number {
  const q = s.touch(e, [0, 1, 0], 0);
  if (!q) return -1;
  const x = Math.round(q.x / STEP + (COLETA.cols - 1) / 2);
  const y = Math.round(q.z / STEP + (COLETA.rows - 1) / 2);
  if (x < 0 || y < 0 || x >= COLETA.cols || y >= COLETA.rows) return -1;
  const to = y * COLETA.cols + x;
  return Math.hypot(q.x - at(to)[0], q.z - at(to)[1]) > STEP * 0.42 ? -1 : to;
}
/** Direção e quadras em linha reta; zero quadras com rua em obra ou contramão no meio, e nulo fora da linha. */
export function straight(p: arcade.ColetaStreets, from: number, to: number): [number, number] | null {
  const [x, y] = [
    (to % COLETA.cols) - (from % COLETA.cols),
    Math.floor(to / COLETA.cols) - Math.floor(from / COLETA.cols),
  ];
  if (!x === !y) return null;
  const dir = COLETA_DIRS.findIndex(([a, b]) => a === Math.sign(x) && b === Math.sign(y));
  const steps = Math.abs(x + y);
  let c = from;
  for (let i = 0; i < steps; i++) if ((c = coletaNext(p, c, dir)) < 0) return [dir, 0];
  return [dir, steps];
}
