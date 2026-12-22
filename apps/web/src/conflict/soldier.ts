import type * as THREE from 'three';
import { Mb } from '../world/models';

/** Peça do mapa: corpo com as cores próprias e a parte que recebe a cor da nação. */
export interface PieceGeometry {
  body: THREE.BufferGeometry;
  team: THREE.BufferGeometry;
}

/**
 * MODELO PROVISÓRIO do guardinha, feito em código. Para trocar pelo arquivo do dono, só esta função muda:
 * carregue o `.glb` aqui e devolva as duas geometrias (docs/30). O resto do mapa não sabe de onde vêm.
 *
 * Contrato: origem nos pés, frente para +Z, altura de 0,6 a 0,8, cor por vértice; `team` em branco,
 * porque a cor da nação multiplica a cor do vértice.
 */
export async function loadSoldier(): Promise<PieceGeometry> {
  const skin = '#e0ac7e';
  const cloth = '#5d6b45';
  const dark = '#2f3529';
  const body = new Mb()
    // Botas e pernas, em passo de marcha
    .box(0.09, 0.07, 0.14, dark, -0.07, 0, 0.05)
    .box(0.09, 0.07, 0.14, dark, 0.07, 0, -0.03)
    .box(0.08, 0.17, 0.09, cloth, -0.07, 0.07, 0.03)
    .box(0.08, 0.17, 0.09, cloth, 0.07, 0.07, -0.03)
    // Cinto, braços, mãos e mochila
    .box(0.24, 0.035, 0.15, dark, 0, 0.23, 0)
    .box(0.065, 0.17, 0.08, cloth, -0.155, 0.27, 0.02)
    .box(0.065, 0.17, 0.08, cloth, 0.155, 0.27, 0.02)
    .box(0.06, 0.05, 0.07, skin, -0.155, 0.225, 0.04)
    .box(0.06, 0.05, 0.07, skin, 0.155, 0.225, 0.04)
    .box(0.17, 0.17, 0.08, '#4a4231', 0, 0.28, -0.115)
    // Cabeça e olhos
    .box(0.15, 0.13, 0.14, skin, 0, 0.47, 0)
    .box(0.022, 0.028, 0.01, dark, -0.036, 0.525, 0.072)
    .box(0.022, 0.028, 0.01, dark, 0.036, 0.525, 0.072)
    // Lança de parada com ponteira
    .cyl(0.012, 0.012, 0.66, '#6b4a2c', 0.2, 0.06, 0.07, 5)
    .cone(0.028, 0.08, '#cfd6dc', 0.2, 0.72, 0.07, 5)
    .build();
  const team = new Mb()
    // Túnica, ombreiras e capacete na cor da nação
    .box(0.22, 0.19, 0.13, '#ffffff', 0, 0.265, 0)
    .box(0.085, 0.035, 0.1, '#ffffff', -0.155, 0.435, 0.02)
    .box(0.085, 0.035, 0.1, '#ffffff', 0.155, 0.435, 0.02)
    .dome(0.115, '#ffffff', 0, 0.575, 0, 10)
    .cyl(0.13, 0.13, 0.018, '#ffffff', 0, 0.565, 0.012, 10)
    .build();
  return { body, team };
}
