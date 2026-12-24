/// <reference types="vite/client" />
// Peças comuns dos protótipos do doc 41: luz, câmera, formas, pessoas e textos.
import '@fontsource-variable/archivo/wdth.css';
import * as L from 'lucide-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { C, modelGeometry } from '../../apps/web/src/world/models';

export const ico = (n: string, s = 21, p = {}) =>
  renderToStaticMarkup(createElement((L as never)[n], { size: s, ...p }));
export const hud = (h: string) => (document.getElementById('hud')!.innerHTML = h);
export const [W, H] = [innerWidth, innerHeight];

export const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById('c') as HTMLCanvasElement,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
export const scene = new THREE.Scene();
export const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
export const look = (p: number[], t: number[], fov = 40) => {
  cam.fov = fov;
  cam.position.set(p[0]!, p[1]!, p[2]!);
  cam.lookAt(t[0]!, t[1]!, t[2]!);
  cam.updateProjectionMatrix();
};
export function sky(top: string, bottom: string) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 512;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  scene.background = t;
}
export function light(at: number[], size: number, target = [0, 0, 0], power = 2.3, amb = 1.7) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#9aa58a', amb));
  const s = new THREE.DirectionalLight('#fff1d6', power);
  s.position.set(at[0]!, at[1]!, at[2]!);
  s.target.position.set(target[0]!, target[1]!, target[2]!);
  s.castShadow = true;
  s.shadow.mapSize.set(4096, 4096);
  Object.assign(s.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.1, far: 90 });
  s.shadow.bias = -0.0004;
  s.shadow.normalBias = 0.02;
  scene.add(s, s.target);
}

export const mats = new Map<string, THREE.Material>();
export const mat = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => {
  const k = c + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.72, ...o }));
  return mats.get(k)!;
};
export type P = THREE.Object3D;
export function put<T extends P>(o: T, x = 0, y = 0, z = 0, parent: P = scene): T {
  o.position.set(x, y, z);
  o.traverse((m) => ((m.castShadow = true), (m.receiveShadow = true)));
  parent.add(o);
  return o;
}
export const mesh = (g: THREE.BufferGeometry, c: string | THREE.Material) =>
  new THREE.Mesh(g, typeof c === 'string' ? mat(c) : c);
export const box = (w: number, h: number, d: number, c: string | THREE.Material, r = 0.03) =>
  mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), c);
export const cyl = (a: number, b: number, h: number, c: string | THREE.Material, seg = 28) =>
  mesh(new THREE.CylinderGeometry(a, b, h, seg), c);
export const ball = (r: number, c: string | THREE.Material) => mesh(new THREE.SphereGeometry(r, 36, 24), c);
export const cap = (r: number, l: number, c: string | THREE.Material) =>
  mesh(new THREE.CapsuleGeometry(r, l, 8, 20), c);
export const city = new THREE.MeshLambertMaterial({ vertexColors: true });
export const model = (
  kind: string,
  x: number,
  z: number,
  o: { y?: number; s?: number; r?: number; mask?: number } = {},
) => {
  const g = modelGeometry(kind, o.mask ?? 0).clone();
  g.computeBoundingBox();
  const b = g.boundingBox!;
  if (kind !== 'rua') g.translate(-(b.min.x + b.max.x) / 2, 0, -(b.min.z + b.max.z) / 2);
  const m = put(new THREE.Mesh(g, city), x, o.y ?? 0, z);
  m.scale.setScalar(o.s ?? 1);
  m.rotation.y = o.r ?? 0;
  return m;
};
/** Desenho 2D em textura, para papel, placas e símbolos. */
export function tex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.textBaseline = 'middle';
  draw(x);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export const F = (s: number, w = 700) => `${w} ${s}px 'Archivo Variable'`;

/** Pessoa simples, de frente para +Z. As juntas são ângulos em X (para a frente é negativo). */
export function person(o: {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  arms?: [number, number];
  legs?: [number, number];
  long?: boolean;
  bravo?: boolean;
  hat?: string;
  lean?: number;
}) {
  const g = new THREE.Group();
  const leg = (x: number, a: number) => {
    const j = new THREE.Group();
    put(cap(0.105, 0.34, o.pants), 0, -0.24, 0, j);
    put(box(0.2, 0.12, 0.32, '#2c3442', 0.05), 0, -0.5, 0.05, j);
    j.rotation.x = a;
    put(j, x, 0.56, 0, g);
  };
  leg(-0.13, o.legs?.[0] ?? 0);
  leg(0.13, o.legs?.[1] ?? 0);
  const t = new THREE.Group();
  put(cap(0.255, 0.34, o.shirt), 0, 0.3, 0, t).scale.z = 0.78;
  const arm = (x: number, a: number) => {
    const j = new THREE.Group();
    put(cap(0.082, 0.3, o.shirt), 0, -0.17, 0, j);
    put(ball(0.092, o.skin), 0, -0.41, 0, j);
    j.rotation.set(a, 0, x * 0.35);
    put(j, x, 0.52, 0, t);
  };
  arm(-0.31, o.arms?.[0] ?? 0);
  arm(0.31, o.arms?.[1] ?? 0);
  const h = new THREE.Group();
  put(cyl(0.09, 0.1, 0.14, o.skin), 0, -0.24, 0, h);
  put(ball(0.27, o.skin), 0, 0, 0, h).scale.set(0.95, 1.05, 0.95);
  const top = mesh(
    new THREE.SphereGeometry(0.292, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.52),
    o.hat ?? o.hair,
  );
  put(top, 0, 0.035, -0.02, h).rotation.x = -0.32;
  if (o.hat) put(cyl(0.2, 0.2, 0.03, o.hat), 0, 0.07, 0.2, h).scale.z = 0.8;
  if (o.long) put(cap(0.235, 0.24, o.hair), 0, -0.1, -0.12, h).scale.z = 0.62;
  for (const s of [-1, 1]) {
    put(ball(0.034, '#20242e'), s * 0.095, 0.0, 0.242, h).scale.y = 1.25;
    put(box(0.09, 0.018, 0.02, o.hair, 0.008), s * 0.095, 0.085, 0.247, h);
  }
  put(ball(0.03, o.skin), 0, -0.045, 0.268, h);
  const smile = mesh(new THREE.TorusGeometry(0.055, 0.01, 8, 20, Math.PI), '#8a3b34');
  put(smile, 0, o.bravo ? -0.14 : -0.085, 0.247, h).rotation.z = o.bravo ? 0 : Math.PI;
  put(h, 0, 0.98, 0, t);
  t.rotation.x = o.lean ?? 0;
  put(t, 0, 0.62, 0, g);
  return g;
}

/** Caminhão de carga com tábuas, de frente para -Z. */
export function caminhao3d() {
  const cam3 = new THREE.Group();
  const pneu = (x: number, z: number) => {
    put(cyl(0.2, 0.2, 0.17, '#232935'), x, 0.2, z, cam3).rotation.z = Math.PI / 2;
    put(cyl(0.09, 0.09, 0.18, C.metal), x, 0.2, z, cam3).rotation.z = Math.PI / 2;
  };
  for (const x of [-0.42, 0.42]) for (const z of [-0.95, 0.35, 0.8]) pneu(x, z);
  put(box(0.72, 0.12, 2.5, '#2c3442', 0.03), 0, 0.3, 0, cam3);
  put(box(0.94, 0.68, 0.72, C.red, 0.12), 0, 0.72, -0.93, cam3);
  put(box(0.8, 0.27, 0.06, C.glass, 0.03), 0, 0.88, -1.28, cam3);
  put(box(0.97, 0.22, 0.34, C.glass, 0.03), 0, 0.88, -1, cam3);
  put(box(0.88, 0.05, 0.62, '#fbfaf6', 0.02), 0, 1.07, -0.92, cam3);
  put(box(1.0, 0.09, 1.72, '#8a5f3d', 0.02), 0, 0.42, 0.38, cam3);
  for (const x of [-0.49, 0.49]) put(box(0.05, 0.3, 1.72, '#b57d4b', 0.015), x, 0.58, 0.38, cam3);
  for (const z of [-0.46, 1.22]) put(box(1.0, 0.3, 0.05, '#b57d4b', 0.015), 0, 0.58, z, cam3);
  for (let y = 0; y < 3; y++)
    for (let i = 0; i < 4; i++)
      put(
        box(0.2, 0.09, 1.5, ['#d9a468', '#c08850', '#cf9759'][(i + y) % 3]!, 0.015),
        -0.33 + i * 0.22,
        0.52 + y * 0.105,
        0.38,
        cam3,
      );
  for (const z of [0, 0.76]) put(box(0.96, 0.03, 0.07, C.navy, 0.01), 0, 0.8, z, cam3);
  return cam3;
}

/** Texto sobre uma placa, virado para +Z. Sem fundo, só as letras. */
export function placa(t: string, w: number, h: number, o: { cor?: string; fundo?: string; s?: number } = {}) {
  const k = 256 / h;
  const m = tex(Math.round(w * k), 256, (x) => {
    if (o.fundo) {
      x.fillStyle = o.fundo;
      x.fillRect(0, 0, w * k, 256);
    }
    x.fillStyle = o.cor ?? '#1b2230';
    x.font = F(o.s ?? 150, 800);
    x.textAlign = 'center';
    x.fillText(t, (w * k) / 2, 138);
  });
  const p = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: m, transparent: true }));
  return p;
}
/** Símbolos brancos para distinguir peças sem depender da cor. */
export const simbolo = (s: string) =>
  tex(128, 128, (x) => {
    x.fillStyle = 'rgba(255,255,255,.95)';
    x.beginPath();
    const pts: Record<string, number[][]> = {
      q: [
        [34, 34],
        [94, 34],
        [94, 94],
        [34, 94],
      ],
      t: [
        [64, 26],
        [102, 94],
        [26, 94],
      ],
      g: [
        [64, 20],
        [100, 64],
        [64, 108],
        [28, 64],
      ],
      m: [
        [50, 24],
        [78, 24],
        [78, 50],
        [104, 50],
        [104, 78],
        [78, 78],
        [78, 104],
        [50, 104],
        [50, 78],
        [24, 78],
        [24, 50],
        [50, 50],
      ],
    };
    if (s === 'c') x.arc(64, 64, 34, 0, 7);
    else if (s === 'e')
      for (let i = 0; i < 10; i++) {
        const [r, a] = [i % 2 ? 18 : 44, (i * Math.PI) / 5 - Math.PI / 2];
        x.lineTo(64 + r * Math.cos(a), 64 + r * Math.sin(a));
      }
    else pts[s]!.forEach(([a, b]) => x.lineTo(a!, b!));
    x.fill();
  });
/** Viga entre dois pontos. */
export function viga(a: number[], b: number[], r: number, c: string | THREE.Material, parent: P = scene) {
  const [p, q] = [new THREE.Vector3(a[0], a[1], a[2]), new THREE.Vector3(b[0], b[1], b[2])];
  const v = put(cyl(r, r, p.distanceTo(q), c, 14), ...p.clone().lerp(q, 0.5).toArray(), parent);
  v.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize());
  return v;
}
/** Anel branco que marca a peça em destaque. */
export const anel = (r: number, x: number, y: number, z: number, deitado = false) => {
  const a = put(
    mesh(new THREE.TorusGeometry(r, r * 0.07, 10, 48), new THREE.MeshBasicMaterial({ color: '#fff' })),
    x,
    y,
    z,
  );
  a.castShadow = false;
  if (deitado) a.rotation.x = Math.PI / 2;
  return a;
};
