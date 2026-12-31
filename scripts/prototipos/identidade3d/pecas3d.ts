// Peças em 3D low poly da identidade visual (doc 64): ícones, casas do plano, obra e fundos, com os
// modelos, as cores e a luz do Mundo. `pecas3d.mjs` tira as fotos.
import * as THREE from 'three';
import { C, Mb, modelGeometry } from '../../../apps/web/src/world/models';

export type G = THREE.BufferGeometry;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
let pele: THREE.Material = mat;
let fio: string | null = null;
const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight('#ffffff', '#8b9a86', 1.7);
const sun = new THREE.DirectionalLight('#fff1d6', 2.3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.02;
scene.add(hemi, sun, sun.target);

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
/** Cada face com um tom levemente diferente: é o que faz a peça parecer talhada. */
function facet(g: G, k = 0.05): G {
  const c = g.getAttribute('color');
  for (let i = 0; i < c.count; i += 3) {
    const m = 1 + (rnd() - 0.5) * 2 * k;
    for (let j = i; j < i + 3; j++) c.setXYZ(j, c.getX(j) * m, c.getY(j) * m, c.getZ(j) * m);
  }
  return g;
}
const poly = (pts: number[][], d: number, bevel = 0.04) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
  });
  g.translate(0, 0, -d / 2);
  return g;
};
/** Bloco de cantos cortados, deitado (y é a base). */
const slab = (w: number, h: number, d: number, k = 0.12) => {
  const x = w / 2 - 0.03;
  const z = d / 2 - 0.03;
  const g = poly(
    [
      [-x + k, -z],
      [x - k, -z],
      [x, -z + k],
      [x, z - k],
      [x - k, z],
      [-x + k, z],
      [-x, z - k],
      [-x, -z + k],
    ],
    h - 0.06,
    0.03,
  );
  return g.rotateX(-Math.PI / 2).translate(0, h / 2, 0);
};
const letterD = (m: Mb, c: string, z: number, s = 1, y = 0) => {
  const g = poly(
    [
      [-0.2, -0.3],
      [0.06, -0.3],
      [0.24, -0.13],
      [0.24, 0.13],
      [0.06, 0.3],
      [-0.2, 0.3],
    ],
    0.05,
    0.012,
  );
  m.add(g.scale(s, s, 1), c, 0, y, z);
};
const coin = (m: Mb, x = 0, y = 0, z = 0, r = 0.5) => {
  m.add(new THREE.CylinderGeometry(r, r, 0.16, 10).rotateX(Math.PI / 2), C.goldDark, x, y, z);
  m.add(new THREE.CylinderGeometry(r * 0.82, r * 0.9, 0.2, 10).rotateX(Math.PI / 2), C.gold, x, y, z + 0.01);
};
const star = (r = 0.5) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.5 : r;
    return [Math.cos(a) * q, Math.sin(a) * q];
  });
/** Estrela com o meio alto: cinco pontas facetadas. */
function gemStar(r: number, d: number): G {
  const p = star(r);
  const v: number[] = [];
  p.forEach((a, i) => {
    const b = p[(i + 1) % 10]!;
    v.push(0, 0, d, a[0]!, a[1]!, 0, b[0]!, b[1]!, 0, 0, 0, -d, b[0]!, b[1]!, 0, a[0]!, a[1]!, 0);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}
function gemHeart(d: number): G {
  const p = [
    [0, 0.26],
    [0.2, 0.46],
    [0.42, 0.42],
    [0.54, 0.2],
    [0.46, -0.06],
    [0, -0.5],
    [-0.46, -0.06],
    [-0.54, 0.2],
    [-0.42, 0.42],
    [-0.2, 0.46],
  ];
  const v: number[] = [];
  const inn = p.map(([x, y]) => [x! * 0.55, y! * 0.55 + 0.02]);
  p.forEach((a, i) => {
    const j = (i + 1) % p.length;
    const b = p[j]!;
    const c = inn[i]!;
    const e = inn[j]!;
    v.push(
      a[0]!,
      a[1]!,
      0,
      b[0]!,
      b[1]!,
      0,
      e[0]!,
      e[1]!,
      d,
      a[0]!,
      a[1]!,
      0,
      e[0]!,
      e[1]!,
      d,
      c[0]!,
      c[1]!,
      d,
    );
    v.push(0, 0.05, d * 1.15, c[0]!, c[1]!, d, e[0]!, e[1]!, d);
  });
  // O contorno corre no sentido do relógio: vira as faces para a frente.
  for (let i = 0; i < v.length; i += 9)
    for (let k = 0; k < 3; k++) [v[i + 3 + k], v[i + 6 + k]] = [v[i + 6 + k]!, v[i + 3 + k]!];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}
const hexBase = (m: Mb, top: string = C.grass, r = 1) => {
  const cyl = (a: number, b: number, h: number) => new THREE.CylinderGeometry(a, b, h, 6);
  m.add(cyl(r, r * 0.97, 0.16), top, 0, -0.08, 0);
  m.add(cyl(r * 0.97, r * 0.72, 0.34), C.dirt, 0, -0.33, 0);
  m.add(cyl(r * 0.72, r * 0.4, 0.2), C.dirtDark, 0, -0.6, 0);
  return m;
};
/** Modelo do jogo centrado e no tamanho pedido. */
function game(kind: string, size: number, mask = 5): G {
  const g = modelGeometry(kind, mask).clone();
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const c = b.getCenter(V(0, 0, 0));
  const s = size / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
  return g.translate(-c.x, 0, -c.z).scale(s, s, s);
}
const area = (kind: string, trees = 3, size = 1.34) => {
  const m = hexBase(new Mb()).piece(game(kind, size));
  const at = [
    [-0.72, 0.36],
    [0.74, 0.32],
    [-0.1, 0.76],
    [0.1, -0.78],
  ];
  for (let i = 0; i < trees; i++) (i % 2 ? m.pine : m.tree).call(m, at[i]![0]!, at[i]![1]!, 0.62);
  return m;
};
const emptyTile = () => {
  const m = hexBase(new Mb(), C.sand);
  m.add(slab(1.1, 0.07, 0.86, 0.14), C.dirt, 0, 0, 0);
  for (const [x, z] of [
    [-0.6, 0.48],
    [0.6, 0.48],
    [-0.6, -0.48],
    [0.6, -0.48],
  ] as const)
    m.cyl(0.03, 0.04, 0.26, C.white, x, 0, z, 5).cone(0.05, 0.09, C.red, x, 0.26, z, 5);
  return m;
};
const SHIRT = { azul: '#4f7fc4', verde: '#3f9a48', roxo: '#9a7ad6' };
function citizen(m: Mb, shirt: string, skin: string, hair: string, x = 0, y = 0, z = 0) {
  const c = (a: number, b: number, h: number, n = 6) => new THREE.CylinderGeometry(a, b, h, n);
  for (const s of [-1, 1]) {
    m.box(0.17, 0.42, 0.2, C.navy, x + s * 0.12, y + 0.06, z).box(
      0.19,
      0.09,
      0.28,
      C.dark,
      x + s * 0.12,
      y,
      z + 0.03,
    );
    m.add(c(0.075, 0.085, 0.44).rotateZ(s * 0.24), shirt, x + s * 0.34, y + 0.76, z);
    m.add(new THREE.IcosahedronGeometry(0.085, 0), skin, x + s * 0.4, y + 0.52, z);
  }
  m.add(c(0.27, 0.21, 0.52, 7), shirt, x, y + 0.74, z);
  m.add(c(0.09, 0.09, 0.1), skin, x, y + 1.03, z);
  m.add(new THREE.IcosahedronGeometry(0.25, 1).scale(1, 1.08, 0.96), skin, x, y + 1.27, z);
  m.add(new THREE.IcosahedronGeometry(0.275, 1).scale(1, 0.72, 1), hair, x, y + 1.42, z - 0.05);
  for (const s of [-1, 1]) m.box(0.035, 0.06, 0.02, C.dark, x + s * 0.085, y + 1.25, z + 0.235);
  return m;
}
const stamp = (c: string, dark: string) => {
  const m = new Mb().add(slab(1, 0.24, 0.62, 0.12), dark, 0, 0, 0);
  m.add(slab(0.92, 0.16, 0.56, 0.12), c, 0, 0.22, 0);
  m.add(new THREE.CylinderGeometry(0.11, 0.2, 0.42, 6), c, 0, 0.58, 0);
  return m.add(new THREE.IcosahedronGeometry(0.25, 1), c, 0, 0.94, 0);
};
const check = (m: Mb, c: string, z: number, s = 1, y = 0) => {
  m.add(
    poly(
      [
        [-0.3, 0],
        [-0.17, 0.13],
        [-0.06, 0.02],
        [0.2, 0.28],
        [0.32, 0.15],
        [-0.06, -0.24],
      ],
      0.05,
      0.012,
    ).scale(s, s, 1),
    c,
    0,
    y,
    z,
  );
  return m;
};
const cross = (m: Mb, c: string, z: number) => {
  for (const a of [1, -1])
    m.add(new THREE.BoxGeometry(0.62, 0.17, 0.07).rotateZ((a * Math.PI) / 4), c, 0, 0, z);
  return m;
};
const crate = (open: boolean) => {
  const m = new Mb().box(1.3, 0.9, 1, '#5f7a4a', 0, 0, 0);
  for (const x of [-0.56, 0.56]) m.box(0.16, 0.96, 1.08, '#46603a', x, 0, 0);
  m.box(1.36, 0.12, 1.06, '#46603a', 0, 0, 0).box(0.3, 0.3, 0.06, C.gold, 0, 0.5, 0.52);
  if (open) {
    m.box(1.1, 0.02, 0.82, '#22301d', 0, 0.9, 0);
    m.add(new THREE.BoxGeometry(1.4, 0.14, 1.1).rotateX(-1.2), '#6f8c56', 0, 1.36, -0.72);
  } else m.add(slab(1.42, 0.2, 1.12, 0.1), '#6f8c56', 0, 0.88, 0);
  return m;
};
const urn = () => {
  const m = new Mb().add(slab(1.5, 0.16, 1.1, 0.14), C.navy, 0, 0, 0);
  m.box(1.24, 0.86, 0.86, C.roofBlue, 0, 0.14, 0).add(slab(1.42, 0.16, 1.02, 0.14), '#6d9bdc', 0, 0.98, 0);
  m.box(0.8, 0.03, 0.16, '#101c35', 0, 1.13, 0.05);
  m.add(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 6).rotateX(Math.PI / 2), C.gold, 0, 0.55, 0.44);
  return check(m, C.white, 0.5, 0.42, 0.55);
};
const plane = () => {
  const m = new Mb();
  m.add(new THREE.CylinderGeometry(0.2, 0.09, 1.3, 7).rotateZ(-Math.PI / 2), C.white, 0, 0, 0);
  m.add(new THREE.CylinderGeometry(0.04, 0.2, 0.22, 7).rotateZ(-Math.PI / 2), C.red, 0.76, 0, 0);
  m.add(slab(0.42, 0.07, 1.9, 0.12), C.red, 0.14, 0.12, 0).add(
    slab(0.24, 0.05, 0.7, 0.08),
    C.red,
    -0.58,
    0.04,
    0,
  );
  m.add(
    poly(
      [
        [-0.2, 0],
        [0.12, 0],
        [-0.04, 0.34],
        [-0.2, 0.34],
      ],
      0.04,
      0.01,
    ),
    C.red,
    -0.5,
    0.06,
    0,
  );
  m.box(0.3, 0.16, 0.24, C.glass, 0.24, 0.14, 0);
  return m.box(0.03, 0.62, 0.07, C.dark, 0.89, -0.31, 0);
};
const flat = (f: (m: Mb) => void) => {
  const m = new Mb();
  f(m);
  return m;
};
const cy = (a: number, b: number, h: number, n: number) => new THREE.CylinderGeometry(a, b, h, n);
/** nome: [largura na tela, montador, jeito]. `f` = de frente; `i` = de cima, como no mapa. */
export type Dir = 'f' | 'i' | 'q';
const P: Record<string, [number, () => Mb | G, Dir]> = {
  n_inicio: [56, () => new Mb().piece(game('casa', 1.2)), 'i'],
  n_mundo: [56, () => area('arvore', 0, 1.5), 'i'],
  n_governo: [62, () => new Mb().piece(game('congresso', 1.3)), 'i'],
  n_cidadao: [46, () => citizen(new Mb(), SHIRT.azul, '#9c6440', '#2a2023'), 'f'],
  n_mais: [
    54,
    () =>
      flat((m) => {
        m.box(1, 0.8, 1, '#c58b4f', 0, 0, 0).add(slab(1.12, 0.16, 1.12, 0.06), '#e0a866', 0, 0.76, 0);
        for (const [a, b] of [
          [0, 0.51],
          [0.51, 0],
        ] as const)
          m.box(a ? 0.03 : 0.24, 0.8, b ? 0.03 : 0.24, '#e9c48d', a, 0, b);
      }),
    'i',
  ],
  heart: [44, () => new Mb().add(gemHeart(0.26), C.red, 0, 0, 0), 'q'],
  heart0: [44, () => new Mb().add(gemHeart(0.26), '#b9c2cf', 0, 0, 0), 'q'],
  chat: [
    40,
    () =>
      flat((m) => {
        m.add(slab(1.1, 0.22, 0.78, 0.2).rotateX(Math.PI / 2), '#6d9bdc', 0, 0, -0.11);
        m.add(
          poly(
            [
              [-0.3, -0.3],
              [0.02, -0.3],
              [-0.3, -0.62],
            ],
            0.16,
            0.02,
          ),
          '#6d9bdc',
          0,
          0,
          0,
        );
        for (const x of [-0.26, 0, 0.26]) m.add(new THREE.OctahedronGeometry(0.09), C.white, x, 0, 0.15);
      }),
    'q',
  ],
  camera: [
    46,
    () =>
      flat((m) => {
        m.box(1.1, 0.72, 0.4, C.navy, 0, 0, 0)
          .box(1.12, 0.2, 0.42, C.metal, 0, 0.3, 0)
          .box(0.36, 0.14, 0.3, C.navy, 0, 0.72, 0);
        m.add(cy(0.27, 0.31, 0.24, 8).rotateX(Math.PI / 2), C.white, 0, 0.35, 0.28);
        m.add(cy(0.17, 0.2, 0.1, 8).rotateX(Math.PI / 2), C.glass, 0, 0.35, 0.42).box(
          0.14,
          0.08,
          0.04,
          C.gold,
          -0.38,
          0.56,
          0.21,
        );
      }),
    'q',
  ],
  sino: [
    46,
    () =>
      flat((m) => {
        m.add(cy(0.26, 0.36, 0.52, 7), C.gold, 0, 0.42, 0).add(cy(0.37, 0.5, 0.18, 7), C.goldDark, 0, 0.1, 0);
        m.add(cy(0.06, 0.26, 0.16, 7), C.gold, 0, 0.76, 0).add(
          new THREE.OctahedronGeometry(0.13),
          C.dark,
          0,
          -0.04,
          0,
        );
      }),
    'q',
  ],
  coin: [
    64,
    () =>
      flat((m) => {
        coin(m);
        letterD(m, C.white, 0.13, 0.95);
        m.box(0.26, 0.09, 0.07, C.white, -0.16, -0.045, 0.135);
      }),
    'q',
  ],
  star: [58, () => new Mb().add(gemStar(0.6, 0.2), C.gold, 0, 0, 0), 'q'],
  star0: [58, () => new Mb().add(gemStar(0.6, 0.12), '#8d7a62', 0, 0, 0), 'q'],
  gem: [
    40,
    () =>
      new Mb()
        .add(cy(0.5, 0.02, 0.6, 6), C.purple, 0, 0, 0)
        .add(cy(0.3, 0.5, 0.22, 6), '#b79cec', 0, 0.41, 0),
    'q',
  ],
  shield: [
    40,
    () =>
      new Mb()
        .add(
          poly(
            [
              [-0.42, 0.42],
              [0, 0.54],
              [0.42, 0.42],
              [0.4, -0.06],
              [0, -0.52],
              [-0.4, -0.06],
            ],
            0.12,
            0.05,
          ),
          C.roofTeal,
          0,
          0,
          0,
        )
        .add(gemStar(0.27, 0.08), C.white, 0, 0.04, 0.12),
    'q',
  ],
  medal: [
    40,
    () =>
      flat((m) => {
        m.box(0.2, 0.5, 0.06, C.red, -0.15, 0.2, -0.05).box(0.2, 0.5, 0.06, C.roofBlue, 0.15, 0.2, -0.06);
        coin(m, 0, -0.05, 0, 0.36);
        m.add(gemStar(0.2, 0.07), C.white, 0, -0.05, 0.12);
      }),
    'q',
  ],
  trophy: [
    150,
    () =>
      flat((m) => {
        m.add(slab(0.9, 0.22, 0.7, 0.12), C.navy, 0, 0, 0).add(
          cy(0.12, 0.26, 0.3, 6),
          C.goldDark,
          0,
          0.36,
          0,
        );
        m.add(cy(0.56, 0.2, 0.7, 8), C.gold, 0, 0.84, 0).add(cy(0.6, 0.56, 0.1, 8), '#ffdc73', 0, 1.22, 0);
        for (const s of [-1, 1])
          m.add(new THREE.TorusGeometry(0.24, 0.055, 4, 6), C.goldDark, s * 0.6, 0.9, 0);
        m.add(gemStar(0.22, 0.09), C.white, 0, 0.88, 0.5);
      }),
    'q',
  ],
  check: [40, () => check(new Mb(), C.leafDark, 0, 1.4), 'q'],
  cross: [36, () => cross(new Mb(), C.red, 0), 'q'],
  helmet: [
    54,
    () =>
      flat((m) => {
        m.add(new THREE.SphereGeometry(0.5, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), C.gold, 0, 0.08, 0)
          .add(cy(0.6, 0.64, 0.09, 8), C.goldDark, 0, 0.06, 0.04)
          .box(0.14, 0.12, 0.98, '#ffdc73', 0, 0.5, 0);
      }),
    'q',
  ],
  hammer: [
    54,
    () =>
      flat((m) => {
        m.add(cy(0.07, 0.08, 1.1, 6).rotateZ(-0.7), C.wood, 0, 0, 0);
        m.add(slab(0.74, 0.3, 0.3, 0.08).rotateZ(-0.7), C.metal, 0.3, 0.26, 0);
      }),
    'q',
  ],
  clock: [
    46,
    () =>
      flat((m) => {
        m.add(cy(0.5, 0.5, 0.2, 10).rotateX(Math.PI / 2), C.navy, 0, 0, 0).add(
          cy(0.4, 0.4, 0.22, 10).rotateX(Math.PI / 2),
          C.white,
          0,
          0,
          0.01,
        );
        m.box(0.07, 0.28, 0.04, C.red, 0, 0, 0.14).box(0.22, 0.07, 0.04, C.dark, 0.09, -0.03, 0.14);
      }),
    'q',
  ],
  lock: [
    40,
    () =>
      flat((m) => {
        m.add(new THREE.TorusGeometry(0.25, 0.08, 4, 8), C.metal, 0, 0.32, 0)
          .box(0.86, 0.62, 0.36, C.gold, 0, -0.34, 0)
          .box(0.12, 0.24, 0.05, C.dark, 0, -0.18, 0.18);
      }),
    'q',
  ],
  book: [
    56,
    () =>
      flat((m) => {
        m.add(new THREE.BoxGeometry(0.7, 0.06, 0.94).rotateZ(0.2), C.red, 0.34, 0, 0).add(
          new THREE.BoxGeometry(0.7, 0.06, 0.94).rotateZ(-0.2),
          C.red,
          -0.34,
          0,
          0,
        );
        m.add(new THREE.BoxGeometry(0.62, 0.12, 0.84).rotateZ(0.2), C.white, 0.33, 0.09, 0).add(
          new THREE.BoxGeometry(0.62, 0.12, 0.84).rotateZ(-0.2),
          C.white,
          -0.33,
          0.09,
          0,
        );
      }),
    'i',
  ],
  gear: [
    44,
    () =>
      flat((m) => {
        m.add(cy(0.4, 0.4, 0.2, 8).rotateX(Math.PI / 2), C.metal, 0, 0, 0);
        for (let i = 0; i < 8; i++)
          m.add(
            new THREE.BoxGeometry(0.18, 0.2, 0.2).translate(0, 0.45, 0).rotateZ((i * Math.PI) / 4),
            C.metal,
            0,
            0,
            0,
          );
        m.add(cy(0.17, 0.17, 0.24, 8).rotateX(Math.PI / 2), C.navy, 0, 0, 0);
      }),
    'q',
  ],
  dado: [
    54,
    () =>
      flat((m) => {
        m.add(slab(0.9, 0.9, 0.9, 0.1), C.white, 0, 0, 0);
        for (const [x, y] of [
          [-0.2, 0.25],
          [0, 0.45],
          [0.2, 0.65],
        ] as const)
          m.add(new THREE.OctahedronGeometry(0.09), C.red, x, y, 0.45);
        m.add(new THREE.OctahedronGeometry(0.1), C.red, 0.45, 0.45, 0);
      }),
    'i',
  ],
  cubo: [30, () => new Mb().add(slab(0.8, 0.8, 0.8, 0.1), C.gold, 0, 0, 0), 'i'],
  cubo0: [30, () => new Mb().add(slab(0.8, 0.8, 0.8, 0.1), '#c3ccd8', 0, 0, 0), 'i'],
  voto: [
    54,
    () =>
      check(
        new Mb().add(slab(0.95, 0.24, 0.72, 0.1).rotateX(Math.PI / 2), C.white, 0, 0, -0.1),
        C.leafDark,
        0.15,
        0.95,
      ),
    'q',
  ],
  urna: [170, urn, 'q'],
  caixa: [210, () => crate(false), 'q'],
  caixa1: [210, () => crate(true), 'q'],
  carA: [120, () => stamp(C.leaf, C.leafDark), 'q'],
  carB: [120, () => stamp(C.red, '#a5332e'), 'q'],
  aviao: [124, plane, 'q'],
  placa: [
    150,
    () =>
      flat((m) => {
        m.add(cy(0.06, 0.07, 0.9, 6), C.wood, 0, 0.45, 0).add(
          slab(1.7, 0.14, 0.62, 0.12).rotateX(Math.PI / 2),
          C.gold,
          0,
          0.92,
          -0.02,
        );
        m.add(slab(1.8, 0.1, 0.72, 0.14).rotateX(Math.PI / 2), C.goldDark, 0, 0.92, -0.08);
      }),
    'f',
  ],
  podio: [
    250,
    () =>
      flat((m) => {
        m.add(cy(1.35, 1.45, 0.16, 8), C.stoneDark, 0, 0.08, 0).add(
          cy(1.05, 1.15, 0.18, 8),
          C.stone,
          0,
          0.25,
          0,
        );
        citizen(m, SHIRT.azul, '#9c6440', '#2a2023', 0, 0.34, 0);
        m.tree(-1.02, 0.2, 0.9, 0.16).pine(1.02, 0.1, 0.8, 0.16);
      }),
    'q',
  ],
  pilha: [
    110,
    () =>
      flat((m) => {
        const c = (x: number, z: number, n: number) => {
          for (let i = 0; i < n; i++)
            m.add(cy(0.34, 0.34, 0.11, 9).rotateY(i), i % 2 ? C.goldDark : C.gold, x, 0.055 + i * 0.115, z);
        };
        c(-0.4, -0.1, 5);
        c(0.34, -0.2, 3);
        c(0.05, 0.36, 2);
      }),
    'i',
  ],
  tile0: [150, emptyTile, 'i'],
  t_escola: [150, () => area('escola'), 'i'],
  t_museu: [150, () => area('museu'), 'i'],
  t_fabrica: [150, () => area('fabrica'), 'i'],
  t_ministerio: [150, () => area('ministerio', 2, 1.2), 'i'],
  t_quartel: [150, () => area('quartel', 3, 1.5), 'i'],
  t_praca: [150, () => area('praca', 3, 1.3), 'i'],
  p_quadra: [
    104,
    () => new Mb().add(slab(2, 0.2, 1.6, 0.2), C.stone, 0, -0.2, 0).piece(game('quadra', 1.6)),
    'i',
  ],
  p_escola: [
    104,
    () => new Mb().add(slab(2, 0.2, 1.6, 0.2), C.stone, 0, -0.2, 0).piece(game('universidade', 1.6)),
    'i',
  ],
  p_feira: [
    104,
    () => new Mb().add(slab(2, 0.2, 1.6, 0.2), C.stone, 0, -0.2, 0).piece(game('feira', 1.7)),
    'i',
  ],
  m_laboratorio: [140, () => area('laboratorio', 3, 1.3), 'i'],
  m_banco: [120, () => new Mb().piece(game('banco_central', 1.4)), 'i'],
  m_mina: [84, () => new Mb().piece(game('mineradora', 1.4)), 'i'],
  m_ambulancia: [84, () => new Mb().piece(modelGeometry('casa').clone()), 'i'],
  m_casas: [84, () => new Mb().piece(game('sobrado', 1.2)), 'i'],
  m_estadio: [84, () => new Mb().piece(game('estadio', 1.6)), 'i'],
  m_tribunal: [84, () => new Mb().piece(game('tribunal', 1.4)), 'i'],
  m_porto: [84, () => new Mb().piece(game('armazem', 1.5)), 'i'],
};
P.m_ambulancia = [84, () => new Mb().piece(game('pronto_socorro', 1.6)), 'i'];

/** O posto de saúde em nove momentos: cada dia de trabalho põe um punhado de peças, de baixo para cima. */
function stages(kind: string, n: number, at = Array.from({ length: n + 1 }, (_, i) => i)) {
  const g = game(kind, 2);
  const p = g.getAttribute('position');
  const parent = Array.from({ length: p.count / 3 }, (_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i]!)));
  const seen = new Map<string, number>();
  // Peças do montador vêm em sequência; pontos iguais ligam os triângulos da mesma peça.
  for (let t = 0; t < parent.length; t++)
    for (let k = 0; k < 3; k++) {
      const i = t * 3 + k;
      const key = [p.getX(i), p.getY(i), p.getZ(i)].map((q) => q.toFixed(4)).join();
      const o = seen.get(key);
      if (o === undefined) seen.set(key, t);
      else parent[root(t)] = root(o);
    }
  const parts = new Map<number, { y: number; tris: number[] }>();
  for (let t = 0; t < parent.length; t++) {
    const r = root(t);
    const q = parts.get(r) ?? { y: 9, tris: [] };
    for (let k = 0; k < 3; k++) q.y = Math.min(q.y, p.getY(t * 3 + k));
    q.tris.push(t);
    parts.set(r, q);
  }
  const l = [...parts.values()].sort((a, b) => a.y - b.y);
  const pick = (ps: typeof l) => {
    const o = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color', 'fx']) {
      const a = g.getAttribute(name);
      const s = a.itemSize;
      const out: number[] = [];
      for (const q of ps)
        for (const t of q.tris) out.push(...(a.array as Float32Array).slice(t * 3 * s, (t * 3 + 3) * s));
      o.setAttribute(name, new THREE.Float32BufferAttribute(out, s));
    }
    return o;
  };
  const cut = (i: number) => (i <= 0 ? 1 : Math.round(1 + ((l.length - 1) * i) / n));
  return at.map((q, i) => ({
    all: pick(l.slice(0, cut(q))),
    add: i ? pick(l.slice(cut(at[i - 1]!), cut(q))) : null,
  }));
}

// ---------- os dez estilos: as mesmas peças com outro material
const CENA = () => {
  const m = new Mb()
    .add(slab(6.4, 0.3, 3.9, 0.5), C.grass, 0, -0.3, 0)
    .add(slab(6.1, 0.4, 3.6, 0.6), C.dirt, 0, -0.68, 0);
  for (let i = 0; i < 6; i++)
    m.piece(
      modelGeometry('rua', 10)
        .clone()
        .translate(i - 3, 0, 0.75),
    );
  const poe = (k: string, w: number, x: number, z: number) => m.piece(game(k, w).translate(x, 0, z));
  poe('escola', 2, -1.8, -0.55);
  poe('sobrado', 1, 0.05, -0.6);
  poe('ministerio', 1.5, 1.7, -0.6);
  for (const [x, z] of [
    [-2.8, 0.45],
    [-0.6, -1.4],
    [0.75, 0.3],
    [2.8, 0.4],
    [2.7, -1.4],
  ] as const)
    m.tree(x, z, 1.1);
  for (const [x, z] of [
    [-2.9, -1.4],
    [0.9, -1.4],
    [-0.6, 0.4],
  ] as const)
    m.pine(x, z, 1.1);
  return m;
};
const PLACA = () => {
  const m = CENA();
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 9; j++)
      if (j < 5 || j > 7) m.cyl(0.11, 0.11, 0.09, C.grass, -3 + i * 0.4, 0, -1.75 + j * 0.42, 10);
  return m;
};
type Tinta = (c: THREE.Color, n: THREE.Vector3) => THREE.Color;
const perto = (l: string[]): Tinta => {
  const p = l.map((q) => new THREE.Color(q));
  return (c) => p.reduce((a, b) => (dist(b, c) < dist(a, c) ? b : a));
};
const dist = (a: THREE.Color, b: THREE.Color) => {
  const [x, y] = [a, b].map((q) => q.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace));
  const dh = Math.min(Math.abs(x!.h - y!.h), 1 - Math.abs(x!.h - y!.h));
  return dh * 4 * Math.min(x!.s, y!.s) + Math.abs(x!.s - y!.s) * 0.5 + Math.abs(x!.l - y!.l);
};
const hsl = (c: THREE.Color) => c.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
const brilho = (shininess: number, specular: string) => () =>
  new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess, specular });
interface Estilo {
  tinta?: Tinta;
  mat?: () => THREE.Material;
  k?: number;
  fio?: string;
  luz?: [number, number];
  sun?: string;
  cena?: () => Mb;
}
const ESTILOS: Record<string, Estilo> = {
  maquete: {},
  ilhas: {
    luz: [2.1, 2.1],
    sun: '#ffe3c4',
    tinta: (c) => {
      const q = hsl(c);
      return c.setHSL(q.h, Math.min(1, q.s * 1.25), Math.min(0.95, q.l * 0.82 + 0.16), THREE.SRGBColorSpace);
    },
  },
  gema: {
    k: 0.2,
    mat: brilho(60, '#8fa0ff'),
    luz: [1.1, 3.2],
    sun: '#ffffff',
    tinta: (c) => {
      const q = hsl(c);
      return q.s < 0.3 || q.l > 0.82
        ? c.setHSL(0.6, 0.45, 0.3 + q.l * 0.42, THREE.SRGBColorSpace)
        : c.setHSL(q.h > 0.2 && q.h < 0.42 ? 0.4 : q.h, 0.74, Math.min(0.44, q.l), THREE.SRGBColorSpace);
    },
  },
  origami: {
    k: 0.05,
    luz: [2.2, 1.7],
    fio: '#ffffff',
    tinta: (c) => c.lerp(new THREE.Color('#fff6ea'), 0.17),
  },
  tabuleiro: {
    k: 0.03,
    luz: [1.5, 2.3],
    tinta: perto(['#dcb684', '#c2493c', '#3f73ab', '#4f8f52', '#e6b040', '#3a302b', '#f0e0c2']),
  },
  encaixe: {
    k: 0,
    mat: brilho(90, '#777777'),
    luz: [1.8, 2.2],
    tinta: perto([
      '#f6f6f2',
      '#dc2a22',
      '#1464bf',
      '#27a348',
      '#ffd02a',
      '#2a2f38',
      '#8fd0f5',
      '#ff8d22',
      '#86cf3d',
      '#9c6440',
    ]),
    cena: PLACA,
  },
  azulejo: {
    k: 0,
    mat: () => new THREE.MeshBasicMaterial({ vertexColors: true }),
    tinta: (c, n) => {
      const q = hsl(c);
      const l = q.l;
      const ouro = q.s > 0.5 && q.h > 0.08 && q.h < 0.16;
      const f = n.y > 0.55 ? 0 : n.x > n.z ? 2 : 1;
      const t = ouro
        ? ['#ffd84a', '#f2b51d', '#c98a08']
        : l > 0.72
          ? ['#ffffff', '#dfeafb', '#9dbfec']
          : q.h > 0.2 && q.h < 0.45
            ? ['#6fc3b2', '#3d9c8c', '#23766c']
            : l < 0.33
              ? ['#1c3f8f', '#143074', '#0d2359']
              : ['#4f8fe6', '#2a66c9', '#17459c'];
      return c.set(t[f]!);
    },
  },
  planta: {
    k: 0,
    mat: () =>
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        polygonOffset: true,
        polygonOffsetFactor: 2,
        polygonOffsetUnits: 2,
      }),
    fio: '#bfe8ff',
    tinta: (c, n) => c.set(n.y > 0.55 ? '#1c5c9e' : n.x > n.z ? '#0c3565' : '#13487f'),
  },
  medalha: {
    k: 0.05,
    mat: brilho(38, '#ffe2a0'),
    luz: [1.2, 2.6],
    tinta: perto(['#e2b13c', '#a3322f', '#25457e', '#23694d', '#6f4d14', '#f0d389', '#b9c6d6']),
  },
  vidro: { luz: [1.8, 2.4] },
};
function pinta(g: G, e: Estilo): G {
  if (!e.tinta) return g;
  const o = g.clone();
  const c = o.getAttribute('color') as THREE.BufferAttribute;
  const p = o.getAttribute('position');
  const [q, a, b, d] = [new THREE.Color(), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  for (let i = 0; i < c.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    d.fromBufferAttribute(p, i + 2).sub(a);
    const n = b.cross(d).normalize();
    const t = e.tinta(q.setRGB(c.getX(i), c.getY(i), c.getZ(i)), n);
    for (let j = i; j < i + 3; j++) c.setXYZ(j, t.r, t.g, t.b);
  }
  return o;
}
const PASSOS = [3, 6, 7, 8];
function estilo(id: string) {
  const e = ESTILOS[id]!;
  pele = e.mat?.() ?? mat;
  fio = e.fio ?? null;
  hemi.intensity = e.luz?.[0] ?? 1.7;
  sun.intensity = e.luz?.[1] ?? 2.3;
  sun.color.set(e.sun ?? '#fff1d6');
  const out: Record<string, { w: number; h: number; url: string }> = {};
  const faz = (n: string, g: G, d: Dir, w: number, frame?: G) => {
    seed = 7;
    const q = pinta(g, e);
    out[n] = shoot(e.k === 0 ? q : facet(q, e.k ?? 0.045), d, w, frame);
  };
  for (const n of [
    'n_inicio',
    'n_mundo',
    'helmet',
    'n_governo',
    'n_cidadao',
    'n_mais',
    'coin',
    'heart',
    'heart0',
    'book',
    'dado',
    'gear',
    'hammer',
    'chat',
    'check',
    't_praca',
    'star',
  ]) {
    const [w, f, d] = P[n]!;
    faz(n, built(f()), d, w);
  }
  faz('cena', (e.cena ?? CENA)().build(), 'i', 340);
  const st = stages('posto_saude', 8, PASSOS);
  const full = st.at(-1)!.all;
  st.forEach((s, i) => {
    faz(`obra${i}`, s.all, 'i', 290, full);
    if (s.add) faz(`mais${i}`, s.add, 'i', 290, full);
  });
  return out;
}

const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
const DIRS: Record<Dir, THREE.Vector3> = {
  f: V(0, 0.12, 1).normalize(),
  q: V(0.34, 0.36, 1).normalize(),
  i: V(0.72, 0.82, 1).normalize(),
};
/** Fotografa uma peça justa no quadro. `frame` fixa o quadro para uma sequência. */
function shoot(g: G, dir: Dir, w: number, frame: G = g) {
  const d = DIRS[dir];
  const x = V(0, 0, 0)
    .crossVectors(V(0, 1, 0), d)
    .normalize();
  const y = V(0, 0, 0).crossVectors(d, x);
  const p = frame.getAttribute('position');
  const v = V(0, 0, 0);
  const b = [9e9, -9e9, 9e9, -9e9] as [number, number, number, number];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = v.dot(x);
    const c = v.dot(y);
    b[0] = Math.min(b[0], a);
    b[1] = Math.max(b[1], a);
    b[2] = Math.min(b[2], c);
    b[3] = Math.max(b[3], c);
  }
  const pad = (b[1] - b[0]) * 0.02;
  const W = b[1] - b[0] + pad * 2;
  const H = b[3] - b[2] + pad * 2;
  const pw = Math.round(w * 2);
  const ph = Math.round((pw * H) / W);
  renderer.setSize(pw, ph, false);
  cam.left = -W / 2;
  cam.right = W / 2;
  cam.top = H / 2;
  cam.bottom = -H / 2;
  cam.updateProjectionMatrix();
  const o = V(0, 0, 0)
    .addScaledVector(x, (b[0] + b[1]) / 2)
    .addScaledVector(y, (b[2] + b[3]) / 2);
  cam.position.copy(o).addScaledVector(d, 50);
  cam.lookAt(o);
  sun.position.set(o.x - 3.2, o.y + 6, o.z + 4.4);
  sun.target.position.copy(o);
  const s = sun.shadow.camera;
  [s.left, s.right, s.top, s.bottom, s.near, s.far] = [-3, 3, 3, -3, 0.1, 30];
  s.updateProjectionMatrix();
  const m = new THREE.Mesh(g, pele);
  m.castShadow = m.receiveShadow = true;
  if (fio)
    m.add(
      new THREE.LineSegments(new THREE.EdgesGeometry(g, 20), new THREE.LineBasicMaterial({ color: fio })),
    );
  scene.add(m);
  renderer.render(scene, cam);
  scene.remove(m);
  return { w, h: ph / 2, url: renderer.domElement.toDataURL('image/png') };
}

// ---------- fundos: um terreno facetado por área
const hill = (x: number, z: number) => Math.sin(x * 0.7 + 1.3) * 0.5 + Math.sin(z * 0.9 + x * 0.35) * 0.45;
interface Land {
  sky: [string, string];
  tones: string[];
  rough: number;
  far: number;
  step?: number;
  extra?: (m: Mb, y: (x: number, z: number) => number) => void;
}
const LANDS: Record<string, Land> = {
  inicio: {
    sky: ['#6fc0ec', '#d8f0f5'],
    tones: [C.grass, C.grassDark, '#93cb62'],
    rough: 0.35,
    far: 1.6,
    extra: (m, y) => {
      for (let i = 0; i < 26; i++) {
        const x = -8 + rnd() * 16;
        const z = -9 - rnd() * 5;
        if (i % 3) m.pine(x, z, 2 + rnd(), y(x, z));
        else m.tree(x, z, 2.2, y(x, z));
      }
      (['sobrado', 'escola', 'casa_grande', 'loja'] as const).forEach((k, i) => {
        const x = -4.4 + i * 3;
        m.piece(game(k, 1.9).translate(x, y(x, -8.2) + 0.05, -8.2));
      });
    },
  },
  plano: { sky: ['#3aa6d6', '#3aa6d6'], tones: ['#4fbbe3', '#46b2dc', '#58c4ea'], rough: 0.2, far: 0 },
  governo: {
    sky: ['#7fb4e6', '#e8f1f7'],
    tones: ['#d9d4c7', '#cfc9ba', '#e2ddd0'],
    rough: 0.05,
    far: 0.2,
    extra: (m, y) => {
      m.piece(game('congresso', 6.4).translate(0.2, y(0, -9), -9));
      for (const x of [-4.6, -3.9, 4.2, 4.9]) m.tree(x, -8, 2.2, 0);
    },
  },
  cidadao: {
    sky: ['#f4a56c', '#fde3b0'],
    tones: ['#b9d46a', '#a9c65c', '#c6dd7c'],
    rough: 0.4,
    far: 2.4,
    extra: (m, y) => {
      for (let i = 0; i < 16; i++) {
        const x = -8 + rnd() * 16;
        const z = -10 - rnd() * 4;
        m.pine(x, z, 2 + rnd() * 1.4, y(x, z));
      }
    },
  },
  mais: {
    sky: ['#7d7fd0', '#e9c9de'],
    tones: ['#e3cd97', '#d9c088', '#ecd9a6'],
    rough: 0.45,
    far: 4.2,
    extra: (m, y) => {
      for (let i = 0; i < 8; i++) {
        const x = -7 + i * 2 + rnd();
        const z = -12 - rnd() * 2;
        const h = 2.6 + rnd() * 2.4;
        m.cone(1.7 + rnd(), h, i % 2 ? '#a88fc4' : '#957bb4', x, y(x, z) - 1, z, 5);
        m.cone(0.62, h * 0.32, C.white, x, y(x, z) - 1 + h * 0.7, z, 5);
      }
    },
  },
  mesa: {
    sky: ['#8a5f3d', '#8a5f3d'],
    tones: ['#96683f', '#8c603a', '#a07048'],
    rough: 0.12,
    far: 0,
    step: 1.5,
  },
};
function land(name: string) {
  const L = LANDS[name]!;
  seed = 31 + name.length * 17;
  const st = L.step ?? 1.15;
  const y = (x: number, z: number) =>
    hill(x, z) * L.rough + Math.max(0, (-z - 7) / 5) * L.far * (0.7 + 0.3 * Math.sin(x));
  const pt: THREE.Vector3[][] = [];
  for (let j = 0; j <= 26; j++)
    pt.push(
      Array.from({ length: 21 }, (_, i) => {
        const x = (i - 10) * st + (rnd() - 0.5) * st * 0.6;
        const z = (j - 18) * st * 0.9 + (rnd() - 0.5) * st * 0.6;
        return V(x, y(x, z) + (rnd() - 0.5) * L.rough * 0.9, z);
      }),
    );
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  for (let j = 0; j < 26; j++)
    for (let i = 0; i < 20; i++) {
      const [a, b, d, e] = [pt[j]![i]!, pt[j]![i + 1]!, pt[j + 1]![i]!, pt[j + 1]![i + 1]!];
      for (const t of (i + j) % 2
        ? [
            [a, d, b],
            [b, d, e],
          ]
        : [
            [a, d, e],
            [a, e, b],
          ]) {
        c.set(L.tones[Math.floor(rnd() * L.tones.length)]!);
        for (const q of t) {
          pos.push(q!.x, q!.y, q!.z);
          col.push(c.r, c.g, c.b);
        }
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const s = new THREE.Scene();
  s.background = null;
  s.add(new THREE.HemisphereLight('#ffffff', '#8b9a86', 1.6));
  const l = new THREE.DirectionalLight('#fff1d6', 2.1);
  l.position.set(-7, 9, 4);
  l.castShadow = true;
  l.shadow.mapSize.set(2048, 2048);
  Object.assign(l.shadow.camera, { left: -14, right: 14, top: 16, bottom: -16, far: 50 });
  l.shadow.normalBias = 0.05;
  s.add(l, l.target);
  l.target.position.set(0, 0, -4);
  const add = (q: G) => {
    const m = new THREE.Mesh(q, mat);
    m.castShadow = m.receiveShadow = true;
    s.add(m);
  };
  add(g);
  if (L.extra) {
    const m = new Mb();
    L.extra(m, y);
    add(m.build());
  }
  const w = 780;
  const h = 1688;
  renderer.setSize(w, h, false);
  const k = new THREE.PerspectiveCamera(46, w / h, 0.1, 100);
  if (L.far) {
    k.position.set(0, 7.4, 8.4);
    k.lookAt(0, -0.6, -1.4);
  } else {
    k.position.set(0, 14, 2);
    k.lookAt(0, 0, -2.4);
  }
  renderer.render(s, k);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const x = cv.getContext('2d')!;
  const gr = x.createLinearGradient(0, 0, 0, 420);
  gr.addColorStop(0, L.sky[0]);
  gr.addColorStop(1, L.sky[1]);
  x.fillStyle = gr;
  x.fillRect(0, 0, w, h);
  x.drawImage(renderer.domElement, 0, 0);
  return cv.toDataURL('image/webp', 0.8);
}

const built = (m: Mb | G) => (m instanceof Mb ? m.build() : m);
Object.assign(window, {
  estilos: Object.keys(ESTILOS),
  estilo,
  sprites: () => {
    const out: Record<string, { w: number; h: number; url: string }> = {};
    for (const [k, [w, f, d]] of Object.entries(P)) {
      seed = 7;
      out[k] = shoot(facet(built(f()), 0.045), d, w);
    }
    const st = stages('posto_saude', 8);
    const full = st[8]!.all;
    st.forEach((s, i) => {
      out[`obra${i}`] = shoot(s.all, 'i', 290, full);
      if (s.add) out[`mais${i}`] = shoot(s.add, 'i', 290, full);
    });
    return out;
  },
  fundos: Object.keys(LANDS),
  land,
});
export { area, coin, DIRS, facet, game, gemStar, mat, poly, renderer, shoot, slab, stages, V };
