// Cenas do plano único (doc 67), com os prédios do próprio Mundo: `?cena=min-saude`, `h-1`…
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { modelGeometry, siteKind } from '../../apps/web/src/world/models';
import { ball, box, cam, city, cyl, light, look, person, put, renderer, scene, sky } from './kit';

const cena = new URLSearchParams(location.search).get('cena')!;
cam.far = 400;
const partes: THREE.BufferGeometry[] = [];
/** Põe um modelo com o centro em (x, z). */
const poe = (k: string, x: number, z: number, s = 1, mask = 0) => {
  const g = modelGeometry(k, mask).clone();
  g.computeBoundingBox();
  const b = g.boundingBox!;
  partes.push(
    g
      .translate(-(b.min.x + b.max.x) / 2, 0, -(b.min.z + b.max.z) / 2)
      .scale(s, s, s)
      .translate(x, 0, z),
  );
};
const bandeira = (x: number, z: number, cor: string, h = 1.7) => {
  put(cyl(0.025, 0.03, h, '#e8ebf0', 10), x, h / 2, z);
  put(box(0.52, 0.32, 0.02, cor, 0.01), x + 0.28, h - 0.18, z);
};
const gente = (x: number, z: number, i: number, r = i * 1.3, alto = 0.5, y = 0.03) => {
  const p = person({
    skin: ['#e0ac7e', '#8d5a3b', '#f0c8a0'][i % 3]!,
    hair: ['#2b1d14', '#5a3a22', '#1c1c22'][i % 3]!,
    shirt: ['#d8574a', '#4a7fc4', '#e5bc4b', '#4fa36a', '#f2f4f7'][i % 5]!,
    pants: ['#2f3b52', '#6b5a48'][i % 2]!,
  }) as unknown as THREE.Object3D | { g: THREE.Object3D };
  const o = 'isObject3D' in p ? p : p.g;
  const b = new THREE.Box3().setFromObject(o);
  o.scale.multiplyScalar(alto / (b.max.y - b.min.y));
  o.rotation.y = r;
  put(o, x, y, z);
};
const fundo = (z = -4.4) => {
  for (let i = 0; i < 30; i++)
    poe(
      ['arvore', 'casa', 'arvore', 'sobrado', 'pinheiro'][i % 5]!,
      -14 + (i % 15) * 2,
      z - Math.floor(i / 15) * 2.2,
    );
};
const piso = (w = 7, d = 5) => put(box(w, 0.05, d, '#d9d3c4', 0.02), 0, 0, 0.6);

sky('#8fcff0', '#e4f4f4');
put(box(400, 0.3, 400, '#8fc866', 0.02), 0, -0.165, 0);
light([7, 13, 10], 12, [0, 0, 0]);

/** Ministério, a cor dele e o prédio do setor ao lado. */
const MIN: Record<string, [string, string, number]> = {
  economia: ['#e5bc4b', 'banco_central', 1],
  defesa: ['#5b6b7f', 'quartel', 0.72],
  ciencia: ['#8a6fc9', 'laboratorio', 1.1],
  infra: ['#e08a3c', 'terminal_onibus', 0.8],
  educacao: ['#4a7fc4', 'escola', 1.05],
  saude: ['#d8574a', 'hospital', 0.95],
  exterior: ['#4fa36a', 'palacio', 0.8],
  verdade: ['#d46a9c', 'congresso', 0.75],
};
/** Cor da bandeira e da camisa de cada esquadrão. */
const SQUADS: [string, number][] = [
  ['#d8574a', 0],
  ['#4a7fc4', 1],
  ['#e5bc4b', 2],
  ['#4fa36a', 3],
  ['#f2f4f7', 4],
];
const CENAS: Record<string, () => void> = {
  'h-1': () => {
    // A cidade sem hospital: moradores e o prefeito no terreno vazio.
    for (const [x, z] of [
      [-3.4, -1.6],
      [3.3, -1.5],
      [-3.6, 1.1],
      [3.6, 1.2],
    ] as const)
      poe('casa', x, z, 1.15);
    put(box(3.6, 0.04, 2.6, '#c9a876', 0.02), 0, 0.01, -0.5);
    for (const x of [-1.8, 1.8])
      for (const z of [-1.7, 0.7]) put(cyl(0.04, 0.04, 0.5, '#e8ebf0', 8), x, 0.25, z);
    for (let i = 0; i < 7; i++) gente(-1.5 + i * 0.5, 1.6 + (i % 2) * 0.35, i, Math.PI, 0.62);
    gente(0, 0.7, 4, 0, 0.72);
    fundo();
    look([2.6, 3.4, 7.2], [0, 0.35, 0], 34);
  },
  'h-2': () => {
    piso();
    poe('tribunal', 0, -0.6, 1.25);
    bandeira(-2, 1.4, '#c77a1e', 2);
    bandeira(2, 1.4, '#c77a1e', 2);
    gente(-0.35, 1.9, 2, 1.2, 0.62);
    gente(0.35, 1.9, 4, -1.2, 0.62);
    fundo();
    look([3.4, 3.1, 7.4], [0, 0.7, 0], 32);
  },
  'h-3': () => ministerio('saude'),
  'h-4': () => {
    piso();
    poe('palacio', 0, -0.6, 1.3);
    for (const x of [-2.4, -1.5, 1.5, 2.4]) bandeira(x, 1.7, '#1f3a68', 2);
    for (const x of [-1, 1]) gente(x, 1.9, 2, 0, 0.62);
    fundo();
    look([3.2, 3.3, 7.6], [0, 0.85, 0], 36);
  },
  'h-5': () => {
    put(box(4.4, 0.05, 3.4, '#c9a876', 0.02), 0, 0, 0);
    poe(siteKind('hospital', 2), 0, 0, 1.25);
    poe('grua', -2.5, -1, 1);
    for (let i = 0; i < 5; i++) gente(-1.6 + i * 0.8, 2.1, i, 0.3 * i, 0.58);
    fundo();
    look([3, 3.3, 7.4], [0, 0.7, 0], 33);
  },
  'h-6': () => {
    piso(6, 4.4);
    poe('hospital', 0, -0.2, 1.25);
    poe('arvore', -2.6, 0.8);
    poe('arvore', 2.6, 0.8);
    for (let i = 0; i < 8; i++) gente(-1.75 + i * 0.5, 2.1 + (i % 2) * 0.4, i, 0, 0.58);
    fundo();
    look([2.8, 3.1, 7.4], [0, 0.7, 0], 33);
  },
  // Os três caminhos para o Alto Comando e a posse.
  'ac-1': () => {
    piso(6, 4.6);
    poe('palacio', 0, -1.2, 1.2);
    put(box(1.1, 0.16, 1.1, '#e5bc4b', 0.02), 0, 0.1, 1.7);
    gente(0, 1.7, 2, 0, 0.95, 0.18);
    bandeira(-1.5, 1.7, '#1f3a68', 2.1);
    bandeira(1.5, 1.7, '#1f3a68', 2.1);
    fundo();
    look([2, 2.3, 6.6], [0, 0.75, 0.4], 32);
  },
  'ac-2': () => {
    piso(6, 4.6);
    poe('ministerio', 0, -1.2, 1.2);
    for (const [x, i, r] of [
      [-0.45, 2, 1.4],
      [0.45, 4, -1.4],
    ] as const)
      gente(x, 1.9, i, r, 0.95);
    put(box(0.34, 0.24, 0.03, '#fbf7ea', 0.01), 0, 0.62, 1.95);
    for (let i = 0; i < 4; i++) gente(-2.3 + i * 1.5, 0.75, i, 0, 0.72);
    fundo();
    look([1.8, 2.3, 6.4], [0, 0.65, 0.5], 32);
  },
  'ac-3': () => {
    piso(7, 4.6);
    poe('congresso', 0, -1.5, 0.95);
    put(box(0.95, 0.5, 0.6, '#c9a876', 0.02), 0.3, 0.25, 1.5);
    put(box(0.62, 0.5, 0.42, '#f2f4f7', 0.02), 0.3, 0.75, 1.5);
    put(box(0.34, 0.02, 0.05, '#1c1c22', 0.005), 0.3, 1.01, 1.5);
    put(box(0.26, 0.2, 0.02, '#e5bc4b', 0.005), 0.3, 1.1, 1.5);
    gente(-0.45, 1.6, 1, Math.PI / 2, 0.9);
    for (let i = 0; i < 5; i++) gente(-1.15 - i * 0.55, 1.6 + (i % 2) * 0.12, i + 2, Math.PI / 2, 0.85);
    fundo();
    look([1.6, 2.5, 6.6], [-0.7, 0.6, 0.6], 32);
  },
  'ac-4': () => {
    piso(7, 5);
    poe('palacio', 0, -1.6, 1.2);
    put(box(3.6, 0.22, 1, '#7a5cc0', 0.02), 0, 0.12, 0.9);
    for (let i = 0; i < 5; i++) gente(-1.4 + i * 0.7, 0.9, [2, 4, 0, 1, 3][i]!, 0, 0.9, 0.23);
    for (let i = 0; i < 12; i++)
      gente(-2.2 + (i % 6) * 0.88, 2.3 + Math.floor(i / 6) * 0.45, i, Math.PI, 0.6);
    for (const x of [-2.6, 2.6]) bandeira(x, 0.9, '#1f3a68', 2.1);
    fundo();
    look([2.4, 3.1, 7.4], [0, 0.6, 0.5], 33);
  },
  // Esquadrões: cada um com a cor da bandeira nas camisas (o resto de `i` por 5 escolhe a camisa).
  'sq-praca': () => {
    piso(9, 5.6);
    poe('congresso', 0, -2, 0.9);
    SQUADS.forEach(([cor, camisa], k) => {
      const x = -3.4 + k * 1.7;
      put(box(1.2, 0.14, 0.9, '#f2f4f7', 0.02), x, 0.09, 0.3);
      bandeira(x - 0.25, 0.3, cor, 2.3);
      for (let i = 0; i < 4; i++)
        gente(x - 0.42 + (i % 2) * 0.6, 1.5 + Math.floor(i / 2) * 0.6, camisa + 5 * i, 0.3 * (i - 1), 0.72);
    });
    fundo(-5);
    look([2.8, 3.5, 8.4], [0, 0.7, 0.2], 36);
  },
  'sq-obra': () => {
    put(box(4.8, 0.05, 3.6, '#c9a876', 0.02), 0, 0, 0);
    poe(siteKind('hospital', 2), 0, -0.3, 1.25);
    poe('grua', -2.6, -1, 1);
    bandeira(2.1, 1.5, SQUADS[0]![0], 2);
    for (let i = 0; i < 5; i++) {
      const x = -1.7 + i * 0.75;
      gente(x, 1.9 + (i % 2) * 0.25, SQUADS[0]![1] + 5 * i, Math.PI / 2, 0.75);
      put(box(0.42, 0.1, 0.2, '#b98a52', 0.01), x + 0.24, 0.42, 1.95 + (i % 2) * 0.25);
    }
    fundo();
    look([2.6, 2.8, 6.9], [0.1, 0.65, 0.2], 33);
  },
  'sq-bloco': () => {
    put(box(6, 0.05, 4.4, '#a8d57c', 0.02), 0, 0, 0.2);
    poe('sobrado', -1.3, -0.6, 1.3);
    poe('casa', 1.3, -0.6, 1.2);
    for (let i = 0; i < 6; i++) {
      put(ball(0.13, ['#d8574a', '#e5bc4b', '#d46a9c'][i % 3]!), -2.3 + i * 0.9, 0.24, 1.15);
      put(cyl(0.02, 0.02, 0.2, '#4f9a3f', 6), -2.3 + i * 0.9, 0.1, 1.15);
    }
    bandeira(2.6, 0.9, SQUADS[1]![0], 1.9);
    for (let i = 0; i < 4; i++) gente(-1.8 + i * 1.1, 1.75, SQUADS[1]![1] + 5 * i, Math.PI, 0.75);
    fundo();
    look([2.4, 2.9, 6.8], [0, 0.55, 0.2], 33);
  },
};
function ministerio(id: string) {
  const [cor, k, s] = MIN[id]!;
  piso(7.4, 4.6);
  poe('ministerio', -1.7, -0.2, 1.1);
  poe(k, 1.7, -0.3, s);
  bandeira(-3, 1.9, cor, 1.9);
  bandeira(0, 1.9, cor, 1.9);
  for (let i = 0; i < 5; i++) gente(-2.1 + i * 0.95, 2.3 + (i % 2) * 0.3, i, 0.4 * i, 0.5);
  fundo();
  look([3.2, 3.5, 7.8], [0, 0.55, 0.1], 32);
}
if (cena.startsWith('min-')) ministerio(cena.slice(4));
else CENAS[cena]!();
const m = new THREE.Mesh(mergeGeometries(partes, false)!, city);
m.castShadow = m.receiveShadow = true;
scene.add(m);
renderer.render(scene, cam);
document.title = 'pronto';
