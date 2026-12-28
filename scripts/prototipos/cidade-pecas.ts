// Veículos e prédios propostos no doc 57. Os aviões, a reciclagem e o pronto-socorro já estão no aplicativo.
import * as THREE from 'three';
import { jet } from '../../apps/web/src/world/aircraft';
import { C, Mb } from '../../apps/web/src/world/mb';

export { bimotor, cargueiro, jatao, tecoteco } from '../../apps/web/src/world/aircraft';
export { coletor, prontoSocorro, reciclagem } from '../../apps/web/src/world/service-models';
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
// ───────────── Prédios ([0, w] × [0, h]) ─────────────
export const LIXEIRAS: [string, string][] = [
  ['Papel', '#3f74c9'],
  ['Plástico', '#d9443c'],
  ['Vidro', '#3f9a48'],
  ['Metal', '#edbb35'],
  ['Orgânico', '#8a5f3d'],
];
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
