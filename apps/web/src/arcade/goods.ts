import { ball, box, C, cap, cyl, mat, mesh, put, THREE } from './kit';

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

const SIZE = [1, 1, 1.05, 0.95, 1, 0.82];
export const goods = () =>
  MAKE.map((f, i) => {
    const g = new THREE.Group();
    const o = f();
    o.scale.setScalar(SIZE[i]!);
    g.add(o);
    return g;
  });
