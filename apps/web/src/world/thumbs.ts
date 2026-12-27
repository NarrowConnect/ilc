import * as THREE from 'three';
import { modelGeometry } from './models';

/** Foto de cada elemento, tirada do modelo do mapa: se o modelo mudar, a foto muda junto (doc 49). */
const W = 320;
const H = 220;
/** Cena do porto e do trem: foto larga, que enche o quadro. */
const SCENE = { w: 780, h: 440, zoom: 1.45 };
/** A pista é comprida demais para uma foto: o aeroporto aparece pelo terminal e pelo pátio. */
const AIRPORT = /^(?:cena:)?aeroporto(?:_(\d))?/;
const cache = new Map<string, string>();

/**
 * Fotos dos elementos pedidos. Tira só as que faltam e solta a placa de vídeo em seguida: o celular
 * limita quantas cenas 3D ficam abertas. Sem 3D, devolve o que houver e a tela segue sem foto.
 */
export function kindThumbs(kinds: readonly string[]): Record<string, string> {
  const missing = kinds.filter((k) => !cache.has(k));
  if (missing.length) {
    try {
      shoot(missing);
    } catch {
      /* sem WebGL: os cartões ficam só com o nome */
    }
  }
  return Object.fromEntries(kinds.flatMap((k) => (cache.has(k) ? [[k, cache.get(k)!]] : [])));
}

function shoot(kinds: string[]) {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  try {
    r.setSize(W, H, false);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#9aa58a', 1.9));
    const sun = new THREE.DirectionalLight('#fff1d6', 2.2);
    sun.position.set(3, 5, 4);
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    scene.add(sun, mesh);
    const cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 100);
    const dir = new THREE.Vector3(0.62, 0.62, 1).normalize();
    const x = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
    const y = new THREE.Vector3().crossVectors(dir, x);
    const tan = Math.tan((cam.fov * Math.PI) / 360) * 0.86;
    const v = new THREE.Vector3();
    for (const k of kinds) {
      const wide = k.startsWith('cena:');
      r.setSize(wide ? SCENE.w : W, wide ? SCENE.h : H, false);
      cam.aspect = wide ? SCENE.w / SCENE.h : W / H;
      const air = AIRPORT.exec(k);
      cam.zoom = air ? 1.9 : wide ? SCENE.zoom : 1;
      cam.updateProjectionMatrix();
      // Rua reta, com vizinhas dos dois lados.
      const g = modelGeometry(air && !wide ? `cena:aeroporto:${air[1] ?? 1}:costa_rubra` : k, 5);
      g.computeBoundingBox();
      const c = g.boundingBox!.getCenter(new THREE.Vector3());
      if (air) c.z += 0.5;
      const p = g.getAttribute('position');
      // Aproxima até o elemento encostar na borda da foto.
      let d = 1;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).sub(c);
        const side = Math.max(Math.abs(v.dot(y)) / tan, Math.abs(v.dot(x)) / (tan * cam.aspect));
        d = Math.max(d, v.dot(dir) + side);
      }
      cam.position.copy(c).addScaledVector(dir, d);
      cam.lookAt(c);
      mesh.geometry = g;
      r.render(scene, cam);
      cache.set(k, r.domElement.toDataURL('image/webp', 0.9));
    }
  } finally {
    material.dispose();
    r.dispose();
    r.forceContextLoss();
  }
}
