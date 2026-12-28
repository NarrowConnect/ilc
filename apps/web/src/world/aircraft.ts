import * as THREE from 'three';
import { C, Mb } from './mb';

/**
 * Aviões por nível do aeroporto (doc 57, etapa 1): teco-teco no I, bimotor e jato no II, jato grande e
 * cargueiro no III. Todos têm o nariz em +X e a origem no centro da fuselagem.
 */
const deitado = (r0: number, r1: number, l: number, seg = 16) =>
  new THREE.CylinderGeometry(r0, r1, l, seg).rotateZ(-Math.PI / 2);
const roda = (m: Mb, x: number, y: number, z: number, r = 0.08) =>
  m
    .box(0.04, 0.2, 0.04, C.metal, x, y, z)
    .add(new THREE.CylinderGeometry(r, r, 0.07, 12).rotateX(Math.PI / 2), C.dark, x, y, z);
/** Asa vista de cima: [frente, trás] na raiz e na ponta. `lado` é 1 ou −1. */
const asa = (raiz: [number, number], ponta: [number, number], l: number, lado: number, h = 0.05) =>
  new THREE.ExtrudeGeometry(
    new THREE.Shape(
      (
        [
          [raiz[0], 0],
          [raiz[1], 0],
          [ponta[1], l],
          [ponta[0], l],
        ] as const
      ).map(([a, b]) => new THREE.Vector2(a, b * lado)),
    ),
    { depth: h, bevelEnabled: false },
  ).rotateX(Math.PI / 2);
const cauda = (l: number, h: number) =>
  new THREE.ExtrudeGeometry(
    new THREE.Shape([
      new THREE.Vector2(l * 0.3, 0),
      new THREE.Vector2(-l, 0),
      new THREE.Vector2(-l * 1.35, h),
      new THREE.Vector2(-l * 0.75, h),
    ]),
    { depth: 0.06, bevelEnabled: false },
  );
const helice = (m: Mb, x: number, y: number, z: number, r: number) =>
  m
    .add(new THREE.BoxGeometry(0.03, r * 2, 0.07), C.dark, x, y, z)
    .add(new THREE.BoxGeometry(0.03, 0.07, r * 2), C.dark, x, y, z)
    .add(new THREE.SphereGeometry(0.07, 10, 8), C.gold, x + 0.03, y, z);

/** Nível I: um motor, asa alta. Todos têm o nariz em +X e a altura do centro em `ALTURA`. */
export function tecoteco(cor: string = C.red) {
  const m = new Mb()
    .add(deitado(0.2, 0.22, 0.75), cor, 0.12, 0, 0)
    .add(deitado(0.22, 0.07, 0.8), cor, -0.62, 0.03, 0)
    .add(deitado(0.13, 0.2, 0.18), C.white, 0.56, 0, 0)
    .box(0.4, 0.2, 0.3, C.glass, 0.1, 0.13, 0)
    .box(0.42, 0.05, 2.1, C.white, 0.12, 0.34, 0);
  for (const s of [-1, 1])
    m.box(0.43, 0.052, 0.25, cor, 0.12, 0.34, s * 0.9).add(
      new THREE.CylinderGeometry(0.015, 0.015, 0.62, 6).rotateX(s * 0.95),
      C.metal,
      0.12,
      0.14,
      s * 0.42,
    );
  m.box(0.26, 0.04, 0.75, C.white, -0.92, 0.05, 0).box(0.28, 0.36, 0.045, C.white, -0.94, 0.05, 0);
  helice(m, 0.67, 0, 0, 0.3);
  roda(m, 0.3, -0.36, 0.2);
  roda(m, 0.3, -0.36, -0.2);
  return m.box(0.04, 0.16, 0.04, C.metal, -0.85, -0.2, 0);
}
/** Nível II: dois motores a hélice, asa alta, leva mais gente e carga. */
export function bimotor(cor: string = C.roofTeal) {
  const m = new Mb()
    .add(deitado(0.25, 0.25, 1.7), C.white, 0.05, 0, 0)
    .add(new THREE.SphereGeometry(0.25, 14, 10).scale(1.5, 1, 1), C.white, 0.9, 0, 0)
    .add(deitado(0.25, 0.08, 0.8), C.white, -1.2, 0.05, 0)
    .add(deitado(0.256, 0.256, 0.35), cor, -0.55, 0, 0)
    .box(0.18, 0.1, 0.34, C.glassDark, 1.04, 0.05, 0);
  for (let i = 0; i < 6; i++) m.box(0.1, 0.1, 0.505, C.window, -0.25 + i * 0.2, 0.03, 0);
  for (const s of [-1, 1]) {
    m.add(asa([0.3, -0.25], [0.18, -0.1], 1.65, s), C.white, 0.15, 0.3, 0);
    m.add(deitado(0.12, 0.1, 0.62), cor, 0.35, 0.2, s * 0.68);
    helice(m, 0.7, 0.2, s * 0.68, 0.32);
    m.box(0.26, 0.04, 0.6, cor, -1.62, 0.62, s * 0.3);
    roda(m, 0, -0.42, s * 0.24, 0.09);
  }
  m.add(cauda(0.35, 0.6), cor, -1.15, 0.12, -0.03);
  return roda(m, 0.85, -0.42, 0, 0.08);
}
/** Nível III: jato grande, dois andares e quatro turbinas. */
export function jatao(cor: string = C.navy) {
  const m = new Mb()
    .add(deitado(0.4, 0.4, 2.6, 20), C.white, 0.05, 0, 0)
    .add(new THREE.SphereGeometry(0.4, 18, 12).scale(1.5, 1, 1), C.white, 1.35, 0, 0)
    .add(new THREE.SphereGeometry(0.3, 16, 10).scale(3.2, 1, 0.95), C.white, 0.6, 0.2, 0)
    .add(deitado(0.4, 0.1, 1.1, 20), C.white, -1.8, 0.08, 0)
    .add(deitado(0.407, 0.407, 0.75, 20), cor, -0.85, 0, 0)
    .box(0.22, 0.1, 0.4, C.glassDark, 1.42, 0.28, 0);
  for (let i = 0; i < 12; i++) m.box(0.08, 0.08, 0.812, C.window, -0.38 + i * 0.15, 0.02, 0);
  for (let i = 0; i < 7; i++) m.box(0.08, 0.07, 0.6, C.window, 0.05 + i * 0.15, 0.25, 0);
  for (const s of [-1, 1]) {
    m.add(asa([0.65, -0.3], [-0.75, -1.05], 2.3, s, 0.07), C.white, 0.05, -0.12, 0);
    m.add(asa([0.02, -0.22], [-0.1, -0.24], 0.3, s, 0.08), cor, -0.7, -0.06, s * 2.25);
    for (const [x, z] of [
      [0.35, 0.85],
      [-0.08, 1.5],
    ] as const)
      m.add(deitado(0.16, 0.13, 0.48), cor, x, -0.3, s * z).add(
        deitado(0.13, 0.13, 0.02),
        C.dark,
        x + 0.24,
        -0.3,
        s * z,
      );
    m.add(asa([0.25, -0.15], [-0.25, -0.45], 0.85, s), cor, -1.95, 0.16, 0);
    roda(m, -0.1, -0.58, s * 0.3, 0.12);
    roda(m, -0.4, -0.58, s * 0.3, 0.12);
  }
  m.add(cauda(0.55, 1.05), cor, -1.65, 0.25, -0.03);
  return roda(m, 1.2, -0.58, 0, 0.1);
}
/** Nível III: cargueiro barrigudo, asa alta, quatro turbinas. */
export function cargueiro(cor: string = C.orange) {
  const cinza = '#c9d1dc';
  const m = new Mb()
    .add(deitado(0.46, 0.46, 2.3, 20), cinza, 0.1, 0, 0)
    .add(new THREE.SphereGeometry(0.46, 18, 12).scale(1.25, 1, 1), cinza, 1.25, 0, 0)
    .add(deitado(0.46, 0.14, 1.2, 20), cinza, -1.65, 0.16, 0)
    .add(deitado(0.467, 0.467, 0.3, 20), cor, 0.75, 0, 0)
    .box(0.26, 0.12, 0.5, C.glassDark, 1.5, 0.16, 0)
    .box(0.9, 0.16, 0.6, cinza, 0.1, 0.4, 0);
  for (const s of [-1, 1]) {
    m.add(asa([0.5, -0.3], [-0.35, -0.7], 2.25, s, 0.08), cinza, 0.1, 0.54, 0);
    for (const [x, z] of [
      [0.32, 0.85],
      [0, 1.5],
    ] as const)
      m.add(deitado(0.17, 0.14, 0.5), cor, x, 0.3, s * z).add(
        deitado(0.14, 0.14, 0.02),
        C.dark,
        x + 0.25,
        0.3,
        s * z,
      );
    m.add(asa([0.25, -0.15], [-0.15, -0.35], 0.85, s), cor, -2.35, 1.28, 0);
    for (const x of [-0.3, 0, 0.3]) roda(m, x, -0.58, s * 0.38, 0.12);
  }
  m.add(cauda(0.5, 1.1), cor, -1.7, 0.22, -0.03);
  return roda(m, 1.2, -0.58, 0, 0.1);
}

/** Nível II: jato médio de passageiros e carga. `color`: a faixa e a cauda, com a cor do país. */
export function jet(color: string = C.roofBlue) {
  const m = new Mb().add(deitado(0.24, 0.24, 1.9, 14), C.white, 0, 0, 0);
  m.add(new THREE.SphereGeometry(0.24, 14, 10).scale(1.7, 1, 1), C.white, 0.95, 0, 0);
  m.add(new THREE.ConeGeometry(0.24, 0.8, 14).rotateZ(Math.PI / 2), C.white, -1.35, 0.03, 0);
  m.add(deitado(0.245, 0.245, 0.5, 14), color, -0.7, 0, 0).box(0.2, 0.1, 0.34, C.glassDark, 1.12, 0.06, 0);
  for (let i = 0; i < 7; i++) m.box(0.08, 0.08, 0.485, C.window, -0.35 + i * 0.18, 0.03, 0);
  for (const s of [-1, 1]) {
    const wing = new THREE.Shape(
      (
        [
          [0.35, 0],
          [-0.15, 0],
          [-0.6, 1.7],
          [-0.35, 1.7],
        ] as const
      ).map(([a, b]) => new THREE.Vector2(a, b * s)),
    );
    m.add(
      new THREE.ExtrudeGeometry(wing, { depth: 0.05, bevelEnabled: false }).rotateX(Math.PI / 2),
      C.white,
      0.05,
      -0.08,
      0,
    );
    m.add(deitado(0.1, 0.1, 0.36, 12), color, 0.12, -0.2, s * 0.62);
    m.box(0.26, 0.04, 0.55, color, -1.45, 0.08, s * 0.3);
  }
  const tail = new THREE.Shape([
    new THREE.Vector2(0.1, 0),
    new THREE.Vector2(-0.4, 0),
    new THREE.Vector2(-0.6, 0.65),
    new THREE.Vector2(-0.35, 0.65),
  ]);
  m.add(new THREE.ExtrudeGeometry(tail, { depth: 0.05, bevelEnabled: false }), color, -1.2, 0.12, -0.025);
  for (const [x, z] of [
    [0.85, 0],
    [-0.15, 0.2],
    [-0.15, -0.2],
  ] as const)
    m.box(0.05, 0.16, 0.05, C.metal, x, -0.36, z).add(
      new THREE.CylinderGeometry(0.07, 0.07, 0.06, 10).rotateX(Math.PI / 2),
      C.dark,
      x,
      -0.36,
      z,
    );
  return m;
}
/** Altura do centro do avião parado: as rodas encostam no chão. */
export const JET_Y = 0.45;

export interface Aircraft {
  build: (color?: string) => Mb;
  /** Altura do centro com as rodas no chão. */
  y: number;
  /** Tamanho no pátio. */
  scale: number;
}
const BIG = 0.72;
/** Modelos de cada nível, na ordem em que aparecem no pátio. */
export const FLEET: Record<1 | 2 | 3, readonly Aircraft[]> = {
  1: [{ build: tecoteco, y: 0.44, scale: 0.95 }],
  2: [
    { build: bimotor, y: 0.51, scale: 0.84 },
    { build: jet, y: JET_Y, scale: 0.84 },
  ],
  3: [
    { build: jatao, y: 0.7, scale: BIG },
    { build: cargueiro, y: 0.7, scale: BIG },
  ],
};
export const fleetOf = (level: number) => FLEET[level >= 3 ? 3 : level === 2 ? 2 : 1];
