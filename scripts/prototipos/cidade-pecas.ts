// Veículos e prédios propostos no doc 57. Os aviões já estão no aplicativo.
import * as THREE from 'three';
import { jet } from '../../apps/web/src/world/aircraft';
import { C, Mb } from '../../apps/web/src/world/mb';

export { bimotor, cargueiro, jatao, tecoteco } from '../../apps/web/src/world/aircraft';
/** Nível II: o jato que o jogo já tem. */
export const jatinho = jet;
/** Altura do centro com as rodas no chão. */
export const ALTURA = { teco: 0.44, bi: 0.51, jato: 0.43, grande: 0.7 };

// ───────────── Veículos (de frente para +X) ─────────────
const rodas = (m: Mb, xs: number[], r: number, z: number) => {
  for (const x of xs)
    for (const s of [-z, z])
      m.add(new THREE.CylinderGeometry(r, r, 0.06, 14).rotateX(Math.PI / 2), C.dark, x, r, s);
  return m;
};
export function taxi() {
  const m = new Mb()
    .box(0.62, 0.13, 0.28, C.gold, 0, 0.07, 0)
    .box(0.34, 0.13, 0.25, C.gold, -0.03, 0.19, 0)
    .box(0.28, 0.09, 0.262, C.glassDark, -0.03, 0.205, 0)
    .box(0.35, 0.08, 0.2, C.glassDark, -0.03, 0.21, 0)
    .box(0.13, 0.06, 0.1, C.white, -0.03, 0.32, 0);
  for (let i = 0; i < 12; i++) m.box(0.05, 0.025, 0.29, i % 2 ? C.white : C.dark, -0.275 + i * 0.05, 0.13, 0);
  for (const z of [-0.09, 0.09])
    m.box(0.02, 0.04, 0.05, C.white, 0.31, 0.12, z).box(0.02, 0.04, 0.05, C.red, -0.31, 0.12, z);
  return rodas(m, [-0.19, 0.19], 0.065, 0.125);
}
export function onibusNovo(cor: string = C.roofBlue) {
  const m = new Mb()
    .box(1.15, 0.4, 0.34, cor, 0, 0.08, 0)
    .box(1.16, 0.07, 0.345, C.white, 0, 0.13, 0)
    .box(1.0, 0.13, 0.35, C.glassDark, -0.03, 0.28, 0)
    .box(0.02, 0.2, 0.28, C.glass, 0.575, 0.22, 0)
    .box(0.02, 0.06, 0.24, C.gold, 0.58, 0.43, 0)
    .box(0.5, 0.05, 0.22, C.white, -0.15, 0.48, 0);
  for (const x of [-0.3, 0, 0.27]) m.box(0.03, 0.14, 0.352, cor, x, 0.275, 0);
  return rodas(m, [-0.34, 0.36], 0.09, 0.155);
}
export function coletor() {
  const m = new Mb()
    .box(0.26, 0.34, 0.32, C.white, 0.42, 0.1, 0)
    .box(0.03, 0.14, 0.26, C.glass, 0.55, 0.27, 0)
    .box(0.74, 0.4, 0.34, C.leafDark, -0.1, 0.11, 0)
    .box(0.75, 0.05, 0.345, C.gold, -0.1, 0.25, 0)
    .box(0.13, 0.3, 0.3, C.dark, -0.52, 0.12, 0)
    .box(0.1, 0.04, 0.32, C.orange, 0.42, 0.44, 0);
  return rodas(m, [-0.32, -0.08, 0.4], 0.085, 0.15);
}

// ───────────── Prédios ([0, w] × [0, h]) ─────────────
/** Três setas em roda, viradas para +Z. */
function setas(m: Mb, x: number, y: number, z: number, r: number, cor: string = C.white) {
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    m.add(new THREE.TorusGeometry(r, r * 0.17, 8, 14, 1.45).rotateZ(a), cor, x, y, z);
    m.add(
      new THREE.ConeGeometry(r * 0.38, r * 0.5, 10).translate(0, r * 0.12, 0).rotateZ(a + 1.45),
      cor,
      x + Math.cos(a + 1.45) * r,
      y + Math.sin(a + 1.45) * r,
      z,
    );
  }
  return m;
}
export const LIXEIRAS: [string, string][] = [
  ['Papel', '#3f74c9'],
  ['Plástico', '#d9443c'],
  ['Vidro', '#3f9a48'],
  ['Metal', '#edbb35'],
  ['Orgânico', '#8a5f3d'],
];
export function reciclagem() {
  const m = new Mb().box(2.94, 0.05, 1.94, C.sidewalk, 1.5, 0, 1);
  m.box(1.75, 0.72, 0.95, C.cream, 1.1, 0.05, 0.62)
    .gable(1.9, 0.34, 1.1, C.leafDark, 1.1, 0.77, 0.62)
    .box(0.62, 0.52, 0.04, C.dark, 0.65, 0.05, 1.1)
    .box(0.62, 0.05, 0.06, C.gold, 0.65, 0.57, 1.1);
  m.box(0.62, 0.62, 0.05, C.leafDark, 1.5, 0.2, 1.1);
  setas(m, 1.5, 0.51, 1.14, 0.17);
  // Fardos prensados e o silo.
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
  LIXEIRAS.forEach(([, c], i) =>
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
  const v = '#2f9e5b';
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
    .box(0.36, 0.12, 0.09, v, 1.75, 1.12, 1.06)
    .box(0.12, 0.36, 0.09, v, 1.75, 1.0, 1.06);
  m.box(0.42, 0.4, 0.05, C.glass, 1.75, 0.05, 1.21);
  const amb = (x: number, z: number, r: number) => {
    const a = new Mb()
      .box(0.6, 0.27, 0.26, C.white, -0.03, 0.08, 0)
      .box(0.16, 0.18, 0.25, C.white, 0.33, 0.08, 0)
      .box(0.61, 0.05, 0.27, C.red, -0.03, 0.13, 0)
      .box(0.03, 0.1, 0.2, C.glass, 0.28, 0.23, 0)
      .box(0.1, 0.04, 0.16, C.red, 0.12, 0.35, 0)
      .box(0.14, 0.045, 0.275, v, -0.12, 0.24, 0)
      .box(0.045, 0.14, 0.275, v, -0.12, 0.19, 0);
    m.piece(rodas(a, [-0.22, 0.28], 0.07, 0.115).build().rotateY(r).translate(x, 0.05, z));
  };
  amb(1.72, 1.45, 0);
  amb(0.62, 1.6, 0.1);
  return m.tree(2.65, 0.4, 0.95).tree(2.7, 1.1, 0.7);
}
export function terminalOnibus() {
  const m = new Mb().box(3.94, 0.05, 2.94, C.asphalt, 2, 0, 1.5).box(3.94, 0.07, 0.8, C.sidewalk, 2, 0, 0.45);
  m.box(2.6, 0.6, 0.6, C.white, 1.55, 0.07, 0.4)
    .box(2.62, 0.3, 0.62, C.glass, 1.55, 0.2, 0.4)
    .box(2.75, 0.08, 0.75, C.roofBlue, 1.55, 0.67, 0.4);
  // Torre do relógio.
  m.box(0.34, 1.5, 0.34, C.white, 3.3, 0.07, 0.42).box(0.42, 0.1, 0.42, C.roofBlue, 3.3, 1.57, 0.42);
  m.add(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 20).rotateX(Math.PI / 2), C.gold, 3.3, 1.3, 0.6)
    .add(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 20).rotateX(Math.PI / 2), C.white, 3.3, 1.3, 0.6)
    .box(0.02, 0.09, 0.05, C.dark, 3.3, 1.3, 0.605)
    .box(0.07, 0.02, 0.05, C.dark, 3.33, 1.29, 0.605);
  // Plataformas com cobertura e um ônibus em cada vaga.
  [C.roofBlue, C.red, C.leafDark].forEach((c, i) => {
    const x = 0.72 + i * 1.22;
    m.piece(
      onibusNovo(c)
        .build()
        .rotateY(-Math.PI / 2)
        .translate(x, 0.05, 1.95),
    );
    if (i < 2) {
      m.box(0.34, 0.06, 1.5, C.sidewalk, x + 0.61, 0.05, 1.85);
      for (const z of [1.3, 2.35]) m.box(0.05, 0.62, 0.05, C.metal, x + 0.61, 0.1, z);
      m.box(0.62, 0.05, 1.5, C.gold, x + 0.61, 0.72, 1.85);
    }
  });
  return m;
}
export function pontoTaxi() {
  const m = new Mb().box(1.94, 0.05, 1.94, C.sidewalk, 1, 0, 1).box(1.94, 0.055, 0.85, C.asphalt, 1, 0, 1.5);
  m.box(0.95, 0.5, 0.5, C.cream, 0.7, 0.05, 0.45)
    .box(0.6, 0.24, 0.52, C.glass, 0.7, 0.2, 0.45)
    .box(1.35, 0.07, 0.85, C.gold, 0.75, 0.55, 0.52);
  for (let i = 0; i < 10; i++)
    for (const k of [0, 1])
      m.box(0.135, 0.045, 0.02, (i + k) % 2 ? C.dark : C.white, 0.142 + i * 0.135, 0.545 + k * 0.045, 0.95);
  for (const x of [0.16, 1.34]) m.box(0.05, 0.5, 0.05, C.metal, x, 0.05, 0.88);
  // Poste com a placa do ponto.
  m.box(0.05, 1.15, 0.05, C.metal, 1.68, 0.05, 0.6)
    .box(0.36, 0.36, 0.05, C.gold, 1.68, 0.95, 0.6)
    .box(0.22, 0.06, 0.07, C.dark, 1.68, 1.18, 0.6)
    .box(0.06, 0.2, 0.07, C.dark, 1.68, 1.0, 0.6);
  m.piece(taxi().build().translate(0.42, 0.055, 1.5)).piece(taxi().build().translate(1.35, 0.055, 1.5));
  return m.bench(1.2, 0.72, 0).tree(1.7, 0.2, 0.6);
}
