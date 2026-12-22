import type { DivisionKind } from '@nd/shared';
import { Mb } from '../world/models';
import { loadSoldier, type PieceGeometry } from './soldier';

const W = '#ffffff';
const dark = '#2b2f33';
const steel = '#8a939b';

const wheels = (m: Mb, xs: number, zs: number[], r = 0.075) => {
  for (const z of zs) for (const x of [-xs, xs]) m.box(0.06, r * 2, r * 2, dark, x, 0, z);
  return m;
};

/** Miniaturas dos outros tipos de divisão. Mesmo contrato do soldado. */
export async function loadPieces(): Promise<Record<DivisionKind, PieceGeometry>> {
  return {
    infantaria: await loadSoldier(),
    // Caminhão com lona
    motorizada: {
      body: wheels(new Mb(), 0.15, [0.22, -0.1, -0.27])
        .box(0.3, 0.06, 0.72, '#4b4f43', 0, 0.1, 0)
        .box(0.24, 0.08, 0.02, '#9fd3ea', 0, 0.28, 0.345)
        .build(),
      team: new Mb().box(0.3, 0.22, 0.2, W, 0, 0.16, 0.24).box(0.34, 0.28, 0.46, W, 0, 0.16, -0.13).build(),
    },
    // Transporte blindado
    mecanizada: {
      body: wheels(new Mb(), 0.19, [0.24, 0.08, -0.08, -0.24])
        .box(0.12, 0.06, 0.12, dark, 0, 0.4, 0.04)
        .box(0.03, 0.03, 0.24, steel, 0, 0.42, 0.2)
        .build(),
      team: new Mb().box(0.38, 0.18, 0.72, W, 0, 0.1, 0).box(0.3, 0.12, 0.5, W, 0, 0.28, -0.06).build(),
    },
    // Carro de combate
    blindada: {
      body: new Mb()
        .box(0.12, 0.17, 0.78, dark, -0.21, 0, 0)
        .box(0.12, 0.17, 0.78, dark, 0.21, 0, 0)
        .cyl(0.05, 0.05, 0.05, steel, -0.06, 0.45, -0.08, 8)
        .box(0.05, 0.05, 0.5, steel, 0, 0.34, 0.34)
        .build(),
      team: new Mb().box(0.36, 0.16, 0.7, W, 0, 0.1, 0).cyl(0.16, 0.2, 0.18, W, 0, 0.26, -0.05, 8).build(),
    },
  };
}
