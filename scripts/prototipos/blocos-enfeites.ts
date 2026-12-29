// Os 30 enfeites propostos para o bloco do cidadão (doc 58), centrados em (0, 0) e com cerca de 1 lote de largura.
import * as THREE from 'three';
import { tecoteco } from '../../apps/web/src/world/aircraft';
import { C, Mb } from '../../apps/web/src/world/models';

const base = (c: string = C.sidewalk, r = 0.5) => new Mb().cyl(r, r + 0.03, 0.05, c, 0, 0, 0, 20);
const roda = (r: number, x: number, y: number, z: number, m: Mb, cor: string = C.dark) =>
  m.add(new THREE.TorusGeometry(r, r * 0.14, 6, 18), cor, x, y, z);
const deitado = (r: number, l: number, seg = 14) =>
  new THREE.CylinderGeometry(r, r, l, seg).rotateZ(Math.PI / 2);
const inclina = (w: number, h: number, d: number, x = 0, z = 0) =>
  new THREE.BoxGeometry(w, h, d).rotateX(x).rotateZ(z);
const flores = [C.red, C.gold, C.pink, C.purple, C.orange];

export const ENFEITES: Record<string, () => Mb> = {
  // Com mudas.
  arco: () => {
    const m = new Mb();
    for (let i = 0; i <= 14; i++) {
      const a = (Math.PI * i) / 14;
      const [x, y] = [Math.cos(a) * 0.42, 0.45 + Math.sin(a) * 0.42];
      m.ball(0.11, i % 2 ? C.leaf : C.leafDark, x, y, 0).ball(0.055, flores[i % 5]!, x, y + 0.03, 0.09, 1);
    }
    for (const x of [-0.42, 0.42])
      for (let i = 0; i < 4; i++)
        m.ball(0.1, i % 2 ? C.leaf : C.leafDark, x, 0.06 + i * 0.12, 0).ball(
          0.05,
          flores[i]!,
          x,
          0.1 + i * 0.12,
          0.09,
          1,
        );
    return m;
  },
  girassol: () => {
    const m = new Mb().box(1, 0.1, 0.4, C.dirtDark, 0, 0, 0);
    for (let i = 0; i < 4; i++) {
      const [x, y] = [-0.36 + i * 0.24, 0.62 + (i % 2) * 0.2];
      m.cyl(0.02, 0.025, y, C.leafDark, x, 0.05, 0, 6).ball(0.06, C.leaf, x + 0.07, y * 0.5, 0);
      m.add(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 12).rotateX(1.3), C.gold, x, y, 0.03);
      m.add(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 12).rotateX(1.3), C.wood, x, y, 0.045);
    }
    return m;
  },
  coelho: () =>
    base(C.stone, 0.4)
      .ball(0.3, C.leafDark, 0, 0.32, 0, 1)
      .ball(0.2, C.leaf, 0, 0.72, 0.06, 1)
      .add(new THREE.SphereGeometry(0.07, 8, 8).scale(1, 2.6, 0.8), C.leafDark, -0.09, 1.02, 0)
      .add(new THREE.SphereGeometry(0.07, 8, 8).scale(1, 2.6, 0.8), C.leafDark, 0.09, 1.02, 0)
      .ball(0.09, C.leafLight, 0.22, 0.25, 0.2, 1)
      .ball(0.09, C.leafLight, -0.22, 0.25, 0.2, 1),
  cacto: () =>
    new Mb()
      .cyl(0.28, 0.2, 0.28, '#c8674a', 0, 0, 0, 14)
      .cyl(0.3, 0.3, 0.06, '#b4553c', 0, 0.25, 0, 14)
      .cyl(0.13, 0.14, 0.7, C.leafDark, 0, 0.3, 0, 10)
      .ball(0.13, C.leafDark, 0, 1, 0, 1)
      .add(deitado(0.06, 0.24, 8), C.leafDark, 0.2, 0.6, 0)
      .cyl(0.06, 0.06, 0.26, C.leafDark, 0.31, 0.57, 0, 8)
      .add(deitado(0.055, 0.22, 8), C.leaf, -0.19, 0.5, 0)
      .cyl(0.055, 0.055, 0.2, C.leaf, -0.29, 0.47, 0, 8)
      .ball(0.07, C.pink, 0, 1.13, 0, 1),
  bambu: () => {
    const m = new Mb().box(0.9, 0.08, 0.4, C.stoneDark, 0, 0, 0);
    for (let i = 0; i < 8; i++) {
      const [x, z, h] = [-0.36 + i * 0.103, i % 2 ? 0.08 : -0.08, 0.85 + ((i * 3) % 4) * 0.12];
      for (let k = 0; k < 5; k++)
        m.cyl(0.032, 0.035, h / 5 - 0.012, k % 2 ? '#9ccf5a' : '#7fb84a', x, 0.08 + (k * h) / 5, z, 7);
      m.add(inclina(0.24, 0.02, 0.07, 0, 0.5), C.leaf, x + 0.08, h, z).add(
        inclina(0.22, 0.02, 0.07, 0, -0.5),
        C.leafDark,
        x - 0.07,
        h * 0.85,
        z,
      );
    }
    return m;
  },
  labirinto: () => {
    const m = new Mb().box(1.2, 0.04, 1.2, C.sand, 0, 0, 0);
    const p = (x: number, z: number, w: number, d: number) =>
      m.box(w, 0.26, d, C.leafDark, x, 0.04, z).box(w * 0.98, 0.03, d * 0.9, C.leaf, x, 0.29, z);
    p(0, -0.55, 1.2, 0.1);
    p(-0.55, 0, 0.1, 1.2);
    p(0.55, 0, 0.1, 1.2);
    p(-0.33, 0.55, 0.5, 0.1);
    p(0.4, 0.55, 0.36, 0.1);
    p(-0.1, -0.28, 0.6, 0.09);
    p(0.22, 0.02, 0.09, 0.62);
    p(-0.27, 0.2, 0.35, 0.09);
    return m.cyl(0.05, 0.06, 0.4, C.gold, 0, 0.04, -0.05, 8);
  },
  // Com tijolos.
  poco: () => {
    const m = new Mb()
      .cyl(0.36, 0.38, 0.36, '#c4573b', 0, 0, 0, 16)
      .cyl(0.39, 0.39, 0.06, C.stone, 0, 0.34, 0, 16)
      .cyl(0.28, 0.28, 0.02, C.waterDeep, 0, 0.39, 0, 16);
    for (const x of [-0.34, 0.34]) m.box(0.06, 0.62, 0.06, C.wood, x, 0.38, 0);
    return m
      .gable(1, 0.28, 0.6, C.roofRed, 0, 0.98, 0)
      .add(deitado(0.035, 0.7), C.wood, 0, 0.82, 0)
      .box(0.02, 0.2, 0.02, C.cream, 0, 0.6, 0)
      .cyl(0.08, 0.06, 0.12, C.metal, 0, 0.48, 0, 10);
  },
  churrasqueira: () => {
    const m = new Mb().box(0.9, 0.5, 0.5, '#c4573b', 0, 0, 0);
    for (const y of [0.12, 0.25, 0.38]) m.box(0.92, 0.018, 0.52, '#e3a98f', 0, y, 0);
    m.box(0.96, 0.06, 0.56, C.stone, 0, 0.5, 0)
      .box(0.42, 0.22, 0.03, '#33241c', -0.15, 0.16, 0.25)
      .box(0.3, 0.08, 0.04, C.orange, -0.15, 0.17, 0.26);
    m.box(0.36, 0.7, 0.34, '#b4553c', -0.22, 0.56, -0.06).box(0.42, 0.06, 0.4, C.stone, -0.22, 1.26, -0.06);
    for (let i = 0; i < 3; i++) m.add(deitado(0.035, 0.24, 8), C.red, 0.24, 0.6, -0.12 + i * 0.12);
    return m;
  },
  ponte: () => {
    const m = new Mb().box(1.2, 0.03, 0.42, C.water, 0, 0, 0);
    for (let i = 0; i < 9; i++) {
      const z = -0.48 + i * 0.12;
      const y = 0.08 + 0.2 * (1 - (z / 0.55) ** 2);
      m.box(0.6, 0.06, 0.125, i % 2 ? C.stone : C.stoneDark, 0, y, z);
      for (const x of [-0.28, 0.28]) m.box(0.07, 0.16, 0.125, '#c4573b', x, y + 0.05, z);
    }
    return m;
  },
  portal: () => {
    const m = new Mb();
    for (const x of [-0.42, 0.42])
      m.box(0.26, 0.95, 0.26, '#c8674a', x, 0, 0)
        .box(0.32, 0.07, 0.32, C.stone, x, 0.95, 0)
        .ball(0.09, C.gold, x, 1.1, 0, 1);
    m.box(0.62, 0.12, 0.14, C.stone, 0, 0.78, 0);
    for (let i = 0; i < 5; i++) m.box(0.025, 0.62, 0.025, C.dark, -0.24 + i * 0.12, 0.04, 0);
    return m.box(0.58, 0.03, 0.03, C.dark, 0, 0.3, 0);
  },
  casinha: () =>
    new Mb()
      .box(0.6, 0.42, 0.66, '#c4573b', 0, 0, -0.08)
      .gable(0.78, 0.3, 0.8, C.roofBlue, 0, 0.42, -0.08, true)
      .box(0.26, 0.3, 0.03, C.dark, 0, 0, 0.26)
      .cyl(0.1, 0.12, 0.07, C.red, 0.42, 0, 0.36, 12)
      .add(new THREE.SphereGeometry(0.13, 10, 8).scale(1, 0.9, 1.4), '#b98a5e', -0.4, 0.14, 0.38)
      .ball(0.1, '#b98a5e', -0.4, 0.32, 0.52, 1)
      .ball(0.03, C.dark, -0.4, 0.32, 0.63, 1)
      .box(0.05, 0.1, 0.04, C.wood, -0.49, 0.28, 0.5)
      .box(0.05, 0.1, 0.04, C.wood, -0.31, 0.28, 0.5),
  espelho: () => {
    const m = new Mb().box(1.2, 0.12, 0.7, C.stone, 0, 0, 0).box(1.06, 0.02, 0.56, C.water, 0, 0.115, 0);
    for (const [x, z] of [
      [-0.3, 0.1],
      [0.1, -0.12],
      [0.36, 0.12],
    ] as const)
      m.cyl(0.11, 0.11, 0.015, C.leaf, x, 0.135, z, 12).ball(0.045, C.pink, x, 0.18, z, 1);
    return m
      .box(0.12, 0.4, 0.12, '#c4573b', -0.5, 0.12, -0.27)
      .box(0.12, 0.4, 0.12, '#c4573b', 0.5, 0.12, -0.27);
  },
  // Com tintas.
  mural: () => {
    const m = new Mb().box(1.2, 0.75, 0.1, C.white, 0, 0.05, 0).box(1.28, 0.06, 0.16, C.stoneDark, 0, 0, 0);
    return m
      .box(1.12, 0.3, 0.02, C.leaf, 0, 0.09, 0.055)
      .box(1.12, 0.36, 0.02, C.glass, 0, 0.39, 0.055)
      .add(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 16).rotateX(Math.PI / 2), C.gold, 0.32, 0.6, 0.07)
      .box(0.18, 0.2, 0.03, C.red, -0.32, 0.3, 0.07)
      .box(0.16, 0.3, 0.03, C.purple, -0.12, 0.3, 0.07)
      .box(0.2, 0.15, 0.03, C.orange, 0.09, 0.3, 0.07);
  },
  amarelinha: () => {
    const m = new Mb();
    let i = 0;
    const q = (x: number, z: number) =>
      m.box(0.26, 0.03, 0.22, flores[i++ % 5]!, x, 0, z).box(0.1, 0.035, 0.1, C.white, x, 0, z);
    for (const [z, d] of [
      [0.55, 0],
      [0.31, 1],
      [0.07, 0],
      [-0.17, 1],
      [-0.41, 0],
    ] as const)
      if (d) {
        q(-0.14, z);
        q(0.14, z);
      } else q(0, z);
    return m.cyl(0.18, 0.18, 0.03, C.roofBlue, 0, 0, -0.68, 16);
  },
  guardasol: () => {
    const m = base(C.sand, 0.62).cyl(0.02, 0.02, 1, C.white, 0, 0.05, -0.05, 8);
    for (let i = 0; i < 8; i++)
      m.add(
        new THREE.ConeGeometry(0.5, 0.26, 4, 1, false, (i * Math.PI) / 4, Math.PI / 4),
        i % 2 ? C.white : C.red,
        0,
        1.05,
        -0.05,
      );
    for (const x of [-0.3, 0.3])
      m.box(0.22, 0.04, 0.4, x < 0 ? C.roofBlue : C.gold, x, 0.14, 0.18)
        .add(inclina(0.22, 0.04, 0.34, 1.05), x < 0 ? C.roofBlue : C.gold, x, 0.29, -0.08)
        .box(0.2, 0.1, 0.03, C.wood, x, 0.05, 0.32)
        .box(0.2, 0.1, 0.03, C.wood, x, 0.05, 0.02);
    return m;
  },
  correio: () =>
    base(C.leafDark, 0.28)
      .box(0.09, 0.6, 0.09, C.wood, 0, 0.05, 0)
      .box(0.34, 0.2, 0.56, C.red, 0, 0.65, 0)
      .add(new THREE.CylinderGeometry(0.17, 0.17, 0.56, 16).rotateX(Math.PI / 2), C.red, 0, 0.85, 0)
      .box(0.22, 0.14, 0.03, C.white, 0, 0.72, 0.28)
      .box(0.03, 0.24, 0.05, C.gold, 0.19, 0.82, 0.1)
      .box(0.03, 0.09, 0.14, C.gold, 0.19, 1, 0.14),
  bicicleta: () => {
    const m = new Mb().box(1.2, 0.03, 0.4, C.sidewalk, 0, 0, 0);
    for (const x of [-0.34, 0.34]) roda(0.2, x, 0.25, 0, m);
    return m
      .add(inclina(0.42, 0.045, 0.045, 0, 0.15), C.roofTeal, 0.04, 0.5, 0)
      .add(inclina(0.4, 0.045, 0.045, 0, 0.85), C.roofTeal, 0.05, 0.38, 0)
      .add(inclina(0.36, 0.045, 0.045, 0, -1.2), C.roofTeal, -0.11, 0.38, 0)
      .add(inclina(0.34, 0.035, 0.035, 0, 0), C.roofTeal, -0.18, 0.25, 0)
      .add(inclina(0.4, 0.045, 0.045, 0, -1.25), C.metal, 0.29, 0.43, 0)
      .box(0.18, 0.05, 0.1, C.dark, -0.18, 0.56, 0)
      .box(0.04, 0.04, 0.36, C.dark, 0.22, 0.63, 0)
      .box(0.18, 0.13, 0.22, C.goldDark, 0.4, 0.52, 0);
  },
  passarinho: () =>
    base(C.leafDark, 0.28)
      .box(0.07, 0.75, 0.07, C.wood, 0, 0.05, 0)
      .box(0.36, 0.34, 0.32, C.roofTeal, 0, 0.8, 0)
      .gable(0.52, 0.2, 0.46, C.orange, 0, 1.14, 0, true)
      .add(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 14).rotateX(Math.PI / 2), C.dark, 0, 1, 0.165)
      .box(0.03, 0.03, 0.14, C.wood, 0, 0.88, 0.2)
      .ball(0.075, C.red, 0.28, 0.72, 0.18, 1)
      .box(0.34, 0.03, 0.2, C.wood, 0.2, 0.62, 0.14)
      .cone(0.025, 0.06, C.gold, 0.28, 0.72, 0.26, 5),
  // De medalhas, coleções e carreiras.
  trofeu: () =>
    new Mb()
      .box(0.56, 0.16, 0.56, C.stoneDark, 0, 0, 0)
      .box(0.4, 0.16, 0.4, C.navy, 0, 0.16, 0)
      .cyl(0.05, 0.12, 0.2, C.goldDark, 0, 0.32, 0, 12)
      .cyl(0.27, 0.1, 0.4, C.gold, 0, 0.5, 0, 18)
      .cyl(0.29, 0.29, 0.04, '#ffe08a', 0, 0.9, 0, 18)
      .add(new THREE.TorusGeometry(0.13, 0.03, 8, 16), C.gold, -0.27, 0.72, 0)
      .add(new THREE.TorusGeometry(0.13, 0.03, 8, 16), C.gold, 0.27, 0.72, 0),
  livro: () => {
    const m = new Mb().box(0.7, 0.12, 0.4, C.stoneDark, 0, 0, 0);
    for (const s of [-1, 1])
      m.add(inclina(0.56, 0.05, 0.72, 0.9, 0).rotateY(s * -0.12), C.roofBlue, s * 0.28, 0.45, 0).add(
        inclina(0.5, 0.06, 0.64, 0.9, 0).rotateY(s * -0.12),
        C.white,
        s * 0.27,
        0.48,
        0.03,
      );
    for (let i = 0; i < 4; i++)
      for (const s of [-1, 1])
        m.add(inclina(0.34, 0.02, 0.03, 0.9), C.metal, s * 0.27, 0.68 - i * 0.12, -0.08 + i * 0.095);
    return m.add(inclina(0.06, 0.02, 0.5, 0.9), C.red, 0.02, 0.46, 0.1);
  },
  telescopio: () => {
    const m = base(C.stone, 0.42);
    for (let i = 0; i < 3; i++)
      m.add(
        new THREE.CylinderGeometry(0.02, 0.025, 0.62, 6)
          .rotateZ(0.4)
          .translate(0.12, 0, 0)
          .rotateY(i * 2.1),
        C.wood,
        0,
        0.33,
        0,
      );
    return m
      .add(new THREE.CylinderGeometry(0.12, 0.09, 0.7, 16).rotateZ(-0.95), C.navy, 0.08, 0.76, 0)
      .add(new THREE.CylinderGeometry(0.135, 0.135, 0.08, 16).rotateZ(-0.95), C.gold, 0.36, 0.96, 0)
      .add(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 12).rotateZ(-0.95), C.gold, -0.26, 0.52, 0);
  },
  xadrez: () => {
    const m = new Mb().box(1.24, 0.05, 1.24, C.wood, 0, 0, 0);
    for (let x = 0; x < 6; x++)
      for (let z = 0; z < 6; z++)
        m.box(0.19, 0.03, 0.19, (x + z) % 2 ? C.dark : C.cream, -0.475 + x * 0.19, 0.04, -0.475 + z * 0.19);
    const peca = (x: number, z: number, c: string, h: number, k: number) => {
      m.cyl(0.06, 0.09, h, c, x, 0.07, z, 10).ball(0.07, c, x, 0.1 + h, z, 1);
      if (k) m.cyl(0.08, 0.06, 0.05, c, x, 0.13 + h, z, 8).box(0.03, 0.1, 0.03, C.gold, x, 0.17 + h, z);
    };
    peca(-0.285, -0.475, C.dark, 0.36, 1);
    peca(0.095, -0.285, C.dark, 0.18, 0);
    peca(0.475, -0.475, C.dark, 0.24, 0);
    peca(-0.475, 0.285, C.white, 0.18, 0);
    peca(0.095, 0.475, C.white, 0.36, 1);
    peca(0.285, 0.095, C.white, 0.18, 0);
    return m;
  },
  trigo: () => {
    const m = new Mb().box(0.5, 0.18, 0.5, C.stoneDark, 0, 0, 0).box(0.36, 0.12, 0.36, C.stone, 0, 0.18, 0);
    for (const [r, h] of [
      [-0.35, 0.62],
      [0, 0.78],
      [0.35, 0.62],
    ] as const) {
      const p = (d: number) => [-Math.sin(r) * d, 0.3 + Math.cos(r) * d] as const;
      const [a, b] = p(h / 2);
      m.add(new THREE.CylinderGeometry(0.018, 0.022, h, 6).rotateZ(r), C.goldDark, a, b, 0);
      for (let k = 0; k < 5; k++) {
        const [x, y] = p(h * 0.55 + k * 0.08);
        for (const s of [-1, 1])
          m.add(
            new THREE.SphereGeometry(0.05, 8, 6).scale(0.8, 1.5, 0.8).rotateZ(r - s * 0.5),
            C.gold,
            x + s * 0.045,
            y,
            0,
          );
      }
    }
    return m;
  },
  robo: () => {
    const m = base(C.leafDark, 0.42)
      .box(0.42, 0.4, 0.32, C.white, 0, 0.24, 0)
      .box(0.24, 0.14, 0.03, C.roofTeal, 0, 0.36, 0.165)
      .box(0.34, 0.26, 0.28, C.metal, 0, 0.7, 0)
      .box(0.28, 0.13, 0.03, C.dark, 0, 0.77, 0.145)
      .ball(0.035, C.gold, -0.07, 0.835, 0.165, 1)
      .ball(0.035, C.gold, 0.07, 0.835, 0.165, 1)
      .cyl(0.012, 0.012, 0.14, C.metal, 0, 0.96, 0, 6)
      .ball(0.045, C.red, 0, 1.12, 0, 1);
    for (const x of [-0.14, 0.14]) m.box(0.13, 0.2, 0.3, C.dark, x, 0.05, 0);
    for (const x of [-0.27, 0.27]) m.add(inclina(0.08, 0.08, 0.34, 0.2), C.metal, x, 0.52, 0.12);
    return m
      .cyl(0.09, 0.08, 0.16, C.roofBlue, 0.27, 0.36, 0.34, 12)
      .add(inclina(0.04, 0.04, 0.22, -0.5), C.roofBlue, 0.27, 0.5, 0.5)
      .cyl(0.05, 0.05, 0.1, C.leaf, -0.27, 0.42, 0.34, 8)
      .ball(0.06, C.pink, -0.27, 0.56, 0.34, 1);
  },
  // Do porto, do trem, do aeroporto e das temporadas.
  aviaozinho: () => {
    const g = tecoteco(C.red)
      .build()
      .clone()
      .scale(0.42, 0.42, 0.42)
      .rotateZ(0.25)
      .rotateY(-0.5)
      .translate(0, 0.86, 0);
    return base(C.stone, 0.36).cyl(0.03, 0.05, 0.75, C.metal, 0, 0.05, 0, 8).piece(g);
  },
  barco: () => {
    const f = new THREE.Shape();
    f.moveTo(-0.5, -0.17);
    f.lineTo(0.2, -0.17);
    f.quadraticCurveTo(0.45, -0.12, 0.6, 0);
    f.quadraticCurveTo(0.45, 0.12, 0.2, 0.17);
    f.lineTo(-0.5, 0.17);
    const casco = (h: number) =>
      new THREE.ExtrudeGeometry(f, { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2);
    const vela = new THREE.Shape([
      new THREE.Vector2(0.03, 0),
      new THREE.Vector2(0.45, 0),
      new THREE.Vector2(0.03, 0.72),
    ]);
    const vela2 = new THREE.Shape([
      new THREE.Vector2(-0.03, 0),
      new THREE.Vector2(-0.34, 0),
      new THREE.Vector2(-0.03, 0.55),
    ]);
    const v = (s: THREE.Shape) => new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false });
    return new Mb()
      .box(1.2, 0.06, 0.6, C.sand, 0, 0, 0)
      .add(casco(0.2), C.roofBlue, 0, 0.3, 0)
      .add(casco(0.05).scale(1.04, 1, 1.06), C.white, 0, 0.33, 0)
      .cyl(0.02, 0.025, 0.95, C.wood, 0, 0.3, 0, 8)
      .add(v(vela), C.white, 0, 0.42, 0)
      .add(v(vela2), C.red, 0, 0.42, 0);
  },
  ancora: () =>
    base(C.stoneDark, 0.42)
      .box(0.09, 0.72, 0.09, C.navy, 0, 0.22, 0)
      .box(0.42, 0.08, 0.08, C.navy, 0, 0.76, 0)
      .add(new THREE.TorusGeometry(0.09, 0.03, 8, 16), C.navy, 0, 1.02, 0)
      .add(new THREE.TorusGeometry(0.32, 0.05, 8, 18, Math.PI).rotateZ(Math.PI), C.navy, 0, 0.42, 0)
      .cone(0.09, 0.16, C.navy, -0.32, 0.4, 0, 6)
      .cone(0.09, 0.16, C.navy, 0.32, 0.4, 0, 6)
      .add(new THREE.TorusGeometry(0.2, 0.025, 6, 20).rotateX(0.35), C.goldDark, 0.02, 0.6, 0.06),
  trenzinho: () => {
    const m = new Mb().box(1.3, 0.05, 0.42, C.stoneDark, 0, 0, 0);
    for (let i = 0; i < 7; i++) m.box(0.07, 0.03, 0.4, C.wood, -0.54 + i * 0.18, 0.05, 0);
    m.add(deitado(0.13, 0.42), C.roofTeal, 0.32, 0.32, 0)
      .box(0.24, 0.36, 0.3, C.red, 0.03, 0.16, 0)
      .box(0.3, 0.04, 0.36, C.dark, 0.03, 0.52, 0)
      .cyl(0.05, 0.035, 0.16, C.dark, 0.42, 0.43, 0, 10)
      .ball(0.05, C.gold, 0.55, 0.33, 0, 1);
    m.box(0.42, 0.18, 0.3, C.gold, -0.36, 0.18, 0);
    for (let i = 0; i < 5; i++) m.ball(0.08, flores[i]!, -0.5 + i * 0.07, 0.38, i % 2 ? 0.05 : -0.05, 1);
    for (const x of [-0.5, -0.24, 0.05, 0.25, 0.43]) for (const z of [-0.15, 0.15]) roda(0.07, x, 0.15, z, m);
    return m;
  },
  balao: () => {
    const m = base(C.leafDark, 0.34);
    for (let i = 0; i < 8; i++)
      m.add(
        new THREE.SphereGeometry(0.4, 4, 14, (i * Math.PI) / 4, Math.PI / 4).scale(1, 1.12, 1),
        i % 2 ? C.white : [C.red, C.gold, C.roofBlue, C.orange][i / 2]!,
        0,
        1.02,
        0,
      );
    m.box(0.24, 0.18, 0.24, C.goldDark, 0, 0.18, 0).box(0.27, 0.04, 0.27, C.wood, 0, 0.35, 0);
    for (const x of [-0.11, 0.11])
      for (const z of [-0.11, 0.11]) m.cyl(0.008, 0.008, 0.36, C.dark, x, 0.36, z, 4);
    return m.cyl(0.01, 0.01, 0.16, C.dark, 0, 0.03, 0, 4);
  },
  neve: () => {
    const m = new Mb()
      .cyl(0.34, 0.4, 0.18, C.wood, 0, 0, 0, 18)
      .cyl(0.33, 0.33, 0.04, C.white, 0, 0.18, 0, 18);
    m.cone(0.15, 0.4, C.pine, -0.1, 0.22, -0.04, 8)
      .cone(0.1, 0.2, C.white, -0.1, 0.46, -0.04, 8)
      .box(0.16, 0.14, 0.14, C.red, 0.13, 0.22, 0.04)
      .gable(0.2, 0.1, 0.18, C.white, 0.13, 0.36, 0.04);
    for (let i = 0; i < 16; i++)
      m.ball(0.016, C.white, Math.cos(i * 2.4) * 0.24, 0.45 + (i % 6) * 0.07, Math.sin(i * 2.4) * 0.22, 1);
    m.add(new THREE.TorusGeometry(0.36, 0.012, 6, 32), '#cfeaf6', 0, 0.56, 0).add(
      new THREE.TorusGeometry(0.36, 0.012, 6, 32).rotateY(Math.PI / 2),
      '#cfeaf6',
      0,
      0.56,
      0,
    );
    return m;
  },
};
