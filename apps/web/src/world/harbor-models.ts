import * as THREE from 'three';
import { countryById } from '@nd/shared';
import { SEA } from './fx';
import { controlTower } from './city-models';
import { C, Mb } from './mb';
import * as P from './tech-parts';

/**
 * Peças do porto, do trem e das obras grandes do bairro (doc 53, etapa 6). Prédio ocupa [0, w] × [0, h];
 * navio e farol nascem na origem; enfeite nasce no centro do pé dele.
 */

const CX = [C.red, C.roofBlue, C.gold, C.roofTeal, C.orange, C.white];

export function tratamento() {
  const m = new Mb().box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1);
  for (const x of [0.65, 1.75])
    m.cyl(0.48, 0.48, 0.24, C.stone, x, 0.05, 1.2, 20)
      .cyl(0.42, 0.42, 0.02, C.water, x, 0.28, 1.2, 20)
      .box(0.86, 0.04, 0.06, C.metal, x, 0.32, 1.2);
  return m
    .box(0.7, 0.5, 0.6, C.white, 2.45, 0.05, 0.5)
    .box(0.76, 0.06, 0.66, C.roofBlue, 2.45, 0.55, 0.5)
    .windows(2.45, 0.5, 0.7, 0.6, 0.08, 1, 0.4)
    .box(1.8, 0.08, 0.08, '#5b9bd8', 1.2, 0.12, 0.45);
}

export function armazem() {
  const m = new Mb().box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1);
  for (const x of [0.45, 1.05])
    m.cyl(0.26, 0.26, 1.1, C.metal, x, 0.05, 0.6, 14).cone(0.28, 0.2, C.roofDark, x, 1.15, 0.6, 14);
  m.box(1.4, 0.55, 1.1, C.wallYellow, 2.05, 0.05, 0.8)
    .gable(1.5, 0.3, 1.2, C.roofRed, 2.05, 0.6, 0.8)
    .box(0.5, 0.4, 0.03, C.wood, 2.05, 0.05, 1.36);
  for (let i = 0; i < 6; i++)
    m.box(
      0.2,
      0.14,
      0.16,
      i % 2 ? C.cream : C.gold,
      0.4 + (i % 3) * 0.24,
      0.05 + Math.floor(i / 3) * 0.14,
      1.5,
    );
  return m;
}

export function tecnica() {
  const m = new Mb().box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1);
  m.box(1.5, 1.05, 0.9, C.cream, 1, 0.05, 0.7).windows(1, 0.7, 1.5, 0.9, 0.1, 2, 0.48);
  m.box(1.58, 0.1, 0.98, C.roofBlue, 1, 1.1, 0.7).box(0.4, 0.4, 0.05, C.glass, 1, 0.05, 1.16);
  m.box(1, 0.6, 1.1, C.orange, 2.3, 0.05, 0.8).box(0.6, 0.42, 0.03, C.stoneDark, 2.3, 0.05, 1.36);
  for (let i = 0; i < 3; i++) m.gable(0.34, 0.2, 1.1, C.glass, 1.97 + i * 0.33, 0.65, 0.8, true);
  // Engrenagem na fachada.
  m.add(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 20).rotateX(Math.PI / 2), C.gold, 1, 0.92, 1.18);
  for (let i = 0; i < 8; i++)
    m.box(
      0.07,
      0.07,
      0.05,
      C.gold,
      1 + 0.18 * Math.cos((i * Math.PI) / 4),
      0.885 + 0.18 * Math.sin((i * Math.PI) / 4),
      1.18,
    );
  m.add(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 14).rotateX(Math.PI / 2), C.cream, 1, 0.92, 1.18);
  return m.tree(0.2, 1.65, 0.7).flag(1.75, 1.7, 0.05, 1.2);
}

export function hospital() {
  const m = new Mb().box(2.9, 0.05, 1.9, C.sidewalk, 1.5, 0, 1);
  const h = 1.5;
  m.box(1.7, h, 1, C.white, 1.2, 0.05, 0.8).windows(1.2, 0.8, 1.7, 1, 0.1, 4, 0.36);
  m.box(1.76, 0.07, 1.06, C.roofTeal, 1.2, h + 0.05, 0.8);
  m.box(0.7, h * 0.65, 1.1, C.wallGreen, 2.4, 0.05, 0.85).box(
    0.76,
    0.06,
    1.16,
    C.roofTeal,
    2.4,
    h * 0.65 + 0.05,
    0.85,
  );
  const y = h + 0.14;
  m.box(0.5, 0.5, 0.06, C.white, 1.2, y, 1.25)
    .box(0.34, 0.1, 0.03, '#2f9e5b', 1.2, y + 0.2, 1.29)
    .box(0.1, 0.34, 0.03, '#2f9e5b', 1.2, y + 0.08, 1.29);
  m.box(0.4, 0.34, 0.04, C.glass, 1.2, 0.05, 1.32);
  m.box(0.5, 0.2, 0.26, C.white, 0.5, 0.12, 1.65)
    .box(0.14, 0.12, 0.27, C.glass, 0.3, 0.2, 1.65)
    .box(0.5, 0.04, 0.27, '#2f9e5b', 0.5, 0.17, 1.65);
  return m.tree(2.7, 1.7, 0.8);
}

export const trataEsgoto = () => new Mb().piece(P.trataEsgoto());

/** Estação ao longo da linha: a plataforma coberta olha para os trilhos, em +X. */
export function estacao() {
  const m = new Mb().box(5.8, 0.14, 1.1, C.sidewalk, 3, 0, 1.4).box(5.8, 0.02, 0.08, C.gold, 3, 0.14, 1.9);
  m.box(2.4, 0.6, 0.8, C.wallYellow, 3, 0, 0.55).windows(3, 0.55, 2.4, 0.8, 0.06, 1, 0.5);
  m.gable(2.6, 0.34, 1, C.roofRed, 3, 0.6, 0.55);
  m.box(0.5, 1.15, 0.5, C.cream, 3, 0, 0.6)
    .cone(0.42, 0.35, C.roofRed, 3, 1.15, 0.6, 4)
    .cyl(0.16, 0.16, 0.54, C.white, 3, 0.75, 0.6, 14);
  m.add(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 18).rotateX(Math.PI / 2), C.white, 3, 0.92, 0.87);
  m.box(0.02, 0.12, 0.02, C.dark, 3, 0.92, 0.9).box(0.09, 0.02, 0.02, C.dark, 3.04, 0.92, 0.9);
  for (let i = 0; i < 6; i++) m.box(0.04, 0.62, 0.04, C.dark, 0.5 + i, 0.14, 1.6);
  m.box(5.6, 0.05, 0.75, C.roofTeal, 3, 0.76, 1.5);
  return new Mb().box(1.9, 0.05, 6.9, C.sand, 1, 0, 3.5).piece(
    m
      .build()
      .rotateY(Math.PI / 2)
      .translate(0, 0.05, 6.5),
  );
}

/** Cais: escritório, pátio, trilhos e guindastes com a lança sobre o mar (+X). Cada nível traz mais deles. */
export function porto(level = 1) {
  const cranes = level === 1 ? [1.1, 5.2] : [0.5, 2.6, 4.7, 6.8];
  const m = new Mb()
    .box(3.9, 0.05, 8.9, C.sand, 2, 0, 4.5)
    .box(0.9, 0.02, 8.9, C.stoneDark, 3.5, 0.05, 4.5)
    .box(0.05, 0.02, 8.7, C.gold, 3.86, 0.07, 4.5);
  for (let z = 0; z < 9; z++) m.piece(P.trilho(false).translate(1.8, 0.02, z));
  for (const z of cranes) m.piece(P.guindaste().scale(0.75, 0.75, 0.75).translate(2.98, 0.07, z));
  for (let i = 0; i < 6; i++) m.cyl(0.05, 0.06, 0.12, C.dark, 3.74, 0.07, 0.6 + i * 1.55, 8);
  // Porto automático: torre de controle, energia do sol e luzes no chão guiando a carga.
  if (level === 3) {
    controlTower(m, 0.85, 1.05, 0.95);
    m.piece(P.solar().scale(0.62, 0.5, 0.62).translate(0.2, 0.05, 2.1));
    for (let i = 0; i < 9; i++)
      m.add(new THREE.BoxGeometry(0.1, 0.03, 0.1), C.glass, 2.86, 0.085, 0.5 + i, 0, { glow: 1.5 });
    return m
      .flag(0.25, 3.6, 0.05, 1.3)
      .piece(P.patio(2, 10, 4).scale(0.78, 0.78, 0.78).translate(0.12, 0.05, 4.1))
      .piece(P.patio(1, 5, 3).scale(0.6, 0.6, 0.6).translate(0.1, 1, 4.6));
  }
  // Escritório do porto, com a faixa azul e a âncora dourada.
  m.box(1.2, 0.9, 1.5, C.white, 0.85, 0.05, 1.15)
    .windows(0.85, 1.15, 1.2, 1.5, 0.1, 2, 0.42)
    .box(1.26, 0.12, 1.56, C.navy, 0.85, 0.95, 1.15)
    .box(0.7, 0.4, 0.7, C.white, 0.85, 1.07, 1.15)
    .box(0.74, 0.18, 0.74, C.glass, 0.85, 1.18, 1.15)
    .box(0.8, 0.07, 0.8, C.navy, 0.85, 1.47, 1.15);
  m.box(0.05, 0.3, 0.04, C.gold, 1.47, 0.55, 1.15)
    .box(0.05, 0.05, 0.2, C.gold, 1.47, 0.74, 1.15)
    .box(0.05, 0.05, 0.3, C.gold, 1.47, 0.55, 1.15);
  return m
    .flag(0.3, 2.3, 0.05, 1.3)
    .piece(
      P.patio(2, level === 1 ? 7 : 10, 2)
        .scale(0.78, 0.78, 0.78)
        .translate(0.12, 0.05, level === 1 ? 4.9 : 4),
    )
    .piece(
      P.caminhao(C.red, C.roofBlue)
        .rotateY(Math.PI / 2)
        .translate(1.1, 0.05, level === 1 ? 3.6 : 3),
    );
}

/** Cais de madeira para o segundo e o terceiro navio, encostado na ilha. */
export function berth() {
  const m = new Mb().box(0.62, 0.08, 7.6, C.wood, 0.31, -0.1, 0);
  for (let i = 0; i < 6; i++)
    m.cyl(0.05, 0.06, 0.12, C.dark, 0.5, -0.02, -3.4 + i * 1.36, 8).cyl(
      0.05,
      0.05,
      0.7,
      C.dirtDark,
      0.55,
      -0.75,
      -3.4 + i * 1.36,
      6,
    );
  return m;
}

/** Navio de carga com a proa em +Z. `cheio`: de 0 a 1, quanto da carga já subiu. */
export function navio(cheio = 1, casco: string = C.navy) {
  const m = new Mb();
  const f = new THREE.Shape();
  f.moveTo(-0.95, -4);
  f.lineTo(0.95, -4);
  f.lineTo(0.95, 2.6);
  f.quadraticCurveTo(0.8, 3.8, 0, 4.6);
  f.quadraticCurveTo(-0.8, 3.8, -0.95, 2.6);
  const ex = (h: number) =>
    new THREE.ExtrudeGeometry(f, { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2);
  m.add(ex(0.3), C.red, 0, -0.1, 0)
    .add(ex(0.75), casco, 0, 0.65, 0)
    .add(ex(0.08).scale(1.03, 1, 1.01), C.white, 0, 0.73, 0);
  m.box(1.5, 1.2, 1, C.white, 0, 0.7, -3.2).windows(0, -3.2, 1.5, 1, 0.9, 3, 0.36, C.window, 0.3);
  m.box(1.9, 0.12, 0.7, C.white, 0, 1.9, -3.1)
    .box(1.4, 0.2, 0.6, C.glass, 0, 2.02, -3.1)
    .box(1.5, 0.06, 0.7, C.white, 0, 2.22, -3.1);
  m.cyl(0.18, 0.2, 0.6, casco, 0, 1.9, -3.75, 12).cyl(0.185, 0.185, 0.14, C.gold, 0, 2.2, -3.75, 12);
  let k = 0;
  const total = 10 * 3 * 3;
  for (let y = 0; y < 3; y++)
    for (let z = 0; z < 10; z++)
      for (let x = 0; x < 3; x++)
        if (k++ < total * cheio)
          m.box(
            0.5,
            0.36,
            0.46,
            CX[(x * 5 + z * 3 + y * 4) % 6]!,
            -0.54 + x * 0.54,
            0.74 + y * 0.37,
            -2.3 + z * 0.49,
          );
  return m;
}

export function farol() {
  const m = new Mb().cyl(0.8, 1, 0.3, C.stoneDark, 0, -0.2, 0, 9);
  for (let i = 0; i < 5; i++)
    m.cyl(0.3 - i * 0.03, 0.33 - i * 0.03, 0.4, i % 2 ? C.red : C.white, 0, 0.1 + i * 0.4, 0, 14);
  return m
    .cyl(0.28, 0.28, 0.05, C.dark, 0, 2.1, 0, 14)
    .cyl(0.14, 0.14, 0.26, C.gold, 0, 2.15, 0, 12)
    .cone(0.24, 0.2, C.red, 0, 2.41, 0, 14);
}

/** Enfeites de fora e os feitos com móveis, um por terreno. Cabem num canto do lote. */
const ORNAMENTS: Record<string, () => Mb> = {
  cerejeira: () => {
    const wind = { sway: (_x: number, y: number) => Math.max(0, y - 0.2) };
    const m = new Mb().cyl(0.025, 0.04, 0.26, C.wood, 0, 0, 0, 7);
    for (const [r, x, y, z, c] of [
      [0.14, 0, 0.36, 0, C.pink],
      [0.1, 0.1, 0.32, 0.05, '#f7a8c4'],
      [0.1, -0.09, 0.34, 0.06, '#f7a8c4'],
      [0.09, 0.01, 0.46, -0.03, '#fbc6d8'],
    ] as const)
      m.add(new THREE.IcosahedronGeometry(r, 1), c, x, y, z, 0, wind);
    return m;
  },
  gnomo: () =>
    new Mb()
      .cyl(0.1, 0.11, 0.025, C.leafDark, 0, 0, 0, 10)
      .cyl(0.045, 0.065, 0.12, C.roofBlue, 0, 0.025, 0, 10)
      .ball(0.045, '#e9b48f', 0, 0.17, 0, 1)
      .cone(0.045, 0.09, C.white, 0, 0.085, 0.03, 8)
      .cone(0.055, 0.16, C.red, 0, 0.19, 0, 10),
  lanterna: () =>
    new Mb()
      .cyl(0.09, 0.1, 0.04, C.stoneDark, 0, 0, 0, 6)
      .cyl(0.035, 0.045, 0.16, C.stone, 0, 0.04, 0, 6)
      .cyl(0.085, 0.06, 0.03, C.stoneDark, 0, 0.2, 0, 6)
      .add(new THREE.BoxGeometry(0.09, 0.09, 0.09), C.gold, 0, 0.275, 0, 0, { glow: 1.4 })
      .cone(0.13, 0.08, C.stoneDark, 0, 0.32, 0, 6)
      .ball(0.02, C.stone, 0, 0.41, 0),
  catavento: () => {
    const m = new Mb().cyl(0.012, 0.018, 0.5, C.white, 0, 0, 0, 6);
    [C.red, C.gold, C.roofTeal, C.purple].forEach((c, i) => {
      const g = new THREE.BoxGeometry(0.17, 0.075, 0.015).translate(0.1, 0.03, 0);
      m.add(g.rotateZ((i * Math.PI) / 2 + 0.3), c, 0, 0.5, 0.03);
    });
    return m.ball(0.028, C.white, 0, 0.5, 0.045, 1);
  },
  fonte: () =>
    new Mb()
      .cyl(0.17, 0.18, 0.06, C.white, 0, 0, 0, 14)
      .cyl(0.145, 0.145, 0.01, C.water, 0, 0.058, 0, 14)
      .cyl(0.025, 0.035, 0.14, C.white, 0, 0.06, 0, 8)
      .cyl(0.09, 0.05, 0.035, C.white, 0, 0.2, 0, 12)
      .cyl(0.075, 0.075, 0.008, C.water, 0, 0.232, 0, 12)
      .cyl(0.012, 0.02, 0.1, '#d8f1fb', 0, 0.235, 0, 6),
  totem: () => {
    const m = new Mb().cyl(0.1, 0.11, 0.03, C.wood, 0, 0, 0, 8);
    [C.roofTeal, C.red, C.gold].forEach((c, i) => {
      const y = 0.03 + i * 0.15;
      m.cyl(0.07, 0.075, 0.14, c, 0, y, 0, 8);
      for (const x of [-0.028, 0.028])
        m.box(0.024, 0.03, 0.02, C.white, x, y + 0.075, 0.07).box(
          0.012,
          0.016,
          0.02,
          C.dark,
          x,
          y + 0.08,
          0.075,
        );
      m.box(0.05, 0.018, 0.03, C.dark, 0, y + 0.035, 0.068);
    });
    return m.box(0.3, 0.05, 0.03, C.roofBlue, 0, 0.4, 0).cone(0.07, 0.07, C.dark, 0, 0.47, 0, 8);
  },
  relogio: () => {
    const m = new Mb()
      .cyl(0.06, 0.075, 0.05, C.dark, 0, 0, 0, 8)
      .cyl(0.018, 0.024, 0.4, C.dark, 0, 0.05, 0, 8);
    const face = (r: number, d: number, c: string, glow?: number) =>
      m.add(
        new THREE.CylinderGeometry(r, r, d, 18).rotateX(Math.PI / 2),
        c,
        0,
        0.53,
        0,
        0,
        glow ? { glow } : {},
      );
    face(0.1, 0.05, C.gold);
    face(0.084, 0.06, C.white, 0.5);
    return m
      .box(0.01, 0.06, 0.07, C.dark, 0, 0.53, 0)
      .box(0.045, 0.01, 0.07, C.dark, 0.02, 0.528, 0)
      .cone(0.04, 0.06, C.gold, 0, 0.63, 0, 8);
  },
  estatua: () =>
    new Mb()
      .box(0.24, 0.06, 0.24, C.stoneDark, 0, 0, 0)
      .box(0.17, 0.14, 0.17, C.stone, 0, 0.06, 0)
      .box(0.08, 0.1, 0.055, C.goldDark, 0, 0.2, 0)
      .cyl(0.04, 0.05, 0.13, C.gold, 0, 0.3, 0, 8)
      .ball(0.045, C.gold, 0, 0.47, 0, 1)
      .add(new THREE.BoxGeometry(0.025, 0.16, 0.025).rotateZ(-0.5), C.gold, 0.075, 0.45, 0)
      .add(new THREE.BoxGeometry(0.025, 0.13, 0.025).rotateZ(-0.35), C.goldDark, -0.06, 0.35, 0)
      .ball(0.03, '#ffe08a', 0.12, 0.55, 0, 1),
  banco: () => {
    const m = new Mb();
    for (const x of [-0.13, 0.13])
      m.box(0.025, 0.1, 0.12, C.dark, x, 0, 0).box(0.025, 0.14, 0.02, C.dark, x, 0.1, -0.055);
    for (const z of [-0.035, 0.005, 0.045]) m.box(0.34, 0.018, 0.032, C.wood, 0, 0.1, z);
    for (const y of [0.145, 0.195]) m.box(0.34, 0.034, 0.016, C.wood, 0, y, -0.045);
    return m;
  },
  mesa: () => {
    const m = new Mb().box(0.32, 0.022, 0.16, C.wood, 0, 0.17, 0);
    for (const z of [-0.14, 0.14]) m.box(0.32, 0.02, 0.06, C.wood, 0, 0.09, z);
    for (const x of [-0.1, 0.1])
      m.box(0.024, 0.17, 0.05, C.stoneDark, x, 0, 0).box(0.024, 0.02, 0.32, C.stoneDark, x, 0.075, 0);
    // Toalha xadrez, cesta e uma maçã.
    return m
      .box(0.16, 0.006, 0.165, C.red, 0, 0.192, 0)
      .box(0.05, 0.008, 0.167, C.white, 0, 0.192, 0)
      .box(0.07, 0.045, 0.05, C.goldDark, -0.02, 0.2, 0)
      .ball(0.018, C.red, 0.05, 0.215, 0.02, 1);
  },
  balanco: () => {
    const wind = {
      sway: (_x: number, y: number) => Math.max(0, 0.4 - y) * 0.8,
    };
    const m = new Mb().box(0.42, 0.025, 0.03, C.wood, 0, 0.42, 0);
    for (const x of [-0.18, 0.18])
      for (const s of [-1, 1])
        m.add(new THREE.BoxGeometry(0.024, 0.45, 0.024).rotateX(s * 0.3), C.wood, x, 0.215, s * 0.065);
    for (const x of [-0.07, 0.07])
      m.add(new THREE.BoxGeometry(0.008, 0.3, 0.008), C.dark, x, 0.27, 0, 0, wind);
    return m.add(new THREE.BoxGeometry(0.19, 0.02, 0.08), C.red, 0, 0.12, 0, 0, wind);
  },
  pergolado: () => {
    const m = new Mb().box(0.4, 0.02, 0.34, C.sidewalk, 0, 0, 0);
    for (const x of [-0.16, 0.16]) for (const z of [-0.13, 0.13]) m.box(0.03, 0.38, 0.03, C.wood, x, 0.02, z);
    for (const z of [-0.13, 0.13]) m.box(0.42, 0.028, 0.028, C.wood, 0, 0.4, z);
    for (let i = 0; i < 5; i++) m.box(0.024, 0.024, 0.36, C.wood, -0.16 + i * 0.08, 0.428, 0);
    for (const [r, x, y, z, c] of [
      [0.06, -0.15, 0.46, 0.1, C.leaf],
      [0.05, -0.05, 0.47, 0.13, C.pink],
      [0.055, 0.06, 0.47, 0.1, C.leaf],
      [0.05, 0.15, 0.46, 0.13, C.pink],
      [0.05, 0.12, 0.47, -0.05, C.purple],
      [0.055, -0.1, 0.47, -0.06, C.purple],
      [0.04, -0.17, 0.33, 0.14, C.leaf],
      [0.03, -0.17, 0.26, 0.15, C.pink],
    ] as const)
      m.add(new THREE.IcosahedronGeometry(r, 1), c, x, y, z);
    return m.box(0.2, 0.05, 0.06, C.cream, 0, 0.02, -0.02);
  },
};
export const ornament = (id: string) => (ORNAMENTS[id] ?? ORNAMENTS.gnomo!)();

/** Mar ao lado do cais, com a parede de pedra. Medidas a partir da borda da ilha, em X. */
export function sea(w: number, d: number) {
  const top = new THREE.PlaneGeometry(w, d, Math.round(w), Math.round(d)).rotateX(-Math.PI / 2);
  return new Mb()
    .add(top, C.water, w / 2, -0.32, d / 2, 0, { sway: () => SEA })
    .box(w, 2.6, d, '#3498c6', w / 2, -2.95, d / 2)
    .box(0.16, 0.5, d, C.stoneDark, 0.06, -0.47, d / 2)
    .build();
}

/** Contêineres coloridos do trem do porto. */
export const portTrain = () => P.trem(['trigo', C.roofTeal, 'tabua', C.roofBlue, C.orange]);
export const hullOf = (country: string) => countryById(country)?.hull ?? C.navy;

/** Cena parada para a foto das telas: `navio` no cais (ou o cais vazio) e `trem` na estação. */
export function harborScene(what: string, country = '', fill = '1', level = 1): Mb {
  const at = (m: Mb, x: number, y: number, z: number) => m.build().translate(x, y, z);
  const m = new Mb();
  if (what === 'trem') {
    m.box(5, 0.04, 7.6, C.grass, 1.5, -0.04, 3.7).piece(at(estacao(), 0, 0, 0));
    for (let z = 0; z < 7; z++) m.piece(P.trilho(false).translate(1.95, 0, z + 0.2));
    return m
      .piece(
        P.trem(['trigo', C.roofTeal, 'tabua'])
          .rotateY(-Math.PI / 2)
          .translate(2.45, 0.05, 6.8),
      )
      .tree(3.5, 1.2, 1.2)
      .tree(3.4, 4.6, 1);
  }
  m.box(4.2, 0.3, 9.4, C.grass, 1.9, -0.3, 4.5)
    .piece(at(porto(level), 0, 0, 0))
    .piece(sea(4.4, 9.4).translate(4, 0, -0.2));
  if (what === 'navio')
    m.piece(navio(Number(fill), hullOf(country)).build().scale(0.82, 0.82, 0.82).translate(5.35, -0.45, 4.3));
  return m;
}
