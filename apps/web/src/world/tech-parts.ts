import * as THREE from 'three';
import { C, Mb } from './models';

/** Peças soltas usadas pelas pesquisas no mapa (`tech-models.ts`): prédios pequenos, máquinas e veículos. */

const deitado = (r: number, l: number, seg = 14) =>
  new THREE.CylinderGeometry(r, r, l, seg).rotateZ(Math.PI / 2);
const CX = [C.red, C.roofBlue, C.gold, C.roofTeal, C.orange, C.white];

/** Rodas dos dois lados, para veículos de frente para +X. */
function rodas(m: Mb, xs: number[], r = 0.07, z = 0.13) {
  for (const x of xs)
    for (const s of [-z, z])
      m.add(new THREE.CylinderGeometry(r, r, 0.05, 12).rotateX(Math.PI / 2), C.dark, x, r, s);
  return m;
}

export function trilho(x = true) {
  const m = new Mb().box(x ? 1 : 0.7, 0.03, x ? 0.7 : 1, C.stoneDark, 0.5, 0, 0.5);
  for (let i = 0; i < 4; i++)
    m.box(
      x ? 0.1 : 0.56,
      0.03,
      x ? 0.56 : 0.1,
      C.wood,
      x ? 0.125 + i * 0.25 : 0.5,
      0.03,
      x ? 0.5 : 0.125 + i * 0.25,
    );
  for (const s of [-0.18, 0.18])
    m.box(x ? 1 : 0.04, 0.04, x ? 0.04 : 1, C.metal, x ? 0.5 : 0.5 + s, 0.06, x ? 0.5 + s : 0.5);
  return m.build();
}

/** Locomotiva e vagões ao longo de X, de frente para +X, com a ponta em x = 0. */
export function trem(cargas: string[]) {
  const m = new Mb();
  const rodas = (x: number, n: number) => {
    for (let i = 0; i < n; i++)
      for (const z of [-0.18, 0.18])
        m.add(
          new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10).rotateX(Math.PI / 2),
          C.dark,
          x + i * 0.3,
          0.17,
          z,
        );
  };
  rodas(-1.05, 4);
  m.box(1.3, 0.08, 0.5, C.dark, -0.6, 0.2, 0).box(0.8, 0.34, 0.44, C.roofRed, -0.42, 0.28, 0);
  m.box(0.42, 0.56, 0.5, C.roofRed, -1, 0.28, 0).box(0.48, 0.05, 0.56, C.dark, -1, 0.84, 0);
  m.box(0.26, 0.18, 0.51, C.glass, -1, 0.56, 0).box(0.82, 0.06, 0.46, C.gold, -0.42, 0.4, 0);
  m.cyl(0.07, 0.05, 0.2, C.dark, -0.2, 0.62, 0, 10).ball(0.06, C.gold, 0.01, 0.42, 0);
  cargas.forEach((c, i) => {
    const x = -1.95 - i * 1.25;
    rodas(x - 0.4, 2);
    rodas(x + 0.15, 2);
    m.box(1.1, 0.08, 0.48, C.dark, x, 0.2, 0).box(0.2, 0.04, 0.06, C.dark, x + 0.63, 0.22, 0);
    if (c === 'trigo' || c === 'minerio') {
      m.box(1.04, 0.24, 0.46, C.navy, x, 0.28, 0);
      for (let k = 0; k < 5; k++)
        m.ball(0.14, c === 'trigo' ? C.gold : C.stoneDark, x - 0.38 + k * 0.19, 0.52, 0);
    } else if (c === 'tabua') {
      for (let k = 0; k < 3; k++) m.box(0.98, 0.09, 0.42, k % 2 ? C.wood : '#c08850', x, 0.28 + k * 0.1, 0);
    } else m.box(1.02, 0.42, 0.46, c, x, 0.28, 0).box(1.03, 0.03, 0.47, C.white, x, 0.46, 0);
  });
  return m.build();
}

export function patio(w: number, d: number, seed = 1) {
  const m = new Mb();
  for (let x = 0; x < w; x++)
    for (let z = 0; z < d; z++) {
      const n = 1 + ((x * 7 + z * 5 + seed) % 3);
      for (let y = 0; y < n; y++)
        m.box(
          0.94,
          0.3,
          0.4,
          CX[(x * 3 + z * 5 + y * 2 + seed) % 6]!,
          x * 1.05 + 0.5,
          y * 0.31,
          z * 0.52 + 0.25,
        );
    }
  return m.build();
}

/** Guindaste do cais: pernas sobre o cais e lança para o mar (+X). */
export function guindaste() {
  const m = new Mb();
  for (const x of [0, 1.1]) for (const z of [0, 1]) m.box(0.12, 2.4, 0.12, C.orange, x, 0, z);
  for (const y of [1.2, 2.3]) for (const z of [0, 1]) m.box(1.2, 0.1, 0.1, C.orange, 0.55, y, z);
  for (const x of [0, 1.1]) m.box(0.1, 0.1, 1, C.orange, x, 2.3, 0.5);
  m.box(4.6, 0.14, 0.26, C.orange, 1.5, 2.45, 0.5)
    .box(0.5, 0.36, 0.5, C.white, 0.2, 2.6, 0.5)
    .box(0.08, 0.9, 0.08, C.orange, 1.1, 2.55, 0.5);
  m.box(0.36, 0.1, 0.36, C.dark, 2.6, 2.38, 0.5)
    .box(0.02, 0.8, 0.02, C.dark, 2.5, 1.6, 0.5)
    .box(0.02, 0.8, 0.02, C.dark, 2.7, 1.6, 0.5);
  return m.box(0.5, 0.32, 0.46, C.gold, 2.6, 1.28, 0.5).build();
}

export function solar() {
  const m = new Mb().box(1.9, 0.03, 1.9, C.grassDark, 1, 0, 1);
  for (let i = 0; i < 3; i++) {
    const g = new THREE.BoxGeometry(1.6, 0.03, 0.44).rotateX(0.5);
    m.add(g, '#2b4f8c', 1, 0.24, 0.42 + i * 0.6);
    for (let k = 0; k < 5; k++)
      m.add(
        new THREE.BoxGeometry(0.015, 0.035, 0.44).rotateX(0.5),
        C.white,
        0.4 + k * 0.3,
        0.242,
        0.42 + i * 0.6,
      );
    for (const x of [0.4, 1.6]) m.box(0.04, 0.2, 0.04, C.metal, x, 0.03, 0.36 + i * 0.6);
  }
  return m.build();
}

export function estufa() {
  const m = new Mb().box(1.9, 0.03, 1.9, C.dirt, 1, 0, 1);
  for (let i = 0; i < 3; i++) {
    m.add(
      new THREE.CylinderGeometry(0.26, 0.26, 1.6, 12, 1, false, 0, Math.PI)
        .rotateZ(Math.PI / 2)
        .rotateX(Math.PI),
      '#cdeef0',
      1,
      0.03,
      0.4 + i * 0.6,
    );
    for (let k = 0; k < 7; k++) m.box(0.025, 0.02, 0.4, C.white, 0.3 + k * 0.235, 0.275, 0.4 + i * 0.6);
  }
  return m.build();
}

export function observatorio() {
  const m = new Mb()
    .box(1.9, 0.05, 1.9, C.grassDark, 1, 0, 1)
    .cyl(0.6, 0.66, 0.6, C.white, 1, 0.05, 1, 16)
    .dome(0.62, C.metal, 1, 0.65, 1, 18);
  return m
    .add(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 12).rotateX(0.9), C.dark, 1, 1.1, 1.45)
    .box(0.24, 0.3, 0.05, C.door, 1, 0.05, 1.64)
    .build();
}

export function antena() {
  const m = new Mb()
    .box(0.9, 0.04, 0.9, C.sidewalk, 0.5, 0, 0.5)
    .cyl(0.02, 0.09, 2, C.red, 0.5, 0.04, 0.5, 4);
  for (const [y, s] of [
    [1.1, 1],
    [1.5, -1],
  ] as const)
    m.add(
      new THREE.CylinderGeometry(0.2, 0.08, 0.1, 14).rotateX(Math.PI / 2),
      C.white,
      0.5 + s * 0.12,
      y,
      0.62,
    );
  return m.build();
}

export function foguete() {
  const m = new Mb()
    .box(1.9, 0.08, 1.9, C.stoneDark, 1, 0, 1)
    .cyl(0.2, 0.2, 1.5, C.white, 1, 0.25, 1, 14)
    .cone(0.2, 0.45, C.red, 1, 1.75, 1, 14);
  for (let i = 0; i < 4; i++) m.box(0.34, 0.34, 0.04, C.red, 1, 0.15, 1, (i * Math.PI) / 4);
  for (let i = 0; i < 9; i++) m.box(0.22, 0.05, 0.22, i % 2 ? C.orange : C.metal, 1.5, 0.08 + i * 0.2, 1);
  return m.box(0.3, 0.05, 0.1, C.orange, 1.3, 1.3, 1).build();
}

export const predio = (h: number, cor: string) => {
  const m = new Mb().box(1.9, 0.05, 1.9, C.sidewalk, 1, 0, 1).box(1.3, h, 1.3, cor, 1, 0.05, 1);
  return m
    .windows(1, 1, 1.3, 1.3, 0.1, Math.floor(h / 0.36), 0.36, C.window, 0.3)
    .box(1.36, 0.08, 1.36, C.white, 1, h + 0.05, 1)
    .box(0.4, 0.2, 0.4, C.metal, 1.1, h + 0.13, 0.9)
    .build();
};

export function trator(cor: string = C.leafDark) {
  const m = new Mb()
    .box(0.34, 0.14, 0.18, cor, 0.1, 0.12, 0)
    .box(0.2, 0.26, 0.22, cor, -0.12, 0.12, 0)
    .box(0.19, 0.12, 0.23, C.glass, -0.12, 0.25, 0)
    .box(0.24, 0.03, 0.26, C.white, -0.12, 0.4, 0);
  for (const z of [-0.14, 0.14]) {
    m.add(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 14).rotateX(Math.PI / 2), C.dark, -0.14, 0.13, z);
    m.add(new THREE.CylinderGeometry(0.06, 0.06, 0.075, 10).rotateX(Math.PI / 2), C.gold, -0.14, 0.13, z);
    m.add(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 14).rotateX(Math.PI / 2), C.dark, 0.2, 0.08, z);
  }
  return m.build();
}

export function campo(w = 3) {
  const m = new Mb().box(w, 0.03, 1.8, C.dirtDark, 0, 0, 0);
  for (let i = 0; i < 6; i++)
    m.box(w - 0.2, 0.13, 0.13, i % 2 ? C.gold : '#e0ab2c', 0, 0.03, -0.75 + i * 0.3);
  return m.build();
}

export function dados() {
  const m = new Mb()
    .box(1.9, 0.05, 1.5, C.sidewalk, 0, 0, 0)
    .box(1.5, 0.7, 0.9, C.navy, 0, 0.05, -0.1)
    .box(1.56, 0.06, 0.96, C.white, 0, 0.75, -0.1);
  for (let i = 0; i < 6; i++)
    for (let k = 0; k < 4; k++)
      m.box(0.16, 0.04, 0.02, (i * 3 + k) % 4 ? '#5fe0c0' : C.gold, -0.6 + i * 0.24, 0.16 + k * 0.14, 0.36);
  return m.build();
}

export function trataEsgoto() {
  const m = new Mb().box(3.9, 0.05, 2.9, C.grassDark, 2, 0, 1.5);
  for (const [x, z, c] of [
    [0.85, 0.8, '#8a7a55'],
    [0.85, 2.05, '#7f9a6a'],
    [2.15, 1.4, C.water],
  ] as const)
    m.cyl(0.55, 0.55, 0.26, C.stone, x, 0.05, z, 24)
      .cyl(0.48, 0.48, 0.02, c, x, 0.3, z, 24)
      .box(1, 0.04, 0.07, C.metal, x, 0.35, z)
      .cyl(0.06, 0.06, 0.16, C.metal, x, 0.3, z, 10);
  m.box(0.08, 0.08, 1.2, C.leafDark, 1.5, 0.1, 1.4).box(1.2, 0.08, 0.08, '#5b9bd8', 3.1, 0.1, 1.4);
  m.box(0.8, 0.5, 0.6, C.white, 3.3, 0.05, 0.5).box(0.86, 0.07, 0.66, C.leafDark, 3.3, 0.55, 0.5);
  return m.windows(3.3, 0.5, 0.8, 0.6, 0.08, 1, 0.4).tree(3.4, 2.4, 0.9).tree(2.4, 2.6, 0.7).build();
}

export const onibus = () =>
  rodas(
    new Mb()
      .box(0.8, 0.26, 0.26, C.gold, 0, 0.08, 0)
      .box(0.72, 0.09, 0.27, C.glassDark, 0, 0.2, 0)
      .box(0.81, 0.03, 0.27, C.dark, 0, 0.13, 0),
    [-0.25, 0.26],
  ).build();

export function caminhao(cor: string = C.roofBlue, carga: string = C.wood) {
  const m = new Mb()
    .box(0.22, 0.28, 0.26, cor, 0.34, 0.08, 0)
    .box(0.03, 0.11, 0.2, C.glass, 0.45, 0.22, 0)
    .box(0.6, 0.05, 0.27, C.dark, -0.08, 0.08, 0);
  for (let i = 0; i < 3; i++) m.box(0.17, 0.2, 0.24, i % 2 ? C.gold : carga, -0.28 + i * 0.19, 0.13, 0);
  return rodas(m, [-0.26, 0, 0.32]).build();
}

export function ambulancia() {
  const m = new Mb()
    .box(0.6, 0.27, 0.26, C.white, -0.03, 0.08, 0)
    .box(0.16, 0.18, 0.25, C.white, 0.33, 0.08, 0)
    .box(0.61, 0.05, 0.27, C.red, -0.03, 0.13, 0)
    .box(0.03, 0.1, 0.2, C.glass, 0.28, 0.23, 0)
    .box(0.1, 0.04, 0.16, C.red, 0.12, 0.35, 0);
  m.box(0.14, 0.045, 0.275, C.red, -0.12, 0.24, 0).box(0.045, 0.14, 0.275, C.red, -0.12, 0.19, 0);
  return rodas(m, [-0.22, 0.28]).build();
}

export function jipe() {
  const m = new Mb()
    .box(0.44, 0.1, 0.22, '#6f8455', 0, 0.09, 0)
    .box(0.2, 0.14, 0.21, '#55683f', -0.1, 0.19, 0)
    .box(0.03, 0.1, 0.2, C.glass, 0.05, 0.19, 0);
  return rodas(m, [-0.14, 0.15], 0.075, 0.11).build();
}

export function drone() {
  const m = new Mb().box(0.22, 0.07, 0.22, C.white, 0, 0, 0).box(0.08, 0.05, 0.08, C.dark, 0, -0.05, 0);
  for (const x of [-0.24, 0.24])
    for (const z of [-0.24, 0.24])
      m.box(0.05, 0.03, 0.05, C.dark, x * 0.75, 0.02, z * 0.75).cyl(0.14, 0.14, 0.012, C.red, x, 0.06, z, 14);
  return m
    .box(0.4, 0.025, 0.04, C.dark, 0, 0.02, 0, 0.785)
    .box(0.4, 0.025, 0.04, C.dark, 0, 0.02, 0, -0.785)
    .build();
}

/** Represa com três quedas d'água. */
export function represa() {
  const m = new Mb()
    .box(3.4, 0.62, 1.1, C.waterDeep, 0, 0, -0.9)
    .box(3.4, 0.9, 0.3, C.stone, 0, 0, -0.2)
    .box(3.5, 0.08, 0.42, C.stoneDark, 0, 0.9, -0.2)
    .box(3.4, 0.05, 1.4, C.water, 0, 0, 0.65);
  for (const x of [-0.95, 0, 0.95])
    m.box(0.42, 0.62, 0.1, '#d9f3fb', x, 0.05, 0)
      .ball(0.16, C.white, x - 0.1, 0.1, 0.16)
      .ball(0.13, C.white, x + 0.13, 0.09, 0.2);
  return m
    .box(0.7, 0.4, 0.5, C.cream, 1.3, 0.05, 0.75)
    .box(0.76, 0.06, 0.56, C.roofBlue, 1.3, 0.45, 0.75)
    .build();
}

export function semaforo() {
  const m = new Mb().cyl(0.03, 0.04, 1.1, C.dark, 0, 0, 0, 8).box(0.18, 0.5, 0.14, C.dark, 0, 0.95, 0);
  [C.red, C.gold, C.leaf].forEach((c, i) => m.ball(0.055, c, 0, 1.36 - i * 0.15, 0.08, 1));
  return m.build();
}

/** Painel digital de rua. */
export function painel() {
  const m = new Mb().box(0.1, 0.8, 0.1, C.dark, 0, 0, 0).box(1, 0.62, 0.08, C.dark, 0, 0.75, 0);
  m.box(0.9, 0.52, 0.02, '#1f5fbf', 0, 0.8, 0.05);
  [0.3, 0.42, 0.24, 0.36].forEach((h, i) =>
    m.box(0.12, h, 0.02, i % 2 ? C.gold : '#5fe0c0', -0.27 + i * 0.18, 0.84, 0.065),
  );
  return m.build();
}

export function tenda(cor: string = C.white) {
  const m = new Mb();
  for (const x of [-0.4, 0.4]) for (const z of [-0.3, 0.3]) m.cyl(0.02, 0.02, 0.5, C.metal, x, 0, z, 6);
  m.cyl(0.02, 0.62, 0.34, cor, 0, 0.5, 0, 4);
  m.box(0.5, 0.2, 0.18, C.white, 0, 0, 0.1).box(0.12, 0.035, 0.02, '#2f9e5b', 0, 0.1, 0.2);
  return m.box(0.035, 0.12, 0.02, '#2f9e5b', 0, 0.055, 0.2).build();
}

/** Heliponto com o helicóptero. */
export function helicoptero() {
  return new Mb()
    .cyl(0.62, 0.62, 0.05, C.asphalt, 0, 0, 0, 24)
    .box(0.09, 0.012, 0.5, C.gold, -0.16, 0.05, 0)
    .box(0.09, 0.012, 0.5, C.gold, 0.16, 0.05, 0)
    .box(0.3, 0.012, 0.09, C.gold, 0, 0.05, 0)
    .box(0.4, 0.22, 0.24, C.red, 0, 0.14, 0)
    .box(0.12, 0.14, 0.2, C.glass, 0.21, 0.19, 0)
    .box(0.45, 0.06, 0.06, C.red, -0.4, 0.26, 0)
    .box(0.04, 0.2, 0.04, C.white, -0.6, 0.24, 0)
    .cyl(0.02, 0.02, 0.1, C.dark, 0, 0.36, 0, 6)
    .box(1.1, 0.015, 0.06, C.dark, 0, 0.46, 0, 0.6)
    .box(1.1, 0.015, 0.06, C.dark, 0, 0.46, 0, 2.17)
    .build();
}

export function forno() {
  const m = new Mb().box(1.4, 0.05, 1.2, C.sidewalk, 0, 0, 0).cyl(0.3, 0.44, 1.1, C.dark, 0, 0.05, 0, 16);
  m.cyl(0.32, 0.32, 0.08, C.orange, 0, 0.72, 0, 16).cyl(0.24, 0.24, 0.03, C.gold, 0, 1.15, 0, 16);
  return m.box(0.2, 0.05, 0.7, C.orange, 0, 0.06, 0.5).box(0.26, 0.24, 0.1, C.orange, 0, 0.06, 0.4).build();
}

/** Esteira com caixas, ao longo de X. */
export function esteira(l = 1.6) {
  const m = new Mb().box(l, 0.06, 0.3, C.dark, 0, 0.26, 0);
  for (let i = 0; i < 4; i++) m.box(0.05, 0.26, 0.26, C.metal, -l / 2 + 0.15 + (i * (l - 0.3)) / 3, 0, 0);
  for (let i = 0; i < 5; i++)
    m.box(0.17, 0.15, 0.17, i % 2 ? C.gold : C.wood, -l / 2 + 0.2 + (i * (l - 0.4)) / 4, 0.32, 0);
  return m.build();
}

export function passarela(l = 1.6) {
  const m = new Mb()
    .box(l, 0.07, 0.3, C.metal, 0, 0.75, 0)
    .box(l, 0.2, 0.26, C.glass, 0, 0.82, 0)
    .box(l, 0.05, 0.32, C.roofBlue, 0, 1.02, 0);
  for (const x of [-l / 3, l / 3]) m.box(0.08, 0.75, 0.08, C.metal, x, 0, 0);
  return m.build();
}

export function parabolica() {
  const m = new Mb().box(1.2, 0.05, 1.2, C.sidewalk, 0, 0, 0).cyl(0.07, 0.12, 0.6, C.metal, 0, 0.05, 0, 8);
  m.add(new THREE.CylinderGeometry(0.6, 0.12, 0.24, 20).rotateX(0.7).rotateY(0.4), C.white, 0.02, 0.85, 0.06);
  return m
    .add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6).rotateX(0.7).rotateY(0.4), C.red, 0.1, 1.05, 0.24)
    .build();
}

export function satelite() {
  const m = new Mb().box(0.26, 0.26, 0.3, C.gold, 0, 0, 0);
  for (const s of [-1, 1]) {
    m.box(0.62, 0.02, 0.28, C.roofBlue, s * 0.5, 0.12, 0);
    for (let i = 0; i < 3; i++) m.box(0.012, 0.024, 0.28, C.white, s * (0.34 + i * 0.16), 0.12, 0);
  }
  return m.cone(0.13, 0.1, C.white, 0, -0.1, 0, 12).build();
}

export function orbital() {
  const m = new Mb();
  m.add(deitado(0.17, 1.3, 16), C.white, 0, 0, 0).add(
    new THREE.CylinderGeometry(0.15, 0.15, 0.7, 14).rotateX(Math.PI / 2),
    C.stone,
    0.2,
    0,
    0.1,
  );
  m.box(0.05, 0.05, 2.3, C.metal, -0.35, 0, 0);
  for (const z of [-0.95, -0.5, 0.5, 0.95]) m.box(0.85, 0.02, 0.3, C.roofBlue, -0.35, 0.02, z);
  return m.ball(0.06, C.red, 0.68, 0.06, 0, 1).build();
}

/** Porta de cofre digital. */
export function cofre() {
  const m = new Mb().box(0.8, 0.85, 0.5, C.dark, 0, 0, 0);
  m.add(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 24).rotateX(Math.PI / 2), C.metal, 0, 0.42, 0.27);
  m.add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14).rotateX(Math.PI / 2), C.gold, 0, 0.42, 0.33);
  for (let i = 0; i < 5; i++) m.box(0.06, 0.04, 0.02, '#5fe0c0', -0.2 + i * 0.1, 0.78, 0.255);
  return m.build();
}
