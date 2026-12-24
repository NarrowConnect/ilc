/// <reference types="vite/client" />
// Protótipos visuais dos mini jogos do doc 41. Não fazem parte do aplicativo: servem para aprovar a ideia.
import '@fontsource-variable/archivo/wdth.css';
import * as L from 'lucide-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { C, modelGeometry } from '../../apps/web/src/world/models';

const jogo = new URLSearchParams(location.search).get('jogo') ?? 'fronteira';
const ico = (n: string, s = 21, p = {}) =>
  renderToStaticMarkup(createElement((L as never)[n], { size: s, ...p }));
const hud = (h: string) => (document.getElementById('hud')!.innerHTML = h);
const [W, H] = [innerWidth, innerHeight];

const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById('c') as HTMLCanvasElement,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
const look = (p: number[], t: number[], fov = 40) => {
  cam.fov = fov;
  cam.position.set(p[0]!, p[1]!, p[2]!);
  cam.lookAt(t[0]!, t[1]!, t[2]!);
  cam.updateProjectionMatrix();
};
function sky(top: string, bottom: string) {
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
function light(at: number[], size: number, target = [0, 0, 0], power = 2.3, amb = 1.7) {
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

const mats = new Map<string, THREE.Material>();
const mat = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => {
  const k = c + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.72, ...o }));
  return mats.get(k)!;
};
type P = THREE.Object3D;
function put<T extends P>(o: T, x = 0, y = 0, z = 0, parent: P = scene): T {
  o.position.set(x, y, z);
  o.traverse((m) => ((m.castShadow = true), (m.receiveShadow = true)));
  parent.add(o);
  return o;
}
const mesh = (g: THREE.BufferGeometry, c: string | THREE.Material) =>
  new THREE.Mesh(g, typeof c === 'string' ? mat(c) : c);
const box = (w: number, h: number, d: number, c: string | THREE.Material, r = 0.03) =>
  mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), c);
const cyl = (a: number, b: number, h: number, c: string | THREE.Material, seg = 28) =>
  mesh(new THREE.CylinderGeometry(a, b, h, seg), c);
const ball = (r: number, c: string | THREE.Material) => mesh(new THREE.SphereGeometry(r, 36, 24), c);
const cap = (r: number, l: number, c: string | THREE.Material) =>
  mesh(new THREE.CapsuleGeometry(r, l, 8, 20), c);
const city = new THREE.MeshLambertMaterial({ vertexColors: true });
const model = (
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
function tex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) {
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
const F = (s: number, w = 700) => `${w} ${s}px 'Archivo Variable'`;

/** Pessoa simples, de frente para +Z. As juntas são ângulos em X (para a frente é negativo). */
function person(o: {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  arms?: [number, number];
  legs?: [number, number];
  long?: boolean;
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
  put(smile, 0, -0.085, 0.247, h).rotation.z = Math.PI;
  put(h, 0, 0.98, 0, t);
  t.rotation.x = o.lean ?? 0;
  put(t, 0, 0.62, 0, g);
  return g;
}

const cenas: Record<string, () => void> = {
  fronteira() {
    sky('#7fc3ea', '#e9f4ee');
    light([-4, 9, 7], 8, [0, 1, 0]);
    look([0, 6.6, 9.6], [0, 1.02, 0.75], 40);
    put(box(40, 0.2, 40, C.grass), 0, -0.1, -14);
    put(box(4.4, 0.04, 30, C.asphalt), 0, 0.02, -12);
    for (let i = 0; i < 7; i++) put(box(0.12, 0.02, 1, C.line), 0, 0.05, -3 - i * 2.2);
    for (const [x, z, s, c] of [
      [-9, -24, 9, '#7fa9b8'],
      [2, -28, 11, '#8fb6c2'],
      [11, -25, 9, '#7fa9b8'],
    ] as const)
      put(mesh(new THREE.ConeGeometry(s, s * 0.85, 7), c), x, s * 0.3, z);
    model('arvore', -3.7, -4.5, { s: 1.5 });
    model('pinheiro', 3.9, -5.5, { s: 1.7 });
    model('pinheiro', -4.5, -9, { s: 1.8 });
    model('arvore', 4.8, -10, { s: 1.6 });
    // cancela
    put(box(0.34, 1.5, 0.34, C.navy), -2.15, 0.75, -3.4);
    for (let i = 0; i < 8; i++)
      put(box(0.52, 0.16, 0.12, i % 2 ? '#fbfaf6' : C.red, 0.02), -1.75 + i * 0.52, 1.32, -3.4);
    // fila e viajante
    const v = put(
      person({ skin: '#c98d62', hair: '#3a261c', shirt: '#3aa39a', pants: '#3b4a66' }),
      0,
      0.1,
      0.5,
    );
    v.scale.setScalar(1.35);
    put(
      person({ skin: '#f0c39c', hair: '#b5652f', shirt: '#f08a3c', pants: '#4a4f63', long: true }),
      -1.25,
      0,
      -1.7,
    ).scale.setScalar(1.2);
    put(
      person({ skin: '#7d4f34', hair: '#1d1a1c', shirt: '#9a7ad6', pants: '#2c3442', hat: '#f1bf3b' }),
      1.3,
      0,
      -2.1,
    ).scale.setScalar(1.2);
    // balcão
    put(box(5.4, 1.15, 0.24, '#6d4a31'), 0, 0.55, 1.62);
    put(box(5.6, 0.16, 6, '#9b6d47', 0.05), 0, 1.12, 4.3);
    for (const z of [2.2, 3, 3.8, 4.6, 5.4]) put(box(5.6, 0.012, 0.025, '#80583a', 0.004), 0, 1.206, z);
    const paper = (w: number, d: number, x: number, z: number, r: number, bg: string, t: THREE.Texture) => {
      const g = new THREE.Group();
      put(box(w, 0.03, d, bg, 0.012), 0, 0, 0, g);
      const f = put(
        mesh(
          new THREE.PlaneGeometry(w * 0.985, d * 0.985),
          new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }),
        ),
        0,
        0.0165,
        0,
        g,
      );
      f.rotation.x = -Math.PI / 2;
      f.castShadow = false;
      put(g, x, 1.225 + d * 0.21, z).rotation.set(0.42, r, 0);
      put(box(w * 0.7, d * 0.36, 0.1, '#6d4a31'), x, 1.2 + d * 0.17, z - d * 0.34);
    };
    const line = (x: CanvasRenderingContext2D, k: string, t: string, px: number, y: number, s = 40) => {
      x.fillStyle = '#77705f';
      x.font = F(24, 600);
      x.fillText(k, px, y);
      x.fillStyle = '#1b2230';
      x.font = F(s, 750);
      x.fillText(t, px, y + 38);
    };
    paper(
      1.4,
      1.12,
      -0.72,
      2.6,
      0.03,
      '#7a2d3b',
      tex(850, 640, (x) => {
        x.fillStyle = '#f7eeda';
        x.fillRect(0, 0, 850, 640);
        x.fillStyle = '#7a2d3b';
        x.fillRect(0, 0, 850, 92);
        x.fillStyle = '#fff';
        x.font = F(42, 800);
        x.fillText('PASSAPORTE', 30, 48);
        x.font = F(30, 600);
        x.fillText('Valdória', 690, 48);
        x.fillStyle = '#bfd9de';
        x.fillRect(32, 128, 250, 310);
        x.fillStyle = '#3aa39a';
        x.beginPath();
        x.ellipse(157, 438, 108, 92, 0, Math.PI, 0);
        x.fill();
        x.fillStyle = '#c98d62';
        x.fillRect(132, 320, 50, 50);
        x.beginPath();
        x.ellipse(157, 262, 72, 82, 0, 0, 7);
        x.fill();
        x.fillStyle = '#3a261c';
        x.beginPath();
        x.ellipse(157, 226, 80, 62, 0, Math.PI, 0);
        x.fill();
        x.fillStyle = '#20242e';
        for (const d of [-26, 26]) {
          x.beginPath();
          x.arc(157 + d, 264, 8, 0, 7);
          x.fill();
        }
        x.strokeStyle = '#8a3b34';
        x.lineWidth = 6;
        x.beginPath();
        x.arc(157, 290, 20, 0.3, 2.84);
        x.stroke();
        line(x, 'Nome', 'Téo Marin', 320, 150, 46);
        line(x, 'Nascimento', '08/04/1996', 320, 250);
        line(x, 'Válido até', '30/11/2027', 320, 350);
        line(x, 'Número', 'VD 40 718', 32, 490);
        line(x, 'Cidade', 'Porto Alvo', 420, 490);
      }),
    );
    paper(
      1.14,
      1.38,
      0.72,
      2.62,
      -0.03,
      '#e8e2d4',
      tex(700, 812, (x) => {
        x.fillStyle = '#fbfaf6';
        x.fillRect(0, 0, 700, 812);
        x.fillStyle = '#1f3a68';
        x.fillRect(0, 0, 700, 100);
        x.fillStyle = '#fff';
        x.font = F(38, 800);
        x.fillText('PEDIDO DE ENTRADA', 34, 52);
        line(x, 'Nome', 'Téo Martins', 40, 165, 50);
        line(x, 'Motivo', 'Trabalho', 40, 290, 44);
        line(x, 'Permanência', '14 dias', 40, 415, 44);
        line(x, 'Passaporte', 'VD 40 718', 40, 540, 44);
        x.strokeStyle = '#1f3a68';
        x.lineWidth = 5;
        x.beginPath();
        x.moveTo(40, 730);
        x.bezierCurveTo(130, 640, 160, 800, 230, 715);
        x.bezierCurveTo(270, 670, 300, 760, 390, 720);
        x.stroke();
      }),
    );
    const stamp = (x: number, c: string) => {
      put(box(0.62, 0.16, 0.46, '#2c3442', 0.05), x, 1.29, 4.12);
      put(box(0.56, 0.1, 0.4, c, 0.04), x, 1.41, 4.12);
      put(cyl(0.09, 0.13, 0.3, C.wood), x, 1.6, 4.12);
      put(ball(0.15, C.wood), x, 1.79, 4.12);
    };
    stamp(-1.0, '#c93f45');
    stamp(1.0, '#2d8f5e');
    hud(`<div class="top"><div class="p i">${ico('Pause')}</div><div class="p">${ico('Timer')}<b>0:52</b></div><div class="grow"></div><div class="p">${ico('Check')}<b>6</b><small>de 7</small></div></div>
      <div class="band"><small>Regra de hoje</small>O nome precisa ser igual nos dois documentos.</div>
      <div class="two"><div class="big no">${ico('X', 25)} Recusar</div><div class="big yes">${ico('Check', 25)} Aprovar</div></div>`);
  },

  obras() {
    sky('#5fb2e6', '#dff0f2');
    light([-9, 24, 12], 17, [0, 8, 0]);
    look([9.5, 12.6, 17.5], [0, 8.7, 0], 46);
    put(box(900, 0.2, 900, C.grass), 0, -0.1, 0);
    scene.fog = new THREE.Fog('#dff0f2', 45, 190);
    for (let i = -8; i < 9; i++) {
      model('rua', i * 1, 3, { mask: 10 });
      model('rua', i * 1, -5, { mask: 10 });
    }
    const near = [
      ['casa', -5, 1],
      ['sobrado', -3.6, 1],
      ['arvore', -2.4, 1.4],
      ['loja', 4.6, 0.4],
      ['arvore', 3, 1.8],
      ['escritorio', -5.4, -2.6],
      ['mercado', 5.4, -2.6],
      ['residencial', -7.5, -8],
      ['escola', 0, -9],
      ['museu', 5.5, -9],
      ['parque', -8, 6],
      ['casa', 6.5, 5.4],
      ['pinheiro', 7.8, 0.6],
    ] as const;
    for (const [k, x, z] of near) model(k, x, z, { s: 1.15 });
    put(box(4.3, 0.24, 4.3, C.stoneDark), 0, 0.1, 0);
    const floor = (w: number, d: number, c: string) => {
      const g = new THREE.Group();
      put(box(w, 0.95, d, c, 0.05), 0, 0.5, 0, g);
      put(box(w + 0.14, 0.14, d + 0.14, C.white, 0.04), 0, 1.02, 0, g);
      const n = Math.max(1, Math.round(w / 0.75));
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * (w / n) - w / 2;
        put(box(0.4, 0.5, 0.08, C.white, 0.02), x, 0.52, d / 2, g);
        put(box(0.31, 0.41, 0.1, C.glassDark, 0.01), x, 0.52, d / 2 + 0.01, g);
      }
      const m = Math.max(1, Math.round(d / 0.75));
      for (let i = 0; i < m; i++) {
        const z = (i + 0.5) * (d / m) - d / 2;
        put(box(0.08, 0.5, 0.4, C.white, 0.02), w / 2, 0.52, z, g);
        put(box(0.1, 0.41, 0.31, C.glassDark, 0.01), w / 2 + 0.01, 0.52, z, g);
      }
      return g;
    };
    const cores = [C.wallYellow, C.wallPink, C.wallBlue, C.wallGreen];
    const alt = 1.09;
    const torre = [
      [3.1, 0],
      [3.1, 0],
      [3, 0.05],
      [3, 0.05],
      [2.85, -0.03],
      [2.85, -0.03],
      [2.6, 0.1],
      [2.45, 0.02],
      [2.45, 0.02],
    ] as const;
    torre.forEach(([w, x], i) => put(floor(w, 2.7, cores[i % 4]!), x, 0.2 + i * alt, 0));
    const y = 0.2 + torre.length * alt;
    // pedaço que sobrou caindo
    const sobra = put(floor(0.42, 2.7, cores[3]!), -2.5, y - 2.9, 0.5);
    sobra.rotation.set(0.25, 0.1, 0.55);
    // andar no gancho
    const alto = y + 2.15;
    const s = put(floor(2.45, 2.7, cores[1]!), 1.15, alto, 0);
    s.rotation.z = 0.07;
    const cabo = (a: number[], b: number[]) => {
      const [p, q] = [
        new THREE.Vector3(...(a as [number, number, number])),
        new THREE.Vector3(...(b as [number, number, number])),
      ];
      const c = put(cyl(0.03, 0.03, p.distanceTo(q), C.dark), ...p.clone().lerp(q, 0.5).toArray());
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize());
    };
    const g = [0.95, alto + 2.3, 0];
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      cabo([1.08 + x! * 1.05, alto + 1.08 + x! * 0.07, z! * 1.15], g);
    put(box(0.5, 0.42, 0.42, C.gold, 0.08), g[0], g[1]! + 0.15, 0);
    cabo(g, [0.55, alto + 9, 0]);
    // sombra-guia
    const guia = put(
      mesh(
        new THREE.BoxGeometry(2.45, 0.02, 2.7),
        new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.45 }),
      ),
      1.15,
      y + 0.03,
      0,
    );
    guia.castShadow = false;
    hud(`<div class="top"><div class="p i">${ico('Pause')}</div><div class="grow"></div><div class="p">${ico('Building2')}<b>9</b><small>andares</small></div><div class="p">${ico('Trophy')}<b>17</b></div></div>
      <div class="pop" style="top:266px">Perfeito!<small>Mais um seguido devolve largura</small></div><div class="tip">Toque para soltar o andar</div>`);
  },

  feira() {
    sky('#f7d9a0', '#e79a5a');
    light([-4, 7, 10], 8, [0, 0, 0], 2.2, 1.9);
    look([0, -0.9, 18.6], [0, -0.05, 0], 38);
    const N = 7;
    put(box(5.15, 5.15, 0.3, '#8a5f3d', 0.12), 0, -0.55, -0.4);
    put(box(5.5, 0.26, 0.9, '#a8764c', 0.08), 0, 2.13, -0.1);
    put(box(5.5, 0.26, 0.9, '#a8764c', 0.08), 0, -3.23, -0.1);
    for (const x of [-2.62, 2.62]) put(box(0.26, 5.5, 0.9, '#a8764c', 0.08), x, -0.55, -0.1);
    // toldo
    for (let i = 0; i < 9; i++) {
      const t = put(box(0.68, 0.09, 1.7, i % 2 ? '#fbfaf6' : C.red, 0.03), -2.72 + i * 0.68, 2.78, 0.2);
      t.rotation.x = 0.55;
      const b = put(cyl(0.34, 0.34, 0.09, i % 2 ? '#fbfaf6' : C.red), -2.72 + i * 0.68, 2.34, 0.92);
      b.rotation.x = Math.PI / 2;
    }
    const itens: (() => THREE.Group)[] = [
      () => {
        // trigo
        const g = new THREE.Group();
        for (const [a, h] of [
          [-0.42, 0.9],
          [-0.14, 1],
          [0.14, 1],
          [0.42, 0.9],
        ] as const) {
          const e = new THREE.Group();
          put(cyl(0.015, 0.015, 0.4, C.goldDark), 0, -0.12, 0, e);
          for (let k = 0; k < 4; k++)
            for (const s of [-1, 1]) {
              const b = put(ball(0.05, C.gold), s * 0.036, 0.04 + k * 0.066, 0.02, e);
              b.scale.set(0.8, 1.25, 0.8);
              b.rotation.z = -s * 0.5;
            }
          e.rotation.z = -a;
          e.scale.setScalar(h);
          put(e, a * 0.13, 0, Math.abs(a) * -0.05, g);
        }
        put(box(0.2, 0.06, 0.13, C.red, 0.02), 0, -0.14, 0, g);
        return g;
      },
      () => {
        // farinha
        const g = new THREE.Group();
        put(box(0.42, 0.44, 0.26, '#efe3c8', 0.12), 0, -0.04, 0, g);
        put(cyl(0.13, 0.09, 0.13, '#efe3c8'), 0, 0.23, 0, g);
        put(mesh(new THREE.TorusGeometry(0.095, 0.022, 8, 20), C.navy), 0, 0.18, 0, g).rotation.x =
          Math.PI / 2;
        put(box(0.22, 0.17, 0.02, C.navy, 0.01), 0, -0.05, 0.13, g);
        return g;
      },
      () => {
        // pão
        const g = new THREE.Group();
        const p = put(cap(0.16, 0.24, '#d58a3f'), 0, 0, 0, g);
        p.rotation.z = Math.PI / 2 - 0.45;
        for (const k of [-1, 0, 1])
          put(cap(0.02, 0.13, '#f6d9a0'), k * 0.12, k * 0.058, 0.155, g).rotation.z = 0.35;
        return g;
      },
      () => {
        // tábuas
        const g = new THREE.Group();
        for (const [y, r, c] of [
          [-0.12, 0.1, '#a56b3e'],
          [0, -0.16, '#c08850'],
          [0.12, 0.08, '#d9a468'],
        ] as const)
          put(box(0.54, 0.1, 0.26, c, 0.02), 0, y, 0, g).rotation.set(0.25, r, 0);
        return g;
      },
      () => {
        // minério
        const g = new THREE.Group();
        const r = mesh(new THREE.DodecahedronGeometry(0.25, 0), mat('#5f6f92', { flatShading: true }));
        put(r, 0, 0, 0, g).rotation.set(0.4, 0.5, 0.2);
        for (const [x, y] of [
          [-0.09, 0.08],
          [0.1, -0.03],
          [-0.02, -0.13],
        ] as const)
          put(
            mesh(
              new THREE.OctahedronGeometry(0.065),
              mat('#6fe0f0', { flatShading: true, emissive: '#1b6f80' }),
            ),
            x,
            y,
            0.2,
            g,
          );
        return g;
      },
      () => {
        // aço
        const g = new THREE.Group();
        const perfil = new THREE.Shape(
          [
            [-0.14, 0],
            [0.14, 0],
            [0.1, 0.17],
            [-0.1, 0.17],
          ].map(([x, y]) => new THREE.Vector2(x, y)),
        );
        const geo = new THREE.ExtrudeGeometry(perfil, {
          depth: 0.42,
          bevelSize: 0.012,
          bevelThickness: 0.012,
          bevelSegments: 2,
        });
        for (const [x, y, c] of [
          [-0.15, -0.2, '#b9c7dc'],
          [0.15, -0.2, '#b9c7dc'],
          [0, 0, '#dbe5f3'],
        ] as const)
          put(mesh(geo, mat(c, { roughness: 0.35 })), x, y, -0.2, g);
        g.rotation.set(0.42, -0.5, 0);
        const fora = new THREE.Group();
        fora.add(g);
        return fora;
      },
    ];
    const grade = ['0341520', '2510342', '4032105', '1555243', '3204031', '5143x24', '0421350'];
    const cel = 0.715;
    for (let l = 0; l < N; l++)
      for (let c = 0; c < N; c++) {
        const [x, y] = [(c - 3) * cel, 1.6 - l * cel];
        const hit = l === 3 && c >= 1 && c <= 3;
        put(box(0.66, 0.66, 0.1, hit ? '#ffe9a8' : (l + c) % 2 ? '#6e4a30' : '#7b5437', 0.07), x, y, -0.2);
        const k = grade[l]![c]!;
        if (k === 'x') {
          // carrinho
          const g = new THREE.Group();
          put(box(0.46, 0.24, 0.32, C.roofTeal, 0.05), 0, 0.03, 0, g);
          for (const [i, col] of [C.red, C.gold, '#7fd16a'].entries())
            put(ball(0.09, col), -0.13 + i * 0.13, 0.18, 0.04, g);
          for (const s of [-1, 1])
            put(cyl(0.085, 0.085, 0.06, C.dark), s * 0.14, -0.14, 0.17, g).rotation.x = Math.PI / 2;
          put(g, x, y, 0.14);
          const h = put(
            mesh(new THREE.TorusGeometry(0.35, 0.02, 8, 40), new THREE.MeshBasicMaterial({ color: '#fff' })),
            x,
            y,
            0.02,
          );
          h.castShadow = false;
          continue;
        }
        const g = put(itens[+k]!(), x, y, hit ? 0.34 : 0.1);
        g.scale.setScalar((hit ? 1.12 : 0.98) * (k === '5' ? 0.85 : 1));
      }
    hud(`<div class="top"><div class="p i">${ico('Pause')}</div><div class="p">${ico('Move')}<b>14</b><small>jogadas</small></div><div class="grow"></div><div class="p">${ico('Star')}<b>2.480</b></div></div>
      <div class="orders"><div>Aço<b>9 de 12</b><i style="--v:75%"></i></div><div>Pão<b>6 de 10</b><i style="--v:60%"></i></div><div>Trigo<b>4 de 10</b><i style="--v:40%"></i></div></div>
      <div class="tip">Junte três iguais para atender os pedidos</div>`);
  },

  baloes() {
    sky('#4fa8e0', '#d9f0f4');
    light([-5, 9, 11], 11, [0, 0, 0], 2.4, 1.6);
    look([0, -0.35, 19.6], [0, -0.35, 0], 40);
    const cores = [
      ['#e0524a', 'c'],
      ['#f1bf3b', 'e'],
      ['#4f7fc4', 'q'],
      ['#5dbb57', 't'],
      ['#9a7ad6', 'g'],
    ] as const;
    const simb = cores.map(([, s]) =>
      tex(128, 128, (x) => {
        x.fillStyle = 'rgba(255,255,255,.92)';
        x.beginPath();
        if (s === 'c') x.arc(64, 64, 34, 0, 7);
        if (s === 'q') x.rect(34, 34, 60, 60);
        if (s === 't') {
          x.moveTo(64, 26);
          x.lineTo(102, 94);
          x.lineTo(26, 94);
        }
        if (s === 'g') {
          x.moveTo(64, 20);
          x.lineTo(100, 64);
          x.lineTo(64, 108);
          x.lineTo(28, 64);
        }
        if (s === 'e')
          for (let i = 0; i < 10; i++) {
            const r = i % 2 ? 18 : 44,
              a = (i * Math.PI) / 5 - Math.PI / 2;
            x.lineTo(64 + r * Math.cos(a), 64 + r * Math.sin(a));
          }
        x.fill();
      }),
    );
    const R = 0.365;
    const balao = (k: number, x: number, y: number, z = 0, s = 1) => {
      const g = new THREE.Group();
      const m = mat(cores[k]![0], { roughness: 0.22 });
      put(ball(R * 0.97, m), 0, 0, 0, g).scale.y = 1.06;
      put(mesh(new THREE.ConeGeometry(0.06, 0.09, 12), m), 0, -R * 1.1, 0, g);
      const p = put(
        mesh(
          new THREE.PlaneGeometry(0.4, 0.4),
          new THREE.MeshBasicMaterial({ map: simb[k]!, transparent: true }),
        ),
        0,
        0,
        R + 0.01,
        g,
      );
      p.castShadow = false;
      put(g, x, y, z).scale.setScalar(s);
    };
    const linhas = ['00142330', '1142003', '34420113', '3322014', '20.33.41', '2...1..', '........'];
    linhas.forEach((l, i) =>
      [...l].forEach((ch, j) => {
        if (ch !== '.') balao(+ch, (j - 3.5 + (i % 2 ? 0.5 : 0)) * 0.745, 4.05 - i * 0.645);
      }),
    );
    put(box(6.6, 0.24, 0.5, C.navy, 0.06), 0, 4.62, 0);
    // praça
    const chao = put(box(30, 0.3, 24, C.grass), 0, -5.9, 3);
    chao.rotation.x = 0.12;
    const praca = model('praca', 0, -2.6, { y: -4.95, s: 1.35 });
    praca.rotation.x = 0.12;
    model('casa', -3.1, -4.6, { y: -4.75, s: 1.5 });
    model('sobrado', 3.2, -4.6, { y: -4.75, s: 1.5 });
    model('arvore', -3.1, -1.7, { y: -5, s: 1.2 });
    model('arvore', 3.1, -1.7, { y: -5, s: 1.2 });
    // lançador
    const mira = 0.135;
    const base = new THREE.Group();
    put(cyl(0.62, 0.8, 0.36, C.navy), 0, 0, 0, base);
    const cano = new THREE.Group();
    put(cyl(0.33, 0.42, 1, C.gold), 0, 0.5, 0, cano);
    put(mesh(new THREE.TorusGeometry(0.34, 0.06, 10, 30), C.goldDark), 0, 1, 0, cano).rotation.x =
      Math.PI / 2;
    cano.rotation.z = mira;
    put(cano, 0, 0.1, 0, base);
    put(base, 0, -4.75, 1.4);
    const [dx, dy] = [-Math.sin(mira), Math.cos(mira)];
    balao(3, dx * 1.28, -4.65 + dy * 1.28, 1.4);
    let [px, py, vx] = [dx * 1.9, -4.65 + dy * 1.9, dx];
    for (let i = 0; i < 20 && py < 0.3; i++) {
      const d = put(
        mesh(new THREE.SphereGeometry(0.062, 14, 10), new THREE.MeshBasicMaterial({ color: '#fff' })),
        px,
        py,
        0.6,
      );
      d.castShadow = false;
      px += vx * 0.36;
      py += dy * 0.36;
      if (px < -2.65) {
        px = -5.3 - px;
        vx = -vx;
      }
    }
    const vaga = put(
      mesh(new THREE.TorusGeometry(0.34, 0.035, 10, 44), new THREE.MeshBasicMaterial({ color: '#fff' })),
      -0.745,
      0.825,
      0.1,
    );
    vaga.castShadow = false;
    put(box(1.5, 0.12, 0.6, C.wood, 0.05), 2.1, -5.02, 1.4);
    balao(0, 1.75, -4.6, 1.4, 0.8);
    balao(4, 2.45, -4.6, 1.4, 0.8);
    hud(`<div class="top"><div class="p i">${ico('Pause')}</div><div class="grow"></div><div class="p"><small>Balões</small><b>21</b></div><div class="p">${ico('Star')}<b>1.260</b></div></div>
      <div class="tip" >Arraste para mirar e solte</div>`);
  },

  corrida() {
    sky('#58aee6', '#f3ead2');
    scene.fog = new THREE.Fog('#e6e9dc', 26, 62);
    light([-8, 16, 9], 20, [0, 0, -9], 2.4, 1.6);
    look([0, 6, 11], [0, 0.9, -3.6], 46);
    put(box(90, 0.2, 140, C.grass), 0, -0.14, -50);
    put(box(5.4, 0.1, 140, C.asphalt, 0.01), 0, -0.03, -50);
    for (const s of [-1, 1]) {
      put(box(1.5, 0.2, 140, C.sidewalk, 0.02), s * 3.45, 0, -50);
      for (let i = 0; i < 32; i++) put(box(0.1, 0.02, 1.1, C.line, 0.005), s * 0.9, 0.03, 5 - i * 2.4);
    }
    const lado = [
      ['casa', 'sobrado'],
      ['loja', 'escritorio'],
      ['residencial', 'casa'],
      ['mercado', 'loja'],
      ['sobrado', 'escola'],
      ['escritorio', 'residencial'],
      ['casa', 'loja'],
      ['residencial', 'sobrado'],
    ];
    lado.forEach((p, i) =>
      p.forEach((k, j) => {
        const s = j ? 1 : -1;
        const big = ['mercado', 'escola'].includes(k) ? 1.8 : 2.6;
        model(k, s * 6.1, -1.5 - i * 5, { s: big, r: (-s * Math.PI) / 2 });
        model(i % 2 ? 'arvore' : 'pinheiro', s * 4.1, -4 - i * 5, { s: 1.35 });
        if (i % 2 === 0) model('poste', s * 3.1, 0.6 - i * 5, { s: 1.7 });
      }),
    );
    // corredor, de costas
    const r = put(
      person({
        skin: '#9c6440',
        hair: '#1d1a1c',
        shirt: '#e0524a',
        pants: '#1f3a68',
        hat: '#f1bf3b',
        arms: [1.0, -1.1],
        legs: [-0.95, 0.85],
        lean: 0.2,
      }),
      0,
      0.2,
      2.1,
    );
    r.rotation.y = Math.PI;
    r.scale.setScalar(1.12);
    const bolsa = put(box(0.5, 0.4, 0.24, '#b98a5e', 0.08), 0.14, 1.12, 2.5);
    bolsa.rotation.set(-0.15, 0, -0.12);
    const alca = put(box(0.08, 0.62, 0.05, '#8f6644', 0.02), -0.08, 1.44, 2.36);
    alca.rotation.z = 0.5;
    const jornal = (x: number, y: number, z: number, a = 0.4) => {
      const g = new THREE.Group();
      put(cyl(0.11, 0.11, 0.62, '#fbfaf6'), 0, 0, 0, g);
      put(cyl(0.117, 0.117, 0.12, C.navy), 0, 0, 0, g);
      put(g, x, y, z).rotation.z = a;
    };
    jornal(0.04, 1.3, 2.5, 0.2);
    jornal(0.26, 1.28, 2.5, -0.15);
    for (let i = 0; i < 5; i++) jornal(-1.8, 0.75, -2.2 - i * 1.7, 0.7);
    // obstáculos
    for (const x of [-0.45, 0, 0.45]) {
      put(mesh(new THREE.ConeGeometry(0.2, 0.62, 20), C.orange), x, 0.36, -5.2);
      put(cyl(0.115, 0.145, 0.11, '#fff'), x, 0.36, -5.2);
      put(box(0.44, 0.06, 0.44, C.orange, 0.02), x, 0.05, -5.2);
    }
    const barr = (x: number, z: number) => {
      for (let i = 0; i < 5; i++)
        put(box(0.31, 0.3, 0.1, i % 2 ? '#fff' : C.red, 0.01), x - 0.62 + i * 0.31, 0.85, z);
      for (const s of [-0.6, 0.6]) put(box(0.1, 1, 0.12, C.metal, 0.02), x + s, 0.5, z);
    };
    barr(1.8, -3);
    barr(0, -13);
    // carrinho de frutas
    put(box(1.3, 0.5, 1.5, C.roofTeal, 0.08), 1.8, 0.65, -12.2);
    for (let i = 0; i < 8; i++)
      put(ball(0.17, i % 2 ? C.red : C.orange), 1.4 + (i % 4) * 0.27, 1, -11.9 - Math.floor(i / 4) * 0.4);
    for (const s of [-1, 1])
      put(cyl(0.3, 0.3, 0.12, C.dark), 1.8 + s * 0.68, 0.32, -12.2).rotation.z = Math.PI / 2;
    // caixa de correio com alvo
    put(box(0.12, 1, 0.12, C.wood), -2.8, 0.55, -5);
    put(box(0.42, 0.42, 0.66, C.roofBlue, 0.12), -2.8, 1.2, -5);
    const alvo = put(
      mesh(new THREE.TorusGeometry(0.62, 0.05, 10, 44), new THREE.MeshBasicMaterial({ color: '#fff' })),
      -2.8,
      1.22,
      -4.6,
    );
    alvo.castShadow = false;
    hud(`<div class="top"><div class="p i">${ico('Pause')}</div><div class="p">${ico('Newspaper')}<b>23</b></div><div class="grow"></div><div class="p"><b>642</b><small>metros</small></div></div>
      <div class="p" style="position:absolute;top:70px;right:14px">${ico('Mailbox')}<b>8</b><small>entregas</small></div>
      <div class="tip">Deslize para trocar de faixa, pular ou abaixar</div>`);
  },

  caminhao() {
    sky('#7fc3ea', '#dff0f2');
    light([-7, 15, 8], 14, [0, 0, -2], 2.4, 1.6);
    look([0.6, 8.2, 7.4], [1.0, 0, -2.0], 42);
    put(box(80, 0.2, 80, C.grass), 0, -0.1, 0);
    const T = 2.3;
    const pista = (x: number, z: number, w: number, d: number) => {
      put(box(w + 0.9, 0.05, d + 0.9, C.sidewalk, 0.01), x, 0.005, z);
    };
    pista(0, 0, T, 60);
    pista(0, -5.4, 60, T);
    put(box(T, 0.07, 60, C.asphalt, 0.01), 0, 0.01, 0);
    put(box(60, 0.071, T, C.asphalt, 0.01), 0, 0.01, -5.4);
    for (let i = 0; i < 26; i++) {
      const z = 12 - i * 1.05;
      if (z > -3.7 || z < -7.2) put(box(0.07, 0.01, 0.55, C.line, 0.003), 0, 0.05, z);
      const x = -14 + i * 1.05;
      if (Math.abs(x) > 1.7) put(box(0.55, 0.01, 0.07, C.line, 0.003), x, 0.05, -5.4);
    }
    for (let i = 0; i < 6; i++) put(box(0.22, 0.012, 0.6, C.line, 0.003), -0.95 + i * 0.38, 0.05, -3.75);
    const cid = [
      ['loja', -3.1, 1.3, 1.7],
      ['sobrado', -3.2, -2.1, 1.7],
      ['arvore', -2.1, 3.1, 1.2],
      ['arvore', -1.95, -0.4, 1.1],
      ['casa', -5.6, -2, 1.8],
      ['pinheiro', -5.6, 0.6, 1.5],
      ['loja', 3.2, -2.2, 1.6],
      ['arvore', 2, -0.5, 1.1],
      ['parque', 3.9, 1.3, 1.5],
      ['casa', 6.4, -2, 1.8],
      ['escola', -6.6, -8.7, 1.4],
      ['mercado', -2.9, -8.6, 1.4],
      ['pinheiro', -7.4, -8, 1.6],
      ['residencial', 8.6, -9, 1.7],
    ] as const;
    for (const [k, x, z, s] of cid) model(k, x, z, { s });
    // entrega
    model('fabrica', 4.6, -8.7, { s: 1.45 });
    const zona = new THREE.MeshBasicMaterial({ color: C.gold, transparent: true, opacity: 0.6 });
    const z0 = put(mesh(new THREE.BoxGeometry(2, 0.02, 1), zona), 4.7, 0.06, -5.95);
    z0.castShadow = false;
    const seta = new THREE.Group();
    put(mesh(new THREE.ConeGeometry(0.34, 0.5, 4), C.gold), 0, 0, 0, seta).rotation.x = Math.PI;
    put(box(0.22, 0.5, 0.22, C.gold, 0.02), 0, 0.45, 0, seta);
    put(seta, 4.7, 1.05, -5.95);
    // rota
    const rota = new THREE.CatmullRomCurve3(
      [
        [0.55, 0],
        [0.55, -1.7],
        [0.55, -4],
        [0.95, -5.4],
        [2.1, -5.92],
        [3.7, -5.95],
      ].map(([x, z]) => new THREE.Vector3(x, 0.07, z)),
    );
    for (let i = 1; i <= 24; i++) {
      const p = rota.getPointAt(i / 24);
      const t = rota.getTangentAt(i / 24);
      const s = new THREE.Shape(
        [
          [-0.13, -0.1],
          [0, 0.1],
          [0.13, -0.1],
          [0.13, 0],
          [0, 0.2],
          [-0.13, 0],
        ].map(([a, b]) => new THREE.Vector2(a, b)),
      );
      const m = put(
        mesh(
          new THREE.ShapeGeometry(s),
          new THREE.MeshBasicMaterial({ color: '#ffe08a', side: THREE.DoubleSide }),
        ),
        p.x,
        0.075,
        p.z,
      );
      m.castShadow = false;
      m.rotation.set(-Math.PI / 2, 0, Math.atan2(-t.x, -t.z));
    }
    // caminhão, olhando para -Z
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
    put(cam3, 0.55, 0.05, 1.45).scale.setScalar(1.08);
    // carro na outra mão
    const carro = new THREE.Group();
    put(box(0.72, 0.28, 1.35, C.roofBlue, 0.1), 0, 0.3, 0, carro);
    put(box(0.6, 0.26, 0.68, C.glass, 0.1), 0, 0.53, -0.05, carro);
    for (const x of [-0.34, 0.34])
      for (const z of [-0.42, 0.42])
        put(cyl(0.15, 0.15, 0.12, '#232935'), x, 0.16, z, carro).rotation.z = Math.PI / 2;
    put(carro, -0.58, 0.05, -1.7);
    hud(`<div class="top"><div class="p i">${ico('Pause')}</div><div class="p">${ico('Timer')}<b>1:24</b></div><div class="p">${ico('Package')}<b>96%</b><small>carga inteira</small></div><div class="grow"></div><div class="p">${ico('MapPin')}<b>180 m</b></div></div>
      <svg class="mapa" viewBox="0 0 118 92"><path d="M40 0V92M0 34H118" stroke="#566174" stroke-width="13"/><path d="M43 78V44Q43 32 56 32H92" stroke="#e5bc4b" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="43" cy="78" r="6" fill="#fff"/><circle cx="94" cy="32" r="6" fill="#e5bc4b"/></svg>
      <div class="round wheel"></div><div class="pedals"><div class="pedal" style="height:74px">Freio</div><div class="pedal" style="height:112px">Acelera</div></div>`);
  },
};

await document.fonts.load(F(20));
await document.fonts.ready;
cenas[jogo]!();
renderer.render(scene, cam);
document.title = 'pronto';
