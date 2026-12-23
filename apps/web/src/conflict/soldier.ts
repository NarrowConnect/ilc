import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import url from './assets/tropas.glb?url';

/** Peça do mapa: corpo com as cores próprias e a parte que recebe a cor da nação. */
export interface PieceGeometry {
  body: THREE.BufferGeometry;
  team: THREE.BufferGeometry;
}

export const SOLDIER_RANKS = ['recruta', 'veterano', 'comandante'] as const;
export const SOLDIER_POSES = ['parado', 'marcha', 'combate'] as const;
export type SoldierRank = (typeof SOLDIER_RANKS)[number];
export type SoldierPose = (typeof SOLDIER_POSES)[number];
export type SoldierKey = `${SoldierRank}-${SoldierPose}`;

/** Mesmo formato das peças feitas em código (`Mb`): sem índice, com normal e cor em RGB. */
function flat(mesh: THREE.Mesh): THREE.BufferGeometry {
  const g = mesh.geometry.toNonIndexed();
  const c = g.getAttribute('color');
  const rgb = new Float32Array(c.count * 3);
  for (let i = 0; i < c.count; i++) rgb.set([c.getX(i), c.getY(i), c.getZ(i)], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  // Sem vento nem luz da noite; o atributo existe para juntar com as peças feitas em código.
  g.setAttribute('fx', new THREE.BufferAttribute(new Float32Array(c.count * 2), 2));
  g.computeVertexNormals();
  return g;
}

/**
 * Miniaturas geradas do modelo do dono por `scripts/modelos/tropas.py` (docs/30): três patentes em três
 * poses, e o busto que aparece na escotilha dos veículos.
 *
 * Contrato: origem nos pés, frente para +Z, altura de 0,6 a 0,8, cor por vértice; `team` em branco,
 * porque a cor da nação multiplica a cor do vértice.
 */
export async function loadSoldiers(): Promise<{
  soldiers: Record<SoldierKey, PieceGeometry>;
  bust: PieceGeometry;
}> {
  const { scene } = await new GLTFLoader().loadAsync(url);
  const get = (name: string): PieceGeometry => {
    const part = (p: string) => {
      const m = scene.getObjectByName(`${name}-${p}`);
      if (!(m instanceof THREE.Mesh)) throw new Error(`Modelo sem a peça ${name}-${p}`);
      return flat(m);
    };
    return { body: part('body'), team: part('team') };
  };
  const soldiers = Object.fromEntries(
    SOLDIER_RANKS.flatMap((r) => SOLDIER_POSES.map((p) => [`${r}-${p}`, get(`${r}-${p}`)])),
  ) as Record<SoldierKey, PieceGeometry>;
  return { soldiers, bust: get('busto') };
}
