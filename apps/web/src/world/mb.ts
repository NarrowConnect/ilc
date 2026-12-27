import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FLAG, hash2, WATER } from './fx';

/** Cores e montador das peças do Mundo. Cada peça pinta os próprios vértices e vira uma geometria só. */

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
