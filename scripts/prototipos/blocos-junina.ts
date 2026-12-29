// Os 30 enfeites da trilha da Festa junina (doc 58), na ordem das seis semanas. Centrados em (0, 0), com cerca de 1 lote.
import * as THREE from 'three';
import { C, Mb } from '../../apps/web/src/world/models';

const cores = [C.red, C.gold, C.roofBlue, C.leaf, C.pink];
const base = (c: string = '#d9b48a', r = 0.5) => new Mb().cyl(r, r + 0.03, 0.05, c, 0, 0, 0, 20);
/** Cordão de bandeirinhas ao longo de X. */
export const varal = (
  m: Mb,
  l: number,
  y: number,
  z = 0,
  paleta: string[] = cores,
  n = Math.round(l / 0.16),
) => {
  for (let i = 0; i < n; i++) {
    const x = -l / 2 + ((i + 0.5) * l) / n;
    const h = y - 0.16 * l * 0.6 * (1 - ((2 * x) / l) ** 2);
    m.add(
      new THREE.ConeGeometry(0.075, 0.15, 3).rotateX(Math.PI).scale(1, 1, 0.25),
      paleta[i % paleta.length]!,
      x,
      h,
      z,
    );
  }
  return m;
};
export const fogueira = (m: Mb, x: number, z: number, s = 1) => {
  for (let i = 0; i < 6; i++)
    m.add(
      new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 0.6 * s, 6).rotateZ(0.7).rotateY(i * 1.05),
      C.wood,
      x,
      0.16 * s,
      z,
    );
  return m
    .cone(0.2 * s, 0.6 * s, C.orange, x, 0.14 * s, z, 7)
    .cone(0.12 * s, 0.4 * s, C.gold, x + 0.04 * s, 0.2 * s, z + 0.08 * s, 7);
};
const barraca = (c: string, recheio: (m: Mb) => void) => {
  const m = base('#d9b48a', 0.62)
    .box(1, 0.36, 0.3, C.wood, 0, 0.05, 0.22)
    .box(1.06, 0.05, 0.38, C.cream, 0, 0.41, 0.22);
  for (const x of [-0.5, 0.5]) for (const z of [-0.3, 0.34]) m.box(0.05, 1.05, 0.05, C.wood, x, 0.05, z);
  for (let i = 0; i < 7; i++)
    m.gable(0.17, 0.26, 0.9, i % 2 ? C.white : c, -0.51 + i * 0.17, 1.08, 0.02, false);
  recheio(m);
  return varal(m, 1, 1.05, 0.42);
};
const pessoa = (m: Mb, x: number, z: number, roupa: string, saia = false) => {
  if (saia) m.cone(0.2, 0.42, roupa, x, 0.05, z, 12);
  else m.box(0.18, 0.24, 0.12, C.roofBlue, x, 0.05, z).box(0.2, 0.2, 0.13, roupa, x, 0.28, z);
  return m
    .ball(0.1, '#c98d5f', x, 0.57, z, 1)
    .cyl(0.17, 0.17, 0.02, C.goldDark, x, 0.63, z, 14)
    .cyl(0.08, 0.1, 0.09, C.gold, x, 0.65, z, 12);
};
const disco = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 18).rotateX(Math.PI / 2);

export const JUNINA: Record<string, () => Mb> = {
  bandeirinhas: () => {
    const m = base(C.grassDark, 0.62);
    for (const x of [-0.56, 0.56]) m.cyl(0.03, 0.04, 1.1, C.wood, x, 0, 0, 7);
    varal(m, 1.1, 1.05);
    return varal(m, 1.1, 0.75);
  },
  fogueirinha: () => fogueira(base(C.stoneDark, 0.42), 0, 0, 1.2),
  balaozinho: () => {
    const m = base(C.grassDark, 0.3).cyl(0.02, 0.02, 0.55, C.wood, 0, 0.05, 0, 6);
    return m
      .cone(0.3, 0.34, C.red, 0, 0.88, 0, 8)
      .add(new THREE.ConeGeometry(0.3, 0.34, 8).rotateX(Math.PI), C.gold, 0, 0.71, 0)
      .cyl(0.305, 0.305, 0.04, C.white, 0, 0.86, 0, 8);
  },
  chapeu: () =>
    base(C.wood, 0.4)
      .cyl(0.52, 0.54, 0.05, C.gold, 0, 0.2, 0, 22)
      .cyl(0.22, 0.28, 0.28, C.goldDark, 0, 0.25, 0, 18)
      .cyl(0.285, 0.29, 0.08, C.red, 0, 0.25, 0, 18)
      .box(0.2, 0.15, 0.2, C.wood, 0, 0.05, 0),
  milho: () => {
    const m = new Mb()
      .cyl(0.4, 0.3, 0.32, C.goldDark, 0, 0, 0, 14)
      .cyl(0.42, 0.42, 0.05, C.wood, 0, 0.3, 0, 14);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      m.add(
        new THREE.CapsuleGeometry(0.07, 0.34, 4, 8).rotateZ(0.35).rotateY(-a),
        C.gold,
        Math.cos(a) * -0.2,
        0.52,
        Math.sin(a) * -0.2,
      ).add(
        new THREE.ConeGeometry(0.1, 0.26, 5).rotateZ(0.35).rotateY(-a),
        C.leaf,
        Math.cos(a) * -0.15,
        0.4,
        Math.sin(a) * -0.15,
      );
    }
    return m;
  },
  pipoca: () =>
    barraca(C.red, (m) => {
      m.box(0.34, 0.34, 0.24, C.glass, -0.2, 0.46, 0.2).box(0.38, 0.05, 0.28, C.red, -0.2, 0.8, 0.2);
      for (let i = 0; i < 3; i++)
        m.cyl(0.06, 0.045, 0.13, i % 2 ? C.white : C.red, 0.12 + i * 0.13, 0.46, 0.28, 10).ball(
          0.06,
          C.cream,
          0.12 + i * 0.13,
          0.6,
          0.28,
          1,
        );
    }),
  doces: () =>
    barraca(C.pink, (m) => {
      for (let i = 0; i < 5; i++)
        m.cyl(0.012, 0.012, 0.16, C.wood, -0.36 + i * 0.18, 0.46, 0.26, 5).ball(
          0.075,
          i % 2 ? C.red : C.pink,
          -0.36 + i * 0.18,
          0.66,
          0.26,
          1,
        );
    }),
  quitutes: () => {
    const m = new Mb().box(1.15, 0.05, 0.55, C.wood, 0, 0.36, 0).box(1.0, 0.012, 0.57, C.red, 0, 0.41, 0);
    for (const x of [-0.45, 0.45]) for (const z of [-0.2, 0.2]) m.box(0.06, 0.36, 0.06, C.wood, x, 0, z);
    m.cyl(0.16, 0.16, 0.12, C.goldDark, -0.34, 0.42, 0, 16)
      .cyl(0.15, 0.13, 0.14, C.dark, 0.02, 0.42, 0.02, 14)
      .cyl(0.13, 0.13, 0.02, '#f7e3a1', 0.02, 0.555, 0.02, 14);
    for (let i = 0; i < 6; i++)
      m.box(
        0.08,
        0.06,
        0.08,
        i % 2 ? '#c08850' : '#8a5f3d',
        0.28 + (i % 3) * 0.1,
        0.42 + (i > 2 ? 0 : 0),
        i > 2 ? 0.12 : -0.08,
      );
    return m;
  },
  lampiao: () =>
    base(C.stoneDark, 0.28)
      .cyl(0.03, 0.04, 0.7, C.dark, 0, 0.05, 0, 8)
      .cyl(0.12, 0.14, 0.06, C.dark, 0, 0.72, 0, 10)
      .cyl(0.11, 0.11, 0.24, C.gold, 0, 0.78, 0, 10)
      .cone(0.17, 0.14, C.red, 0, 1.02, 0, 10)
      .add(new THREE.TorusGeometry(0.06, 0.012, 6, 14), C.dark, 0, 1.2, 0),
  feno: () => {
    const m = new Mb();
    for (const [x, y] of [
      [-0.32, 0],
      [0.32, 0],
      [0, 0.34],
    ] as const) {
      m.box(0.6, 0.33, 0.42, C.gold, x, y, 0);
      for (const d of [-0.15, 0.15]) m.box(0.04, 0.34, 0.43, C.goldDark, x + d, y, 0);
    }
    return m.ball(0.08, C.red, 0, 0.72, 0.05, 1);
  },
  pescaria: () => {
    const m = base('#d9b48a', 0.6)
      .cyl(0.5, 0.52, 0.2, C.wood, 0, 0.05, 0, 18)
      .cyl(0.44, 0.44, 0.02, C.water, 0, 0.245, 0, 18);
    for (let i = 0; i < 5; i++)
      m.add(
        new THREE.SphereGeometry(0.08, 8, 6).scale(1.5, 0.7, 0.5).rotateY(i),
        cores[i]!,
        Math.cos(i * 1.26) * 0.25,
        0.29,
        Math.sin(i * 1.26) * 0.25,
      );
    return m
      .add(new THREE.CylinderGeometry(0.015, 0.02, 1, 6).rotateZ(0.7), C.goldDark, 0.42, 0.72, 0)
      .box(0.01, 0.6, 0.01, C.white, 0.1, 0.45, 0);
  },
  argolas: () => {
    const m = new Mb().box(1.1, 0.08, 0.7, C.wood, 0, 0, 0);
    for (let i = 0; i < 6; i++) {
      const [x, z] = [-0.35 + (i % 3) * 0.35, i > 2 ? 0.17 : -0.17];
      m.cyl(0.05, 0.07, 0.3, cores[i % 5]!, x, 0.08, z, 10).cyl(
        0.03,
        0.03,
        0.08,
        cores[i % 5]!,
        x,
        0.38,
        z,
        8,
      );
      if (i % 2)
        m.add(new THREE.TorusGeometry(0.11, 0.022, 6, 16).rotateX(Math.PI / 2 - 0.2), C.white, x, 0.18, z);
    }
    return m;
  },
  palhaco: () => {
    const m = base(C.stoneDark, 0.4)
      .box(0.1, 0.3, 0.1, C.wood, 0, 0.05, 0)
      .add(disco(0.42, 0.1), C.cream, 0, 0.72, 0)
      .add(disco(0.17, 0.12), C.dark, 0, 0.6, 0)
      .add(new THREE.TorusGeometry(0.18, 0.035, 8, 18), C.red, 0, 0.6, 0.06)
      .ball(0.085, C.red, 0, 0.82, 0.08, 1);
    for (const x of [-0.16, 0.16]) m.add(disco(0.06, 0.12), C.roofBlue, x, 0.93, 0);
    for (const x of [-0.42, 0.42]) m.ball(0.16, C.orange, x, 0.86, 0, 1);
    return m.cone(0.16, 0.34, C.purple, 0, 1.1, 0, 12);
  },
  sebo: () =>
    base('#d9b48a', 0.42)
      .cyl(0.05, 0.07, 1.3, C.goldDark, 0, 0.05, 0, 10)
      .add(new THREE.TorusGeometry(0.2, 0.025, 6, 18).rotateX(Math.PI / 2), C.wood, 0, 1.3, 0)
      .box(0.13, 0.13, 0.13, C.red, 0.2, 1.08, 0)
      .box(0.12, 0.12, 0.12, C.roofBlue, -0.2, 1.1, 0)
      .ball(0.075, C.gold, 0, 1.18, 0.2, 1)
      .flag(0, 0, 1.3, 0.35, C.red, C.gold),
  saco: () => {
    const m = base(C.grassDark, 0.55);
    for (const [x, z, c] of [
      [-0.25, 0.05, C.red],
      [0.25, -0.05, C.roofTeal],
    ] as const)
      m.cyl(0.17, 0.14, 0.4, '#c9a56b', x, 0.05, z, 12)
        .box(0.2, 0.2, 0.14, c, x, 0.43, z)
        .ball(0.1, '#c98d5f', x, 0.74, z, 1)
        .ball(0.1, '#33241c', x, 0.78, z - 0.03, 1);
    return m;
  },
  sanfona: () => {
    const m = base(C.wood, 0.5);
    for (let i = 0; i < 7; i++)
      m.box(0.06, 0.5 + (i % 2) * 0.06, 0.3, i % 2 ? C.red : C.white, -0.18 + i * 0.06, 0.12, 0);
    m.box(0.16, 0.62, 0.34, C.red, -0.3, 0.08, 0).box(0.16, 0.62, 0.34, C.red, 0.3, 0.08, 0);
    for (let i = 0; i < 6; i++)
      m.box(0.1, 0.07, 0.03, C.white, 0.3, 0.14 + i * 0.09, 0.18).ball(
        0.02,
        C.gold,
        -0.3,
        0.17 + i * 0.09,
        0.18,
      );
    return m;
  },
  zabumba: () => {
    const m = base(C.wood, 0.45)
      .add(disco(0.4, 0.34), C.roofBlue, 0, 0.5, 0)
      .add(disco(0.36, 0.37), C.cream, 0, 0.5, 0);
    for (const z of [-0.15, 0.15]) m.add(new THREE.TorusGeometry(0.4, 0.035, 8, 24), C.gold, 0, 0.5, z);
    return m
      .add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6).rotateZ(-0.7), C.wood, 0.3, 0.72, 0.26)
      .ball(0.07, C.red, 0.13, 0.53, 0.26, 1);
  },
  palquinho: () => {
    const m = new Mb().box(1.2, 0.2, 0.8, C.wood, 0, 0, 0).box(1.1, 0.75, 0.05, C.purple, 0, 0.2, -0.36);
    for (const x of [-0.56, 0.56])
      for (const z of [-0.36, 0.36]) m.cyl(0.03, 0.03, 0.95, C.white, x, 0.2, z, 7);
    m.gable(1.3, 0.28, 0.95, C.gold, 0, 1.12, 0)
      .cyl(0.012, 0.012, 0.34, C.dark, 0, 0.2, 0.1, 6)
      .ball(0.04, C.dark, 0, 0.57, 0.1, 1);
    return varal(m, 1.1, 1.1, 0.42);
  },
  som: () => {
    const m = new Mb();
    for (const x of [-0.28, 0.28])
      m.box(0.46, 0.85, 0.36, C.dark, x, 0, 0)
        .add(disco(0.16, 0.04), C.metal, x, 0.26, 0.18)
        .add(disco(0.09, 0.05), C.roofBlue, x, 0.26, 0.19)
        .add(disco(0.1, 0.04), C.metal, x, 0.62, 0.18)
        .add(disco(0.05, 0.05), C.gold, x, 0.62, 0.19);
    return varal(m, 1, 0.95, 0.22);
  },
  quadrilha: () => pessoa(pessoa(base('#d9b48a', 0.5), -0.2, 0, C.red), 0.2, 0, C.pink, true),
  carroca: () => {
    const m = new Mb().box(0.85, 0.08, 0.5, C.wood, 0, 0.3, 0);
    for (const z of [-0.25, 0.25])
      m.box(0.85, 0.2, 0.04, '#a77c50', 0, 0.38, z)
        .add(new THREE.TorusGeometry(0.24, 0.04, 6, 18), C.wood, 0, 0.28, z * 1.3)
        .add(disco(0.06, 0.06), C.red, 0, 0.28, z * 1.3)
        .box(0.6, 0.04, 0.04, C.wood, -0.65, 0.3, z * 0.7);
    for (let i = 0; i < 9; i++)
      m.ball(
        0.11,
        i % 3 ? C.gold : C.orange,
        -0.3 + (i % 5) * 0.15,
        0.48 + (i > 4 ? 0.1 : 0),
        i % 2 ? 0.1 : -0.1,
        1,
      );
    return m;
  },
  espantalho: () =>
    base(C.dirtDark, 0.35)
      .box(0.05, 0.95, 0.05, C.wood, 0, 0.05, 0)
      .box(0.8, 0.05, 0.05, C.wood, 0, 0.65, 0)
      .box(0.34, 0.36, 0.16, C.red, 0, 0.4, 0)
      .box(0.1, 0.1, 0.17, C.gold, -0.08, 0.45, 0.005)
      .box(0.1, 0.1, 0.17, C.roofBlue, 0.09, 0.6, 0.005)
      .ball(0.15, C.sand, 0, 0.92, 0, 1)
      .cyl(0.27, 0.27, 0.03, C.goldDark, 0, 1, 0, 16)
      .cone(0.16, 0.2, C.gold, 0, 1.03, 0, 12)
      .ball(0.05, C.gold, -0.42, 0.68, 0)
      .ball(0.05, C.gold, 0.42, 0.68, 0),
  cerquinha: () => {
    const m = new Mb();
    for (let i = 0; i < 6; i++)
      m.box(0.09, 0.5, 0.05, C.white, -0.5 + i * 0.2, 0, 0).cone(
        0.065,
        0.08,
        C.white,
        -0.5 + i * 0.2,
        0.5,
        0,
        4,
      );
    m.box(1.2, 0.06, 0.03, C.white, 0, 0.14, -0.03).box(1.2, 0.06, 0.03, C.white, 0, 0.34, -0.03);
    return varal(m, 1.1, 0.46, 0.06);
  },
  pocofesta: () => {
    const m = new Mb()
      .cyl(0.34, 0.36, 0.34, C.stone, 0, 0, 0, 16)
      .cyl(0.26, 0.26, 0.02, C.waterDeep, 0, 0.34, 0, 16);
    for (const x of [-0.32, 0.32]) m.box(0.06, 0.6, 0.06, C.wood, x, 0.34, 0);
    m.gable(0.95, 0.26, 0.6, C.gold, 0, 0.94, 0).cyl(0.08, 0.06, 0.12, C.red, 0, 0.5, 0, 10);
    return varal(m, 0.9, 0.96, 0.32);
  },
  chita: () => {
    const m = base('#d9b48a', 0.58);
    for (const x of [-0.45, 0.45]) m.box(0.2, 0.9, 0.2, C.pink, x, 0.05, 0);
    m.box(1.1, 0.24, 0.22, C.pink, 0, 0.95, 0);
    for (let i = 0; i < 12; i++) {
      const alto = i > 7;
      const [x, y] = alto
        ? [-0.3 + (i - 8) * 0.2, 1.07]
        : [i % 2 ? 0.45 : -0.45, 0.17 + Math.floor(i / 2) * 0.22];
      m.ball(0.065, [C.gold, C.white, C.red, C.purple][i % 4]!, x, y, 0.11, 1).ball(
        0.03,
        C.leaf,
        x,
        y,
        0.17,
        1,
      );
    }
    return m;
  },
  carrossel: () => {
    const m = new Mb().cyl(0.6, 0.62, 0.1, C.red, 0, 0, 0, 24).cyl(0.1, 0.1, 0.8, C.gold, 0, 0.1, 0, 12);
    for (let i = 0; i < 8; i++)
      m.add(
        new THREE.ConeGeometry(0.66, 0.36, 4, 1, false, (i * Math.PI) / 4, Math.PI / 4),
        i % 2 ? C.white : C.red,
        0,
        1.05,
        0,
      );
    for (let i = 0; i < 5; i++) {
      const [x, z] = [Math.cos(i * 1.26 + 0.4) * 0.42, Math.sin(i * 1.26 + 0.4) * 0.42];
      m.cyl(0.012, 0.012, 0.78, C.gold, x, 0.1, z, 5)
        .box(0.2, 0.11, 0.08, cores[i]!, x, 0.36, z)
        .box(0.07, 0.15, 0.07, cores[i]!, x + 0.09, 0.42, z);
    }
    return m.ball(0.06, C.gold, 0, 1.27, 0, 1);
  },
  rodagigante: () => {
    const m = new Mb().box(0.9, 0.05, 0.5, C.stoneDark, 0, 0, 0);
    for (const z of [-0.14, 0.14]) {
      m.add(new THREE.TorusGeometry(0.48, 0.025, 6, 28), C.roofBlue, 0, 0.72, z);
      for (let i = 0; i < 4; i++)
        m.add(new THREE.BoxGeometry(0.96, 0.025, 0.025).rotateZ((i * Math.PI) / 4), C.white, 0, 0.72, z);
      for (const s of [-1, 1])
        m.add(new THREE.BoxGeometry(0.05, 0.75, 0.04).rotateZ(s * 0.35), C.red, s * 0.13, 0.38, z * 1.3);
    }
    for (let i = 0; i < 8; i++)
      m.box(
        0.15,
        0.12,
        0.2,
        cores[i % 5]!,
        Math.cos((i * Math.PI) / 4) * 0.48,
        0.62 + Math.sin((i * Math.PI) / 4) * 0.48,
        0,
      );
    return m;
  },
  fogueirona: () => {
    const m = base(C.stoneDark, 0.55);
    for (let k = 0; k < 4; k++)
      for (const s of [-0.24, 0.24]) {
        const y = 0.05 + k * 0.1;
        if (k % 2) m.box(0.7, 0.1, 0.1, C.wood, 0, y, s);
        else m.box(0.1, 0.1, 0.7, C.wood, s, y, 0);
      }
    return m
      .cone(0.3, 0.95, C.orange, 0, 0.25, 0, 8)
      .cone(0.2, 0.7, C.gold, 0.05, 0.28, 0.12, 8)
      .cone(0.14, 0.5, C.red, -0.15, 0.3, 0.05, 7);
  },
  mastro: () => {
    const m = base(C.stone, 0.4).cyl(0.035, 0.05, 1.2, C.white, 0, 0.05, 0, 8);
    for (let i = 0; i < 8; i++)
      m.add(
        new THREE.TorusGeometry(0.05, 0.02, 5, 10).rotateX(Math.PI / 2 + 0.3),
        i % 2 ? C.red : C.roofBlue,
        0,
        0.15 + i * 0.13,
        0,
      );
    m.box(0.36, 0.36, 0.03, C.gold, 0, 0.98, 0.05)
      .box(0.28, 0.28, 0.035, C.white, 0, 1.02, 0.05)
      .ball(0.07, C.red, 0, 1.16, 0.07, 1);
    for (let i = 0; i < 4; i++)
      m.add(
        new THREE.BoxGeometry(0.03, 0.75, 0.02).rotateZ(0.42).rotateY(i * 1.57 + 0.6),
        cores[i]!,
        Math.cos(i * 1.57 + 0.6) * 0.16,
        0.55,
        -Math.sin(i * 1.57 + 0.6) * 0.16,
      );
    return m;
  },
  coretofesta: () => {
    const m = new Mb().cyl(0.58, 0.62, 0.18, C.stone, 0, 0, 0, 8);
    for (let i = 0; i < 8; i++)
      m.cyl(
        0.025,
        0.025,
        0.65,
        C.white,
        Math.cos((i * Math.PI) / 4) * 0.5,
        0.18,
        Math.sin((i * Math.PI) / 4) * 0.5,
        6,
      );
    m.cone(0.68, 0.42, C.roofTeal, 0, 0.83, 0, 8).ball(0.06, C.gold, 0, 1.27, 0, 1);
    for (let i = 0; i < 20; i++)
      m.add(
        new THREE.ConeGeometry(0.06, 0.13, 3).rotateX(Math.PI),
        cores[i % 5]!,
        Math.cos(i * 0.314) * 0.56,
        0.76,
        Math.sin(i * 0.314) * 0.56,
      );
    return pessoa(m, 0, 0, C.red);
  },
};
