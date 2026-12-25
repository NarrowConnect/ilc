// A padaria em três momentos (doc 47, item 4), com o modelo do jogo como ponto de partida.
import * as THREE from 'three';
import { C } from '../../apps/web/src/world/models';
import { ball, box, cyl, light, look, model, person, placa, put, renderer, scene, cam, sky } from './kit';

const LOJA = '#f0a7a0';
const andar = (g: THREE.Group, y: number, w = 0.66, d = 0.52) => {
  put(box(w, 0.32, d, LOJA, 0.02), 0, y + 0.16, -0.06, g);
  put(box(w + 0.05, 0.045, d + 0.05, C.cream, 0.01), 0, y + 0.34, -0.06, g);
  for (const x of [-0.2, 0, 0.2]) {
    put(box(0.12, 0.15, 0.02, '#fbfaf6', 0.01), x, y + 0.18, d / 2 - 0.055, g);
    put(box(0.095, 0.125, 0.02, C.glass, 0.005), x, y + 0.18, d / 2 - 0.048, g);
  }
};
const mesa = (g: THREE.Group, x: number, z: number) => {
  put(cyl(0.05, 0.05, 0.01, '#fbfaf6'), x, 0.13, z, g);
  put(cyl(0.008, 0.008, 0.1, '#5f6878'), x, 0.08, z, g);
  put(cyl(0.004, 0.1, 0.05, C.red, 8), x, 0.27, z, g);
  put(cyl(0.005, 0.005, 0.14, '#5f6878'), x, 0.2, z, g);
};
const gente = (g: THREE.Group, x: number, z: number, shirt: string, r = 0) => {
  const p = person({ skin: '#c98d5f', hair: '#33241c', shirt, pants: '#33415c', hat: '#fbfaf6' });
  p.scale.setScalar(0.13);
  put(p, x, 0.04, z, g).rotation.y = r;
};
const arvore = (g: THREE.Group, x: number, z: number) => {
  put(cyl(0.012, 0.016, 0.1, '#8a5f3d'), x, 0.08, z, g);
  put(ball(0.065, '#5aa15a'), x, 0.17, z, g);
};
const letreiro = (g: THREE.Group, t: string, w: number, y: number, z: number, fundo: string, cor: string) => {
  put(box(w, 0.12, 0.03, fundo, 0.015), 0, y, z, g);
  put(placa(t, w * 0.94, 0.1, { cor, fundo }), 0, y, z + 0.018, g);
};

function empresa(nivel: number) {
  const g = new THREE.Group();
  const m = model('padaria', 0, 0);
  g.add(m);
  gente(g, 0.33, 0.36, '#fbfaf6', 0.3);
  if (nivel > 1) {
    andar(g, 0.49);
    letreiro(g, 'Pão da Praça', 0.56, 0.4, 0.27, '#1f7a6b', '#fff8e0');
    mesa(g, -0.05, 0.38);
    gente(g, -0.36, 0.3, '#5f94e0', -0.4);
    arvore(g, 0.42, -0.4);
  }
  if (nivel > 3) {
    andar(g, 0.86, 0.6, 0.46);
    put(box(0.2, 1.42, 0.2, '#fbe3c0', 0.02), 0.32, 0.72, -0.24, g);
    put(cyl(0.004, 0.17, 0.2, '#1f7a6b', 4), 0.32, 1.53, -0.24, g).rotation.y = Math.PI / 4;
    letreiro(g, 'Pão da Praça', 0.6, 1.3, 0.17, C.gold, '#1a1405');
    mesa(g, 0.13, 0.4);
    gente(g, 0.02, 0.44, '#4fbd84', 0.2);
    arvore(g, -0.42, -0.4);
  }
  return g;
}

export function cena(nivel: number) {
  renderer.domElement.style.display = 'block';
  const todos = nivel === 0;
  sky('#bfe0f2', '#e9f3e4');
  light([3, 6, 4], 4);
  put(box(30, 0.1, 30, '#9cc77f', 0.01), 0, -0.05, 0);
  put(box(30, 0.02, 0.6, '#4b5364', 0.01), 0, 0.005, 0.86);
  for (let i = -12; i < 12; i++) put(box(0.18, 0.004, 0.03, '#f2f4f7', 0.002), i * 0.42, 0.018, 0.86);
  if (todos) [1, 3, 5].forEach((n, i) => put(empresa(n), (i - 1) * 1.35, 0, 0));
  else put(empresa(nivel), 0, 0, 0);
  if (todos) look([0, 2.1, 5.2], [0, 0.72, 0.1], 24);
  else look([1.15, 1.55, 2.5], [0, 0.55, 0], 34);
  renderer.render(scene, cam);
}
