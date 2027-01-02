// Cenas do plano da aba Governo (doc 61), com os mesmos prédios do Mundo: `?cena=esplanada` ou `nivel1..3`.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { modelGeometry } from '../../apps/web/src/world/models';
import { box, cam, city, cyl, light, look, person, put, renderer, scene, sky } from './kit';

const cena = new URLSearchParams(location.search).get('cena') ?? 'esplanada';
cam.far = 400;
const partes: THREE.BufferGeometry[] = [];
/** `s`: tamanho em cada eixo, a partir do canto do prédio. */
const poe = (k: string, x: number, z: number, s = [1, 1, 1], mask = 0) =>
  partes.push(modelGeometry(k, mask).clone().scale(s[0]!, s[1]!, s[2]!).translate(x, 0, z));
const bandeira = (x: number, z: number, cor: string, h = 1.5) => {
  put(cyl(0.025, 0.03, h, '#e8ebf0', 10), x, h / 2, z);
  put(box(0.46, 0.28, 0.02, cor, 0.01), x + 0.25, h - 0.16, z);
};
const gente = (x: number, z: number, i: number) => {
  const p = person({
    skin: ['#e0ac7e', '#8d5a3b', '#f0c8a0'][i % 3]!,
    hair: ['#2b1d14', '#5a3a22', '#1c1c22'][i % 3]!,
    shirt: ['#d8574a', '#4a7fc4', '#e5bc4b', '#4fa36a', '#f2f4f7'][i % 5]!,
    pants: ['#2f3b52', '#6b5a48'][i % 2]!,
  }) as unknown as THREE.Object3D | { g: THREE.Object3D };
  const o = 'isObject3D' in p ? p : p.g;
  const b = new THREE.Box3().setFromObject(o);
  o.scale.multiplyScalar(0.42 / (b.max.y - b.min.y));
  o.rotation.y = i * 1.3;
  put(o, x, 0.03, z);
};
/** Uma cor por ministério: a mesma das telas. */
const CORES = ['#d8574a', '#4a7fc4', '#4fa36a', '#e08a3c', '#8a6fc9', '#d46a9c', '#5b6b7f'];

sky('#8fcff0', '#e4f4f4');
put(box(400, 0.3, 400, '#8fc866', 0.02), 0, -0.165, 0);
if (cena === 'esplanada') {
  light([14, 26, 18], 26, [0, 0, 0]);
  put(box(4.4, 0.04, 17, '#d9d3c4', 0.01), 0, 0.01, 1.5);
  put(box(2.2, 0.05, 15, '#7cba58', 0.01), 0, 0.03, 2.4);
  poe('congresso', -2, -8.6);
  poe('palacio', -7.4, -8.6);
  poe('tribunal', 4.4, -8.4);
  for (let i = 0; i < 7; i++) {
    const lado = i % 2 ? 1 : -1;
    const z = -4.6 + Math.floor(i / 2) * 3.3;
    poe('ministerio', lado < 0 ? -5.6 : 3.6, z, [1, 1 + (i % 3) * 0.12, 1]);
    bandeira(lado * 2.75, z + 1.7, CORES[i]!, 1.7);
  }
  poe('praca', -1.5, 7.2);
  for (let x = -26; x < 26; x++) if (Math.abs(x) > 7) poe('rua', x, 11.4, [1, 1, 1], 10);
  const fundo = ['casa', 'arvore', 'sobrado', 'arvore', 'loja', 'pinheiro', 'casa', 'arvore'];
  for (let i = 0; i < 420; i++) {
    const x = -34 + (i % 30) * 2.3 + ((i * 0.37) % 0.6);
    const z = -40 + Math.floor(i / 30) * 3.6 + ((i * 0.53) % 0.9);
    if (Math.abs(x) > 8.4 || z < -11.5) poe(fundo[(i * 5 + Math.floor(i / 30)) % 8]!, x, z);
  }
  for (let i = 0; i < 6; i++) poe('arvore', i % 2 ? 1.75 : -2.75, -3.2 + Math.floor(i / 2) * 3.3);
  for (let i = 0; i < 22; i++) gente(-2 + ((i * 1.73) % 4), -4.5 + ((i * 2.9) % 12), i);
  look([5.6, 6.6, 15.6], [-0.2, 0.2, -2.6], 38);
} else {
  const n = Number(cena.at(-1));
  light([6, 12, 9], 9, [1, 0, 1]);
  put(box(4.6, 0.05, 4.6, '#d9d3c4', 0.02), 1, 0.0, 1.4);
  poe('ministerio', 0, 0, [1, 1 + (n - 1) * 0.28, 1]);
  bandeira(-0.7, 2.2, CORES[0]!, 1.5);
  if (n > 1) {
    poe('arvore', 2.35, 0);
    poe('arvore', 2.35, 1.1);
    poe('flores', -0.2, 2.2);
    poe('flores', 1.2, 2.2);
  }
  if (n > 2) {
    poe('fonte', 0.5, 2.25);
    bandeira(2.4, 2.2, CORES[0]!, 1.5);
    poe('arvore', -1.25, 0.4);
    for (let i = 0; i < 5; i++) gente(-0.9 + i * 0.9, 3.45, i);
  } else gente(1.9, 2.8, 1);
  for (let i = 0; i < 16; i++) poe(i % 3 ? 'arvore' : 'casa', -9 + i * 1.3, -4.2 - (i % 2));
  look([4.6, 4.4, 9.6], [1, 0.85, 1], 28);
}
const m = new THREE.Mesh(mergeGeometries(partes, false)!, city);
m.castShadow = m.receiveShadow = true;
scene.add(m);
renderer.render(scene, cam);
document.title = 'pronto';
