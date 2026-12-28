import * as THREE from 'three';
import { C, Mb } from './mb';

/** Prédios e veículos dos serviços da cidade (doc 57). Prédio ocupa [0, w] × [0, h]; veículo vai para +X. */

const wheels = (m: Mb, xs: number[], r: number, z: number) => {
  for (const x of xs)
    for (const s of [-z, z])
      m.add(new THREE.CylinderGeometry(r, r, 0.06, 14).rotateX(Math.PI / 2), C.dark, x, r, s);
  return m;
};
/** Caminhão da Coleta Nacional. */
export function coletor() {
  const m = new Mb()
    .box(0.26, 0.34, 0.32, C.white, 0.42, 0.1, 0)
    .box(0.03, 0.14, 0.26, C.glass, 0.55, 0.27, 0)
    .box(0.74, 0.4, 0.34, C.leafDark, -0.1, 0.11, 0)
    .box(0.75, 0.05, 0.345, C.gold, -0.1, 0.25, 0)
    .box(0.13, 0.3, 0.3, C.dark, -0.52, 0.12, 0)
    .box(0.1, 0.04, 0.32, C.orange, 0.42, 0.44, 0);
  return wheels(m, [-0.32, -0.08, 0.4], 0.085, 0.15);
}
const CROSS = '#2f9e5b';
/** Ambulância branca, com a cruz verde. */
export function ambulance() {
  const m = new Mb()
    .box(0.6, 0.27, 0.26, C.white, -0.03, 0.08, 0)
    .box(0.16, 0.18, 0.25, C.white, 0.33, 0.08, 0)
    .box(0.61, 0.05, 0.27, C.red, -0.03, 0.13, 0)
    .box(0.03, 0.1, 0.2, C.glass, 0.28, 0.23, 0)
    .box(0.1, 0.04, 0.16, C.red, 0.12, 0.35, 0)
    .box(0.14, 0.045, 0.275, CROSS, -0.12, 0.24, 0)
    .box(0.045, 0.14, 0.275, CROSS, -0.12, 0.19, 0);
  return wheels(m, [-0.22, 0.28], 0.07, 0.115);
}
/** Os veículos do Mundo andam para +Z. */
export const street = (m: Mb) => m.build().rotateY(-Math.PI / 2);

/** Três setas em roda, viradas para +Z. */
function arrows(m: Mb, x: number, y: number, z: number, r: number, color: string = C.white) {
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    m.add(new THREE.TorusGeometry(r, r * 0.17, 8, 14, 1.45).rotateZ(a), color, x, y, z);
    m.add(
      new THREE.ConeGeometry(r * 0.38, r * 0.5, 10).translate(0, r * 0.12, 0).rotateZ(a + 1.45),
      color,
      x + Math.cos(a + 1.45) * r,
      y + Math.sin(a + 1.45) * r,
      z,
    );
  }
  return m;
}
/** Papel, plástico, vidro, metal e orgânico. */
const BINS = ['#3f74c9', '#d9443c', '#3f9a48', '#edbb35', '#8a5f3d'];
export function reciclagem() {
  const m = new Mb().box(2.94, 0.05, 1.94, C.sidewalk, 1.5, 0, 1);
  m.box(1.75, 0.72, 0.95, C.cream, 1.1, 0.05, 0.62)
    .gable(1.9, 0.34, 1.1, C.leafDark, 1.1, 0.77, 0.62)
    .box(0.62, 0.52, 0.04, C.dark, 0.65, 0.05, 1.1)
    .box(0.62, 0.05, 0.06, C.gold, 0.65, 0.57, 1.1);
  m.box(0.62, 0.62, 0.05, C.leafDark, 1.5, 0.2, 1.1);
  arrows(m, 1.5, 0.51, 1.14, 0.17);
  // Fardos prensados.
  for (const [x, y, z, c] of [
    [2.3, 0.05, 0.35, C.roofBlue],
    [2.62, 0.05, 0.35, C.red],
    [2.3, 0.05, 0.68, C.gold],
    [2.62, 0.05, 0.68, C.leaf],
    [2.45, 0.32, 0.45, C.roofTeal],
  ] as const)
    m.box(0.29, 0.26, 0.29, c, x, y, z)
      .box(0.3, 0.02, 0.05, C.stone, x, y + 0.26, z)
      .box(0.31, 0.27, 0.03, C.stone, x, y, z);
  BINS.forEach((c, i) =>
    m
      .cyl(0.1, 0.085, 0.24, c, 1.45 + i * 0.29, 0.05, 1.62, 12)
      .cyl(0.11, 0.11, 0.04, C.dark, 1.45 + i * 0.29, 0.29, 1.62, 12),
  );
  m.piece(
    coletor()
      .build()
      .scale(0.85, 0.85, 0.85)
      .rotateY(Math.PI / 2 - 0.5)
      .translate(0.68, 0.05, 1.5),
  );
  return m.tree(0.2, 0.25, 0.7);
}

export function prontoSocorro() {
  const m = new Mb().box(2.94, 0.05, 1.94, C.sidewalk, 1.5, 0, 1);
  m.box(2.1, 0.75, 1.05, C.white, 1.2, 0.05, 0.68).windows(1.2, 0.68, 2.1, 1.05, 0.1, 2, 0.34);
  m.box(2.16, 0.08, 1.11, C.red, 1.2, 0.8, 0.68);
  // Heliponto no telhado.
  m.cyl(0.44, 0.44, 0.05, C.stoneDark, 0.72, 0.88, 0.68, 24)
    .cyl(0.38, 0.38, 0.055, C.asphalt, 0.72, 0.88, 0.68, 24)
    .box(0.07, 0.01, 0.34, C.white, 0.61, 0.937, 0.68)
    .box(0.07, 0.01, 0.34, C.white, 0.83, 0.937, 0.68)
    .box(0.2, 0.01, 0.07, C.white, 0.72, 0.937, 0.68);
  // Entrada coberta das ambulâncias e a cruz verde.
  m.box(1.0, 0.07, 0.62, C.red, 1.75, 0.56, 1.42);
  for (const x of [1.3, 2.2]) m.box(0.06, 0.52, 0.06, C.white, x, 0.05, 1.68);
  m.box(0.52, 0.52, 0.07, C.white, 1.75, 0.92, 1.05)
    .box(0.36, 0.12, 0.09, CROSS, 1.75, 1.12, 1.06)
    .box(0.12, 0.36, 0.09, CROSS, 1.75, 1.0, 1.06);
  m.box(0.42, 0.4, 0.05, C.glass, 1.75, 0.05, 1.21);
  for (const [x, z, r] of [
    [1.72, 1.45, 0],
    [0.62, 1.6, 0.1],
  ] as const)
    m.piece(ambulance().build().rotateY(r).translate(x, 0.05, z));
  return m.tree(2.65, 0.4, 0.95).tree(2.7, 1.1, 0.7);
}
