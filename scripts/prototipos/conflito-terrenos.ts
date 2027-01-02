// Os seis terrenos por dentro e as habilidades que mudam a batalha (doc 59). Só para as imagens do plano.
import * as THREE from 'three';
import { ball, box, cyl, mat, mesh, put, rod } from '../../apps/web/src/arcade/kit';
import { OURO, RUBRO, sorte, type Campo, type P, type Terreno } from './conflito-pecas';

const PI = Math.PI;
type Cam = { de: [number, number, number]; para: [number, number, number]; fov: number };

/** Plantação: faixas altas que escondem a tropa. */
function roca(c: Campo, x: number, z: number, w: number, d: number, cor = '#e3b94a') {
  for (let i = 0; i < d / 0.42; i++)
    for (let k = 0; k < w / 0.5; k++) {
      const [a, b] = [x - w / 2 + 0.25 + k * 0.5, z - d / 2 + 0.2 + i * 0.42];
      c.por(box(0.46, 0.42 + sorte(i, k) * 0.16, 0.2, cor, 0.05), a, b, 0, 1, 0.22);
    }
}
function cerca(c: Campo, a: P, b: P) {
  const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8);
  const at = (i: number): [number, number, number] => {
    const [x, z] = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
    return [x, c.alt(x, z), z];
  };
  for (let i = 0; i <= n; i++) {
    const [x, y, z] = at(i);
    put(box(0.09, 0.62, 0.09, '#8a5f3d', 0.01), x, y + 0.31, z, c.g);
    if (i < n)
      for (const h of [0.25, 0.48]) {
        const q = at(i + 1);
        c.g.add(rod([x, y + h, z], [q[0], q[1] + h, q[2]], 0.035, '#a8764a'));
      }
  }
}
function tora(c: Campo, x: number, z: number, r: number, l = 2.6) {
  const t = new THREE.Group();
  put(cyl(0.2, 0.24, l, '#7a5235'), 0, 0.2, 0, t).rotation.z = PI / 2;
  for (const k of [-1, 1]) put(cyl(0.21, 0.21, 0.03, '#c79a62'), (k * l) / 2, 0.2, 0, t).rotation.z = PI / 2;
  c.por(t, x, z, r);
}
function palmeira(c: Campo, x: number, z: number, h = 2) {
  const p = new THREE.Group();
  p.add(rod([0, 0, 0], [0.25, h, 0], 0.09, '#a07a4c'));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    p.add(rod([0.25, h, 0], [0.25 + Math.cos(a) * 0.55, h + 0.16, Math.sin(a) * 0.55], 0.08, '#4d9a4c'));
    p.add(
      rod(
        [0.25 + Math.cos(a) * 0.55, h + 0.16, Math.sin(a) * 0.55],
        [0.25 + Math.cos(a), h - 0.25, Math.sin(a)],
        0.06,
        '#5cae56',
      ),
    );
  }
  c.por(p, x, z, sorte(x) * 6);
}
function agua(c: Campo, x: number, z: number, r: number, y = 0.06, sx = 1) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(r, 40).rotateX(-PI / 2),
    new THREE.MeshLambertMaterial({ color: '#4fb7e0', transparent: true, opacity: 0.92 }),
  );
  m.scale.x = sx;
  put(m, x, c.alt(x, z) + y, z, c.g);
}
/** Morro de lados retos e topo plano, para o deserto e a montanha. */
function mesa(c: Campo, x: number, z: number, r: number, h: number, cor: string) {
  put(
    mesh(new THREE.CylinderGeometry(r * 0.8, r, h, 8), mat(cor, { flatShading: true })),
    x,
    h / 2 - 0.1,
    z,
    c.g,
  );
}
const pel = (c: Campo, x: number, z: number, n = 8, r = PI, cor = OURO) =>
  c.pelotao(x, z, r, cor, n, 'combate');
const ini = (c: Campo, x: number, z: number, n = 6, r = 0) => c.pelotao(x, z, r, RUBRO, n, 'combate');
const fundo = (c: Campo, kind: string, n: number, z = -9.4) =>
  c.bosque(n, (x, b) => b < z || (Math.abs(x) > 13.5 && b < 9), kind);

export const TERRENOS: Record<Terreno, (c: Campo) => void> = {
  // Rio com ponte e passagem rasa, plantações que escondem, sítio e um morro para tomar.
  planicie(c) {
    const rio = (x: number) => 1.1 + Math.sin(x * 0.32) * 0.8;
    c.rio = rio;
    c.relevo = [[7.4, -4.8, 4, 1.7]];
    c.manchas = [
      [-6.6, 5.6, 5.4, 3.8, '#c9a65a'],
      [-1.2, -5.6, 5, 3, '#c9a65a'],
    ];
    c.chao([
      [
        [0.8, 13],
        [0.8, 6],
        [1, 1],
        [2, -3],
        [6.4, -4.4],
      ],
      [
        [1.4, -1.6],
        [-6.2, -3],
        [-9, -6],
      ],
    ]);
    c.ponte(1, rio(1), 3.6, 0);
    for (let i = 0; i < 7; i++) {
      const z = rio(-8.4) - 1.4 + i * 0.46;
      put(cyl(0.34, 0.38, 0.5, '#b5b1a8'), -8.4 + (i % 2) * 0.5, -0.2, z, c.g);
    }
    roca(c, -6.6, 5.6, 5, 3.4);
    roca(c, -1.2, -5.6, 4.6, 2.6);
    c.casa('armazem', -7.6, -4.9, 0, 1.5);
    c.casa('casa_grande', -10.6, -4.4, 0, 1.5);
    cerca(c, [-11.6, -2.4], [-5.4, -2]);
    cerca(c, [-3.4, 7.8], [-3.4, 3.6]);
    for (const [x, z] of [
      [4.2, 5.6],
      [5, 6.2],
      [9.4, 4.6],
    ] as P[])
      c.por(cyl(0.42, 0.42, 0.7, '#dcb75c'), x, z, 0.6, 1, 0.42).rotation.z = PI / 2;
    c.bandeira(7.6, -5.4, RUBRO, 2.6);
    c.sacos(7, -3.7, 6, 0);
    ini(c, 7.4, -4.8, 6);
    ini(c, -5.8, -3.8, 4);
    pel(c, -6.4, 5.4, 6);
    pel(c, 1, 5.2, 4);
    c.carro('blindada', 6.8, 5.4, PI, OURO, true);
    fundo(c, 'arvore', 80);
    c.mata([
      [11.4, 0.6, 0.9, 'arvore'],
      [10.6, 7, 0.8, 'arvore'],
      [-11.6, 7.4, 0.9, 'arvore'],
    ]);
  },
  // Garganta com ponte, dois platôs em alturas diferentes e pedras que rolam.
  montanha(c) {
    c.relevo = [
      [-7.4, -3.6, 5.2, 2.6],
      [7.8, -1.4, 5, 3.4],
      [-9, 5.6, 3.6, 1.3],
    ];
    c.rio = (x) => 2.2 + Math.sin(x * 0.4) * 0.6;
    c.manchas = [];
    c.chao([
      [
        [1, 13],
        [0.6, 6],
        [0.2, 2.2],
        [0.4, -2],
        [-1, -6],
        [1, -10],
      ],
      [
        [0.4, -2],
        [3, -4.6],
        [6.8, -3],
      ],
    ]);
    c.ponte(0.2, 2.3, 3.6, 0);
    c.canhao(6.8, -0.4, -0.4, RUBRO);
    c.sacos(6.3, 0.5, 5, -0.4);
    ini(c, 8.4, -1.6, 4, -0.5);
    c.torre(-6.4, -3);
    ini(c, -7.9, -3.6, 4, 0.4);
    ini(c, 0, -5, 6);
    c.sacos(-0.1, -3.9, 6, 0);
    for (let i = 0; i < 12; i++)
      c.pedra(2.6 + sorte(i) * 3.4, 0.2 - sorte(i, 2) * 4.6, 0.25 + sorte(i, 3) * 0.55);
    for (let i = 0; i < 9; i++)
      c.pedra(-3.8 - sorte(i, 5) * 2, 0.6 - sorte(i, 6) * 5, 0.25 + sorte(i, 7) * 0.5);
    for (let i = 0; i < 11; i++) {
      const [x, z] = [-9.6 + sorte(i, 21) * 4.6 + (i % 2) * 15, -5.6 + sorte(i, 22) * 4.6];
      const n = c.por(ball(0.5 + sorte(i, 23) * 0.5, '#f5f7fa'), x, z);
      n.scale.y = 0.16;
    }
    pel(c, -7.4, 5.2, 4, PI);
    pel(c, 0.6, 5.4, 8);
    c.canhao(5, 5.8, PI + 0.3, OURO);
    c.pelotao(4.9, 6.8, PI, OURO, 3, 'parado');
    for (let i = 0; i < 15; i++)
      c.monte(-34 + i * 4.9, -12.5 - sorte(i) * 2.5, 3 + sorte(i, 1) * 1.4, 6 + sorte(i, 2) * 2);
    c.mata([
      [-11.6, 1, 0.9],
      [11.6, 5, 1],
      [9.8, 6.6, 0.8],
      [-4, 7.6, 0.7],
      [-12.4, -1, 1],
      [3, -7.6, 0.8],
      [-3.2, -7.8, 0.9],
    ]);
  },
  // Clareiras ligadas por trilhas, riacho com tora, lama e casas nas árvores.
  floresta(c) {
    const rio = (x: number) => -0.4 + Math.sin(x * 0.55) * 1.5;
    c.rio = rio;
    c.chao([
      [
        [-5.6, 12],
        [-5.4, 5.6],
        [-3.4, -0.6],
        [-1.4, -5.4],
      ],
      [
        [-5.4, 5.6],
        [3.4, 5],
        [7, 0.4],
        [6.6, -4.6],
        [-1.4, -5.4],
      ],
    ]);
    tora(c, -3.2, rio(-3.2) + 0.2, PI / 2 - 0.2, 4);
    tora(c, -2.7, rio(-2.7) + 0.2, PI / 2 - 0.2, 4);
    c.ponte(6.9, rio(6.9), 3.4, 0.2);
    for (const [x, z, r] of [
      [0.4, 3.2, 0.5],
      [-7.4, 2.4, -0.4],
      [3.4, -3.4, 0.2],
    ] as const)
      tora(c, x, z, r);
    const claro: [number, number, number][] = [
      [-5.4, 5.6, 2.5],
      [3.6, 5.2, 2.3],
      [6.8, 0.3, 1.9],
      [-1.4, -5.4, 2.6],
      [6.6, -4.6, 2.2],
      [-3.4, -0.6, 1.7],
    ];
    c.bosque(150, (x, z) => (z < -8.4 || Math.abs(x) > 12) && z < 8.6, 'pinheiro', 1);
    c.bosque(
      62,
      (x, z) =>
        Math.abs(x) < 12 && z > -8.4 && z < 8 && claro.every(([a, b, r]) => Math.hypot(x - a, z - b) > r),
      'pinheiro',
      0.72,
      9,
    );
    for (const k of [31, 47])
      c.bosque(
        40,
        (x, z) =>
          Math.abs(x) < 12 && z > -8.4 && z < 8 && claro.every(([a, b, r]) => Math.hypot(x - a, z - b) > r),
        'pinheiro',
        0.85,
        k,
      );
    c.torre(-3, -6.4);
    c.barraca(-0.4, -6.4, -0.2, 1, '#8b4a45');
    ini(c, -1.5, -4.7, 6);
    ini(c, 6.6, -4.4, 4, -0.4);
    pel(c, -5.4, 5.4, 8);
    pel(c, 3.6, 5.2, 4);
    pel(c, 6.8, 1, 4);
  },
  // Oásis no centro, ruínas, paredões que formam corredores e dunas.
  deserto(c) {
    c.relevo = [
      [-9, 5, 4, 1],
      [8.8, 6, 4.4, 1.2],
      [2, -8.4, 5, 1.2],
    ];
    c.manchas = [];
    c.chao([
      [
        [-1, 13],
        [-1.6, 6],
        [-5, 1],
        [-3, -4],
        [0, -6],
      ],
      [
        [-1.6, 6],
        [5, 2.6],
        [5.6, -3],
        [0, -6],
      ],
    ]);
    agua(c, 0.6, 0.4, 1.9, 0.08, 1.35);
    for (const [x, z, h] of [
      [-1.9, 1.7, 2.1],
      [2.9, 1.8, 1.8],
      [3.3, -0.6, 2.2],
      [-1.6, -0.9, 1.7],
      [0.8, -1.7, 2],
    ] as const)
      palmeira(c, x, z, h);
    for (const [x, z, r, h] of [
      [-9, -1.4, 2.2, 2.6],
      [-7.4, -4.4, 1.7, 2],
      [9.4, -0.8, 2.1, 3],
      [8.4, -4.6, 1.6, 1.8],
      [-11.5, 1.8, 1.6, 1.8],
    ] as const) {
      mesa(c, x, z, r, h, '#c08a55');
      put(
        mesh(new THREE.CylinderGeometry(r * 0.74, r * 0.8, 0.3, 8), mat('#d9a86c', { flatShading: true })),
        x,
        h,
        z,
        c.g,
      );
    }
    // Ruínas
    for (let i = 0; i < 8; i++) {
      const [x, z, h] = [
        3.4 + (i % 4) * 1.1,
        -5.6 - Math.floor(i / 4) * 1.7,
        [1.8, 0.8, 1.8, 1.3, 1.8, 1.8, 0.6, 1.8][i]!,
      ];
      c.por(cyl(0.2, 0.24, h, '#e8d3a2'), x, z, 0, 1, h / 2);
      c.por(box(0.58, 0.16, 0.58, '#d8c08c', 0.02), x, z, 0, 1, h);
    }
    c.por(box(1.7, 0.22, 0.5, '#d8c08c', 0.02), 3.95, -7.3, 0, 1, 1.95);
    c.barraca(-1, -6.6, 0.2, 1.1, '#b98d5a');
    c.bandeira(0.6, -6.6, RUBRO, 2.6);
    ini(c, 5.4, -4.4, 6);
    ini(c, -2.6, -4.4, 4, 0.3);
    c.sacos(-2.5, -3.5, 5, 0.2);
    pel(c, -5, 2.6, 6);
    c.carro('motorizada', -1.6, 6, PI, OURO, true);
    c.carro('mecanizada', 4.6, 4, PI - 0.4, OURO, true);
    for (let i = 0; i < 9; i++) c.monte(-32 + i * 8, -14 - sorte(i) * 2, 5, 3.4 + sorte(i, 2), false);
  },
  // Quarteirões, praça, barricadas e prédios que servem de abrigo.
  cidade(c) {
    c.manchas = [
      [0, 0.4, 5, 4.4, '#d7d2c2'],
      [-7.4, 0.2, 6.6, 4.4, '#a9b98f'],
      [7.4, 0.2, 6.6, 4.4, '#a9b98f'],
      [-7.4, -6.2, 6.6, 4, '#a9b98f'],
      [7.4, -6.2, 6.6, 4, '#a9b98f'],
      [-7.4, 6.4, 6.6, 4, '#a9b98f'],
      [7.4, 6.4, 6.6, 4, '#a9b98f'],
    ];
    const ruas: P[][] = [
      [
        [-3.3, 13],
        [-3.3, -14],
      ],
      [
        [3.3, 13],
        [3.3, -14],
      ],
      [
        [-20, 3.3],
        [20, 3.3],
      ],
      [
        [-20, -3.1],
        [20, -3.1],
      ],
    ];
    c.alt = (x, z) => (z < -10 ? (-z - 10) * 0.05 : 0) + x * 0;
    c.chao(ruas);
    const l: [string, number, number, number?][] = [
      ['casa_grande', -8.8, 0.4],
      ['escola_tecnica', -5.9, 0.2, 1.3],
      ['casa_grande', 5.8, 0.4],
      ['armazem', 9, 0.2, 1.5],
      ['casa_grande', -9, -6.2],
      ['casa_grande', -6, -6.4],
      ['banco_central', 7.4, -6.6, 1.7],
      ['posto_saude', 0, -6.8, 1.5],
      ['casa_grande', -9.4, 6.8],
      ['casa_grande', 9.4, 6.6],
      ['teatro', 0, -12, 2],
      ['casa_grande', -8, -12],
      ['casa_grande', 8, -12],
      ['armazem', -14, -3],
      ['casa_grande', 14, -4],
      ['casa_grande', 14, 2],
    ];
    for (const [k, x, z, e] of l) c.casa(k, x, z, 0, e ?? 1.75);
    // Fonte da praça
    c.por(cyl(1, 1.05, 0.34, '#b8bcc4'), 0, 0.4, 0, 1, 0.17);
    c.por(cyl(0.86, 0.86, 0.05, '#4fb7e0'), 0, 0.4, 0, 1, 0.34);
    c.por(cyl(0.14, 0.2, 0.9, '#d9dde4'), 0, 0.4, 0, 1, 0.5);
    c.mata([
      [-1.9, 1.9, 0.5, 'arvore'],
      [1.9, 1.9, 0.5, 'arvore'],
      [-1.9, -1.2, 0.5, 'arvore'],
      [1.9, -1.2, 0.5, 'arvore'],
    ]);
    // Barricadas nas ruas
    for (const [x, z, r] of [
      [-3.3, -1.4, 0],
      [3.3, -5, 0],
      [-0.2, -3.1, PI / 2],
    ] as const) {
      c.sacos(x, z, 4, r);
      c.caixa(x + 0.6 * Math.cos(r), z + 0.55 + 0.6 * Math.sin(r), 0, 0.5, 0.3);
      c.tambor(x - 0.5, z + 0.5);
    }
    ini(c, -3.3, -2.8, 4);
    ini(c, 3.3, -6.4, 6);
    c.fumo(9, 1.8, 0, 6, '#5b5d63', 0.4, 2.2);
    pel(c, -3.3, 3.4, 6);
    pel(c, 5.9, 3.4, 4, PI + 0.8);
    c.carro('blindada', 3.3, 6.6, PI, OURO, true);
    pel(c, 0, 6.4, 8);
  },
  // Desembarque: barcos, areia, trincheira, penhasco com farol e um cais.
  costa(c) {
    c.relevo = [
      [8.4, -3.4, 5.2, 2.8],
      [-10, -4.6, 5, 1.6],
    ];
    c.chao(
      [
        [
          [-1.6, 5],
          [-1.4, -1],
          [0.4, -5],
          [-2, -12],
        ],
      ],
      true,
    );
    // Barcos do desembarque
    for (const [x, z, r] of [
      [-6.4, 8, 0.1],
      [1.4, 8.4, -0.08],
    ] as const) {
      const b = new THREE.Group();
      put(box(1.9, 0.6, 3.2, '#6d7888', 0.06), 0, 0.1, 0, b);
      put(box(1.5, 0.3, 2.7, '#3a4352', 0.03), 0, 0.3, 0, b);
      put(box(1.6, 0.08, 1.1, '#8f98a6', 0.02), 0, 0.04, -2, b).rotation.x = -0.24;
      put(box(0.8, 0.7, 0.6, OURO, 0.05), 0, 0.7, 1.1, b);
      put(b, x, -0.28, z, c.g).rotation.y = r;
    }
    // Cais
    for (let i = 0; i < 8; i++)
      put(box(1.3, 0.1, 0.5, i % 2 ? '#a8764a' : '#96683f', 0.01), 9.4, 0.25, 4 + i * 0.54, c.g);
    for (let i = 0; i < 4; i++)
      for (const k of [-0.6, 0.6]) put(cyl(0.09, 0.09, 1.4, '#7a5235'), 9.4 + k, -0.35, 4.2 + i * 1.1, c.g);
    // Obstáculos na areia
    for (let i = 0; i < 9; i++) {
      const o = new THREE.Group();
      for (const a of [0, 1, 2]) {
        const v = put(box(0.1, 1, 0.1, '#5d6676', 0.01), 0, 0.3, 0, o);
        v.rotation.set(a === 0 ? 0.9 : 0, 0, a === 1 ? 0.9 : a === 2 ? -0.9 : 0);
      }
      c.por(o, -9.4 + i * 1.95, 3.4 + (i % 2) * 0.9, i);
    }
    // Trincheira e abrigo
    for (let i = 0; i < 6; i++) if (i !== 3) c.sacos(-8 + i * 2.1, 0.4 + Math.sin(i) * 0.3, 6, 0);
    put(box(2.4, 1, 1.6, '#9a978f', 0.08), -4.6, c.alt(-4.6, -2.4) + 0.4, -2.4, c.g);
    put(box(1.7, 0.2, 0.1, '#23282f', 0.01), -4.6, c.alt(-4.6, -2.4) + 0.6, -1.6, c.g);
    // Farol
    const f = new THREE.Group();
    for (let i = 0; i < 4; i++)
      put(cyl(0.5 - i * 0.06, 0.56 - i * 0.06, 0.9, i % 2 ? '#c8483c' : '#f2f4f7'), 0, 0.45 + i * 0.9, 0, f);
    put(cyl(0.3, 0.3, 0.45, '#ffe58a'), 0, 3.8, 0, f);
    put(cyl(0.03, 0.42, 0.35, '#c8483c'), 0, 4.2, 0, f);
    c.por(f, 9, -4.2);
    c.canhao(7, -2.4, -0.3, RUBRO);
    ini(c, 8.4, -2.2, 3, -0.3);
    ini(c, -6.6, -0.6, 6);
    ini(c, 1, -0.8, 6);
    c.pelotao(-6.3, 5.3, PI, OURO, 8, 'marcha');
    c.pelotao(1.4, 5.6, PI, OURO, 8, 'marcha');
    c.explosao(-2.4, 0.1, 3.6, 0.7);
    for (const [x, z] of [
      [-10.6, 1, 0],
      [-2.6, -4, 0],
      [4, -5.6, 0],
      [3.4, 1.4, 0],
    ] as const)
      palmeira(c, x, z);
    fundo(c, 'arvore', 60);
  },
};

const beira = (x: number) => 0.9 + Math.sin(x * 0.32) * 0.8;
/** As imagens das habilidades que mudam a batalha. */
export const VIRADAS: Record<string, (c: Campo) => Cam> = {
  'v-muro'(c) {
    c.chao([
      [
        [0, 13],
        [0, -8],
      ],
    ]);
    c.muro([-6, -1.4], [-1.3, -1.4]);
    c.muro([1.3, -1.4], [6, -1.4]);
    c.carro('blindada', 0, -0.9, PI, OURO);
    for (let i = 0; i < 16; i++) {
      const p = c.por(
        box(0.24, 0.3, 0.5, '#a8a194', 0.02),
        (sorte(i) - 0.5) * 3,
        -1.2 - sorte(i, 2) * 2.2,
        i,
        1,
        0.15 + sorte(i, 3) * 1,
      );
      p.rotation.x = i;
    }
    c.fumo(-1.2, 0.1, -1.6, 5, '#d5cfc2', 0.4, 1);
    c.fumo(1.2, 0.1, -1.7, 5, '#d5cfc2', 0.4, 1);
    c.pelotao(0, 2.4, PI, OURO, 8, 'marcha', false);
    c.pelotao(-2.6, -4.4, 0.4, RUBRO, 4, 'combate', false);
    fundo(c, 'arvore', 50, -7);
    return { de: [-4.2, 4, 7], para: [0, 0.5, -1], fov: 38 };
  },
  'v-rio'(c) {
    c.rio = beira;
    c.chao();
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 7).rotateX(-PI / 2),
      new THREE.MeshLambertMaterial({ color: '#4fb7e0', transparent: true, opacity: 0.8 }),
    );
    put(m, 5, 0.16, -2.6, c.g);
    // Comporta
    for (const k of [-1.1, 1.1]) put(box(0.4, 2.4, 0.5, '#9a978f', 0.03), -3 + k, 0.7, beira(-3) - 1.4, c.g);
    put(box(1.9, 0.7, 0.16, '#5d6676', 0.02), -3, 1.6, beira(-3) - 1.4, c.g);
    put(box(2.8, 0.18, 0.7, '#8d867a', 0.02), -3, 1.95, beira(-3) - 1.4, c.g);
    for (let i = 0; i < 9; i++)
      put(
        ball(0.14 + sorte(i) * 0.16, '#eaf6fb'),
        -3.7 + sorte(i, 2) * 1.6,
        0.2,
        beira(-3) - 2 - sorte(i, 3) * 0.8,
        c.g,
      );
    c.carro('mecanizada', 2.6, -2.4, 0.4, RUBRO);
    c.pelotao(5, -3.4, 0, RUBRO, 4, 'marcha', false);
    for (const [x, z] of [
      [-3.7, 3.4],
      [-2.6, 3.7],
    ] as P[])
      c.heroi('recruta', x, z, PI, '#e08a2e', 1.35).pose({ right: [-0.2, 0.7, 0.1], left: [0.2, 0.7, 0.1] });
    fundo(c, 'arvore', 60, -7);
    return { de: [-4.6, 5, 8.6], para: [-0.4, 0.3, -0.8], fov: 38 };
  },
  'v-base'(c) {
    c.chao([
      [
        [0, 13],
        [0, -8],
      ],
    ]);
    c.muro([-3.4, -1.6], [-0.9, -1.6], '#c9a15f');
    c.muro([0.9, -1.6], [3.4, -1.6], '#c9a15f');
    c.muro([-3.4, -1.6], [-3.4, 2.4], '#c9a15f');
    c.muro([3.4, -1.6], [3.4, 2.4], '#c9a15f');
    c.torre(-2.6, -0.7, OURO);
    c.torre(2.6, -0.7, OURO);
    c.barraca(-1.7, 1.6, 0.2, 1);
    c.bandeira(0.2, 1, '#1f3a68', 2.6);
    c.caixa(1.6, 1.4);
    c.caixa(2.1, 1.5);
    for (const [x, z, a] of [
      [1.2, 0.2, 2.4],
      [-0.9, 0.2, -2.4],
    ] as const)
      c.heroi('recruta', x, z, a, '#e08a2e', 1.35).pose({
        right: [-0.08, 0.35, 0.24],
        left: [0.08, 0.35, 0.24],
        lean: 0.35,
      });
    c.pelotao(0, -0.4, PI, OURO, 4, 'combate', false);
    c.pelotao(-1.4, -5, 0, RUBRO, 6, 'combate', false);
    c.tiros([-1.2, -4.4], [0, -1], 4);
    fundo(c, 'arvore', 60, -7.4);
    return { de: [-4.8, 5.4, 7.4], para: [0, 0.6, -0.6], fov: 38 };
  },
  'v-bonecos'(c) {
    c.chao();
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Group();
      put(cyl(0.04, 0.04, 1, '#7a5235'), 0, 0.5, 0, b);
      put(cyl(0.18, 0.24, 0.5, '#dcb75c'), 0, 0.72, 0, b);
      put(cyl(0.035, 0.035, 0.9, '#7a5235'), 0, 0.86, 0, b).rotation.z = PI / 2;
      put(ball(0.17, '#e8cf8c'), 0, 1.13, 0, b);
      put(mesh(new THREE.SphereGeometry(0.2, 14, 8, 0, PI * 2, 0, 1.4), mat(OURO)), 0, 1.16, 0, b);
      c.por(b, -1 + (i % 3) * 0.9, 1.2 + Math.floor(i / 3) * 0.9, PI + (sorte(i) - 0.5) * 0.5);
    }
    c.sacos(0, 0.4, 7, 0);
    c.pelotao(-0.4, -3.8, 0, RUBRO, 8, 'combate', false);
    c.tiros([-0.4, -3.2], [0, 0.6], 6);
    c.mata([
      [4.4, -0.6, 0.8, 'arvore'],
      [5.4, 0.4, 0.7, 'arvore'],
      [5.6, -1.8, 0.8, 'arvore'],
      [4.8, -3.9, 0.7, 'arvore'],
    ]);
    c.pelotao(3.6, -2.4, -PI / 2 - 0.3, OURO, 4, 'combate', false);
    fundo(c, 'arvore', 60, -7);
    return { de: [-3.6, 4, 6.8], para: [1, 0.5, -0.8], fov: 38 };
  },
  'v-balao'(c) {
    c.rio = beira;
    c.chao();
    const b = new THREE.Group();
    const s = put(ball(1.5, '#f2f4f7'), 0, 3.4, 0, b);
    s.scale.set(1, 1.1, 1);
    const f = put(ball(1.53, OURO), 0, 3.4, 0, b);
    f.scale.set(1, 0.34, 1);
    put(box(0.8, 0.5, 0.8, '#a8764a', 0.04), 0, 0.7, 0, b);
    for (const x of [-0.36, 0.36])
      for (const z of [-0.36, 0.36]) b.add(rod([x, 0.9, z], [x * 2.6, 2.3, z * 2.6], 0.02, '#5d4232'));
    c.por(b, -0.6, 0.6, 0, 1, 1.4);
    c.heroi('recruta', -0.6, 0.6, PI - 0.4, OURO, 1.1).position.y = 2;
    c.g.add(rod([-0.6, 2, 0.6], [-1.6, 0, 4], 0.025, '#5d4232'));
    c.anel(3.4, -2.8, 2, '#ffffff', 0.3);
    c.anel(-3.8, -2.8, 1.6, '#ffffff', 0.3);
    c.pelotao(3.4, -2.8, 0, RUBRO, 6, 'combate', false);
    c.pelotao(-3.8, -2.8, 0, RUBRO, 4, 'combate', false);
    c.pelotao(-2.4, 4, PI, OURO, 4, 'parado', false);
    fundo(c, 'arvore', 60, -7);
    return { de: [-3.4, 5.6, 11], para: [0, 1.9, -1], fov: 40 };
  },
  'v-tunel'(c) {
    c.chao();
    c.muro([-6, -0.4], [6, -0.4]);
    for (const [x, z] of [
      [-1.6, 2.4],
      [1.2, -2.6],
    ] as P[]) {
      c.por(cyl(0.75, 0.75, 0.08, '#2b2119'), x, z, 0, 1, 0.05);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * PI * 2;
        const t = c.por(ball(0.24, '#9c7446'), x + Math.cos(a) * 0.95, z + Math.sin(a) * 0.95);
        t.scale.y = 0.6;
      }
    }
    c.seta(
      [
        [-1.4, 1.5],
        [-0.4, 0],
        [0.8, -1.6],
      ],
      '#ffffff',
      0.3,
    );
    c.heroi('recruta', 1.2, -2.6, 2.6, OURO, 1.35).position.y = -0.35;
    c.heroi('recruta', 2.6, -3, 2.4, OURO, 1.35, true);
    c.heroi('recruta', 0.2, -3.6, 2.9, OURO, 1.35, true);
    c.heroi('recruta', -1.6, 2.4, PI, OURO, 1.35).position.y = -0.4;
    c.pelotao(-3.6, 3.4, PI - 0.8, OURO, 4, 'parado', false);
    c.pelotao(-3.6, -2.4, 0, RUBRO, 4, 'combate', false);
    fundo(c, 'arvore', 60, -7);
    return { de: [-3.8, 5.4, 7.4], para: [0, 0.2, -0.6], fov: 38 };
  },
};
