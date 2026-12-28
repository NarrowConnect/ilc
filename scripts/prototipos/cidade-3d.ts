// Cenas do plano de serviços da cidade (doc 56): aviões por nível, prédios novos e oito jogos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AIR, aeroporto } from '../../apps/web/src/world/city-models';
import { C, Mb, modelGeometry } from '../../apps/web/src/world/models';
import * as T from '../../apps/web/src/world/tech-parts';
import { worldKind } from '../../packages/shared/src/world';
import * as N from './cidade-pecas';
import {
  anel,
  ball,
  box,
  cam,
  cap,
  city,
  cyl,
  F,
  hud,
  ico,
  light,
  look,
  mat,
  mesh,
  person,
  placa,
  put,
  renderer,
  scene,
  sky,
  tex,
} from './kit';

const cena = new URLSearchParams(location.search).get('cena')!;
cam.far = 400;
const bag: THREE.BufferGeometry[] = [];
const g0 = (
  g: THREE.BufferGeometry,
  x: number,
  z: number,
  o: { y?: number; r?: number; s?: number } = {},
) => {
  const c = g.clone();
  if (o.s) c.scale(o.s, o.s, o.s);
  if (o.r) c.rotateY(o.r);
  bag.push(c.translate(x, o.y ?? 0, z));
};
const kind = (k: string, x: number, z: number, mask = 0) => {
  const d = worldKind(k);
  void d;
  bag.push(modelGeometry(k, mask).clone().translate(x, 0, z));
};
const fecha = () => {
  const m = new THREE.Mesh(mergeGeometries(bag, false)!, city);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  bag.length = 0;
};
const dia = () => sky('#8fcff0', '#e4f4f4');
const chao = (cor: string = C.grass) => put(box(300, 0.3, 300, cor, 0.02), 0, -0.155, 0);
/** Ruas em grade; `v` e `h` são as colunas e linhas de rua. */
const ruas = (v: number[], h: number[], x0: number, x1: number, z0: number, z1: number) => {
  const via = new Set<string>();
  for (const x of v) for (let z = z0; z < z1; z++) via.add(`${x},${z}`);
  for (const z of h) for (let x = x0; x < x1; x++) via.add(`${x},${z}`);
  const t = (a: number, b: number) => via.has(`${a},${b}`);
  for (const c of via) {
    const [x, z] = c.split(',').map(Number) as [number, number];
    kind('rua', x, z, +t(x, z - 1) | (+t(x + 1, z) * 2) | (+t(x, z + 1) * 4) | (+t(x - 1, z) * 8));
  }
};
const meio = (g: THREE.BufferGeometry) => {
  g.computeBoundingBox();
  const b = g.boundingBox!;
  return g.translate(-(b.min.x + b.max.x) / 2, 0, -(b.min.z + b.max.z) / 2);
};
const PELE = ['#c98d5f', '#8a5a3c', '#e8b98f', '#6d452f'];
const CAB = ['#33241c', '#1d1a1c', '#b5652f', '#5a3b28'];
const gente = (
  i: number,
  shirt: string,
  x: number,
  y: number,
  z: number,
  s = 1,
  r = 0,
  o: Partial<Parameters<typeof person>[0]> = {},
) => {
  const p = person({
    skin: PELE[i % 4]!,
    hair: CAB[i % 4]!,
    shirt,
    pants: '#3b4a66',
    long: i % 3 === 1,
    ...o,
  });
  p.scale.setScalar(s);
  put(p, x, y, z).rotation.y = r;
  return p;
};
const solo = (g: THREE.BufferGeometry, x: number, y: number, z: number, s = 1, r = 0) => {
  const m = put(new THREE.Mesh(g, city), x, y, z);
  m.scale.setScalar(s);
  m.rotation.y = r;
  return m;
};
/** Faixa atrás do avião. */
function faixa(texto: string, g: THREE.BufferGeometry, atras: number, w: number, cor: string, s = 1) {
  const o = new THREE.Group();
  const a = new THREE.Mesh(g, city);
  a.scale.setScalar(s);
  o.add(a);
  put(box(1.3, 0.02, 0.02, '#fff', 0.005), -atras - 0.65, 0.02, 0, o);
  const t = tex(Math.round(w * 130), 130, (x) => {
    x.fillStyle = '#fffdf4';
    x.fillRect(0, 0, w * 130, 130);
    x.fillStyle = cor;
    x.fillRect(0, 0, w * 130, 10);
    x.fillRect(0, 120, w * 130, 10);
    x.fillStyle = '#1b2230';
    x.font = F(70, 800);
    x.textAlign = 'center';
    x.fillText(texto, w * 65, 70);
  });
  const geo = new THREE.PlaneGeometry(w, 1, 40, 1);
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w) * 9) * 0.07);
  put(mesh(geo, new THREE.MeshBasicMaterial({ map: t })), -atras - 1.3 - w / 2, 0, 0, o);
  return o;
}

const cenas: Record<string, () => void> = {};

// ───────────── Aeroporto ─────────────
const S = 0.72;
/** Avião parado no pátio, com o nariz para o terminal. */
const vaga = (m: Mb, x: number, alt: number, s: number, z = AIR.apronZ + 0.2) =>
  g0(m.build(), x, z, { s, y: alt * s + 0.035, r: Math.PI / 2 });
const NIVEL: Record<number, () => void> = {
  1: () => {
    [C.red, C.roofTeal, C.gold].forEach((c, i) => vaga(N.tecoteco(c), 10.4 + i * 2.8, N.ALTURA.teco, 0.95));
    g0(N.tecoteco(C.orange).build(), 19, 6.1, { s: 0.95, y: 0.46 });
  },
  2: () => {
    vaga(N.bimotor(C.roofTeal), 7.6, N.ALTURA.bi, 0.84);
    vaga(N.jatinho(C.roofBlue), 10.4, N.ALTURA.jato, 0.84);
    vaga(N.bimotor(C.red), 13.2, N.ALTURA.bi, 0.84);
    g0(N.jatinho(C.gold).build(), 19, 6.1, { s: 0.84, y: 0.42 });
  },
  3: () => {
    vaga(N.jatao(C.navy), 8.2, N.ALTURA.grande, S);
    vaga(N.cargueiro(C.orange, false), 12.6, N.ALTURA.grande, S);
    vaga(N.jatao(C.red), 17, N.ALTURA.grande, S);
    g0(N.jatao(C.roofTeal).build(), 15.2, 8, { s: S, y: 0.55 });
  },
};
for (const n of [1, 2, 3])
  cenas[`aeroporto-${n}`] = () => {
    dia();
    light([24, 20, 20], 18, [13, 0, 4]);
    chao();
    g0(aeroporto(n).build(), 0, 0);
    NIVEL[n]!();
    fecha();
    look([20.5, 9.6, 19], [12.6, 0, 4.1], 30);
  };
const retrato = (m: () => Mb, alt: number) => () => {
  dia();
  light([4, 8, 6], 6);
  chao('#6a7587');
  for (let i = -6; i < 7; i++) put(box(1, 0.01, 0.09, C.line, 0.005), i * 1.9, 0, 1.7);
  g0(m().build(), 0, 0, { y: alt, r: -0.5 });
  fecha();
  look([1.2, 3, 8.4], [-0.15, 0.5, 0], 23);
};
cenas['av-teco'] = retrato(() => N.tecoteco(), N.ALTURA.teco);
cenas['av-bimotor'] = retrato(() => N.bimotor(), N.ALTURA.bi);
cenas['av-jato'] = retrato(() => N.jatinho(C.roofBlue), N.ALTURA.jato);
cenas['av-jatao'] = retrato(() => N.jatao(), N.ALTURA.grande);
cenas['av-cargueiro'] = retrato(() => N.cargueiro(C.orange, false), N.ALTURA.grande);
const voo = (a: Mb, atras: number, s: number) => () => {
  sky('#5fb4e6', '#d9effa');
  light([4, 8, 6], 8);
  const v = faixa('VOTE NA PRÓXIMA OBRA', a.build(), atras, 8.6, '#1f3a68', s);
  put(v, 6.6 - atras, 0, 0).rotation.y = -0.12;
  for (const [x, y, z, r] of [
    [-9, -3.4, -12, 1.3],
    [-7.4, -3.6, -12, 1],
    [7, 2.7, -14, 0.9],
    [8.4, 2.6, -14, 1.2],
  ] as const)
    put(ball(r, luz('#ffffff', 0.92)), x, y, z).castShadow = false;
  look([0.2, 1.4, 15.5], [-0.3, 0.15, 0], 18.5);
};
cenas['voo-1'] = voo(N.tecoteco(), 1, 1);
cenas['voo-2'] = voo(N.bimotor(), 1.7, 1);
cenas['voo-3'] = voo(N.jatao(), 2.3, 0.95);

// ───────────── Prédios ─────────────
const predio = (m: () => Mb, v: number) => () => {
  dia();
  light([v * 0.9, v * 2, v * 1.4], v * 2);
  chao();
  g0(meio(m().build()), 0, 0);
  fecha();
  look([v * 1.3, v * 1.6 + v * 0.17, v * 2.4], [0, v * 0.17, 0], 18.5);
};
cenas['p-reciclagem'] = predio(N.reciclagem, 2.5);
cenas['p-socorro'] = predio(N.prontoSocorro, 2.5);
cenas['p-terminal'] = predio(N.terminalOnibus, 3.3);
cenas['p-taxi'] = predio(N.pontoTaxi, 1.95);
cenas['p-irrigacao'] = () => {
  dia();
  light([3, 7, 5], 7);
  chao();
  g0(meio(T.campo(3.4)), 0, 0);
  g0(meio(T.campo(3.4)), 0, -2);
  g0(meio(T.trator()), 0.5, 0.95, { s: 1.6 });
  for (const x of [-1.2, 0, 1.2])
    g0(
      new Mb()
        .cyl(0.03, 0.03, 0.75, C.metal, 0, 0, 0, 6)
        .box(1.25, 0.05, 0.05, C.metal, 0, 0.72, 0)
        .add(new THREE.ConeGeometry(0.28, 0.6, 10, 1, true), '#9fe0f2', 0.3, 0.42, 0)
        .add(new THREE.ConeGeometry(0.28, 0.6, 10, 1, true), '#9fe0f2', -0.3, 0.42, 0)
        .build(),
      x,
      -0.6,
    );
  kind('moinho', 2.3, -1.6);
  fecha();
  look([4.2, 5.2, 7.6], [0.3, 0.2, -0.4], 25);
};
cenas['p-hospital'] = () => {
  dia();
  light([4, 8, 6], 8);
  chao();
  ruas([], [2], -8, 9, 0, 0);
  g0(modelGeometry('hospital'), -1.5, 0);
  kind('casa', -3.4, 0.6);
  kind('sobrado', 2.4, 0.6);
  g0(T.ambulancia(), 0.9, 2.62, { s: 1.4 });
  kind('arvore', -4.5, 0.4);
  kind('arvore', 3.7, 0.3);
  fecha();
  look([4, 5, 9.4], [0, 0.55, 0.8], 26);
};
/** Capa: os quatro prédios em volta de um cruzamento. */
cenas.capa = () => {
  dia();
  light([16, 18, 16], 16, [2, 0, 2]);
  chao();
  ruas([-7, 3, 13], [-5, 3, 11], -30, 34, -30, 24);
  g0(N.terminalOnibus().build(), -4.6, -0.4, { s: 1.08 });
  g0(N.reciclagem().build(), 5.2, 0.3, { s: 1.08 });
  g0(N.prontoSocorro().build(), 5.4, -3.6, { s: 1.08 });
  g0(N.pontoTaxi().build(), 0.4, 0.5, { s: 1.1 });
  for (const [k, x, z] of [
    ['casa', -5.6, -3.6],
    ['sobrado', -4.1, -3.6],
    ['casa_grande', -2.6, -3.6],
    ['loja', -0.9, -3.6],
    ['sobrado', 0.8, -3.6],
    ['casa', 9.3, -3.6],
    ['sobrado', 11, -3.6],
    ['residencial', 9.6, 0.4],
    ['casa', -5.6, 5],
    ['sobrado', -3.6, 5],
    ['casa', -1.6, 5],
    ['loja', 0.4, 5],
    ['casa', 5.2, 5],
    ['sobrado', 7.2, 5],
    ['casa_grande', 9.2, 5],
    ['residencial', -11, -3],
    ['casa', -9.6, 1],
    ['sobrado', -11.6, 1],
    ['residencial', 15, -3],
    ['casa', 15, 1.4],
    ['escritorio', -4, -8.6],
    ['escritorio', 0, -8.6],
    ['residencial', 5.4, -8.6],
    ['escritorio', 9.4, -8.6],
    ['residencial', -10, -9],
    ['escritorio', 15.4, -9],
  ] as const)
    kind(k, x, z);
  for (let i = 0; i < 46; i++) {
    const [x, z] = [((i * 7.3) % 40) - 18, [2.2, 4.4, -1.6, -5.9, 7.6][i % 5]!];
    if (Math.abs(((x + 7) % 10) - 0.5) < 1.1 || (z === 2.2 && x > -5.5 && x < 9)) continue;
    g0(new Mb().tree(0, 0, 1.1).build(), x, z);
  }
  g0(N.coletor().build(), 7.2, 3.7, { s: 1.15 });
  g0(N.onibusNovo().build(), -1.4, 3.72, { s: 1.15 });
  g0(N.taxi().build(), 1.4, 3.3, { s: 1.35, r: Math.PI });
  g0(N.taxi().build(), 3.3, 6.4, { s: 1.35, r: -Math.PI / 2 });
  g0(T.ambulancia(), 3.72, -1.4, { s: 1.3, r: Math.PI / 2 });
  g0(N.onibusNovo(C.red).build(), 10.6, -4.3, { s: 1.1 });
  fecha();
  const v = faixa('CIDADE NOVA, SERVIÇOS NOVOS', N.jatao(C.navy).build(), 2.3, 9.6, '#1f3a68', 0.9);
  put(v, 7.4, 4.7, -5.2).rotation.y = 0.1;
  look([4.4, 11.4, 19.5], [1.9, 1.75, 0], 27);
};

// ───────────── Jogos ─────────────
const pausa = `<div class="p i">${ico('Pause')}</div>`;
const pil = (i: string, b: string, s = '') =>
  `<div class="p">${ico(i)}<b>${b}</b>${s ? `<small>${s}</small>` : ''}</div>`;
const topo = (a: string, b: string) => `<div class="top">${pausa}${a}<div class="grow"></div>${b}</div>`;
const luz = (c: string, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o });

/** Mapa de ruas visto de cima, para os jogos de caminho: 5 × 8 cruzamentos com quarteirões de 2. */
function malha() {
  dia();
  light([5, 14, 7], 18, [0, 0, 0]);
  chao();
  const v = [-6, -3, 0, 3];
  const h = [-15, -12, -9, -6, -3, 0, 3, 6, 9];
  ruas(v, h, -9, 7, -15, 10);
  const ks = ['casa', 'sobrado', 'casa', 'loja', 'casa_grande', 'casa', 'sobrado'];
  let i = 0;
  for (const x of [-8, -5, -2, 1, 4])
    for (const z of [-14, -11, -8, -5, -2, 1, 4, 7])
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const) {
        i++;
        if (i % 4 === 0) g0(new Mb().tree(0.5, 0.5, 1.3).build(), x + a, z + b);
        else kind(ks[(i * 5) % 7]!, x + a, z + b);
      }
  const c = (x: number, z: number) => [x + 0.5, z + 0.5] as const;
  return {
    c,
    /** Risco luminoso pelos pontos, no meio da rua. */
    risco(pts: [number, number][], cor: string, w = 0.24, y = 0.12) {
      pts.slice(1).forEach((q, k) => {
        const [a, b] = [c(...pts[k]!), c(...q)];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const m = put(
          box(b[0] === a[0] ? w : l + w, 0.03, b[0] === a[0] ? l + w : w, luz(cor), 0.015),
          (a[0] + b[0]) / 2,
          y,
          (a[1] + b[1]) / 2,
        );
        m.castShadow = false;
      });
    },
  };
}
const olhaMapa = () => look([-1.5, 25, 9.2], [-1.5, 0, -1.5], 50);
const saco = (x: number, z: number, s = 1) => {
  const g = new THREE.Group();
  put(ball(0.3, '#2b3242'), 0, 0.25, 0, g).scale.y = 0.9;
  put(cyl(0.05, 0.13, 0.16, '#2b3242'), 0, 0.56, 0, g);
  put(cyl(0.085, 0.085, 0.05, C.gold), 0, 0.53, 0, g);
  put(g, x, 0.05, z).scale.setScalar(s);
};
cenas['j-coleta'] = () => {
  const m = malha();
  m.risco(
    [
      [-6, 6],
      [-6, 3],
      [-3, 3],
      [-3, 0],
      [0, 0],
    ],
    '#f1bf3b',
  );
  fecha();
  const [x, z] = m.c(0, 0);
  solo(N.coletor().build(), x, 0.1, z, 1.75, Math.PI / 2);
  for (const [a, b] of [
    [0, -6],
    [3, -3],
    [3, 3],
    [-3, -6],
    [-6, -3],
    [-3, -9],
    [3, -9],
  ] as const) {
    const [q, w] = m.c(a, b);
    saco(q, w, 1.05);
  }
  const [cx, cz] = m.c(0, -3);
  for (const s of [-0.3, 0.3]) put(box(0.12, 0.3, 0.12, C.dark), cx + s, 0.2, cz);
  put(box(0.95, 0.24, 0.1, C.orange), cx, 0.45, cz);
  for (const s of [-0.3, 0, 0.3]) put(box(0.12, 0.25, 0.11, '#fff'), cx + s, 0.45, cz);
  olhaMapa();
  hud(`${topo(pil('Timer', '0:48'), pil('Fuel', '11', 'quadras'))}
  <div class="band"><small>Rua em obra: procure outro caminho</small>Recolha os 12 sacos antes que o combustível acabe</div>
  <div class="tip">Deslize para virar o caminhão · 5 de 12</div>`);
};
cenas['j-separacao'] = () => {
  sky('#b9d6cf', '#e8efe0');
  light([-3, 10, 7], 8, [0, 1, 0]);
  put(box(30, 0.3, 30, '#9aa79c'), 0, -0.2, 0);
  put(box(30, 12, 0.3, '#dce7da'), 0, 4, -6);
  put(box(30, 1.2, 0.34, '#2f8a5a'), 0, 0.4, -5.95);
  for (const x of [-2.6, 0, 2.6]) put(box(1.7, 1.5, 0.3, C.glass), x, 5.4, -5.9);
  // Esteira que vem do fundo.
  put(box(2.5, 0.5, 12, '#5d6878', 0.1), 0, 1.0, -1.2);
  put(box(2.1, 0.06, 12, '#2c3442', 0.02), 0, 1.27, -1.2);
  for (let i = 0; i < 12; i++) put(box(2.1, 0.02, 0.06, '#4a5466', 0.005), 0, 1.31, -6.6 + i);
  for (const x of [-1.18, 1.18]) put(box(0.16, 0.34, 12, C.gold, 0.05), x, 1.28, -1.2);
  for (const z of [-4, 0, 4]) for (const x of [-1, 1]) put(box(0.18, 1, 0.18, '#3b4657'), x, 0.4, z);
  // Garrafa de vidro em destaque e os próximos da fila.
  const garrafa = new THREE.Group();
  const vidro = mat('#4fae62', { roughness: 0.15, transparent: true, opacity: 0.88 });
  put(cyl(0.3, 0.3, 0.85, vidro), 0, 0.43, 0, garrafa);
  put(cyl(0.11, 0.3, 0.3, vidro), 0, 1, 0, garrafa);
  put(cyl(0.11, 0.11, 0.36, vidro), 0, 1.3, 0, garrafa);
  put(cyl(0.315, 0.315, 0.36, '#fbf3da'), 0, 0.42, 0, garrafa);
  put(garrafa, 0, 1.32, 2.6).rotation.z = 0.12;
  anel(0.72, 0, 1.36, 2.6, true);
  const lata = new THREE.Group();
  put(cyl(0.25, 0.25, 0.62, '#d9443c'), 0, 0.31, 0, lata);
  put(cyl(0.22, 0.25, 0.06, '#c9d1dc'), 0, 0.65, 0, lata);
  put(cyl(0.255, 0.255, 0.12, '#fff'), 0, 0.31, 0, lata);
  put(lata, -0.35, 1.32, 0.7);
  put(box(0.75, 0.5, 0.6, '#c08850', 0.03), 0.3, 1.58, -1.1).rotation.y = 0.4;
  put(box(0.1, 0.51, 0.61, '#e8d3a4', 0.01), 0.3, 1.58, -1.1).rotation.y = 0.4;
  put(ball(0.27, '#d9443c'), -0.35, 1.55, -2.7).scale.y = 0.9;
  put(cyl(0.02, 0.02, 0.2, C.wood), -0.35, 1.85, -2.7);
  const pet = new THREE.Group();
  const agua = mat('#8fd0ee', { roughness: 0.15, transparent: true, opacity: 0.75 });
  put(cyl(0.22, 0.22, 0.7, agua), 0, 0.35, 0, pet);
  put(cyl(0.08, 0.22, 0.2, agua), 0, 0.8, 0, pet);
  put(cyl(0.09, 0.09, 0.1, '#3f74c9'), 0, 0.95, 0, pet);
  put(pet, 0.4, 1.32, -4.1);
  // Lixeiras com nome e cor.
  N.LIXEIRAS.forEach(([n, c], i) => {
    const x = -1.92 + i * 0.96;
    put(cyl(0.42, 0.36, 1.25, c), x, 0.62, 5.35);
    put(cyl(0.46, 0.46, 0.12, c), x, 1.24, 5.35);
    put(cyl(0.37, 0.37, 0.13, '#20242e'), x, 1.245, 5.35);
    put(
      placa(n, 0.8, 0.25, { cor: i === 3 ? '#1b2230' : '#fff', s: n.length > 7 ? 150 : 180 }),
      x,
      0.68,
      5.78,
    ).castShadow = false;
  });
  look([0, 9.2, 14.6], [0, 0.95, 1.6], 45);
  hud(`${topo(pil('Timer', '0:37'), pil('Recycle', '14', 'certos'))}
  <div class="tip">Toque na lixeira certa. A esteira acelera</div>`);
};
/** Quarto de hospital simples. */
function hospital() {
  sky('#cfe9ea', '#eef7f4');
  light([-4, 10, 8], 9, [0, 1, 0]);
  put(box(30, 0.3, 30, '#dfe9e6'), 0, -0.15, 0);
  put(box(30, 14, 0.3, '#d3ebe4'), 0, 6, -4);
  put(box(30, 0.9, 0.36, '#3aa39a'), 0, 0.45, -3.95);
}
cenas['j-plantao'] = () => {
  hospital();
  put(box(2.6, 1.5, 0.12, C.white), 0, 4.3, -3.8);
  put(placa('PRONTO-SOCORRO', 2.4, 0.42, { cor: '#1f7a48', s: 120 }), 0, 4.6, -3.7).castShadow = false;
  put(box(0.55, 0.17, 0.05, '#2f9e5b', 0.01), 0, 4.0, -3.7);
  put(box(0.17, 0.55, 0.05, '#2f9e5b', 0.01), 0, 4.0, -3.69);
  // Três cadeiras com pacientes.
  [-1.75, 0, 1.75].forEach((x, i) => {
    put(box(1.15, 0.14, 0.9, '#4f7fc4', 0.05), x, 0.72, -0.6);
    put(box(1.15, 1.1, 0.13, '#4f7fc4', 0.05), x, 1.3, -1.05);
    for (const a of [-0.45, 0.45]) put(box(0.08, 0.7, 0.7, C.metal), x + a, 0.36, -0.6);
    const p = gente(i, ['#f08a3c', '#9a7ad6', '#e0524a'][i]!, x, 0.42, -0.35, 1.32, 0, {
      legs: [-1.45, -1.45],
      arms: i === 1 ? [-2.35, 0] : i === 2 ? [-1.1, -1.1] : [-0.6, -0.6],
      bravo: i === 1,
    });
    if (i === 0) {
      put(cyl(0.035, 0.035, 0.34, '#fff'), 0.13, 1.5, 0.34, p).rotation.set(1.3, 0, -0.3);
      put(ball(0.05, '#e0524a'), 0.17, 1.5, 0.49, p);
    }
    if (i === 2) put(cyl(0.115, 0.115, 0.24, '#fff'), 0.13, 0.36, 0.5, p).rotation.x = 1.45;
  });
  anel(0.95, 0, 0.03, 0.15, true);
  look([0, 5.2, 13.4], [0, 0.55, 0], 45);
  const f = (n: string, a: string, b: string, sel = '') =>
    `<div class="card ${sel}"><b>${n}</b><small>${a}<br>${b}</small></div>`;
  hud(`${topo(pil('Timer', '0:52'), pil('HeartPulse', '5', 'de 8'))}
  <div class="base"><div class="card">Quem precisa ser atendido primeiro?</div>
  <div class="tres">${f('Caio', 'Febre leve', 'Espera há 20 min')}${f('Lia', 'Falta de ar', 'Chegou agora', 'sel')}${f('Beto', 'Joelho ralado', 'Espera há 35 min')}</div>
  <div class="acao">Chamar Lia</div></div>`);
};
cenas['j-raiox'] = () => {
  sky('#122036', '#20344f');
  light([-3, 6, 9], 8, [0, 2, 0], 1.2, 1.1);
  put(box(30, 30, 0.3, '#1d2f49'), 0, 0, -1);
  put(box(5.1, 7.2, 0.3, '#c9d1dc', 0.12), 0, 0.75, -0.4);
  put(box(4.7, 6.8, 0.1, luz('#0d1a2b'), 0.05), 0, 0.75, -0.22);
  const osso = (x: number, y: number, l: number, r: number, a: number, q = false) => {
    const g = new THREE.Group();
    const c = luz('#cfe9f7');
    if (q) {
      put(cyl(r, r, l * 0.42, c), 0.05, l * 0.27, 0, g).rotation.z = 0.09;
      put(cyl(r, r, l * 0.42, c), 0, -l * 0.24, 0, g);
    } else put(cyl(r, r, l, c), 0, 0, 0, g);
    for (const s of [-1, 1]) for (const k of [-1, 1]) put(ball(r * 1.25, c), k * r * 0.75, (s * l) / 2, 0, g);
    put(g, x, y, 0).rotation.z = a;
  };
  // Mão e antebraço: um osso quebrado no antebraço.
  const carne = (o: THREE.Object3D) => void o;
  const pele = luz('#3f5f80');
  carne(put(box(1.75, 3.4, 0.05, pele, 0.02), 0, -1.05, -0.12));
  put(box(2.25, 1.7, 0.05, pele, 0.02), 0, 1.45, -0.12);
  [-0.86, -0.43, 0, 0.43].forEach((x, i) =>
    put(cap(0.21, [1, 1.35, 1.5, 1.3][i]!, pele), x + 0.12, 2.7 + [0, 0.12, 0.18, 0.1][i]!, -0.12).scale.set(
      1,
      1,
      0.1,
    ),
  );
  put(cap(0.23, 0.9, pele), 1.3, 1.75, -0.12).scale.set(1, 1, 0.1);
  osso(-0.36, -1.05, 2.9, 0.19, 0.02);
  osso(0.42, -1.05, 2.9, 0.15, -0.03, true);
  [-0.74, -0.31, 0.12, 0.55].forEach((x, i) => {
    osso(x, 1.55, 0.72, 0.085, 0.08 - i * 0.05);
    osso(x, 2.4, 0.5, 0.075, 0.05 - i * 0.03);
    osso(x, 3.05, 0.34, 0.065, 0.04 - i * 0.03);
  });
  osso(1.02, 1.35, 0.55, 0.085, -0.6);
  osso(1.32, 1.95, 0.42, 0.075, -0.25);
  for (const [x, y] of [
    [-0.5, 0.82],
    [-0.15, 0.78],
    [0.22, 0.8],
    [0.55, 0.88],
    [-0.3, 1.02],
    [0.1, 1.0],
  ] as const)
    put(ball(0.15, luz('#b9d9ea')), x, y, 0);
  anel(0.62, 0.45, -1.02, 0.4);
  look([0, 0.35, 12], [0, 0.35, 0], 40);
  hud(`${topo(pil('Timer', '0:29'), pil('Bone', '2', 'de 5'))}
  <div class="base"><div class="card"><b>Onde está a fratura?</b><small>Toque no osso quebrado. O paciente sai com o gesso certo.</small></div></div>`);
};
cenas['j-linha'] = () => {
  const m = malha();
  m.risco(
    [
      [-6, 6],
      [-6, 0],
      [-3, 0],
      [-3, -3],
      [0, -3],
    ],
    '#3f7fe0',
    0.32,
  );
  fecha();
  const ponto = (a: number, b: number, n: number, ok: boolean) => {
    const [x, z] = m.c(a, b);
    put(cyl(0.42, 0.42, 0.1, ok ? '#3f7fe0' : '#fff'), x, 0.17, z);
    put(cyl(0.33, 0.33, 0.12, ok ? '#fff' : '#3a465a'), x, 0.18, z);
    if (ok) return;
    for (let i = 0; i < n; i++)
      gente(
        i + a,
        ['#f08a3c', '#e0524a', '#9a7ad6', '#f1bf3b'][(i + b + 9) % 4]!,
        x - 0.42 + i * 0.42,
        0.15,
        z + 0.1,
        0.5,
      );
  };
  ponto(-6, 3, 0, true);
  ponto(-3, 0, 0, true);
  ponto(-3, -6, 3, false);
  ponto(3, -6, 2, false);
  ponto(3, 0, 3, false);
  ponto(0, 3, 2, false);
  const [tx, tz] = m.c(-6, 6);
  put(cyl(0.6, 0.6, 0.14, C.gold), tx, 0.19, tz);
  const [bx, bz] = m.c(0, -3);
  solo(N.onibusNovo().build(), bx - 0.3, 0.2, bz, 1.35, 0);
  olhaMapa();
  hud(`${topo(pil('Timer', '1:10'), pil('Route', '9', 'quadras'))}
  <div class="band"><small>Linha 3 · 2 de 6 pontos</small>Ligue todos os pontos e volte ao terminal</div>
  <div class="tip">Arraste o dedo pelas ruas</div>`);
};
cenas['j-ponto'] = () => {
  dia();
  light([-6, 12, 8], 10, [0, 0, 0]);
  chao();
  put(box(60, 0.06, 3.4, C.asphalt), 0, 0, 1);
  for (let i = -8; i < 9; i++) put(box(1, 0.01, 0.1, C.line, 0.004), i * 2.1, 0.04, 1);
  put(box(60, 0.16, 1.7, C.sidewalk), 0, 0.02, -1.55);
  ['casa', 'loja', 'sobrado', 'casa', 'casa_grande', 'loja', 'casa', 'sobrado'].forEach((k, i) =>
    g0(modelGeometry(k), -9.6 + i * 2.45, -5.1, { s: 2.05 }),
  );
  for (let i = 0; i < 9; i++) g0(new Mb().tree(0, 0, 2).build(), -8 + i * 2.2, -5.8 - (i % 2));
  fecha();
  // Vaga do ponto, abrigo e fila.
  put(box(2.9, 0.012, 1.3, luz('#f1bf3b', 0.9), 0.005), 1.05, 0.045, 0).castShadow = false;
  put(box(2.65, 0.014, 1.1, luz('#5d6878'), 0.005), 1.05, 0.047, 0).castShadow = false;
  put(box(2.3, 0.1, 1, C.roofBlue), 1.1, 2.1, -1.9);
  put(box(2.1, 1.5, 0.07, mat(C.glass, { transparent: true, opacity: 0.5 })), 1.1, 1.1, -2.3);
  for (const x of [0.1, 2.1]) put(box(0.08, 2, 0.08, C.dark), x, 1.1, -1.5);
  put(box(1.2, 0.1, 0.36, C.wood), 1.1, 0.5, -2.1);
  [0, 1, 2, 3].forEach((i) =>
    gente(i, ['#f08a3c', '#3aa39a', '#f1bf3b', '#e0524a'][i]!, 0.3 + i * 0.52, 0.1, -1.2, 0.85, 0.1, {
      arms: i === 1 ? [0, -2.7] : [0, 0],
    }),
  );
  solo(N.onibusNovo().build(), -1.75, 0.03, 0.05, 2.5);
  for (const [y, l] of [
    [0.7, 0.8],
    [1.0, 1.1],
    [1.3, 0.6],
  ] as const)
    put(box(l, 0.04, 0.03, luz('#ffffff', 0.85), 0.01), -4 - l / 2, y, 0.5).castShadow = false;
  look([0.2, 5.8, 13], [0, 0.7, 0], 49);
  hud(`${topo(pil('Timer', '0:41'), pil('Users', '18', 'levados'))}
  <div class="band"><small>Ponto 4 de 6</small>Pare com a porta dentro da faixa amarela</div>
  <div class="pop" style="top:575px">Quase lá</div>
  <div class="two"><div class="big" style="background:#0b1018dd">${ico('ChevronsRight')} Acelerar</div><div class="big no">${ico('OctagonMinus')} Segure o freio</div></div>`);
};
cenas['j-taxi'] = () => {
  dia();
  light([-8, 16, 4], 18, [0, 0, -6]);
  chao();
  // Cruzamento com a padaria na esquina.
  put(box(4, 0.06, 70, C.asphalt), 0, 0, -14);
  put(box(60, 0.062, 4, C.asphalt), 0, 0, -9);
  for (let i = 0; i < 6; i++) put(box(0.12, 0.012, 1, C.line, 0.004), 0, 0.04, 4.6 - i * 2);
  for (let i = 0; i < 6; i++) put(box(0.12, 0.012, 1, C.line, 0.004), 0, 0.04, -13 - i * 2);
  for (let i = 0; i < 7; i++) put(box(0.32, 0.012, 1, '#fff', 0.004), -1.65 + i * 0.55, 0.045, -6.1);
  const lado = (k: string, x: number, z: number, s = 2.2, r = 0) => {
    const g = meio(modelGeometry(k).clone());
    g0(g, x, z, { s, r });
  };
  lado('padaria', 4, -4.2, 2.5, -Math.PI / 2);
  lado('loja', -3.9, -4.2, 2.3, Math.PI / 2);
  lado('casa', 4, -0.6, 2.2, -Math.PI / 2);
  lado('sobrado', -3.9, -0.8, 2.2, Math.PI / 2);
  lado('casa', -3.9, 2.4, 2.2, Math.PI / 2);
  lado('sobrado', 4, 2.4, 2.2, -Math.PI / 2);
  for (const [k, x, z] of [
    ['escritorio', -5, -15],
    ['residencial', 5.4, -14.6],
    ['casa', -9, -13],
    ['loja', 9.4, -13],
    ['escritorio', -4.6, -21],
    ['residencial', 5, -21],
    ['escola', -10.5, -5],
  ] as const)
    lado(k, x, z);
  for (const [x, z] of [
    [2.7, -6.2],
    [-2.7, -6.2],
    [2.7, 0.9],
    [-2.7, 0.9],
    [2.8, -12],
    [-2.8, -12],
    [7, -12],
    [-7, -12],
  ] as const)
    g0(new Mb().tree(0, 0, 1.7).build(), x, z);
  fecha();
  put(box(1.9, 0.5, 0.1, '#7a2d3b', 0.05), 2.62, 2.75, -3.3).rotation.y = -0.6;
  put(placa('PADARIA', 1.7, 0.42, { cor: '#fff', s: 170 }), 2.59, 2.75, -3.23).rotation.y = -0.6;
  solo(N.taxi().build(), 0.95, 0.04, 1.6, 2.9, Math.PI / 2);
  // Setas de escolha no cruzamento.
  const seta = (x: number, z: number, r: number, cor: string) => {
    const s = new THREE.Shape();
    [
      [-0.28, -0.8],
      [0.28, -0.8],
      [0.28, 0.1],
      [0.65, 0.1],
      [0, 0.85],
      [-0.65, 0.1],
      [-0.28, 0.1],
    ].forEach(([a, b], i) => (i ? s.lineTo(a!, b!) : s.moveTo(a!, b!)));
    const m = put(mesh(new THREE.ShapeGeometry(s), luz(cor, 0.95)), x, 0.09, z);
    m.rotation.set(-Math.PI / 2, 0, r);
    m.castShadow = false;
  };
  seta(0, -11.4, 0, '#ffffff');
  seta(-2.7, -9, Math.PI / 2, '#ffffff');
  seta(2.7, -9, -Math.PI / 2, '#f1bf3b');
  look([0, 8.2, 11.5], [0, 0.2, -3.4], 52);
  const b = (i: string, t: string, o = false) =>
    `<div class="card ${o ? 'sel' : ''}" style="display:grid;place-items:center;gap:4px">${ico(i, 30)}${t}</div>`;
  hud(`${topo(pil('Timer', '0:46'), pil('Star', '4,8'))}
  <div class="band"><small>Dona Rita, passageira</small>“Vire à direita logo depois da padaria, por favor.”</div>
  <div class="base"><div class="tres">${b('CornerUpLeft', 'Esquerda')}${b('ArrowUp', 'Em frente')}${b('CornerUpRight', 'Direita', true)}</div></div>`);
};
cenas['j-troco'] = () => {
  sky('#f1d58a', '#f7ecd0');
  light([-3, 9, 7], 8, [0, 0, 0]);
  put(box(30, 14, 0.3, '#3a4356'), 0, 3, -5);
  // Para-brisa com a cidade, painel e taxímetro.
  put(box(6.8, 3.4, 0.1, luz('#9fd8f3')), 0, 4.75, -4.7);
  for (const [k, x, s] of [
    ['casa', -2.2, 1.15],
    ['residencial', -0.8, 0.8],
    ['sobrado', 0.9, 1.15],
    ['loja', 2.2, 1.15],
  ] as const) {
    const g = meio(modelGeometry(k).clone());
    solo(g, x, 3.15, -4.1, s);
  }
  put(box(9, 1.5, 1.6, '#232b3a', 0.2), 0, 2.3, -3.6);
  put(box(2.9, 1.25, 0.4, '#11161f', 0.12), 0, 3.0, -2.7);
  put(placa('Đ 14,50', 2.6, 0.82, { cor: '#ffcf4a', s: 165 }), 0, 3.0, -2.48).castShadow = false;
  // Bandeja com notas e moedas.
  put(box(7.4, 0.3, 6, '#8a5f3d', 0.1), 0, 0, 1.2);
  const nota = (v: string, c: string, x: number, z: number, r: number) => {
    const t = tex(560, 270, (q) => {
      q.fillStyle = c;
      q.fillRect(0, 0, 560, 270);
      q.strokeStyle = 'rgba(255,255,255,.75)';
      q.lineWidth = 8;
      q.strokeRect(18, 18, 524, 234);
      q.fillStyle = '#fff';
      q.font = F(130, 850);
      q.textAlign = 'center';
      q.fillText(`Đ ${v}`, 280, 145);
    });
    const p = put(
      mesh(new THREE.PlaneGeometry(1.75, 0.84), new THREE.MeshBasicMaterial({ map: t })),
      x,
      0.19,
      z,
    );
    p.rotation.set(-Math.PI / 2, 0, r);
  };
  nota('20', '#5b5fc0', -1.6, -0.75, 0.08);
  nota('5', '#7a5fb0', -0.35, 1.05, -0.05);
  const moeda = (v: string, c: string, r: number, x: number, z: number) => {
    put(cyl(r, r, 0.12, c), x, 0.21, z);
    const t = tex(200, 200, (q) => {
      q.fillStyle = '#3a2c0d';
      q.font = F(v.length > 1 ? 78 : 120, 850);
      q.textAlign = 'center';
      q.fillText(v, 100, 108);
    });
    const p = put(
      mesh(
        new THREE.PlaneGeometry(r * 1.7, r * 1.7),
        new THREE.MeshBasicMaterial({ map: t, transparent: true }),
      ),
      x,
      0.28,
      z,
    );
    p.rotation.x = -Math.PI / 2;
    p.castShadow = false;
  };
  moeda('0,50', '#d8dde6', 0.42, 1.2, 1.05);
  anel(0.56, 1.2, 0.2, 1.05, true);
  nota('10', '#c0553f', -1.5, 3.1, 0);
  nota('5', '#7a5fb0', 0.33, 3.1, 0);
  moeda('1', '#edbb35', 0.34, 1.62, 3.1);
  look([0, 9.6, 10], [0, 0.75, 0.6], 50);
  hud(`${topo(pil('Timer', '0:33'), pil('Check', '3', 'de 6'))}
  <div class="band"><small>Corrida de Đ 14,50 · o passageiro deu Đ 20,00</small>Quanto você devolve?</div>
  <div class="base"><div class="card" style="display:flex;justify-content:space-between"><span>Troco na bandeja</span><b>Đ 5,50</b></div><div class="acao">Entregar o troco</div></div>`);
};

await document.fonts.load(F(20, 800), 'aĐ');
await document.fonts.ready;
cenas[cena]!();
renderer.render(scene, cam);
document.title = 'pronto';
