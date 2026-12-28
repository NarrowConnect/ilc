import { ball, box, C, cap, cyl, mat, mesh, put, sprites, THREE } from '../../apps/web/src/arcade/kit';

/** Os produtos da economia, na ordem de `FEIRA_GOODS`: trigo, farinha, pão, tábuas, minério e aço. */
const MAKE: (() => THREE.Group)[] = [
  () => {
    // trigo
    const g = new THREE.Group();
    for (const [a, h] of [
      [-0.42, 0.9],
      [-0.14, 1],
      [0.14, 1],
      [0.42, 0.9],
    ] as const) {
      const e = new THREE.Group();
      put(cyl(0.015, 0.015, 0.4, C.goldDark), 0, -0.12, 0, e);
      for (let k = 0; k < 4; k++)
        for (const s of [-1, 1]) {
          const b = put(ball(0.05, C.gold), s * 0.036, 0.04 + k * 0.066, 0.02, e);
          b.scale.set(0.8, 1.25, 0.8);
          b.rotation.z = -s * 0.5;
        }
      e.rotation.z = -a;
      e.scale.setScalar(h);
      put(e, a * 0.13, 0, Math.abs(a) * -0.05, g);
    }
    put(box(0.2, 0.06, 0.13, C.red, 0.02), 0, -0.14, 0, g);
    return g;
  },
  () => {
    // farinha
    const g = new THREE.Group();
    put(box(0.42, 0.44, 0.26, '#efe3c8', 0.12), 0, -0.04, 0, g);
    put(cyl(0.13, 0.09, 0.13, '#efe3c8'), 0, 0.23, 0, g);
    put(mesh(new THREE.TorusGeometry(0.095, 0.022, 8, 20), C.navy), 0, 0.18, 0, g).rotation.x = Math.PI / 2;
    put(box(0.22, 0.17, 0.02, C.navy, 0.01), 0, -0.05, 0.13, g);
    return g;
  },
  () => {
    // pão
    const g = new THREE.Group();
    const p = put(cap(0.16, 0.24, '#d58a3f'), 0, 0, 0, g);
    p.rotation.z = Math.PI / 2 - 0.45;
    for (const k of [-1, 0, 1])
      put(cap(0.02, 0.13, '#f6d9a0'), k * 0.12, k * 0.058, 0.155, g).rotation.z = 0.35;
    return g;
  },
  () => {
    // tábuas
    const g = new THREE.Group();
    for (const [y, r, c] of [
      [-0.12, 0.1, '#a56b3e'],
      [0, -0.16, '#c08850'],
      [0.12, 0.08, '#d9a468'],
    ] as const)
      put(box(0.54, 0.1, 0.26, c, 0.02), 0, y, 0, g).rotation.set(0.25, r, 0);
    return g;
  },
  () => {
    // minério
    const g = new THREE.Group();
    const r = mesh(new THREE.DodecahedronGeometry(0.25, 0), mat('#5f6f92', { flatShading: true }));
    put(r, 0, 0, 0, g).rotation.set(0.4, 0.5, 0.2);
    for (const [x, y] of [
      [-0.09, 0.08],
      [0.1, -0.03],
      [-0.02, -0.13],
    ] as const)
      put(
        mesh(new THREE.OctahedronGeometry(0.065), mat('#6fe0f0', { flatShading: true, emissive: '#1b6f80' })),
        x,
        y,
        0.2,
        g,
      );
    return g;
  },
  () => {
    // aço
    const g = new THREE.Group();
    const perfil = new THREE.Shape(
      [
        [-0.14, 0],
        [0.14, 0],
        [0.1, 0.17],
        [-0.1, 0.17],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    );
    const geo = new THREE.ExtrudeGeometry(perfil, {
      depth: 0.42,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 2,
    });
    for (const [x, y, c] of [
      [-0.15, -0.2, '#b9c7dc'],
      [0.15, -0.2, '#b9c7dc'],
      [0, 0, '#dbe5f3'],
    ] as const)
      put(mesh(geo, c), x, y, -0.2, g);
    g.rotation.set(0.42, -0.5, 0);
    const fora = new THREE.Group();
    fora.add(g);
    return fora;
  },
];

/** Caixote com cintas de metal: quanto mais cintas, mais vezes é preciso bater. */
const caixote = (cintas: number) => () => {
  const g = new THREE.Group();
  put(box(0.56, 0.56, 0.3, '#a9713f', 0.03), 0, 0, 0, g);
  for (const y of [-0.18, 0, 0.18]) put(box(0.5, 0.13, 0.03, '#cf9a5f', 0.02), 0, y, 0.15, g);
  for (const x of [-0.24, 0.24]) put(box(0.08, 0.58, 0.05, '#8a5a30', 0.02), x, 0, 0.16, g);
  const lugar = [[], [0], [-0.13, 0.13]][cintas - 1]!;
  for (const x of lugar) put(box(0.07, 0.6, 0.06, '#c3cede', 0.02), x, 0, 0.17, g);
  return g;
};
const formigas = () => {
  const g = new THREE.Group();
  const m = put(ball(0.3, '#8a5a34'), 0, -0.1, -0.05, g);
  m.scale.set(1.05, 0.75, 0.6);
  put(ball(0.07, '#3a2413'), 0, 0.08, 0.12, g).scale.set(1.3, 0.7, 0.5);
  for (const [x, y, r] of [
    [-0.15, -0.08, 0.6],
    [0.14, -0.14, -0.5],
    [0.02, -0.24, 0.1],
  ] as const) {
    const f = new THREE.Group();
    for (const k of [-1, 0, 1]) put(ball(0.045, '#c0392f'), k * 0.066, 0, 0, f);
    for (const k of [-1, 0, 1])
      for (const s of [-1, 1]) put(box(0.014, 0.08, 0.014, '#5e1712', 0.004), k * 0.05, s * 0.06, 0, f);
    f.rotation.z = r;
    put(f, x, y, 0.22, g);
  }
  return g;
};
const encomenda = () => {
  const g = new THREE.Group();
  put(box(0.5, 0.4, 0.36, '#3f7fd0', 0.05), 0, -0.06, 0, g);
  put(box(0.1, 0.42, 0.38, '#ffe08a', 0.02), 0, -0.06, 0, g);
  put(box(0.52, 0.09, 0.38, '#ffe08a', 0.02), 0, -0.06, 0, g);
  for (const s of [-1, 1]) {
    const l = put(mesh(new THREE.TorusGeometry(0.085, 0.034, 10, 22), '#ffe08a'), s * 0.09, 0.2, 0.05, g);
    l.rotation.z = s * 0.5;
    l.scale.set(1.15, 0.8, 1);
  }
  g.rotation.set(0.15, -0.3, 0);
  return g;
};
/** Promoção: etiqueta de feira com pontas, em volta de uma estrela. */
const promocao = () => {
  const g = new THREE.Group();
  const estrela = (n: number, fora: number, dentro: number) =>
    new THREE.Shape(
      Array.from({ length: n * 2 }, (_, i) => {
        const a = (i * Math.PI) / n + Math.PI / 2;
        const r = i % 2 ? dentro : fora;
        return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
      }),
    );
  const o = { depth: 0.08, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 };
  put(mesh(new THREE.ExtrudeGeometry(estrela(12, 0.31, 0.25), o), '#e23f4e'), 0, 0, 0, g);
  put(mesh(new THREE.ExtrudeGeometry(estrela(5, 0.2, 0.09), o), '#ffe08a'), 0, 0, 0.09, g);
  return g;
};
const martelo = () => {
  const g = new THREE.Group();
  put(cyl(0.035, 0.045, 0.5, '#b9793f'), 0, -0.1, 0, g);
  put(box(0.4, 0.18, 0.18, '#e23f4e', 0.05), 0, 0.17, 0, g);
  for (const s of [-1, 1]) put(box(0.06, 0.2, 0.2, '#ffe08a', 0.03), s * 0.17, 0.17, 0, g);
  g.rotation.z = -0.6;
  return g;
};

const SIZE = [1, 1, 1.05, 0.95, 1, 0.82];
const NOMES: Record<string, () => THREE.Group> = {
  caixote1: caixote(1),
  caixote2: caixote(2),
  caixote3: caixote(3),
  formigas,
  encomenda,
  promocao,
  martelo,
};
/** Peças da Feira Nacional: `node scripts/prototipos/feira-pecas.mjs` grava em apps/web/src/art/feira. */
export function pecas(): Record<string, string> {
  const itens: [string, THREE.Object3D][] = MAKE.map((f, i) => {
    const o = f();
    o.scale.setScalar(SIZE[i]!);
    const g = new THREE.Group();
    g.add(o);
    return [String(i), g];
  });
  for (const [n, f] of Object.entries(NOMES)) itens.push([n, f()]);
  const fotos = sprites(
    itens.map((x) => x[1]),
    192,
    0.34,
  );
  return Object.fromEntries(itens.map(([n], i) => [n, fotos[i]!]));
}
