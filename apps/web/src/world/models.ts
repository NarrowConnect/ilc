import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FLAG, hash2, WATER } from './fx';

/**
 * Modelos do Mundo feitos em código: formas simples com cores chapadas (estilo cartoon flat).
 * Cada modelo ocupa a área [0, w] × [0, h] no plano X/Z (1 = um lote) e cresce para cima em Y.
 * Tudo vira uma única geometria com cor por vértice, para o mapa inteiro caber em poucas chamadas de desenho.
 */

export const C = {
  grass: '#9fd46b',
  grassDark: '#86c25a',
  dirt: '#b98a5e',
  dirtDark: '#8f6644',
  sand: '#ecd9a6',
  stone: '#e8e2d4',
  stoneDark: '#cfc6b3',
  asphalt: '#5d6878',
  sidewalk: '#d9d4c7',
  line: '#f7f3e6',
  cream: '#f6ecd6',
  white: '#fbfaf6',
  wallBlue: '#cfe3f2',
  wallPink: '#f4cfc5',
  wallYellow: '#f7e3a1',
  wallGreen: '#d5ecc6',
  roofRed: '#e2654c',
  roofBlue: '#4f7fc4',
  roofTeal: '#3aa39a',
  roofDark: '#4a4f63',
  navy: '#1f3a68',
  gold: '#f1bf3b',
  goldDark: '#c9952a',
  glass: '#7fc7e6',
  glassDark: '#4f93b8',
  window: '#43658f',
  door: '#7a5235',
  wood: '#8a5f3d',
  leaf: '#5dbb57',
  leafDark: '#3f9a48',
  leafLight: '#7fd16a',
  pine: '#2f8a5a',
  water: '#58c4ea',
  waterDeep: '#3aa6d6',
  red: '#e0524a',
  orange: '#f08a3c',
  purple: '#9a7ad6',
  pink: '#f27fa6',
  metal: '#9aa5b5',
  dark: '#2c3442',
  court: '#5fae6e',
};

const tmp = new THREE.Color();

/** Vidros e lâmpadas que acendem à noite: chance de estar aceso e força. */
const GLOW: Record<string, [number, number]> = {
  [C.window]: [0.62, 0.95],
  [C.glass]: [0.7, 0.5],
  [C.glassDark]: [0.6, 0.8],
};
const WATERS: string[] = [C.water, C.waterDeep];

/** O que a peça faz com o vento e a noite (`fx.ts`). `sway` decide por vértice; sem ele, vale a cor. */
type Sway = (x: number, y: number, z: number) => number;

function paint(g: THREE.BufferGeometry, hex: string, sway?: Sway, glow?: number): THREE.BufferGeometry {
  const geo = g.index ? g.toNonIndexed() : g;
  if (geo.getAttribute('uv')) geo.deleteAttribute('uv');
  if (geo.getAttribute('uv1')) geo.deleteAttribute('uv1');
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  tmp.set(hex);
  const n = geo.getAttribute('position').count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    c[i * 3] = tmp.r;
    c[i * 3 + 1] = tmp.g;
    c[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const p = geo.getAttribute('position');
  const fx = new Float32Array(n * 2);
  const lamp = GLOW[hex];
  const lit =
    glow ??
    (lamp && hash2(p.getX(0) * 9, p.getZ(0) * 9, p.getY(0) * 9) < lamp[0]
      ? lamp[1] * (0.75 + 0.25 * hash2(p.getX(0), p.getY(0), 3))
      : 0);
  const water = WATERS.includes(hex) ? WATER : 0;
  for (let i = 0; i < n; i++) {
    fx[i * 2] = sway ? sway(p.getX(i), p.getY(i), p.getZ(i)) : water;
    fx[i * 2 + 1] = lit;
  }
  geo.setAttribute('fx', new THREE.BufferAttribute(fx, 2));
  return geo;
}

/** Montador de modelos: x/z são o centro da peça; y é a base. */
export class Mb {
  private parts: THREE.BufferGeometry[] = [];

  add(
    g: THREE.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    fx: { sway?: Sway; glow?: number } = {},
  ): this {
    if (rotY) g.rotateY(rotY);
    g.translate(x, y, z);
    this.parts.push(paint(g, color, fx.sway, fx.glow));
    return this;
  }

  box(w: number, h: number, d: number, color: string, x: number, y: number, z: number, rotY = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(0, h / 2, 0);
    return this.add(g, color, x, y, z, rotY);
  }

  cyl(rTop: number, rBottom: number, h: number, color: string, x: number, y: number, z: number, seg = 12) {
    const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
    g.translate(0, h / 2, 0);
    return this.add(g, color, x, y, z);
  }

  cone(r: number, h: number, color: string, x: number, y: number, z: number, seg = 8) {
    return this.cyl(0, r, h, color, x, y, z, seg);
  }

  /** Esfera facetada (copas de árvore, detalhes). */
  ball(r: number, color: string, x: number, y: number, z: number, detail = 0) {
    return this.add(new THREE.IcosahedronGeometry(r, detail), color, x, y, z);
  }

  dome(r: number, color: string, x: number, y: number, z: number, seg = 14) {
    return this.add(
      new THREE.SphereGeometry(r, seg, Math.max(4, seg / 2), 0, Math.PI * 2, 0, Math.PI / 2),
      color,
      x,
      y,
      z,
      0,
      { glow: 0 },
    );
  }

  /** Telhado de duas águas: cumeeira ao longo de X (ou Z com alongZ). */
  gable(w: number, h: number, d: number, color: string, x: number, y: number, z: number, alongZ = false) {
    const len = alongZ ? d : w;
    const span = alongZ ? w : d;
    const shape = new THREE.Shape();
    shape.moveTo(-span / 2, 0);
    shape.lineTo(span / 2, 0);
    shape.lineTo(0, h);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false });
    g.translate(0, 0, -len / 2);
    if (!alongZ) g.rotateY(Math.PI / 2);
    return this.add(g, color, x, y, z);
  }

  /** Janelas nas quatro faces de um bloco centrado em (cx, cz). */
  windows(
    cx: number,
    cz: number,
    w: number,
    d: number,
    y0: number,
    floors: number,
    floorH: number,
    color = C.window,
    spacing = 0.26,
  ) {
    const t = 0.03;
    for (let f = 0; f < floors; f++) {
      const y = y0 + f * floorH + floorH * 0.3;
      const wh = floorH * 0.45;
      const nx = Math.max(1, Math.floor(w / spacing));
      const nz = Math.max(1, Math.floor(d / spacing));
      for (let i = 0; i < nx; i++) {
        const x = cx - w / 2 + (w / nx) * (i + 0.5);
        this.box(spacing * 0.5, wh, t, color, x, y, cz + d / 2);
        this.box(spacing * 0.5, wh, t, color, x, y, cz - d / 2);
      }
      for (let i = 0; i < nz; i++) {
        const z = cz - d / 2 + (d / nz) * (i + 0.5);
        this.box(t, wh, spacing * 0.5, color, cx + w / 2, y, z);
        this.box(t, wh, spacing * 0.5, color, cx - w / 2, y, z);
      }
    }
    return this;
  }

  /** Fileira de colunas ao longo de X, na frente (z) de um prédio. */
  columns(x0: number, x1: number, z: number, y: number, h: number, n: number, color = C.white, r = 0.045) {
    for (let i = 0; i < n; i++) this.cyl(r, r, h, color, x0 + ((x1 - x0) / (n - 1)) * i, y, z, 8);
    return this;
  }

  flag(x: number, z: number, y: number, h: number, color = C.navy, accent = C.gold) {
    this.cyl(0.018, 0.022, h, C.metal, x, y, z, 6);
    // Dividida ao longo do pano, para a onda correr do mastro até a ponta.
    const cloth = (w: number, hh: number, d: number, c: string, dy: number) =>
      this.add(new THREE.BoxGeometry(w, hh, d, 6, 1, 1), c, x + 0.15, y + h - dy, z, 0, {
        sway: (px) => FLAG + Math.max(0, (px - x) / 0.29),
      });
    cloth(0.28, 0.17, 0.015, color, 0.105);
    return cloth(0.08, 0.08, 0.02, accent, 0.105);
  }

  tree(x: number, z: number, s = 1, y = 0) {
    this.cyl(0.04 * s, 0.06 * s, 0.22 * s, C.wood, x, y, z, 6);
    const wind = { sway: (_x: number, py: number) => Math.max(0, py - y - 0.15 * s) };
    this.add(new THREE.IcosahedronGeometry(0.24 * s, 0), C.leaf, x, y + 0.36 * s, z, 0, wind);
    return this.add(
      new THREE.IcosahedronGeometry(0.16 * s, 0),
      C.leafLight,
      x + 0.08 * s,
      y + 0.5 * s,
      z + 0.05 * s,
      0,
      wind,
    );
  }

  pine(x: number, z: number, s = 1, y = 0) {
    this.cyl(0.04 * s, 0.05 * s, 0.14 * s, C.wood, x, y, z, 6);
    this.cone(0.26 * s, 0.34 * s, C.pine, x, y + 0.1 * s, z, 7);
    this.cone(0.19 * s, 0.3 * s, C.leafDark, x, y + 0.3 * s, z, 7);
    return this;
  }

  bench(x: number, z: number, rotY = 0) {
    const b = new Mb();
    b.box(0.26, 0.03, 0.08, C.wood, 0, 0.08, 0).box(0.26, 0.08, 0.02, C.wood, 0, 0.11, -0.04);
    b.box(0.02, 0.08, 0.08, C.dark, -0.11, 0, 0).box(0.02, 0.08, 0.08, C.dark, 0.11, 0, 0);
    const g = b.build();
    g.rotateY(rotY);
    g.translate(x, 0, z);
    this.parts.push(g);
    return this;
  }

  /** Junta uma peça já pronta (cor e `fx` incluídos). */
  piece(g: THREE.BufferGeometry): this {
    this.parts.push(g);
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts, false);
    if (!g) throw new Error('modelo vazio');
    return g;
  }
}

// ───────────────────────────── Moradia ─────────────────────────────

function casa() {
  return new Mb()
    .box(0.9, 0.04, 0.9, C.grassDark, 0.5, 0, 0.5)
    .box(0.62, 0.42, 0.5, C.wallPink, 0.5, 0.04, 0.45)
    .gable(0.7, 0.28, 0.58, C.roofRed, 0.5, 0.46, 0.45)
    .box(0.12, 0.22, 0.03, C.door, 0.5, 0.04, 0.71)
    .box(0.13, 0.12, 0.02, C.window, 0.32, 0.2, 0.71)
    .box(0.13, 0.12, 0.02, C.window, 0.68, 0.2, 0.71)
    .box(0.02, 0.12, 0.13, C.window, 0.76, 0.2, 0.45)
    .box(0.08, 0.16, 0.08, C.wallPink, 0.68, 0.6, 0.35)
    .box(0.12, 0.02, 0.12, C.sidewalk, 0.5, 0.04, 0.85);
}

function sobrado() {
  return new Mb()
    .box(0.9, 0.04, 0.9, C.grassDark, 0.5, 0, 0.5)
    .box(0.6, 0.78, 0.56, C.wallBlue, 0.5, 0.04, 0.46)
    .windows(0.5, 0.46, 0.6, 0.56, 0.04, 2, 0.38, C.window, 0.22)
    .box(0.66, 0.04, 0.62, C.white, 0.5, 0.42, 0.46)
    .gable(0.66, 0.26, 0.62, C.roofBlue, 0.5, 0.82, 0.46, true)
    .box(0.13, 0.24, 0.03, C.door, 0.5, 0.04, 0.75)
    .tree(0.15, 0.82, 0.6);
}

function residencial() {
  const m = new Mb().box(1.9, 0.04, 1.9, C.sidewalk, 1, 0, 1);
  const floors = 6;
  const fh = 0.34;
  m.box(1.3, floors * fh, 1.3, C.cream, 1, 0.04, 1).windows(
    1,
    1,
    1.3,
    1.3,
    0.04,
    floors,
    fh,
    C.glassDark,
    0.3,
  );
  for (let f = 1; f < floors; f++) m.box(1.4, 0.04, 1.4, C.white, 1, 0.04 + f * fh, 1);
  m.box(1.36, 0.08, 1.36, C.white, 1, 0.04 + floors * fh, 1)
    .box(0.4, 0.22, 0.4, C.stoneDark, 0.8, 0.12 + floors * fh, 0.8)
    .cyl(0.12, 0.12, 0.2, C.metal, 1.3, 0.12 + floors * fh, 1.25, 10)
    .box(0.26, 0.3, 0.04, C.glass, 1, 0.04, 1.66);
  return m.tree(0.2, 1.8, 0.6).tree(1.8, 0.2, 0.6);
}

// ───────────────────────────── Economia ─────────────────────────────

function loja() {
  const m = new Mb()
    .box(0.94, 0.04, 0.94, C.sidewalk, 0.5, 0, 0.5)
    .box(0.74, 0.5, 0.6, C.wallYellow, 0.5, 0.04, 0.45)
    .box(0.6, 0.24, 0.03, C.glass, 0.5, 0.06, 0.76)
    .box(0.78, 0.04, 0.64, C.white, 0.5, 0.54, 0.45);
  // Toldo listrado
  for (let i = 0; i < 6; i++) m.box(0.13, 0.03, 0.2, i % 2 ? C.white : C.red, 0.18 + i * 0.13, 0.36, 0.84);
  return m.box(0.4, 0.14, 0.04, C.navy, 0.5, 0.58, 0.72).box(0.12, 0.06, 0.05, C.gold, 0.5, 0.62, 0.73);
}

function escritorio() {
  const m = new Mb().box(0.94, 0.04, 0.94, C.sidewalk, 0.5, 0, 0.5);
  m.box(0.64, 1.7, 0.64, C.glass, 0.5, 0.04, 0.5);
  for (let i = 1; i < 8; i++) m.box(0.66, 0.035, 0.66, C.glassDark, 0.5, 0.04 + i * 0.21, 0.5);
  return m.box(0.68, 0.06, 0.68, C.white, 0.5, 1.74, 0.5).cyl(0.01, 0.01, 0.3, C.metal, 0.6, 1.8, 0.4, 4);
}

function mercado() {
  const m = new Mb()
    .box(1.94, 0.04, 1.94, C.stone, 1, 0, 1)
    .box(1.6, 0.6, 1.3, C.white, 1, 0.04, 0.9)
    .gable(1.7, 0.4, 1.4, C.roofTeal, 1, 0.64, 0.9)
    .box(0.6, 0.36, 0.03, C.glass, 1, 0.04, 1.56)
    .box(0.7, 0.16, 0.05, C.roofTeal, 1, 0.46, 1.57)
    .box(0.22, 0.1, 0.06, C.gold, 1, 0.49, 1.59);
  for (const [x, c] of [
    [0.25, C.orange],
    [0.42, C.red],
    [1.62, C.leaf],
    [1.78, C.gold],
  ] as const)
    m.box(0.14, 0.12, 0.14, C.wood, x, 0.04, 1.78).ball(0.05, c, x, 0.2, 1.78);
  return m;
}

function fabrica() {
  const m = new Mb()
    .box(1.94, 0.04, 1.94, C.stoneDark, 1, 0, 1)
    .box(1.5, 0.55, 1.2, C.wallBlue, 0.85, 0.04, 1.05);
  // Telhado em serra
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Shape();
    g.moveTo(-0.15, 0);
    g.lineTo(0.15, 0);
    g.lineTo(0.15, 0.25);
    g.closePath();
    const geo = new THREE.ExtrudeGeometry(g, { depth: 1.2, bevelEnabled: false });
    geo.translate(0, 0, -0.6);
    m.add(geo, i % 2 ? C.roofDark : C.metal, 0.25 + i * 0.4, 0.59, 1.05);
  }
  m.windows(0.85, 1.05, 1.5, 1.2, 0.04, 1, 0.5, C.glassDark, 0.3);
  // Chaminé listrada
  for (let i = 0; i < 5; i++)
    m.cyl(0.11, 0.12, 0.26, i % 2 ? C.white : C.red, 1.72, 0.04 + i * 0.26, 0.35, 10);
  return m.box(0.5, 0.3, 0.03, C.roofDark, 0.6, 0.04, 1.66);
}

// ───────────────────────────── Instituições ─────────────────────────────

function steps(m: Mb, cx: number, z: number, w: number, n = 3) {
  for (let i = 0; i < n; i++) m.box(w - i * 0.06, 0.04, 0.1, C.stone, cx, i * 0.04, z - i * 0.06);
}

function palacio() {
  const m = new Mb()
    .box(2.9, 0.04, 2.9, C.grassDark, 1.5, 0, 1.5)
    .box(1.2, 0.03, 0.75, C.stone, 1.5, 0.04, 2.55)
    .box(2.5, 0.16, 1.9, C.stoneDark, 1.5, 0.04, 1.3)
    .box(2.3, 0.62, 1.6, C.white, 1.5, 0.2, 1.25);
  steps(m, 1.5, 2.36, 1.1);
  m.windows(1.5, 1.25, 2.3, 1.6, 0.2, 2, 0.31, C.window, 0.28)
    .box(1.3, 0.05, 0.36, C.white, 1.5, 0.78, 2.14)
    .columns(0.92, 2.08, 2.18, 0.2, 0.58, 6, C.white, 0.05)
    .gable(1.3, 0.24, 0.4, C.white, 1.5, 0.83, 2.14)
    .box(2.4, 0.06, 1.7, C.stone, 1.5, 0.82, 1.25)
    .box(1.1, 0.34, 0.9, C.white, 1.5, 0.88, 1.15)
    .cyl(0.42, 0.42, 0.14, C.gold, 1.5, 1.22, 1.15, 18)
    .dome(0.4, C.roofBlue, 1.5, 1.36, 1.15, 18)
    .ball(0.05, C.gold, 1.5, 1.78, 1.15)
    .flag(0.35, 2.6, 0.04, 1.2);
  return m.tree(0.25, 0.3, 0.8).tree(2.75, 0.3, 0.8).tree(2.7, 2.65, 0.7);
}

function congresso() {
  const m = new Mb()
    .box(3.9, 0.04, 2.9, C.grassDark, 2, 0, 1.5)
    .box(3.3, 0.3, 2.1, C.white, 2, 0.04, 1.5)
    .box(3.4, 0.05, 2.2, C.stoneDark, 2, 0.34, 1.5);
  steps(m, 2, 2.66, 1.4, 4);
  m.windows(2, 1.5, 3.3, 2.1, 0.04, 1, 0.3, C.glassDark, 0.24);
  // Torres gêmeas ao fundo
  for (const x of [1.7, 2.3]) {
    m.box(0.36, 1.9, 0.5, C.white, x, 0.39, 0.85).windows(x, 0.85, 0.36, 0.5, 0.39, 8, 0.23, C.glass, 0.12);
  }
  m.box(0.6, 0.12, 0.3, C.white, 2, 1.6, 0.85);
  // Plenário: cúpula e rotunda
  m.cyl(0.62, 0.62, 0.12, C.stone, 1, 0.39, 1.7, 20)
    .dome(0.56, C.white, 1, 0.51, 1.7, 20)
    .ball(0.06, C.gold, 1, 1.07, 1.7)
    .cyl(0.62, 0.62, 0.12, C.stone, 3, 0.39, 1.7, 20)
    .cyl(0.58, 0.36, 0.36, C.white, 3, 0.51, 1.7, 20)
    .cyl(0.5, 0.5, 0.02, C.goldDark, 3, 0.87, 1.7, 20);
  return m.flag(0.3, 2.65, 0.04, 1.1).flag(3.7, 2.65, 0.04, 1.1, C.leafDark, C.gold);
}

function ministerio() {
  const m = new Mb()
    .box(1.94, 0.04, 1.94, C.stone, 1, 0, 1)
    .box(1.5, 1.1, 1.2, C.wallBlue, 1, 0.04, 0.85)
    .windows(1, 0.85, 1.5, 1.2, 0.04, 3, 0.36, C.window, 0.24)
    .box(1.6, 0.08, 1.3, C.white, 1, 1.14, 0.85)
    // Entrada com frontão
    .box(0.8, 0.04, 0.34, C.white, 1, 0.72, 1.6)
    .columns(0.66, 1.34, 1.66, 0.04, 0.68, 4, C.white, 0.04)
    .gable(0.86, 0.2, 0.38, C.white, 1, 0.76, 1.6)
    .box(0.22, 0.34, 0.03, C.door, 1, 0.04, 1.46)
    // Pasta de processos no telhado: símbolo do Despacho
    .box(0.36, 0.06, 0.26, C.gold, 1, 1.22, 0.75)
    .box(0.36, 0.02, 0.26, C.white, 1, 1.28, 0.75);
  return m.flag(0.2, 1.75, 0.04, 0.9).tree(1.8, 1.8, 0.6);
}

function escola() {
  const m = new Mb()
    .box(2.94, 0.04, 1.94, C.grassDark, 1.5, 0, 1)
    .box(2.4, 0.55, 0.9, C.wallYellow, 1.5, 0.04, 0.65)
    .windows(1.5, 0.65, 2.4, 0.9, 0.04, 1, 0.5, C.window, 0.3)
    .gable(2.5, 0.3, 1, C.roofRed, 1.5, 0.59, 0.65)
    // Torre do relógio
    .box(0.42, 1.0, 0.42, C.white, 1.5, 0.04, 0.95)
    .cyl(0.13, 0.13, 0.02, C.white, 1.5, 0.78, 1.17, 16)
    .box(0.02, 0.09, 0.01, C.dark, 1.5, 0.82, 1.19)
    .box(0.07, 0.02, 0.01, C.dark, 1.53, 0.86, 1.19)
    .cone(0.34, 0.34, C.roofRed, 1.5, 1.04, 0.95, 4)
    .box(0.24, 0.3, 0.03, C.door, 1.5, 0.04, 1.17)
    // Pátio com quadra e bandeira
    .box(1.2, 0.02, 0.6, C.sand, 0.75, 0.04, 1.55)
    .box(0.7, 0.02, 0.5, C.court, 2.35, 0.04, 1.55)
    .box(0.02, 0.025, 0.5, C.white, 2.35, 0.045, 1.55);
  return m.flag(2.8, 1.85, 0.04, 0.85).tree(0.2, 1.8, 0.6);
}

function museu() {
  const m = new Mb()
    .box(2.94, 0.04, 1.94, C.stone, 1.5, 0, 1)
    .box(2.5, 0.16, 1.4, C.stoneDark, 1.5, 0.04, 0.85)
    .box(2.3, 0.6, 1.1, C.cream, 1.5, 0.2, 0.75);
  steps(m, 1.5, 1.66, 1.5, 4);
  m.columns(0.65, 2.35, 1.4, 0.2, 0.56, 7, C.white, 0.055)
    .box(1.85, 0.06, 0.3, C.white, 1.5, 0.76, 1.42)
    .gable(1.85, 0.32, 0.36, C.white, 1.5, 0.82, 1.42)
    .box(2.4, 0.08, 1.2, C.white, 1.5, 0.8, 0.75)
    .box(0.24, 0.36, 0.03, C.door, 1.5, 0.2, 1.31)
    // Emblema dourado no frontão: símbolo da Memória dos Emblemas
    .cyl(0.08, 0.08, 0.02, C.gold, 1.5, 0.9, 1.61, 12)
    // Banners
    .box(0.12, 0.36, 0.02, C.purple, 0.85, 0.3, 1.32)
    .box(0.12, 0.36, 0.02, C.purple, 2.15, 0.3, 1.32);
  return m;
}

function arquivo() {
  const m = new Mb()
    .box(2.94, 0.04, 1.94, C.sidewalk, 1.5, 0, 1)
    .box(2.5, 0.12, 1.4, C.stoneDark, 1.4, 0.04, 0.85)
    // Bloco fechado, de poucas janelas: guarda papel.
    .box(2.3, 0.78, 1.15, '#d8cdb4', 1.4, 0.16, 0.8)
    .box(2.42, 0.08, 1.27, C.navy, 1.4, 0.94, 0.8)
    .box(1.5, 0.3, 0.75, '#c8bb9d', 1.4, 1.02, 0.75)
    .box(1.6, 0.06, 0.85, C.navy, 1.4, 1.32, 0.75);
  // Pilastras e frestas altas
  for (let i = 0; i < 7; i++) m.box(0.09, 0.78, 0.08, C.cream, 0.32 + i * 0.36, 0.16, 1.4);
  for (const x of [0.5, 0.86, 1.94, 2.3]) m.box(0.12, 0.34, 0.03, C.window, x, 0.42, 1.385);
  // Porta de cofre dourada
  m.box(0.62, 0.62, 0.1, C.dark, 1.4, 0.16, 1.42).add(
    new THREE.CylinderGeometry(0.23, 0.23, 0.06, 18).rotateX(Math.PI / 2),
    C.gold,
    1.4,
    0.46,
    1.49,
  );
  m.box(0.34, 0.04, 0.03, C.goldDark, 1.4, 0.44, 1.535).box(0.04, 0.34, 0.03, C.goldDark, 1.4, 0.29, 1.535);
  // Guarita com holofote e cancela
  m.box(0.34, 0.5, 0.34, C.white, 2.7, 0.04, 1.62)
    .box(0.36, 0.16, 0.36, C.glassDark, 2.7, 0.28, 1.62)
    .box(0.42, 0.06, 0.42, C.navy, 2.7, 0.54, 1.62)
    .cyl(0.02, 0.02, 0.3, C.metal, 2.7, 0.6, 1.62, 6)
    .ball(0.09, '#fff3b8', 2.7, 0.94, 1.62)
    .box(0.62, 0.04, 0.04, C.red, 2.2, 0.24, 1.74)
    .box(0.05, 0.24, 0.05, C.metal, 1.9, 0.04, 1.74);
  return m.tree(0.2, 1.7, 0.55);
}

function universidade() {
  const m = new Mb()
    .box(2.94, 0.04, 1.94, C.grassDark, 1.5, 0, 1)
    .box(2.7, 0.1, 1.4, C.stone, 1.5, 0.04, 0.85)
    // Alas laterais de tijolo
    .box(0.9, 0.6, 1.0, C.wallYellow, 0.65, 0.14, 0.8)
    .box(0.9, 0.6, 1.0, C.wallYellow, 2.35, 0.14, 0.8)
    .windows(0.65, 0.8, 0.9, 1.0, 0.14, 1, 0.42, C.window, 0.28)
    .windows(2.35, 0.8, 0.9, 1.0, 0.14, 1, 0.42, C.window, 0.28)
    .gable(1.0, 0.26, 1.1, C.roofRed, 0.65, 0.74, 0.8)
    .gable(1.0, 0.26, 1.1, C.roofRed, 2.35, 0.74, 0.8)
    // Biblioteca central com cúpula
    .box(1.1, 0.75, 1.1, C.cream, 1.5, 0.14, 0.8)
    .columns(1.0, 2.0, 1.4, 0.14, 0.62, 4, C.white, 0.05)
    .box(1.2, 0.06, 0.3, C.white, 1.5, 0.76, 1.38)
    .box(0.24, 0.34, 0.03, C.door, 1.5, 0.14, 1.36)
    .cyl(0.4, 0.46, 0.14, C.white, 1.5, 0.89, 0.8, 16)
    .dome(0.38, C.glassDark, 1.5, 1.03, 0.8);
  return m.tree(0.2, 1.75, 0.6).tree(2.8, 1.75, 0.6);
}

function laboratorio() {
  const m = new Mb()
    .box(1.94, 0.04, 1.94, C.stone, 1, 0, 1)
    .box(1.5, 0.7, 1.2, C.white, 1, 0.04, 0.85)
    .box(1.56, 0.06, 1.26, C.glassDark, 1, 0.5, 0.85)
    .windows(1, 0.85, 1.5, 1.2, 0.04, 2, 0.4, C.glass, 0.3)
    .box(1.6, 0.08, 1.3, C.navy, 1, 0.74, 0.85)
    .box(0.34, 0.4, 0.03, C.door, 1, 0.04, 1.46)
    // Tubo de ensaio e antena no telhado
    .cyl(0.05, 0.05, 0.5, C.glass, 0.55, 0.82, 0.85, 10)
    .cyl(0.02, 0.02, 0.6, C.dark, 1.5, 0.82, 0.55, 8)
    .dome(0.08, C.gold, 1.5, 1.42, 0.55);
  // Símbolo do átomo: anel dourado com núcleo
  const ring = new THREE.TorusGeometry(0.22, 0.025, 8, 24);
  ring.translate(0, 0.28, 0);
  m.add(ring, C.gold, 1, 0.9, 0.85);
  return m.cyl(0.07, 0.07, 0.07, C.goldDark, 1, 1.12, 0.85, 12);
}

function bancoCentral() {
  const m = new Mb()
    .box(1.94, 0.04, 1.94, C.stone, 1, 0, 1)
    .box(1.5, 0.9, 1.3, C.stoneDark, 1, 0.04, 0.9)
    .box(1.56, 0.08, 1.36, C.gold, 1, 0.5, 0.9)
    .windows(1, 0.9, 1.5, 1.3, 0.04, 2, 0.43, C.navy, 0.3)
    .box(1.6, 0.1, 1.4, C.goldDark, 1, 0.94, 0.9)
    .box(0.36, 0.44, 0.04, C.gold, 1, 0.04, 1.56)
    .cyl(0.12, 0.12, 0.03, C.goldDark, 1, 0.2, 1.59, 14);
  // Moeda gigante do Democrata no topo
  const coin = new THREE.CylinderGeometry(0.34, 0.34, 0.08, 24);
  coin.rotateX(Math.PI / 2);
  coin.translate(0, 0.34, 0);
  m.add(coin, C.gold, 1, 1.04, 0.9);
  const inner = new THREE.CylinderGeometry(0.25, 0.25, 0.09, 24);
  inner.rotateX(Math.PI / 2);
  inner.translate(0, 0.34, 0);
  m.add(inner, C.goldDark, 1, 1.04, 0.9);
  return m.box(0.06, 0.24, 0.1, C.gold, 1, 1.26, 0.9).box(0.12, 0.04, 0.1, C.gold, 1, 1.36, 0.9);
}

function tribunal() {
  const m = new Mb()
    .box(1.94, 0.04, 1.94, C.stone, 1, 0, 1)
    .box(1.6, 0.14, 1.4, C.stoneDark, 1, 0.04, 0.9)
    .box(1.4, 0.7, 1.1, C.white, 1, 0.18, 0.8);
  steps(m, 1, 1.72, 1.1);
  m.columns(0.5, 1.5, 1.45, 0.18, 0.66, 5, C.white, 0.05)
    .gable(1.4, 0.26, 0.4, C.white, 1, 0.84, 1.42)
    .box(1.5, 0.06, 1.2, C.stone, 1, 0.84, 0.8)
    .cyl(0.32, 0.32, 0.12, C.white, 1, 0.9, 0.75, 16)
    .dome(0.3, C.roofTeal, 1, 1.02, 0.75, 16)
    // Balança da justiça
    .cyl(0.015, 0.015, 0.3, C.gold, 1, 1.3, 0.75, 6)
    .box(0.44, 0.02, 0.02, C.gold, 1, 1.58, 0.75)
    .cyl(0.08, 0.05, 0.03, C.gold, 0.8, 1.46, 0.75, 10)
    .cyl(0.08, 0.05, 0.03, C.gold, 1.2, 1.46, 0.75, 10);
  return m;
}

function academia() {
  const m = new Mb()
    .box(1.94, 0.04, 1.94, C.grassDark, 1, 0, 1)
    .box(1.5, 0.6, 0.9, C.wallGreen, 0.85, 0.04, 0.7)
    .windows(0.85, 0.7, 1.5, 0.9, 0.04, 2, 0.28, C.window, 0.25)
    .gable(1.6, 0.26, 1, C.roofDark, 0.85, 0.64, 0.7)
    // Torre da biblioteca
    .box(0.5, 1.3, 0.5, C.cream, 1.55, 0.04, 1.4)
    .windows(1.55, 1.4, 0.5, 0.5, 0.04, 4, 0.3, C.glassDark, 0.24)
    .cone(0.42, 0.5, C.roofDark, 1.55, 1.34, 1.4, 4)
    .ball(0.05, C.gold, 1.55, 1.86, 1.4)
    // Livros empilhados na entrada
    .box(0.24, 0.05, 0.16, C.red, 0.5, 0.04, 1.45)
    .box(0.22, 0.05, 0.15, C.roofBlue, 0.5, 0.09, 1.45)
    .box(0.2, 0.05, 0.14, C.gold, 0.5, 0.14, 1.45);
  return m.tree(0.25, 1.75, 0.6);
}

function diario() {
  const m = new Mb()
    .box(1.94, 0.04, 0.94, C.stone, 1, 0, 0.5)
    .box(1.6, 0.5, 0.7, C.white, 1, 0.04, 0.45)
    .windows(1, 0.45, 1.6, 0.7, 0.04, 1, 0.45, C.window, 0.28)
    .box(1.66, 0.05, 0.76, C.navy, 1, 0.54, 0.45)
    .box(0.24, 0.3, 0.03, C.door, 1, 0.04, 0.81);
  // Bobina de papel no telhado
  const roll = new THREE.CylinderGeometry(0.16, 0.16, 0.7, 16);
  roll.rotateZ(Math.PI / 2);
  roll.translate(0, 0.16, 0);
  m.add(roll, C.white, 1, 0.59, 0.45);
  return m.box(0.9, 0.02, 0.3, C.cream, 1.2, 0.6, 0.45).box(0.3, 0.12, 0.04, C.navy, 0.4, 0.4, 0.82);
}

// ───────────────────────────── Lazer e natureza ─────────────────────────────

function fonte(m: Mb, x: number, z: number, s = 1) {
  m.cyl(0.36 * s, 0.38 * s, 0.1 * s, C.stone, x, 0.02, z, 16)
    .cyl(0.31 * s, 0.31 * s, 0.02, C.water, x, 0.11 * s, z, 16)
    .cyl(0.06 * s, 0.08 * s, 0.24 * s, C.stone, x, 0.1 * s, z, 8)
    .cyl(0.14 * s, 0.1 * s, 0.04 * s, C.stone, x, 0.32 * s, z, 12)
    .ball(0.07 * s, C.water, x, 0.4 * s, z);
  return m;
}

function praca() {
  const m = new Mb().box(2.96, 0.04, 2.96, C.stone, 1.5, 0, 1.5);
  // Desenho do piso
  m.box(2.96, 0.005, 0.3, C.stoneDark, 1.5, 0.04, 1.5).box(0.3, 0.005, 2.96, C.stoneDark, 1.5, 0.04, 1.5);
  fonte(m, 1.5, 1.5, 1.3);
  for (const [x, z] of [
    [0.55, 0.55],
    [2.45, 0.55],
    [0.55, 2.45],
    [2.45, 2.45],
  ] as const) {
    m.box(0.62, 0.08, 0.62, C.grass, x, 0.04, z).tree(x, z, 0.85, 0.1);
    m.ball(0.05, C.pink, x + 0.22, 0.14, z + 0.22).ball(0.05, C.gold, x - 0.22, 0.14, z + 0.22);
  }
  m.bench(1.5, 0.45, 0)
    .bench(1.5, 2.55, Math.PI)
    .bench(0.45, 1.5, Math.PI / 2)
    .bench(2.55, 1.5, -Math.PI / 2);
  return m.flag(1.05, 1.0, 0.04, 1.3);
}

function parque() {
  const m = new Mb()
    .box(1.96, 0.05, 1.96, C.grass, 1, 0, 1)
    .box(1.96, 0.01, 0.22, C.sand, 1, 0.05, 1)
    .box(0.22, 0.01, 0.9, C.sand, 1, 0.05, 1.5);
  m.tree(0.4, 0.45, 1).tree(1.55, 0.4, 0.9).pine(0.45, 1.55, 1).tree(1.6, 1.6, 0.8);
  return m
    .bench(0.7, 1.25, 0)
    .bench(1.3, 0.75, Math.PI)
    .ball(0.05, C.pink, 1.4, 0.08, 1.35)
    .ball(0.05, C.purple, 0.6, 0.08, 0.7);
}

function quadra() {
  const m = new Mb()
    .box(1.96, 0.04, 0.96, C.stoneDark, 1, 0, 0.5)
    .box(1.7, 0.02, 0.76, C.court, 1, 0.04, 0.5)
    .box(0.02, 0.005, 0.76, C.white, 1, 0.06, 0.5)
    .cyl(0.14, 0.14, 0.005, C.white, 1, 0.06, 0.5, 16)
    .cyl(0.12, 0.12, 0.006, C.court, 1, 0.061, 0.5, 16);
  for (const x of [0.2, 1.8]) m.box(0.03, 0.2, 0.3, C.white, x, 0.06, 0.5);
  return m;
}

function lago() {
  const m = new Mb()
    .add(new THREE.CylinderGeometry(0.96, 0.98, 0.05, 20), C.sand, 1, 0, 1)
    .add(new THREE.CylinderGeometry(0.82, 0.82, 0.02, 20), C.waterDeep, 1, 0.05, 1)
    .add(new THREE.CylinderGeometry(0.6, 0.6, 0.006, 20), C.water, 1, 0.07, 1);
  m.cyl(0.08, 0.08, 0.008, C.leaf, 0.75, 0.072, 0.8, 8).cyl(0.06, 0.06, 0.008, C.leaf, 1.3, 0.072, 1.2, 8);
  return m.add(new THREE.CylinderGeometry(0.1, 0.12, 0.04, 6), C.stoneDark, 1.75, 0.03, 0.45);
}

function flores() {
  const m = new Mb().box(0.8, 0.08, 0.8, C.dirt, 0.5, 0, 0.5);
  const colors = [C.pink, C.gold, C.purple, C.red, C.white];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const x = 0.25 + i * 0.25;
      const z = 0.25 + j * 0.25;
      m.cyl(0.01, 0.01, 0.08, C.leafDark, x, 0.08, z, 4).ball(
        0.06,
        colors[(i * 3 + j) % colors.length]!,
        x,
        0.18,
        z,
      );
    }
  return m;
}

function lote() {
  const m = new Mb().box(0.92, 0.03, 0.92, C.sand, 0.5, 0, 0.5).box(0.8, 0.005, 0.8, C.dirt, 0.5, 0.03, 0.5);
  // Estacas de cerca nos cantos e placa do CNP
  for (const [x, z] of [
    [0.1, 0.1],
    [0.9, 0.1],
    [0.1, 0.9],
    [0.9, 0.9],
  ] as const)
    m.box(0.04, 0.14, 0.04, C.white, x, 0.03, z);
  m.box(0.8, 0.02, 0.015, C.white, 0.5, 0.1, 0.1).box(0.015, 0.02, 0.8, C.white, 0.1, 0.1, 0.5);
  return m.cyl(0.012, 0.012, 0.22, C.wood, 0.72, 0.03, 0.78, 5).box(0.2, 0.12, 0.02, C.gold, 0.72, 0.2, 0.79);
}

// ───────────────────────────── Obras no terreno (CNP) ─────────────────────────────

/** Casa grande (nível 3 do terreno): dois andares, varanda e garagem. */
function casaGrande() {
  return new Mb()
    .box(0.94, 0.04, 0.94, C.grassDark, 0.5, 0, 0.5)
    .box(0.66, 0.72, 0.5, C.wallYellow, 0.44, 0.04, 0.42)
    .windows(0.44, 0.42, 0.66, 0.5, 0.04, 2, 0.34, C.window, 0.2)
    .box(0.72, 0.04, 0.56, C.white, 0.44, 0.38, 0.42)
    .gable(0.74, 0.26, 0.58, C.roofTeal, 0.44, 0.76, 0.42)
    .box(0.13, 0.24, 0.03, C.door, 0.36, 0.04, 0.68)
    .box(0.24, 0.26, 0.3, C.white, 0.83, 0.04, 0.62)
    .box(0.2, 0.2, 0.02, C.metal, 0.83, 0.04, 0.775)
    .box(0.5, 0.02, 0.12, C.sidewalk, 0.4, 0.04, 0.84)
    .tree(0.12, 0.85, 0.55);
}

/** Canteiro de obra: paredes subindo, andaime, tapume listrado e material empilhado. O guindaste é à parte. */
function obra() {
  const m = new Mb()
    .box(0.92, 0.03, 0.92, C.dirt, 0.5, 0, 0.5)
    // Paredes pela metade, com o vão da porta e um lado mais alto.
    .box(0.52, 0.34, 0.05, C.wallPink, 0.44, 0.03, 0.24)
    .box(0.05, 0.26, 0.42, C.wallPink, 0.2, 0.03, 0.45)
    .box(0.05, 0.18, 0.42, C.wallPink, 0.68, 0.03, 0.45)
    .box(0.18, 0.14, 0.05, C.wallPink, 0.28, 0.03, 0.66)
    .box(0.12, 0.09, 0.05, C.wallPink, 0.64, 0.03, 0.66)
    .box(0.46, 0.02, 0.4, C.stoneDark, 0.44, 0.03, 0.45);
  // Andaime em dois andares, com tábuas de pisar.
  for (const x of [0.12, 0.44, 0.76])
    for (const z of [0.14, 0.76]) m.box(0.025, 0.66, 0.025, C.orange, x, 0.03, z);
  for (const y of [0.28, 0.56])
    for (const z of [0.14, 0.76])
      m.box(0.68, 0.02, 0.02, C.orange, 0.44, y + 0.08, z).box(0.68, 0.018, 0.09, C.wood, 0.44, y, z);
  // Tapume, tijolos, areia e tábuas.
  for (let i = 0; i < 6; i++) m.box(0.14, 0.12, 0.02, i % 2 ? C.dark : C.gold, 0.13 + i * 0.148, 0.03, 0.94);
  for (let i = 0; i < 4; i++) m.box(0.12, 0.035, 0.09, C.roofRed, 0.88, 0.03 + i * 0.037, 0.6);
  return m.cone(0.09, 0.08, C.sand, 0.86, 0.03, 0.8, 7).box(0.2, 0.03, 0.05, C.wood, 0.86, 0.03, 0.44);
}

/** Torre do guindaste da obra, no canto do lote. */
export function craneTower(): THREE.BufferGeometry {
  const m = new Mb();
  for (let i = 0; i < 6; i++) m.box(0.055, 0.2, 0.055, i % 2 ? C.gold : C.goldDark, 0, 0.03 + i * 0.2, 0);
  return m.box(0.13, 0.05, 0.13, C.stoneDark, 0, 0, 0).build();
}
/** Lança com contrapeso, cabine, cabo e carga: gira em torno da torre. */
export function craneArm(): THREE.BufferGeometry {
  return new Mb()
    .box(0.09, 0.1, 0.09, C.white, 0, 0, 0)
    .box(0.06, 0.05, 0.02, C.glass, 0, 0.03, 0.05)
    .box(0.84, 0.035, 0.045, C.gold, 0.3, 0.1, 0)
    .box(0.12, 0.1, 0.09, C.dark, -0.16, 0.04, 0)
    .box(0.008, 0.36, 0.008, C.dark, 0.55, -0.26, 0)
    .box(0.16, 0.05, 0.1, C.wood, 0.55, -0.31, 0)
    .build();
}

// ───────────────────────────── Empresas (CNE) — doc 14 ─────────────────────────────

/** Fazenda: canteiros de trigo dourado, celeiro vermelho e silo. */
function fazenda() {
  const m = new Mb().box(0.94, 0.03, 0.94, C.dirtDark, 0.5, 0, 0.5);
  for (let i = 0; i < 4; i++)
    m.box(0.5, 0.04, 0.08, C.dirt, 0.33, 0.03, 0.12 + i * 0.13).box(
      0.48,
      0.09,
      0.05,
      C.gold,
      0.33,
      0.07,
      0.12 + i * 0.13,
    );
  return m
    .box(0.34, 0.26, 0.26, C.red, 0.74, 0.03, 0.72)
    .gable(0.38, 0.14, 0.3, C.roofDark, 0.74, 0.29, 0.72)
    .box(0.12, 0.16, 0.02, C.white, 0.74, 0.03, 0.86)
    .cyl(0.08, 0.08, 0.42, C.metal, 0.3, 0.03, 0.78, 10)
    .ball(0.08, C.metal, 0.3, 0.45, 0.78);
}

/** Moinho: torre de pedra com pás de madeira e sacos de farinha. */
function moinho() {
  const m = new Mb()
    .box(0.94, 0.03, 0.94, C.grassDark, 0.5, 0, 0.5)
    .cyl(0.17, 0.22, 0.62, C.stone, 0.5, 0.03, 0.5, 10)
    .cyl(0.02, 0.2, 0.18, C.roofRed, 0.5, 0.65, 0.5, 10)
    .box(0.1, 0.16, 0.02, C.door, 0.5, 0.03, 0.7)
    .box(0.05, 0.05, 0.1, C.wood, 0.5, 0.56, 0.74);
  // Pás em cruz na frente da torre, com as velas claras.
  m.box(0.06, 0.66, 0.02, C.wood, 0.5, 0.26, 0.79)
    .box(0.66, 0.06, 0.02, C.wood, 0.5, 0.56, 0.79)
    .box(0.1, 0.22, 0.01, C.cream, 0.55, 0.62, 0.8)
    .box(0.22, 0.1, 0.01, C.cream, 0.32, 0.6, 0.8);
  return m
    .box(0.12, 0.1, 0.1, C.cream, 0.18, 0.03, 0.8)
    .box(0.12, 0.1, 0.1, C.cream, 0.82, 0.03, 0.8)
    .box(0.1, 0.09, 0.09, C.cream, 0.82, 0.13, 0.8);
}

/** Padaria: loja de esquina com toldo listrado e chaminé do forno. */
function padaria() {
  const m = new Mb()
    .box(0.94, 0.04, 0.94, C.sidewalk, 0.5, 0, 0.5)
    .box(0.7, 0.4, 0.56, C.wallPink, 0.5, 0.04, 0.44)
    .box(0.74, 0.05, 0.6, C.cream, 0.5, 0.44, 0.44)
    .box(0.12, 0.26, 0.12, C.stoneDark, 0.72, 0.49, 0.32)
    .box(0.44, 0.18, 0.02, C.glass, 0.4, 0.1, 0.725)
    .box(0.12, 0.24, 0.02, C.door, 0.74, 0.04, 0.725)
    .box(0.5, 0.1, 0.03, C.gold, 0.5, 0.33, 0.73);
  for (let i = 0; i < 5; i++) m.box(0.14, 0.03, 0.14, i % 2 ? C.white : C.red, 0.22 + i * 0.14, 0.28, 0.8);
  return m.box(0.18, 0.1, 0.12, C.wood, 0.2, 0.04, 0.88);
}

/** Madeireira: clareira com troncos empilhados, serra e cabana do lenhador. */
function madeireira() {
  const m = new Mb().box(0.94, 0.03, 0.94, C.grassDark, 0.5, 0, 0.5);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j <= i; j++)
      m.cyl(0.06, 0.06, 0.4, C.wood, 0.2 + j * 0.13 - i * 0.065, 0.03 + i * 0.1, 0.78, 8);
  return m
    .box(0.34, 0.24, 0.28, C.wood, 0.7, 0.03, 0.34)
    .gable(0.38, 0.13, 0.32, C.roofDark, 0.7, 0.27, 0.34)
    .box(0.1, 0.14, 0.02, C.door, 0.7, 0.03, 0.49)
    .cyl(0.035, 0.05, 0.3, C.wood, 0.22, 0.03, 0.3, 6)
    .ball(0.15, C.leaf, 0.22, 0.4, 0.3);
}

/** Serraria: galpão aberto com a esteira de tábuas e pilhas de madeira cortada. */
function serraria() {
  const m = new Mb()
    .box(0.94, 0.04, 0.94, C.sidewalk, 0.5, 0, 0.5)
    .box(0.6, 0.3, 0.44, C.stone, 0.42, 0.04, 0.4)
    .box(0.66, 0.05, 0.5, C.roofDark, 0.42, 0.34, 0.4)
    .box(0.46, 0.18, 0.02, C.dark, 0.42, 0.06, 0.63)
    .cyl(0.1, 0.1, 0.03, C.metal, 0.42, 0.14, 0.65, 14)
    .box(0.1, 0.22, 0.1, C.stoneDark, 0.8, 0.04, 0.3);
  for (let i = 0; i < 4; i++) m.box(0.3, 0.03, 0.1, C.wood, 0.72, 0.04 + i * 0.04, 0.8);
  return m;
}

/** Mineradora: morro de rocha com a boca da mina, trilho e vagonete de minério. */
function mineradora() {
  return new Mb()
    .box(0.94, 0.03, 0.94, C.dirtDark, 0.5, 0, 0.5)
    .gable(0.8, 0.4, 0.5, C.stoneDark, 0.42, 0.03, 0.36)
    .box(0.22, 0.2, 0.04, C.dark, 0.42, 0.03, 0.62)
    .box(0.28, 0.04, 0.04, C.wood, 0.42, 0.23, 0.62)
    .box(0.03, 0.02, 0.4, C.metal, 0.36, 0.03, 0.8)
    .box(0.03, 0.02, 0.4, C.metal, 0.48, 0.03, 0.8)
    .box(0.18, 0.1, 0.14, C.red, 0.42, 0.06, 0.86)
    .ball(0.07, C.stone, 0.42, 0.17, 0.86)
    .ball(0.08, C.metal, 0.8, 0.1, 0.78);
}

/** Siderúrgica: alto-forno com chaminé, brasa e lingotes de aço. */
function siderurgica() {
  const m = new Mb()
    .box(0.94, 0.04, 0.94, C.asphalt, 0.5, 0, 0.5)
    .box(0.34, 0.2, 0.3, C.stoneDark, 0.4, 0.04, 0.4)
    .cyl(0.12, 0.16, 0.5, C.metal, 0.4, 0.24, 0.4, 10)
    .cyl(0.06, 0.09, 0.22, C.dark, 0.4, 0.74, 0.4, 8)
    .ball(0.06, C.gold, 0.4, 0.98, 0.4)
    .box(0.14, 0.12, 0.02, C.red, 0.4, 0.06, 0.56)
    .box(0.18, 0.2, 0.2, C.metal, 0.78, 0.04, 0.3);
  for (let i = 0; i < 3; i++) m.box(0.2, 0.04, 0.07, C.metal, 0.7, 0.04 + i * 0.04, 0.8);
  return m;
}

// ───────────────────────────── Obras do bairro — doc 53 ─────────────────────────────

/** Placa dourada com quem ajudou na obra: fica na frente de todo prédio feito pelos cidadãos. */
const placa = (m: Mb, x: number, z: number) =>
  m
    .box(0.03, 0.16, 0.03, C.dark, x - 0.07, 0.05, z)
    .box(0.03, 0.16, 0.03, C.dark, x + 0.07, 0.05, z)
    .box(0.24, 0.13, 0.03, C.gold, x, 0.17, z)
    .box(0.16, 0.012, 0.012, C.goldDark, x, 0.25, z + 0.018)
    .box(0.12, 0.012, 0.012, C.goldDark, x, 0.21, z + 0.018);

function caixaDagua() {
  const m = new Mb().box(1.9, 0.05, 1.9, C.grassDark, 1, 0, 1);
  for (const x of [0.55, 1.45])
    for (const z of [0.55, 1.45])
      m.box(0.26, 0.12, 0.26, C.stoneDark, x, 0.05, z).cyl(0.05, 0.07, 1.3, C.metal, x, 0.15, z, 8);
  for (const y of [0.6, 1.1]) {
    for (const z of [0.55, 1.45]) m.box(0.9, 0.04, 0.04, C.metal, 1, y, z);
    for (const x of [0.55, 1.45]) m.box(0.04, 0.04, 0.9, C.metal, x, y, 1);
  }
  m.box(1.2, 0.06, 1.2, C.stone, 1, 1.43, 1)
    .cyl(0.62, 0.62, 0.75, '#5b9bd8', 1, 1.49, 1, 20)
    .cyl(0.635, 0.635, 0.12, C.white, 1, 1.8, 1, 20)
    .cone(0.68, 0.3, C.roofBlue, 1, 2.24, 1, 20)
    .cyl(0.07, 0.07, 1.4, C.white, 1, 0.05, 1, 10)
    .tree(0.2, 1.75, 0.7)
    .tree(1.8, 0.25, 0.6);
  return placa(m, 1, 1.8);
}

/** Casa de bombas da rede de esgoto, com o tanque, os canos e a tampa. */
function redeEsgoto() {
  const m = new Mb()
    .box(1.9, 0.05, 1.9, C.sidewalk, 1, 0, 1)
    .box(0.9, 0.5, 0.7, '#c98a62', 0.62, 0.05, 0.6)
    .box(0.98, 0.06, 0.78, C.roofTeal, 0.62, 0.55, 0.6)
    .box(0.2, 0.32, 0.03, C.door, 0.62, 0.05, 0.96)
    .box(0.16, 0.14, 0.03, C.window, 0.32, 0.26, 0.96)
    .box(0.16, 0.14, 0.03, C.window, 0.92, 0.26, 0.96)
    .cyl(0.32, 0.32, 0.34, C.stone, 1.5, 0.05, 0.6, 20)
    .cyl(0.27, 0.27, 0.02, C.water, 1.5, 0.38, 0.6, 20);
  const cano = (l: number, x: number, z: number) =>
    m.add(new THREE.CylinderGeometry(0.06, 0.06, l, 12).rotateZ(Math.PI / 2), C.metal, x, 0.16, z);
  cano(0.4, 1.15, 0.5);
  cano(0.9, 1.25, 1.25);
  m.cyl(0.09, 0.09, 0.1, C.red, 1.25, 0.2, 1.25, 10)
    .cyl(0.2, 0.2, 0.03, C.dark, 0.5, 0.05, 1.45, 18)
    .cyl(0.15, 0.15, 0.035, C.metal, 0.5, 0.05, 1.45, 18);
  return placa(m, 1.5, 1.75);
}

function postoSaude() {
  const m = new Mb()
    .box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1)
    .box(1.7, 0.55, 1, C.white, 1.2, 0.05, 0.8)
    .windows(1.2, 0.8, 1.7, 1, 0.1, 1, 0.36)
    .box(1.76, 0.07, 1.06, C.roofTeal, 1.2, 0.6, 0.8)
    .box(0.7, 0.36, 1.1, C.wallGreen, 2.4, 0.05, 0.85)
    .box(0.76, 0.06, 1.16, C.roofTeal, 2.4, 0.41, 0.85);
  // Cruz verde na fachada, porta de vidro e ambulância na porta.
  m.box(0.5, 0.5, 0.06, C.white, 1.2, 0.69, 1.25)
    .box(0.34, 0.1, 0.03, '#2f9e5b', 1.2, 0.89, 1.29)
    .box(0.1, 0.34, 0.03, '#2f9e5b', 1.2, 0.77, 1.29)
    .box(0.4, 0.34, 0.04, C.glass, 1.2, 0.05, 1.32)
    .box(0.5, 0.2, 0.26, C.white, 0.5, 0.12, 1.65)
    .box(0.14, 0.12, 0.27, C.glass, 0.3, 0.2, 1.65)
    .box(0.5, 0.04, 0.27, '#2f9e5b', 0.5, 0.17, 1.65)
    .tree(2.7, 1.7, 0.8);
  return placa(m, 1.75, 1.75);
}

function feira() {
  const m = new Mb().box(2.9, 0.04, 1.9, C.sidewalk, 1.5, 0, 1);
  const cor = [C.red, C.gold, C.roofTeal, C.orange, C.roofBlue, C.pink];
  const fruta = [C.orange, C.red, C.leaf, C.gold, C.purple, C.leafLight];
  for (let i = 0; i < 6; i++) {
    const [x, z] = [0.5 + (i % 3), i < 3 ? 0.42 : 1.22];
    m.box(0.62, 0.2, 0.34, C.wood, x, 0.04, z + 0.1);
    for (let k = 0; k < 5; k++) m.ball(0.06, fruta[(i + (k % 2)) % 6]!, x - 0.24 + k * 0.12, 0.27, z + 0.12);
    for (const s of [-0.34, 0.34]) m.box(0.03, 0.55, 0.03, C.white, x + s, 0.04, z - 0.12);
    for (let k = 0; k < 5; k++)
      m.box(0.15, 0.04, 0.55, k % 2 ? C.white : cor[i]!, x - 0.3 + k * 0.15, 0.58, z + 0.02);
  }
  return placa(m, 1.5, 1.8);
}

function creche() {
  const m = new Mb()
    .box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1)
    .box(1.2, 0.015, 1.5, '#f2c27a', 2.25, 0.05, 1);
  [C.wallYellow, C.wallPink, C.wallBlue].forEach((c, i) =>
    m
      .box(0.5, 0.45, 0.9, c, 0.42 + i * 0.5, 0.05, 0.7)
      .gable(0.54, 0.22, 0.98, [C.roofRed, C.roofTeal, C.orange][i]!, 0.42 + i * 0.5, 0.5, 0.7, true)
      .box(0.2, 0.18, 0.03, C.window, 0.42 + i * 0.5, 0.2, 1.16),
  );
  // Escorregador, balanço e cerca colorida.
  m.box(0.22, 0.4, 0.22, C.roofBlue, 2.05, 0.05, 0.5).add(
    new THREE.BoxGeometry(0.62, 0.03, 0.18).rotateZ(-0.62),
    C.gold,
    2.42,
    0.26,
    0.5,
  );
  for (const x of [2, 2.6]) m.box(0.04, 0.5, 0.04, C.red, x, 0.05, 1.25);
  m.box(0.64, 0.04, 0.04, C.red, 2.3, 0.55, 1.25).box(0.14, 0.03, 0.1, C.purple, 2.3, 0.2, 1.25);
  for (let i = 0; i < 14; i++)
    m.box(0.09, 0.2, 0.04, [C.red, C.gold, C.roofBlue, C.leaf][i % 4]!, 0.2 + i * 0.2, 0.05, 1.86);
  return placa(m, 0.9, 1.5);
}

/** Estrela de cinco pontas, do xerife. */
function estrela(m: Mb, r: number, cor: string, x: number, y: number, z: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const [a, k] = [(i * Math.PI) / 5, i % 2 ? r * 0.45 : r];
    if (i) s.lineTo(k * Math.sin(a), k * Math.cos(a));
    else s.moveTo(0, r);
  }
  s.closePath();
  return m.add(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }), cor, x, y, z);
}

/** Casa de madeira com varanda, cocho e a estrela na fachada. */
function postoXerife() {
  const m = new Mb()
    .box(2.9, 0.05, 1.9, C.sand, 1.5, 0, 1)
    .box(1.5, 0.62, 0.9, '#b98455', 1.3, 0.05, 0.75)
    .box(1.6, 0.42, 0.06, '#a06f45', 1.3, 0.66, 1.22);
  for (let i = 0; i < 6; i++) m.box(1.52, 0.02, 0.92, '#a06f45', 1.3, 0.1 + i * 0.1, 0.75);
  m.box(1.7, 0.05, 0.5, C.wood, 1.3, 0.6, 1.42).box(1.7, 0.05, 0.5, C.wood, 1.3, 0.05, 1.42);
  for (const x of [0.52, 1.04, 1.56, 2.08]) m.box(0.05, 0.52, 0.05, C.wood, x, 0.08, 1.62);
  m.box(0.26, 0.42, 0.03, C.door, 1.3, 0.1, 1.21);
  for (const x of [0.85, 1.75]) m.box(0.24, 0.2, 0.03, C.window, x, 0.27, 1.21);
  estrela(m, 0.2, C.gold, 1.3, 0.88, 1.24);
  m.box(0.4, 0.14, 0.18, C.wood, 2.5, 0.05, 1.3).box(0.34, 0.02, 0.12, C.water, 2.5, 0.18, 1.3);
  return placa(m.flag(2.5, 0.4, 0.05, 1.3).tree(0.25, 0.3, 0.7), 0.3, 1.78);
}

function coreto() {
  const m = new Mb().cyl(0.95, 0.98, 0.05, C.stone, 1, 0, 1, 20).cyl(0.5, 0.55, 0.16, C.cream, 1, 0.05, 1, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    m.cyl(0.03, 0.03, 0.55, C.white, 1 + 0.42 * Math.cos(a), 0.21, 1 + 0.42 * Math.sin(a), 6).ball(
      0.07,
      [C.pink, C.gold, C.red, C.purple][i % 4]!,
      1 + 0.75 * Math.cos(a),
      0.1,
      1 + 0.75 * Math.sin(a),
    );
  }
  return placa(m.cone(0.62, 0.4, C.roofRed, 1, 0.76, 1, 8).ball(0.06, C.gold, 1, 1.2, 1), 1, 1.82);
}

/** Delegacia branca e azul, com a estrela, a antena e a vaga da viatura. */
function delegacia() {
  const m = new Mb()
    .box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1)
    .box(2.1, 1, 0.95, C.wallBlue, 1.3, 0.05, 0.7)
    .windows(1.3, 0.7, 2.1, 0.95, 0.12, 2, 0.45)
    .box(2.16, 0.14, 1.01, C.navy, 1.3, 1.05, 0.7)
    .box(2.12, 0.07, 0.97, C.navy, 1.3, 0.5, 0.7)
    .box(0.75, 1.3, 0.3, C.navy, 1.3, 0.05, 1.18)
    .box(0.42, 0.42, 0.04, C.glass, 1.3, 0.05, 1.34);
  estrela(m, 0.23, C.gold, 1.3, 0.98, 1.33);
  m.cyl(0.02, 0.03, 0.7, C.metal, 2.1, 1.19, 0.5, 6)
    .ball(0.05, C.red, 2.1, 1.92, 0.5)
    .box(0.5, 0.02, 1.1, C.asphalt, 2.62, 0.05, 0.75);
  return placa(m.flag(0.2, 1.7, 0.05, 1.4).tree(2.7, 1.7, 0.7), 2, 1.75);
}

/** Corpo de Bombeiros: três portões, a torre com o sino dourado e o pátio de saída. */
function bombeiros() {
  const m = new Mb()
    .box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1)
    .box(2, 0.85, 1, C.red, 1.15, 0.05, 0.7)
    .box(2.08, 0.09, 1.08, C.white, 1.15, 0.9, 0.7);
  for (const x of [0.5, 1.15, 1.8])
    m.box(0.52, 0.56, 0.03, C.dark, x, 0.05, 1.205)
      .box(0.58, 0.05, 0.05, C.white, x, 0.61, 1.21)
      .box(0.52, 0.12, 0.04, C.stoneDark, x, 0.49, 1.21);
  m.box(0.56, 1.95, 0.6, C.roofRed, 2.45, 0.05, 0.6)
    .box(0.64, 0.09, 0.68, C.white, 2.45, 2, 0.6)
    .windows(2.45, 0.6, 0.56, 0.6, 0.2, 4, 0.42)
    .ball(0.1, C.gold, 2.45, 2.2, 0.6, 1)
    .box(1.9, 0.015, 0.6, C.asphalt, 1.15, 0.05, 1.55);
  return placa(m.flag(0.12, 1.75, 0.05, 1.3), 2.45, 1.75);
}

// ───────────────────────────── Equipes na rua — doc 53, etapa 3 ─────────────────────────────

/** Rodas dos dois lados, para o carro que anda para +Z. */
const wheels = (m: Mb, zs: number[], r: number, x: number) => {
  for (const z of zs)
    for (const s of [-x, x])
      m.add(new THREE.CylinderGeometry(r, r, 0.04, 12).rotateZ(Math.PI / 2), C.dark, s, r, z);
  return m;
};
/** Viatura branca e azul, com a barra de luzes. */
export const patrolCar = () =>
  wheels(
    new Mb()
      .box(0.19, 0.09, 0.42, C.white, 0, 0.06, 0)
      .box(0.195, 0.035, 0.43, C.navy, 0, 0.08, 0)
      .box(0.17, 0.09, 0.22, C.glassDark, 0, 0.15, -0.02)
      .box(0.17, 0.015, 0.22, C.white, 0, 0.24, -0.02)
      .add(new THREE.BoxGeometry(0.07, 0.035, 0.05), C.red, 0.045, 0.2725, -0.02, 0, { glow: 1.6 })
      .add(new THREE.BoxGeometry(0.07, 0.035, 0.05), '#3b7ff0', -0.045, 0.2725, -0.02, 0, { glow: 1.6 }),
    [-0.13, 0.14],
    0.05,
    0.085,
  ).build();
/** Caminhão dos bombeiros, com a escada em cima. */
export const fireTruck = () => {
  const m = new Mb()
    .box(0.26, 0.22, 0.62, C.red, 0, 0.1, -0.08)
    .box(0.26, 0.26, 0.2, C.red, 0, 0.1, 0.33)
    .box(0.2, 0.1, 0.03, C.glass, 0, 0.23, 0.435)
    .box(0.27, 0.1, 0.1, C.glass, 0, 0.23, 0.35)
    .box(0.27, 0.04, 0.63, C.white, 0, 0.17, -0.08)
    .add(new THREE.BoxGeometry(0.18, 0.04, 0.06), '#3b7ff0', 0, 0.38, 0.33, 0, { glow: 1.6 });
  for (const x of [-0.06, 0.06]) m.box(0.02, 0.025, 0.7, C.metal, x, 0.37, -0.06);
  for (let i = 0; i < 7; i++) m.box(0.12, 0.02, 0.02, C.metal, 0, 0.37, -0.36 + i * 0.1);
  return wheels(m, [-0.27, 0.3], 0.07, 0.13).build();
};
/** Quem atende a pé: farda e chapéu da equipe. */
export const responder = (career: 'policia' | 'bombeiro') => {
  const police = career === 'policia';
  const m = new Mb()
    .box(0.05, 0.07, 0.035, police ? C.navy : '#5a3a26', 0, 0, 0)
    .cyl(0.03, 0.038, 0.075, police ? '#4f7fc4' : C.red, 0, 0.065, 0, 8)
    .ball(0.032, '#c98d62', 0, 0.17, 0, 1)
    .cyl(0.034, 0.036, 0.022, police ? C.navy : C.gold, 0, 0.18, 0, 10)
    .cyl(0.05, 0.05, 0.008, police ? C.navy : C.gold, 0, 0.176, 0.008, 10);
  if (!police) m.box(0.08, 0.012, 0.045, C.gold, 0, 0.1, 0);
  return m.build();
};

/** Obras do bairro: altura e tamanho no mapa, para o canteiro caber no prédio que vem. */
const TOWN: Record<string, { build: () => Mb; w: number; d: number; h: number }> = {
  caixa_dagua: { build: caixaDagua, w: 2, d: 2, h: 1.5 },
  rede_esgoto: { build: redeEsgoto, w: 2, d: 2, h: 0.55 },
  posto_saude: { build: postoSaude, w: 3, d: 2, h: 0.65 },
  feira: { build: feira, w: 3, d: 2, h: 0.55 },
  creche: { build: creche, w: 3, d: 2, h: 0.6 },
  posto_xerife: { build: postoXerife, w: 3, d: 2, h: 0.65 },
  coreto: { build: coreto, w: 2, d: 2, h: 0.75 },
  delegacia: { build: delegacia, w: 3, d: 2, h: 1.05 },
  bombeiros: { build: bombeiros, w: 3, d: 2, h: 0.95 },
};

/** Canteiro em três passos: fundação, estrutura e o prédio quase pronto entre andaimes. */
function canteiro(kind: string, stage: number) {
  const t = TOWN[kind]!;
  const { w, d, h } = t;
  const [x0, x1, z0, z1] = [0.3, w - 0.3, 0.3, d - 0.55];
  const m = stage >= 3 ? t.build() : new Mb().box(w - 0.1, 0.05, d - 0.1, C.dirt, w / 2, 0, d / 2);
  if (stage < 3)
    m.box(x1 - x0, 0.06, z1 - z0, C.stoneDark, w / 2, 0.05, (z0 + z1) / 2).box(
      x1 - x0 - 0.16,
      0.065,
      z1 - z0 - 0.16,
      C.dirtDark,
      w / 2,
      0.05,
      (z0 + z1) / 2,
    );
  if (stage === 1)
    for (const x of [x0 + 0.05, w / 2, x1 - 0.05])
      for (const z of [z0 + 0.05, z1 - 0.05]) m.cyl(0.02, 0.02, 0.22, C.metal, x, 0.1, z, 5);
  if (stage === 2) {
    const mid = h * 0.55;
    for (const x of [x0 + 0.05, w / 2, x1 - 0.05])
      for (const z of [z0 + 0.05, z1 - 0.05]) m.box(0.08, h, 0.08, C.stone, x, 0.1, z);
    m.box(x1 - x0, 0.05, z1 - z0, C.cream, w / 2, 0.1 + mid, (z0 + z1) / 2)
      .box(x1 - x0 - 0.1, mid * 0.7, 0.05, '#c98a62', w / 2, 0.1, z0 + 0.05)
      .box(0.05, mid * 0.5, z1 - z0 - 0.1, '#c98a62', x0 + 0.05, 0.1, (z0 + z1) / 2);
  }
  if (stage >= 2) {
    // Andaime na frente, com tábuas de pisar.
    const z = z1 + 0.16;
    for (let i = 0; i <= w; i++)
      m.box(0.03, h + 0.2, 0.03, C.orange, x0 + ((x1 - x0) / w) * i, 0.05, z).box(
        0.03,
        h + 0.2,
        0.03,
        C.orange,
        x0 + ((x1 - x0) / w) * i,
        0.05,
        z + 0.14,
      );
    for (const y of [h * 0.45, h]) m.box(x1 - x0, 0.025, 0.16, C.wood, w / 2, y, z + 0.07);
  }
  // Tapume listrado, com a frente aberta para o material entrar.
  for (let i = 0; i < w * 5; i++) {
    const x = 0.12 + i * 0.196;
    if (Math.abs(x - w / 2) > 0.36) m.box(0.18, 0.16, 0.03, i % 2 ? C.dark : C.gold, x, 0.05, d - 0.08);
  }
  // Pilha de tábuas, tijolos e areia.
  for (let i = 0; i < 4; i++) m.box(0.36, 0.035, 0.1, C.wood, w - 0.36, 0.05 + i * 0.04, d - 0.24);
  for (let i = 0; i < 3; i++) m.box(0.3, 0.04, 0.06, C.metal, 0.34, 0.05 + i * 0.045, d - 0.24);
  return m;
}
/** Canteiro da obra que vai virar `kind`; `modelGeometry` o desenha e guarda como qualquer elemento. */
export const siteKind = (kind: string, stage: number) => (TOWN[kind] ? `site:${kind}:${stage}` : kind);

function poste() {
  return new Mb()
    .cyl(0.06, 0.07, 0.04, C.dark, 0.5, 0, 0.5, 8)
    .cyl(0.02, 0.025, 0.72, C.dark, 0.5, 0.04, 0.5, 6)
    .box(0.2, 0.025, 0.03, C.dark, 0.58, 0.74, 0.5)
    .add(new THREE.CylinderGeometry(0.06, 0.04, 0.05, 8), C.gold, 0.66, 0.715, 0.5, 0, { glow: 1.4 });
}

/** Rua: liga-se às vizinhas. mask: 1 = norte (−z), 2 = leste (+x), 4 = sul (+z), 8 = oeste (−x). */
export function roadGeometry(mask: number): THREE.BufferGeometry {
  const m = new Mb().box(1, 0.03, 1, C.asphalt, 0.5, 0, 0.5);
  const n = [1, 2, 4, 8].filter((b) => mask & b).length;
  const sw = 0.14;
  if (!(mask & 1)) m.box(1, 0.06, sw, C.sidewalk, 0.5, 0, sw / 2);
  if (!(mask & 4)) m.box(1, 0.06, sw, C.sidewalk, 0.5, 0, 1 - sw / 2);
  if (!(mask & 8)) m.box(sw, 0.06, 1, C.sidewalk, sw / 2, 0, 0.5);
  if (!(mask & 2)) m.box(sw, 0.06, 1, C.sidewalk, 1 - sw / 2, 0, 0.5);
  for (const [x, z] of [
    [sw / 2, sw / 2],
    [1 - sw / 2, sw / 2],
    [sw / 2, 1 - sw / 2],
    [1 - sw / 2, 1 - sw / 2],
  ] as const)
    m.box(sw, 0.06, sw, C.sidewalk, x, 0, z);
  if (n >= 3) {
    // Cruzamento: faixas de pedestre
    for (let i = 0; i < 4; i++) {
      if (mask & 1) m.box(0.06, 0.005, 0.12, C.line, 0.3 + i * 0.13, 0.03, 0.2);
      if (mask & 4) m.box(0.06, 0.005, 0.12, C.line, 0.3 + i * 0.13, 0.03, 0.8);
      if (mask & 8) m.box(0.12, 0.005, 0.06, C.line, 0.2, 0.03, 0.3 + i * 0.13);
      if (mask & 2) m.box(0.12, 0.005, 0.06, C.line, 0.8, 0.03, 0.3 + i * 0.13);
    }
  } else {
    const dash = (x: number, z: number, alongX: boolean) =>
      m.box(alongX ? 0.16 : 0.04, 0.005, alongX ? 0.04 : 0.16, C.line, x, 0.03, z);
    if (mask & 1) dash(0.5, 0.15, false);
    if (mask & 4) dash(0.5, 0.85, false);
    if (mask & 8) dash(0.15, 0.5, true);
    if (mask & 2) dash(0.85, 0.5, true);
    if (n === 2 && (mask === 5 || mask === 10)) dash(0.5, 0.5, mask === 10);
  }
  return m.build();
}

const BUILDERS: Record<string, () => Mb> = {
  casa,
  sobrado,
  residencial,
  loja,
  escritorio,
  mercado,
  fabrica,
  palacio,
  congresso,
  ministerio,
  escola,
  museu,
  arquivo,
  banco_central: bancoCentral,
  universidade,
  laboratorio,
  tribunal,
  academia,
  diario,
  praca,
  parque,
  quadra,
  fonte: () => fonte(new Mb().box(0.94, 0.03, 0.94, C.stone, 0.5, 0, 0.5), 0.5, 0.5, 1),
  lago,
  flores,
  lote,
  casa_grande: casaGrande,
  obra,
  fazenda,
  moinho,
  padaria,
  madeireira,
  serraria,
  mineradora,
  siderurgica,
  ...Object.fromEntries(Object.entries(TOWN).map(([k, t]) => [k, t.build])),
  poste,
  arvore: () => new Mb().box(0.5, 0.02, 0.5, C.grassDark, 0.5, 0, 0.5).tree(0.5, 0.5, 1.4),
  pinheiro: () => new Mb().pine(0.5, 0.5, 1.5),
};

/**
 * Lote de empresa com mais de uma etapa (doc 53, etapa 5): os modelos de cada uma, menores, no mesmo lote.
 * O mais alto fica atrás para nenhum sumir.
 */
const FIRM_SPOTS: Record<number, [x: number, z: number, scale: number][]> = {
  2: [
    [0.03, 0.03, 0.54],
    [0.43, 0.43, 0.54],
  ],
  3: [
    [0.03, 0.03, 0.47],
    [0.5, 0.03, 0.47],
    [0.26, 0.5, 0.47],
  ],
};
function firm(stages: string[]): THREE.BufferGeometry {
  const base = new Mb().box(0.96, 0.025, 0.96, C.sand, 0.5, 0, 0.5).build();
  const parts = stages.map((a, i) => {
    const [x, z, s] = FIRM_SPOTS[stages.length]![i]!;
    return modelGeometry(a)
      .clone()
      .scale(s, s * 1.2, s)
      .translate(x, 0.025, z);
  });
  return mergeGeometries([base, ...parts])!;
}
/** Modelo do lote de uma empresa, pelas etapas prontas na ordem da cadeia. */
export const firmKind = (stages: readonly string[]) =>
  stages.length > 1 ? `firm:${stages.join('+')}` : stages[0]!;

const cache = new Map<string, THREE.BufferGeometry>();

/** Geometria do modelo (em cache). Ruas usam `road:<mask>`. */
export function modelGeometry(kind: string, roadMask = 0): THREE.BufferGeometry {
  const key = kind === 'rua' ? `road:${roadMask}` : kind;
  let g = cache.get(key);
  if (!g) {
    const [site, of, stage] = kind.split(':');
    g =
      kind === 'rua'
        ? roadGeometry(roadMask)
        : site === 'firm'
          ? firm(of!.split('+'))
          : (site === 'site' ? canteiro(of!, Number(stage)) : (BUILDERS[kind] ?? casa)()).build();
    cache.set(key, g);
  }
  return g;
}

/** Modelo do terreno conforme o nível da construção (0 = só o lote). */
export function plotHouseKind(level: number): string | null {
  if (level <= 0) return null;
  return level === 1 ? 'casa' : level === 2 ? 'sobrado' : 'casa_grande';
}

/** Altura aproximada do modelo, para o pino do "meu terreno" ficar acima da casa. */
export function plotHouseHeight(level: number, building: boolean): number {
  if (building) return 0.75;
  return [0, 0.45, 0.85, 0.85][Math.min(level, 3)]!;
}
