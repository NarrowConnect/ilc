// Peças novas do bloco do cidadão (doc 58), centradas em (0, 0) e feitas para uma parcela de 3 × 3 lotes.
import * as THREE from 'three';
import { C, Mb } from '../../apps/web/src/world/models';

export type Estilo = 'classico' | 'colonial' | 'campo' | 'praia' | 'moderno' | 'futuro';
const TINTA: Record<Estilo, { parede: string; teto: string; porta: string; piso: string; moldura: string }> =
  {
    classico: { parede: C.wallYellow, teto: C.roofTeal, porta: C.door, piso: C.sidewalk, moldura: C.white },
    colonial: { parede: '#fdfaf0', teto: '#c65f3c', porta: '#2c63ad', piso: '#c9b9a0', moldura: '#2c63ad' },
    campo: { parede: '#b57d4b', teto: '#4d7f45', porta: '#6a4329', piso: '#c39a68', moldura: C.cream },
    praia: { parede: '#8fd6d2', teto: '#d8b36a', porta: C.white, piso: C.sand, moldura: C.white },
    moderno: { parede: C.white, teto: '#4a4f63', porta: '#8a5f3d', piso: '#c5cad3', moldura: '#4a4f63' },
    futuro: { parede: '#e8eef8', teto: '#6f7fe0', porta: '#2fc4c9', piso: '#aeb9d6', moldura: '#2fc4c9' },
  };
const palma = (m: Mb, x: number, z: number, s = 1) => {
  for (let i = 0; i < 5; i++)
    m.cyl(0.035 * s, 0.045 * s, 0.2 * s, i % 2 ? '#a77c50' : '#94693f', x + i * 0.02 * s, i * 0.19 * s, z, 7);
  for (let i = 0; i < 7; i++) {
    const g = new THREE.ConeGeometry(0.09 * s, 0.6 * s, 4).rotateZ(-1.95).translate(0.27 * s, -0.08 * s, 0);
    m.add(g.rotateY((i * Math.PI * 2) / 7), i % 2 ? C.leaf : C.leafDark, x + 0.09 * s, 1 * s, z);
  }
  return m;
};
const arvore = (m: Mb, st: Estilo, x: number, z: number, s = 1) =>
  st === 'praia' ? palma(m, x, z, s) : st === 'campo' ? m.pine(x, z, s * 1.4) : m.tree(x, z, s * 1.3);

/** Paredes e telhado de um prédio pequeno em cada estilo, com a frente em z + d / 2. */
function corpo(m: Mb, st: Estilo, w: number, h: number, d: number, z: number) {
  const t = TINTA[st];
  const y = 0.04;
  if (st === 'futuro') {
    const oval = (g: THREE.BufferGeometry, k = 1) => g.scale((w / 2) * 1.12 * k, 1, (d / 2) * 1.12 * k);
    m.add(oval(new THREE.CylinderGeometry(1, 1, h, 28)), t.parede, 0, y + h / 2, z);
    m.add(oval(new THREE.CylinderGeometry(1, 1, 0.07, 28), 1.06), t.moldura, 0, y + h, z);
    m.add(
      oval(new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0.98).scale(1, 0.42, 1),
      C.glass,
      0,
      y + h,
      z,
    );
    return m.cyl(0.015, 0.015, 0.3, C.metal, 0, y + h + 0.4, z, 6).ball(0.04, C.gold, 0, y + h + 0.72, z, 1);
  }
  m.box(w, h, d, t.parede, 0, y, z);
  if (st === 'moderno')
    return m
      .box(w + 0.16, 0.07, d + 0.16, t.teto, 0, y + h, z)
      .box(w * 0.42, 0.26, d * 0.7, '#b98a5e', w * 0.2, y + h + 0.07, z - 0.05)
      .box(w * 0.48, 0.05, d * 0.8, t.teto, w * 0.2, y + h + 0.33, z - 0.05);
  if (st === 'campo') {
    for (let k = 0.1; k < h; k += 0.13) m.box(w + 0.02, 0.025, d + 0.02, '#94633a', 0, y + k, z);
    return m.gable(w + 0.24, 0.52, d + 0.24, t.teto, 0, y + h, z);
  }
  if (st === 'praia') {
    for (const x of [-1, 1]) m.cyl(0.05, 0.05, h, '#94693f', (x * w) / 2, y, z + d / 2, 7);
    return m.add(
      new THREE.ConeGeometry(w * 0.82, 0.55, 4).rotateY(Math.PI / 4).scale(1, 1, d / w + 0.1),
      t.teto,
      0,
      y + h + 0.27,
      z,
    );
  }
  for (const x of [-1, 1]) m.box(0.1, h, 0.03, t.moldura, x * (w / 2 - 0.05), y, z + d / 2);
  return m
    .box(w + 0.03, 0.1, d + 0.03, t.moldura, 0, y, z)
    .gable(w + 0.2, 0.36, d + 0.2, t.teto, 0, y + h, z);
}
/** Troca as cores de parede e telhado dos prédios do jogo pelas do estilo. */
export function pinta(g: THREE.BufferGeometry, st: Estilo) {
  if (st === 'classico') return g;
  const t = TINTA[st];
  const de = (l: string[]) => l.map((c) => new THREE.Color(c));
  const troca = [
    [de([C.roofRed, C.roofBlue, C.roofTeal, C.roofDark]), new THREE.Color(t.teto)],
    [de([C.wallYellow, C.wallBlue, C.wallPink, C.wallGreen, C.cream, C.white]), new THREE.Color(t.parede)],
  ] as const;
  const n = g.clone();
  const c = n.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < c.count; i++)
    for (const [l, p] of troca)
      if (
        l.some(
          (q) => Math.abs(q.r - c.getX(i)) + Math.abs(q.g - c.getY(i)) + Math.abs(q.b - c.getZ(i)) < 0.02,
        )
      ) {
        c.setXYZ(i, p.r, p.g, p.b);
        break;
      }
  return n;
}
export const chao = (st: Estilo) => (st === 'classico' ? C.dirt : TINTA[st].piso);

/** Casa de cada estilo, em três níveis. */
export function casa(st: Estilo, n: number) {
  const t = TINTA[st];
  const m = new Mb();
  const w = 1.15 + n * 0.2;
  const d = 0.95 + n * 0.1;
  const andar = 0.55;
  const h = n === 1 ? andar : andar * 2;
  m.box(w + 0.35, 0.05, d + 0.35, t.piso, 0, 0, 0);
  const frente = d / 2;
  const porta = (x: number, y = 0.05) => m.box(0.24, 0.38, 0.04, t.porta, x, y, frente);
  const janela = (x: number, y: number) =>
    m.box(0.27, 0.25, 0.03, t.moldura, x, y, frente).box(0.2, 0.18, 0.05, C.window, x, y + 0.035, frente);
  if (st === 'futuro') {
    m.cyl(w * 0.5, w * 0.56, h * 0.7, t.parede, 0, 0.05, 0, 24).cyl(
      w * 0.57,
      w * 0.57,
      0.07,
      t.moldura,
      0,
      h * 0.7,
      0,
      24,
    );
    m.dome(w * 0.5, C.glass, 0, h * 0.7 + 0.07, 0, 20)
      .cyl(0.02, 0.02, 0.4, C.metal, 0, h * 0.7 + w * 0.5, 0)
      .ball(0.05, C.gold, 0, h * 0.7 + w * 0.5 + 0.42, 0, 1);
    m.box(0.3, 0.4, 0.1, t.porta, 0, 0.05, w * 0.53);
    if (n > 1)
      m.cyl(0.26, 0.3, 0.5, t.parede, w * 0.62, 0.05, 0.2, 18).dome(0.28, t.teto, w * 0.62, 0.55, 0.2, 14);
  } else if (st === 'moderno') {
    m.box(w, andar, d, t.parede, 0, 0.05, 0)
      .box(w * 0.5, 0.34, 0.04, C.glass, w * 0.2, 0.16, frente)
      .box(w + 0.14, 0.06, d + 0.14, t.teto, 0, 0.05 + andar, 0);
    if (n > 1)
      m.box(w * 0.68, andar, d * 0.9, '#b98a5e', -w * 0.14, 0.11 + andar, 0.02)
        .box(w * 0.5, 0.32, 0.04, C.glassDark, -w * 0.14, 0.22 + andar, d * 0.45 + 0.03)
        .box(w * 0.76, 0.06, d, t.teto, -w * 0.14, 0.11 + andar * 2, 0);
    if (n > 2)
      m.box(0.6, 0.03, 0.45, C.water, w * 0.75, 0.06, 0.35).box(
        0.68,
        0.045,
        0.53,
        C.white,
        w * 0.75,
        0,
        0.35,
      );
    porta(-w * 0.28);
  } else {
    const base = st === 'praia' ? 0.28 : 0.05;
    if (st === 'praia')
      for (const x of [-1, 1])
        for (const z of [-1, 1]) m.cyl(0.05, 0.05, 0.3, '#94693f', x * w * 0.42, 0, z * d * 0.4, 7);
    m.box(w, h, d, t.parede, 0, base, 0);
    if (st === 'campo')
      for (let y = 0.1; y < h; y += 0.13) m.box(w + 0.02, 0.025, d + 0.02, '#94633a', 0, base + y, 0);
    if (n > 1) m.box(w + 0.05, 0.05, d + 0.05, t.moldura, 0, base + andar, 0);
    if (st === 'praia')
      m.add(
        new THREE.ConeGeometry(w * 0.88, 0.62, 4).rotateY(Math.PI / 4).scale(1, 1, d / w + 0.12),
        t.teto,
        0,
        base + h + 0.3,
        0,
      );
    else m.gable(w + 0.2, 0.4 + n * 0.04, d + 0.22, t.teto, 0, base + h, 0);
    porta(0, base);
    if (st === 'praia')
      m.box(0.34, 0.1, 0.3, '#a77c50', 0, 0, frente + 0.3).box(
        0.34,
        0.2,
        0.18,
        '#a77c50',
        0,
        0,
        frente + 0.1,
      );
    for (const s of [-1, 1]) {
      janela(s * w * 0.31, base + 0.17);
      if (n > 1) janela(s * w * 0.31, base + andar + 0.15);
    }
    if (n > 1) janela(0, base + andar + 0.15);
    if (st !== 'praia') m.box(0.14, 0.34, 0.14, t.moldura, w * 0.28, base + h + 0.12, -d * 0.15);
    if (n > 2 && st !== 'praia')
      m.box(0.55, 0.42, 0.7, t.moldura, w / 2 + 0.27, 0.05, 0.08)
        .box(0.4, 0.32, 0.03, C.metal, w / 2 + 0.27, 0.05, 0.44)
        .gable(0.6, 0.18, 0.78, t.teto, w / 2 + 0.27, 0.47, 0.08, true);
  }
  arvore(m, st, -1.18, -0.75, 1);
  arvore(m, st, 1.2, -0.95, 0.85);
  return m.build();
}
export const caminho = (st: Estilo, w: number, l: number) => {
  const m = new Mb();
  for (let i = 0; i < 4; i++)
    m.box(w * (i % 2 ? 0.8 : 0.95), 0.03, l / 4.8, TINTA[st].piso, 0, 0, -l / 2 + (l / 4) * (i + 0.5));
  return m.build();
};
export const canteiro = (i: number) => {
  const m = new Mb().box(0.8, 0.07, 0.42, C.wood, 0, 0, 0).box(0.72, 0.08, 0.34, C.dirtDark, 0, 0, 0);
  const cor = [C.red, C.gold, C.pink, C.purple, C.orange];
  for (let k = 0; k < 10; k++) {
    const [x, z] = [-0.28 + (k % 5) * 0.14, k > 4 ? 0.08 : -0.08];
    m.ball(0.05, C.leaf, x, 0.11, z).ball(0.045, cor[(i + (k % 3)) % 5]!, x, 0.17, z, 1);
  }
  return m.build();
};
export const mato = (i: number) => {
  const m = new Mb();
  for (let k = 0; k < 7; k++)
    m.cone(
      0.05,
      0.22 + (k % 3) * 0.08,
      k % 2 ? '#a59b48' : '#8c8a3d',
      Math.cos(k * 2.1 + i) * 0.2,
      0,
      Math.sin(k * 2.1 + i) * 0.16,
      4,
    );
  return m.build();
};
export const saco = () =>
  new Mb()
    .ball(0.15, '#3a4152', 0, 0.11, 0, 1)
    .cone(0.05, 0.1, '#3a4152', 0, 0.23, 0)
    .ball(0.11, '#525b70', 0.2, 0.08, 0.06, 1)
    .build();
export const moita = () =>
  new Mb()
    .ball(0.22, C.leafDark, 0, 0.12, 0)
    .ball(0.16, C.leaf, 0.2, 0.1, 0.06)
    .ball(0.14, C.pine, -0.17, 0.09, 0.08)
    .build();
export const cerca = (l: number) => {
  const m = new Mb();
  for (const s of [-1, 1])
    for (let i = 0; i <= 6; i++) {
      const p = -l / 2 + (l / 6) * i;
      m.box(0.06, 0.26, 0.06, C.wood, p, 0, (s * l) / 2).box(0.06, 0.26, 0.06, C.wood, (s * l) / 2, 0, p);
    }
  for (const s of [-1, 1])
    m.box(l, 0.04, 0.03, '#a77c50', 0, 0.16, (s * l) / 2).box(0.03, 0.04, l, '#a77c50', (s * l) / 2, 0.16, 0);
  return m.build();
};
/** Lugar guardado no centro: terra marcada, estacas e placa. */
export const reserva = (w: number, d: number) => {
  const m = new Mb().box(w, 0.03, d, '#d9c08d', 0, 0, 0);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) m.box(0.09, 0.32, 0.09, C.orange, (x * w) / 2.1, 0, (z * d) / 2.1);
  return m
    .box(0.06, 0.5, 0.06, C.wood, 0, 0, 0)
    .box(0.75, 0.36, 0.05, C.roofBlue, 0, 0.42, 0)
    .box(0.1, 0.24, 0.07, C.white, 0, 0.48, 0)
    .box(0.24, 0.09, 0.07, C.white, 0, 0.555, 0)
    .build();
};
export const fruteira = (feio = false, i = 0) => {
  const m = new Mb()
    .cyl(0.05, 0.07, 0.3, C.wood, 0, 0, 0, 6)
    .ball(0.3, feio ? '#a59b48' : i % 2 ? C.leaf : C.leafDark, 0, 0.5, 0, 1);
  if (!feio)
    for (let k = 0; k < 7; k++)
      m.ball(
        0.055,
        i % 3 ? C.orange : C.red,
        Math.cos(k * 1.7) * 0.27,
        0.42 + (k % 3) * 0.1,
        Math.sin(k * 1.7) * 0.27,
        1,
      );
  return m.build();
};
const piso = (c: string) => new Mb().box(2.7, 0.04, 2.7, c, 0, 0, 0);
export const PECAS = {
  horta: (st) => {
    const m = piso(C.grassDark);
    const cor = [C.leafLight, C.orange, C.red, C.leaf];
    for (let r = 0; r < 4; r++) {
      const z = -0.95 + r * 0.55;
      m.box(1.75, 0.12, 0.38, C.dirtDark, -0.35, 0.04, z);
      for (let k = 0; k < 7; k++)
        m.ball(0.1, C.leaf, -1.07 + k * 0.24, 0.21, z).ball(
          0.06,
          cor[r]!,
          -1.07 + k * 0.24,
          0.3,
          z + 0.02,
          1,
        );
    }
    const t = TINTA[st];
    const cl = st === 'classico';
    m.box(0.55, 0.5, 0.6, cl ? '#b57d4b' : t.parede, 0.98, 0.04, -0.8);
    if (st === 'futuro') m.dome(0.36, C.glass, 0.98, 0.54, -0.8);
    else if (st === 'moderno') m.box(0.7, 0.07, 0.74, t.teto, 0.98, 0.54, -0.8);
    else m.gable(0.7, 0.28, 0.72, cl ? C.red : t.teto, 0.98, 0.54, -0.8, true);
    m.box(0.2, 0.34, 0.03, cl ? C.cream : t.porta, 0.98, 0.04, -0.49);
    m.cyl(0.24, 0.24, 0.36, C.roofBlue, 0.98, 0.04, 0.2, 14).cyl(
      0.2,
      0.2,
      0.02,
      C.water,
      0.98,
      0.39,
      0.2,
      14,
    );
    // Espantalho.
    return m
      .box(0.05, 0.75, 0.05, C.wood, 0.95, 0.04, 0.95)
      .box(0.55, 0.05, 0.05, C.wood, 0.95, 0.52, 0.95)
      .box(0.24, 0.28, 0.12, C.red, 0.95, 0.35, 0.95)
      .ball(0.12, C.sand, 0.95, 0.82, 0.95, 1)
      .cone(0.2, 0.2, C.goldDark, 0.95, 0.88, 0.95, 10)
      .build();
  },
  olaria: (st) => {
    const cl = st === 'classico';
    const m = piso(cl ? '#d9b48a' : TINTA[st].piso);
    if (!cl) corpo(m, st, 1.25, 0.62, 0.95, -0.6).box(0.56, 0.5, 0.06, '#c8674a', -0.5 + 0.5, 0.04, -0.09);
    else
      m.box(1.25, 0.62, 0.95, '#c8674a', -0.5, 0.04, -0.6).gable(
        1.42,
        0.36,
        1.12,
        '#7f4a38',
        -0.5,
        0.66,
        -0.6,
      );
    if (cl) for (let y = 0.14; y < 0.6; y += 0.13) m.box(1.27, 0.018, 0.97, '#e3a98f', -0.5, y, -0.6);
    const f = cl ? -0.5 : 0;
    const k0 = cl ? 0 : 0.07;
    m.box(0.4, 0.38, 0.05, '#33241c', f, 0.04, -0.11 + k0).box(0.28, 0.2, 0.06, C.orange, f, 0.06, -0.1 + k0);
    const cx = cl ? 0.6 : 1.02;
    m.cyl(
      0.17,
      0.23,
      1.5,
      cl ? '#b4553c' : st === 'campo' ? C.stoneDark : TINTA[st].parede,
      cx,
      0.04,
      -0.75,
      12,
    ).cyl(0.2, 0.2, 0.09, cl ? C.dark : TINTA[st].teto, cx, 1.54, -0.75, 12);
    for (const [i, y, r] of [
      [0, 1.8, 0.14],
      [1, 2.02, 0.19],
      [2, 2.3, 0.24],
    ] as const)
      m.ball(r, '#e6e9ee', cx + 0.02 + i * 0.11, y, -0.75, 1);
    for (let p = 0; p < 3; p++)
      for (let y = 0; y < 4; y++)
        for (let k = 0; k < 4; k++)
          m.box(
            0.16,
            0.085,
            0.36,
            (k + y) % 2 ? '#d9694a' : '#c4573b',
            -1.0 + p * 0.85 + k * 0.17,
            0.04 + y * 0.09,
            0.75,
          );
    return m.build();
  },
  atelie: (st) => {
    const cl = st === 'classico';
    const m = piso(cl ? C.cream : TINTA[st].piso);
    if (!cl) corpo(m, st, 1.75, 0.75, 1.0, -0.55);
    else m.box(1.75, 0.75, 1.0, C.white, 0, 0.04, -0.55).gable(1.92, 0.4, 1.16, C.purple, 0, 0.79, -0.55);
    m.box(0.26, 0.44, 0.05, cl ? C.gold : TINTA[st].porta, -0.55, 0.04, -0.04).box(
      0.7,
      0.38,
      0.05,
      C.glass,
      0.25,
      0.26,
      -0.04,
    );
    [C.red, C.gold, C.roofBlue, C.leaf, C.pink].forEach((c, i) =>
      m
        .cyl(0.13, 0.13, 0.22, C.metal, -0.95 + i * 0.42, 0.04, 0.5, 14)
        .cyl(0.11, 0.11, 0.02, c, -0.95 + i * 0.42, 0.255, 0.5, 14)
        .box(0.27, 0.09, 0.02, c, -0.95 + i * 0.42, 0.1, 0.62),
    );
    m.box(0.04, 0.8, 0.04, C.wood, 0.72, 0.04, 1.0)
      .box(0.04, 0.8, 0.04, C.wood, 1.18, 0.04, 1.0)
      .box(0.66, 0.48, 0.04, C.white, 0.95, 0.4, 1.03);
    return m
      .ball(0.1, C.gold, 0.8, 0.72, 1.05, 1)
      .box(0.6, 0.13, 0.05, C.leaf, 0.95, 0.42, 1.04)
      .cone(0.14, 0.2, C.roofBlue, 1.05, 0.54, 1.05, 4)
      .build();
  },
  lojinha: (st) => {
    const cl = st === 'classico';
    const t = TINTA[st];
    const m = piso(cl ? C.sidewalk : t.piso);
    if (!cl) corpo(m, st, 1.7, 0.85, 1.05, -0.5);
    else m.box(1.7, 0.85, 1.05, C.wallPink, 0, 0.04, -0.5).box(1.82, 0.08, 1.17, C.white, 0, 0.89, -0.5);
    m.box(0.95, 0.42, 0.05, C.glass, 0.25, 0.2, 0.03).box(0.28, 0.5, 0.05, C.door, -0.55, 0.04, 0.03);
    for (let i = 0; i < 9; i++)
      m.add(
        new THREE.BoxGeometry(0.19, 0.04, 0.5).rotateX(0.35),
        i % 2
          ? C.white
          : cl
            ? C.red
            : st === 'moderno'
              ? C.gold
              : t.moldura === C.white
                ? C.orange
                : t.moldura === C.cream
                  ? '#4d7f45'
                  : t.moldura,
        -0.76 + i * 0.19,
        0.78,
        0.22,
      );
    const pz = cl ? 0 : 0.2;
    m.box(1.1, 0.3, 0.07, cl ? C.navy : t.porta === C.white ? C.roofBlue : t.porta, 0, 0.97, pz);
    for (let i = 0; i < 5; i++) m.box(0.1, 0.13, 0.08, C.gold, -0.36 + i * 0.18, 1.05, pz + 0.01);
    for (const [x, c] of [
      [-0.95, C.orange],
      [0.05, C.leafLight],
      [0.75, C.red],
    ] as const) {
      m.box(0.55, 0.2, 0.36, C.wood, x, 0.04, 0.85);
      for (let k = 0; k < 6; k++)
        m.ball(0.075, c, x - 0.18 + (k % 3) * 0.18, 0.29, 0.78 + Math.floor(k / 3) * 0.15, 1);
    }
    return m.build();
  },
  postinho: (st) => {
    const cl = st === 'classico';
    const m = piso(cl ? C.sidewalk : TINTA[st].piso);
    if (!cl) corpo(m, st, 1.8, 0.78, 1.15, -0.4);
    else m.box(1.8, 0.78, 1.15, C.white, 0, 0.04, -0.4).box(1.92, 0.09, 1.27, C.roofTeal, 0, 0.82, -0.4);
    const cz = cl ? 0.1 : 0.36;
    m.box(0.36, 0.48, 0.05, C.glass, 0, 0.04, 0.19);
    for (const x of [-0.6, 0.6]) m.box(0.34, 0.26, 0.05, C.window, x, 0.32, 0.19);
    m.box(0.5, 0.5, 0.08, C.red, 0, 0.92, cz)
      .box(0.12, 0.36, 0.1, C.white, 0, 0.99, cz + 0.01)
      .box(0.36, 0.12, 0.1, C.white, 0, 1.11, cz + 0.01);
    arvore(m, st, -1.05, 0.85, 0.85);
    arvore(m, st, 1.1, 0.9, 0.73);
    return m
      .box(0.62, 0.05, 0.4, cl ? C.roofTeal : TINTA[st].teto, 0, 0.6, 0.36)
      .box(0.5, 0.04, 0.95, C.stoneDark, 0, 0.02, 0.75)
      .build();
  },
  pracinha: (st) => {
    const m = piso(C.grassDark)
      .box(2.7, 0.05, 0.42, C.sand, 0, 0, 0)
      .box(0.42, 0.05, 2.7, C.sand, 0, 0, 0)
      .cyl(0.62, 0.62, 0.06, C.sand, 0, 0, 0, 20);
    m.cyl(0.38, 0.4, 0.16, C.white, 0, 0.05, 0, 18)
      .cyl(0.33, 0.33, 0.02, C.water, 0, 0.195, 0, 18)
      .cyl(0.05, 0.07, 0.42, C.white, 0, 0.1, 0, 10)
      .cyl(0.2, 0.1, 0.07, C.white, 0, 0.5, 0, 14)
      .cyl(0.02, 0.04, 0.2, '#d8f1fb', 0, 0.55, 0, 8);
    for (const x of [-1, 1])
      arvore(arvore(m, st, x * 0.95, -0.95, 1.04), st, x * 0.95, 0.95, 0.88)
        .box(0.5, 0.05, 0.16, C.wood, x * 0.75, 0.16, 0.38)
        .box(0.05, 0.14, 0.14, C.dark, x * 0.75 - 0.18, 0.03, 0.38)
        .box(0.05, 0.14, 0.14, C.dark, x * 0.75 + 0.18, 0.03, 0.38);
    return m.build();
  },
  escolinha: (st) => {
    const cl = st === 'classico';
    const t = TINTA[st];
    const m = piso(cl ? C.sidewalk : t.piso);
    if (!cl) corpo(m, st, 1.8, 0.7, 0.95, -0.6);
    else m.box(1.8, 0.7, 0.95, C.wallYellow, 0, 0.04, -0.6).gable(1.98, 0.38, 1.12, C.red, 0, 0.74, -0.6);
    m.box(0.42, 1.2, 0.42, cl ? C.wallYellow : t.parede, 0, 0.04, -0.2);
    if (st === 'moderno') m.box(0.54, 0.07, 0.54, t.teto, 0, 1.24, -0.2);
    else if (st === 'futuro') m.dome(0.28, C.glass, 0, 1.24, -0.2);
    else m.cone(0.4, 0.42, cl ? C.red : t.teto, 0, 1.24, -0.2, 4);
    m.box(0.24, 0.4, 0.04, C.door, 0, 0.04, 0.02).cyl(0.1, 0.1, 0.02, C.white, 0, 0.9, 0.02);
    for (const x of [-0.62, 0.62]) m.box(0.4, 0.28, 0.04, C.window, x, 0.27, -0.12);
    // Escorregador e gangorra.
    m.box(0.3, 0.6, 0.06, C.roofBlue, -0.95, 0.04, 0.55).add(
      new THREE.BoxGeometry(0.28, 0.05, 0.85).rotateX(0.75),
      C.gold,
      -0.95,
      0.35,
      0.85,
    );
    return m
      .cone(0.13, 0.2, C.roofBlue, 0.8, 0.04, 0.75, 8)
      .add(new THREE.BoxGeometry(1.0, 0.05, 0.18).rotateZ(0.2), C.red, 0.8, 0.25, 0.75)
      .build();
  },
  lago: (st) => {
    const m = piso(C.grassDark)
      .cyl(1.15, 1.2, 0.05, C.sand, 0, 0, 0, 22)
      .cyl(1.0, 1.0, 0.03, C.water, 0, 0.035, 0, 22);
    for (let i = 0; i < 9; i++)
      m.ball(0.12, i % 2 ? C.stone : C.stoneDark, Math.cos(i * 0.7) * 1.12, 0.06, Math.sin(i * 0.7) * 1.12);
    m.box(0.42, 0.05, 0.95, C.wood, 0.35, 0.12, 0.85);
    arvore(m, st, -1.15, -1.1, 1);
    arvore(m, st, 1.15, -1.05, 0.85);
    for (const [x, z] of [
      [-0.3, 0.1],
      [0.05, -0.35],
    ] as const)
      m.ball(0.11, C.white, x, 0.12, z, 1)
        .ball(0.06, C.white, x + 0.11, 0.24, z, 1)
        .cone(0.03, 0.07, C.orange, x + 0.18, 0.21, z, 5);
    return m.build();
  },
} satisfies Record<string, (st: Estilo) => THREE.BufferGeometry>;

/** Enfeites de cada temporada, em volta da casa. */
export const TEMPORADAS = {
  inverno: () => {
    const m = new Mb();
    m.gable(2.0, 0.44, 1.52, '#f7fbff', 0, 1.17, -0.25);
    for (const x of [-1.15, 1.15])
      m.cone(0.36, 0.9, C.pine, x, 0.05, 0.8, 8)
        .cone(0.24, 0.5, '#f7fbff', x, 0.62, 0.8, 8)
        .ball(0.07, C.gold, x, 1.15, 0.8, 1);
    return m
      .ball(0.24, C.white, 0.55, 0.2, 1.25, 1)
      .ball(0.17, C.white, 0.55, 0.5, 1.25, 1)
      .ball(0.12, C.white, 0.55, 0.74, 1.25, 1)
      .cone(0.03, 0.14, C.orange, 0.55, 0.7, 1.37, 5)
      .cyl(0.09, 0.09, 0.16, C.dark, 0.55, 0.83, 1.25)
      .box(0.36, 0.05, 0.36, C.red, 0.55, 0.6, 1.25)
      .build();
  },
  junina: () => {
    const m = new Mb();
    const cor = [C.red, C.gold, C.roofBlue, C.leaf, C.pink];
    for (const z of [1.35, 0.75]) {
      for (const x of [-1.4, 1.4]) m.cyl(0.04, 0.04, 1.5, C.wood, x, 0, z, 6);
      for (let i = 0; i < 13; i++) {
        const x = -1.3 + i * 0.217;
        m.add(
          new THREE.ConeGeometry(0.1, 0.2, 3).rotateX(Math.PI).scale(1, 1, 0.2),
          cor[i % 5]!,
          x,
          1.36 - 0.28 * (1 - (x / 1.4) ** 2),
          z,
        );
      }
    }
    for (let i = 0; i < 6; i++)
      m.add(
        new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6).rotateZ(0.7).rotateY(i * 1.05),
        C.wood,
        0.95,
        0.14,
        1.1,
      );
    return m
      .cone(0.2, 0.55, C.orange, 0.95, 0.15, 1.1, 7)
      .cone(0.12, 0.38, C.gold, 0.95, 0.18, 1.12, 7)
      .build();
  },
  primavera: () => {
    const m = new Mb();
    for (const [x, z, s] of [
      [-1.2, 0.85, 1.3],
      [1.25, 0.6, 1.5],
    ] as const) {
      m.cyl(0.05 * s, 0.07 * s, 0.4 * s, C.wood, x, 0, z, 7);
      for (const [a, b, c, r] of [
        [0, 0.6, 0, 0.26],
        [0.18, 0.52, 0.06, 0.18],
        [-0.17, 0.54, 0.06, 0.18],
      ] as const)
        m.ball(r * s, a ? '#f7a8c4' : C.pink, x + a * s, b * s, z + c * s, 1);
    }
    for (let i = 0; i < 26; i++) {
      const [x, z] = [-1.35 + ((i * 0.77) % 2.7), 1.12 + (i % 3) * 0.17];
      if (Math.abs(x) < 0.32) continue;
      m.ball(0.06, C.leaf, x, 0.05, z).ball(0.06, [C.red, C.gold, C.purple, C.pink][i % 4]!, x, 0.14, z, 1);
    }
    return m.build();
  },
  patria: () => {
    const m = new Mb();
    for (const x of [-1.3, 1.3]) m.flag(x, 1.1, 0, 1.7).box(0.16, 0.1, 0.16, C.stoneDark, x, 0, 1.1);
    for (let i = 0; i < 9; i++) m.box(0.2, 0.18, 0.03, i % 2 ? C.gold : C.navy, -0.8 + i * 0.2, 0.62, 0.42);
    for (const [x, c, y] of [
      [-0.95, C.gold, 1.5],
      [-0.75, C.navy, 1.75],
      [0.95, C.white, 1.6],
      [0.75, C.gold, 1.85],
    ] as const)
      m.cyl(0.008, 0.008, y - 0.3, C.metal, x, 0.3, 1.2, 4).ball(0.17, c, x, y, 1.2, 1);
    return m.build();
  },
};
