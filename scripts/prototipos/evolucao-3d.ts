// Cenas do bairro que evolui (doc 52). `cena` escolhe o desenho; `desenha(u)` anda o tempo de 0 a 1.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { C, Mb, modelGeometry } from '../../apps/web/src/world/models';
import { starterWorld } from '../../packages/shared/src/world-template';
import { worldKind } from '../../packages/shared/src/world';
import * as E from './evolucao-pecas';
import {
  ball,
  box,
  cam,
  cap,
  city,
  F,
  light,
  look,
  mesh,
  person,
  put,
  renderer,
  scene,
  sky,
  tex,
} from './kit';

const q = new URLSearchParams(location.search);
const cena = q.get('cena') ?? 'nivel-4';
renderer.domElement.style.display = 'block';
cam.far = 400;

const bag: THREE.BufferGeometry[] = [];
const g0 = (
  geo: THREE.BufferGeometry,
  x: number,
  z: number,
  o: { y?: number; r?: number; s?: number } = {},
) => {
  const g = geo.clone();
  if (o.s) g.scale(o.s, o.s, o.s);
  if (o.r) g.rotateY(o.r);
  bag.push(g.translate(x, o.y ?? 0, z));
};
const kind = (k: string, x: number, z: number, rot = 0, mask = 0) => {
  const d = worldKind(k);
  const [w, h] = d ? [d.w, d.h] : [1, 1];
  const [rw, rh] = rot % 2 ? [h, w] : [w, h];
  bag.push(
    modelGeometry(k, mask)
      .clone()
      .translate(-w / 2, 0, -h / 2)
      .rotateY((-rot * Math.PI) / 2)
      .translate(x + rw / 2, 0, z + rh / 2),
  );
};
const fecha = () => {
  const m = new THREE.Mesh(mergeGeometries(bag, false)!, city);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  bag.length = 0;
};
const solo = (geo: THREE.BufferGeometry, x = 0, y = 0, z = 0) => put(new THREE.Mesh(geo, city), x, y, z);
const chao = (x0: number, z0: number, x1: number, z1: number, cor: string = C.grass) => {
  const [w, d] = [x1 - x0, z1 - z0];
  put(box(w, 0.3, d, cor, 0.02), x0 + w / 2, -0.15, z0 + d / 2);
  put(box(w + 0.5, 0.5, d + 0.5, C.sand, 0.05), x0 + w / 2, -0.5, z0 + d / 2);
};
const mar = () => {
  put(box(400, 0.2, 400, '#4db9e0', 0.01), 20, -0.75, 20).castShadow = false;
  for (let i = 0; i < 260; i++) {
    const [x, z] = [((i * 37.7) % 170) - 60, ((i * 61.3) % 170) - 60];
    put(box(0.9 + (i % 3) * 0.5, 0.02, 0.08, '#9fe0f2', 0.01), x, -0.64, z).castShadow = false;
  }
};
const gente = (x: number, z: number, shirt: string, r = 0, s = 0.17, y = 0.04) => {
  const p = person({
    skin: ['#c98d5f', '#8a5a3c', '#e8b98f'][Math.abs(Math.round(x * 7 + z)) % 3]!,
    hair: '#33241c',
    shirt,
    pants: '#33415c',
  });
  p.scale.setScalar(s);
  put(p, x, y, z).rotation.y = r;
  return p;
};
/** Avião com faixa de aviso atrás. */
function faixa(texto: string, cor: string, w = 6.4) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(E.aviao(cor), city));
  put(box(1.1, 0.015, 0.015, '#fff', 0.005), -2.2, 0.02, 0, g);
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
  geo.computeVertexNormals();
  for (const r of [0, Math.PI]) {
    const m = put(
      mesh(
        r ? geo.clone().rotateY(0) : geo,
        new THREE.MeshBasicMaterial({ map: t, side: r ? THREE.BackSide : THREE.FrontSide }),
      ),
      -2.75 - w / 2,
      0,
      0,
      g,
    );
    if (r) m.visible = false;
  }
  return g;
}

/** Terrenos com dono no exemplo da troca: [x, z, prédio, novo x, novo z]. Sem novo lugar, fica onde está. */
const donos: [number, number, string, number?, number?][] = [
  [1, 21, 'casa'],
  [3, 23, 'sobrado'],
  [5, 21, 'casa'],
  [7, 25, 'fazenda'],
  [3, 27, 'casa_grande'],
  [9, 23, 'moinho'],
  [5, 29, 'casa'],
  [9, 27, 'casa'],
  [1, 25, 'padaria'],
  [32, 13, 'casa', 13, 33],
  [35, 13, 'serraria', 15, 33],
  [23, 33, 'sobrado', 17, 33],
];
const lotes = (x0: number, z0: number) =>
  Array.from({ length: 25 }, (_, i) => [x0 + (i % 5) * 2, z0 + Math.floor(i / 5) * 2] as [number, number]);

/**
 * O bairro inteiro em cada nível, no mapa novo de 50 × 50 (25 quadras). O centro e as ruas são os do
 * bairro inicial do jogo. `troca` desenha os terrenos com dono: 1 no mapa de hoje, 2 no mapa novo.
 */
function bairro(n: number, troca = 0) {
  mar();
  const T = troca === 1 ? 40 : 50;
  chao(0, 0, T, T);
  const usado = new Set<string>();
  const toma = (x: number, z: number, w: number, h: number) => {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) usado.add(`${x + i},${z + j}`);
  };
  const novo = (geo: THREE.BufferGeometry, x: number, z: number, w: number, h: number) => (
    toma(x, z, w, h),
    g0(geo, x, z)
  );
  const casaN = ['casa', 'sobrado', 'casa_grande'];
  if (troca)
    for (const [x, z, k, nx, nz] of donos) {
      const [px, pz] = troca === 2 && nx && nz ? [nx, nz] : [x, z];
      toma(px, pz, 1, 1);
      kind('lote', px, pz);
      kind(k, px, pz);
      g0(E.alfinete(nx ? C.red : C.gold), px + 0.5, pz + 0.5, { y: 1.2, s: 1.15 });
    }
  if (n >= 2) {
    novo(E.caixa(3), 31, 12, 2, 2);
    novo(E.saude(n >= 3), 34, 12, 3, 2);
    novo(E.feira(), 31, 16, 3, 2);
    novo(E.coreto(), 36, 16, 2, 2);
    novo(E.creche(), 21, 2, 3, 2);
    if (n === 2) novo(E.xerife(), 22, 32, 2, 2);
  }
  if (n >= 3) {
    novo(E.delegacia(), 21, 32, 3, 2);
    novo(E.bombeiros(), 25, 32, 3, 2);
    g0(E.viatura(), 23.2, 34.6);
    g0(E.autobomba(), 26.6, 34.6);
    novo(E.tecnica(), 26, 2, 3, 2);
    toma(22, 6, 3, 2);
    kind('universidade', 22, 6);
    novo(E.tratamento(), 45, 2, 3, 2);
    novo(E.trataEsgoto(), 44, 5, 4, 3);
    novo(E.solar(), 31, 2, 2, 2);
    novo(E.solar(), 34, 2, 2, 2);
    novo(E.estufa(), 31, 6, 2, 2);
    novo(E.estufa(), 34, 6, 2, 2);
    for (const [i, k] of [
      'madeireira',
      'serraria',
      'siderurgica',
      'fazenda',
      'moinho',
      'padaria',
    ].entries()) {
      toma(31 + (i % 3) * 3, 22 + Math.floor(i / 3) * 3, 1, 1);
      kind(k, 31 + (i % 3) * 3, 22 + Math.floor(i / 3) * 3);
    }
  }
  if (n >= 4) {
    novo(E.quartel(), 32, 32, 5, 4);
    novo(E.estadio(), 2, 2, 4, 3);
    novo(E.teatro(), 2, 6, 3, 2);
    novo(E.observatorio(), 7, 7, 2, 2);
    novo(E.armazem(), 34, 27, 3, 2);
    for (const [i, x] of [12, 15, 17].entries())
      novo(
        E.predio(2.2 + ((i * 7) % 4) * 0.7, [C.wallBlue, C.cream, C.wallPink][i % 3]!),
        x,
        i % 2 ? 2 : 6,
        2,
        2,
      );
  }
  const objs = starterWorld().filter((o) => T === 40 || (o.x !== 39 && o.y !== 39) || o.kind === 'rua');
  const rua = new Set(objs.filter((o) => o.kind === 'rua').map((o) => `${o.x},${o.y}`));
  const extra: [number, number][] = [];
  if (T === 50) {
    for (const r of [10, 20, 30]) for (let i = 40; i < (n >= 3 ? 43 : 50); i++) extra.push([i, r]);
    for (const r of [10, 20, 30]) for (let i = 40; i < (n >= 4 && r < 40 ? 41 : 50); i++) extra.push([r, i]);
    for (let i = 0; i < 50; i++) extra.push([i, 40], [40, i]);
  }
  extra.forEach(([x, z]) => rua.add(`${x},${z}`));
  const mask = (x: number, z: number) =>
    (rua.has(`${x},${z - 1}`) ? 1 : 0) |
    (rua.has(`${x + 1},${z}`) ? 2 : 0) |
    (rua.has(`${x},${z + 1}`) ? 4 : 0) |
    (rua.has(`${x - 1},${z}`) ? 8 : 0);
  // Lotes novos: uma quadra para quem chega e outra de recepção.
  if (T === 50)
    for (const [i, [x, z]] of [...lotes(1, 31), ...lotes(11, 31)].entries()) {
      if (usado.has(`${x},${z}`)) continue;
      toma(x, z, 1, 1);
      const cheia = !troca && (i * 7) % 10 < [0, 0, 5, 7, 9][n]!;
      kind(cheia ? casaN[(i * 5 + n) % (n > 2 ? 3 : 2)]! : 'lote', x, z, 0);
    }
  const mato = new Set(objs.filter((o) => !usado.has(`${o.x},${o.y}`)).map((o) => `${o.x},${o.y}`));
  for (const o of objs) {
    if (usado.has(`${o.x},${o.y}`)) continue;
    const bx = o.x % 10 !== 0 && o.y % 10 !== 0;
    if (o.kind === 'rua') kind('rua', o.x, o.y, 0, mask(o.x, o.y));
    else if (o.kind === 'lote' && n > 1)
      kind((o.x * 3 + o.y) % 4 < n ? casaN[(o.x + o.y * 3 + n) % (n > 2 ? 3 : 2)]! : 'lote', o.x, o.y, o.rot);
    else if (
      n >= 3 &&
      ['arvore', 'pinheiro'].includes(o.kind) &&
      o.y < 10 &&
      bx &&
      o.x > 0 &&
      o.y > 0 &&
      (o.x * 5 + o.y * 3) % 7 < (n === 4 ? 5 : 3)
    )
      kind(
        n === 4 && (o.x + o.y) % 3 === 0 ? 'escritorio' : casaN[(o.x + o.y) % 3]!,
        o.x,
        o.y,
        (o.x + o.y) % 4,
      );
    else if (n === 1 && !troca && o.kind === 'sobrado') kind('casa', o.x, o.y, o.rot);
    else kind(o.kind, o.x, o.y, o.rot);
  }
  // Casas e prédios na beira das ruas onde hoje só há mato. Quanto maior o nível, mais cheias.
  if (n >= 2) {
    for (const o of objs)
      if (!['arvore', 'pinheiro'].includes(o.kind))
        toma(o.x, o.y, worldKind(o.kind)!.w, worldKind(o.kind)!.h);
    for (let x = 1; x < 39; x++)
      for (let z = 1; z < 39; z++) {
        const [a, b] = [x % 10, z % 10];
        if (!a || !b || usado.has(`${x},${z}`)) continue;
        const beira = b === 9 || b === 1 || a === 9 || a === 1;
        const longe = Math.abs(x - 17) + Math.abs(z - 15);
        if (beira && (x + z) % 2 === 0 && longe < [0, 0, 26, 34, 60][n]! && !mato.has(`${x},${z}`))
          kind(
            n === 4 && (x * 3 + z) % 7 === 0 ? 'escritorio' : casaN[(x * 5 + z) % (n > 2 ? 3 : 2)]!,
            x,
            z,
            a === 9 ? 3 : a === 1 ? 1 : b === 1 ? 2 : 0,
          );
      }
  }
  extra.forEach(([x, z]) => kind('rua', x, z, 0, mask(x, z)));
  // Mato nas quadras novas que ainda não têm uso, e a borda verde.
  if (T === 50)
    for (let x = 0; x < 50; x++)
      for (let z = 0; z < 50; z++) {
        if ((x < 40 && z < 40) || x === 40 || z === 40 || rua.has(`${x},${z}`)) continue;
        if (n >= 3 && x > 40 && (z > 9 || x < 44)) continue;
        if (usado.has(`${x},${z}`) || (n >= 4 && z > 40 && x < 34)) continue;
        const borda = x === 49 || z === 49 || x === 0 || z === 0;
        if (borda ? (x * 7 + z * 3) % 3 : (x * 13 + z * 7) % 9 === 0)
          kind((x + z) % 2 ? 'pinheiro' : 'arvore', x, z);
      }
  const carros = [C.red, C.white, C.gold, C.roofBlue, C.roofTeal];
  for (let i = 0; i < n * 9; i++) {
    const ao = i % 2;
    const p = ((i * 11.7) % 38) + 0.5;
    const r = [10, 20, 30][i % 3]!;
    g0(E.carro(carros[i % 5]!), ao ? p : r + 0.32, ao ? r + 0.68 : p, { r: ao ? 0 : Math.PI / 2 });
  }
  if (n >= 3) {
    for (let z = 0; z < 50; z++) g0(E.trilho(false), 42, z);
    g0(E.estacao(), 41.6, 18.2, { r: Math.PI / 2 });
    g0(E.trem(['trigo', 'tabua', C.roofTeal, 'minerio', C.orange]), 42.5, 26, { r: -Math.PI / 2 });
    porto(48, 11, n);
    for (const [x, z] of [
      [45, 43],
      [48, 45],
      [45, 47],
    ] as const)
      g0(E.turbina(x), x, z, { s: 1.4 });
  }
  if (n >= 4) aeroporto(2, 42);
  fecha();
}
function porto(x: number, z: number, n = 3) {
  g0(
    new Mb().box(7, 0.06, 26, C.stoneDark, 0, 0, 0).box(0.2, 0.12, 26, C.gold, 3.3, 0, 0).build(),
    x - 1.4,
    z + 13,
  );
  g0(E.patio(3, 8), x - 4.6, z + 1);
  g0(E.patio(3, 8, 3), x - 4.6, z + 14);
  for (const d of [3, 9, 16, 21]) g0(E.guindaste(), x + 0.6, z + d, { s: 1.25 });
  g0(E.navio(1), x + 4.2, z + 7, { y: -0.35, s: 1.25 });
  if (n >= 3) g0(E.navio(0.5, '#8a3530'), x + 4.2, z + 20, { y: -0.35, s: 1.25 });
  g0(E.farol(), x + 5.5, z - 5, { s: 1.4 });
}
function aeroporto(x: number, z: number) {
  g0(E.pista(30), x, z + 4.6);
  g0(new Mb().box(16, 0.025, 2.4, C.asphalt, 8, 0, 1.2).build(), x + 6, z + 2.4);
  g0(E.terminal(), x + 8, z, { s: 1.1 });
  g0(E.torre(), x + 18.5, z + 0.2, { s: 1.2 });
  g0(E.aviao(), x + 10.4, z + 3.7, { y: 0.4, r: Math.PI / 2 });
  g0(E.aviao(C.red), x + 14.4, z + 3.7, { y: 0.4, r: Math.PI / 2 });
  g0(E.aviao(C.roofTeal), x + 4, z + 5.6, { y: 0.4 });
}
const dia = () => sky('#8fcff0', '#e4f4f4');
/** Mostra só uma das três fases (0 = todas). */
let so = 0;
let anda: (u: number) => void = () => {};

const cenas: Record<string, () => void> = {
  porto: () => {
    dia();
    light([18, 26, -3], 24, [46, 0, 23]);
    bairro(3);
    look([76, 21, 47], [49, 1, 23.5], 28);
  },
  navio: () => {
    dia();
    light([18, 26, -3], 24, [46, 0, 23]);
    bairro(3);
    const barco = solo(E.navio(0.72, '#1f7a6b'), 64, -0.44, 21);
    barco.scale.setScalar(1.25);
    anda = (u) => (barco.position.z = 13 + u * 9);
    look([84, 20, 37], [53, 0, 20.5], 27);
  },
  trem: () => {
    dia();
    light([53, 26, 40], 20, [42, 0, 22]);
    bairro(3);
    look([48.5, 5.4, 32.5], [40.8, 0.6, 21.6], 32);
  },
  aeroporto: () => {
    dia();
    light([26, 30, 64], 26, [16, 0, 44]);
    bairro(4);
    const a = put(faixa('PORTO: NAVIO SAI EM 2 H', '#2f63b5', 7.4), 21, 6.2, 45);
    a.scale.setScalar(1.05);
    anda = (u) => (a.position.x = 16 + u * 9);
    look([27, 11.5, 66], [15.5, 2.2, 43], 27);
  },
  aviao: () => {
    dia();
    light([30, 34, 50], 32, [20, 0, 18]);
    bairro(4);
    const a = put(faixa('VOTE NA PRÓXIMA OBRA', '#c23b34', 7), 21, 9.5, 22);
    anda = (u) => (a.position.x = 16 + u * 12);
    look([44, 27, 52], [18, 5, 20], 16);
  },
  mundo: () => {
    dia();
    light([30, 34, 50], 32, [20, 0, 18]);
    bairro(4);
    const a = put(faixa('VOTE NA PRÓXIMA OBRA', '#c23b34', 7.4), 22.9, 9.6, 22.1);
    a.rotation.y = 0.62;
    a.scale.setScalar(0.82);
    look([42, 38, 56], [16.5, 1.6, 18], 27);
  },
  obra: () => {
    dia();
    light([5, 8, 7], 8);
    chao(-30, -30, 30, 30);
    [1, 2, 3].forEach((f, i) => {
      if (so && so !== f) return;
      const x = (i - 1) * 3.3 - 1;
      g0(E.caixa(f), x, -1);
      if (f < 3) {
        const c = put(new THREE.Group(), x + 0.1, 0, -0.75);
        for (let k = 0; k < 11; k++)
          put(box(0.1, 0.22, 0.1, k % 2 ? C.gold : C.goldDark, 0.01), 0, 0.12 + k * 0.22, 0, c);
        put(box(2.1, 0.08, 0.1, C.gold, 0.01), 0.75, 2.5, 0, c);
        put(box(0.02, 0.8, 0.02, C.dark, 0.005), 1.4, 2.06, 0, c);
        put(box(0.5, 0.1, 0.2, f === 1 ? C.metal : '#5b9bd8', 0.01), 1.4, 1.62, 0, c);
      }
    });
    [
      [-3.9, 1.3, C.orange, 0.4],
      [-2.7, 1.45, C.roofBlue, -0.5],
      [-0.5, 1.35, C.gold, 0.7],
      [0.6, 1.5, C.red, -0.4],
      [2.7, 1.4, C.pink, 0.2],
      [3.2, 1.5, C.roofTeal, -0.3],
      [3.8, 1.35, C.gold, 0],
    ].forEach(([x, z, c, r], i) => {
      if (so && Math.floor(i / 2) !== so - 1 && !(so === 3 && i === 6)) return;
      const p = person({
        skin: ['#c98d5f', '#8a5a3c', '#e8b98f'][i % 3]!,
        hair: '#33241c',
        shirt: c as string,
        pants: '#33415c',
        hat: i < 4 ? C.gold : undefined,
        arms: i > 3 ? [-2.7, -2.7] : [-0.9, -0.5],
      });
      p.scale.setScalar(0.32);
      put(p, x as number, 0.04, z as number).rotation.y = r as number;
    });
    fecha();
    look([0.4, 3.6, 13], [0, 1.15, 0], 16.5);
  },
  empresa: () => {
    dia();
    light([5, 8, 7], 8);
    chao(-30, -30, 30, 30);
    g0(new Mb().box(60, 0.03, 0.8, C.asphalt, 0, 0, 0).build(), 0, 1.75);
    for (let i = -14; i < 14; i++)
      g0(new Mb().box(0.3, 0.01, 0.04, C.line, 0, 0.03, 0).build(), i * 0.7, 1.75);
    [1, 2, 3].forEach((n, i) => {
      if (so && so !== n) return;
      const x = (i - 1) * 3.4;
      g0(new Mb().box(2.5, 0.05, 2.1, C.sand, 0, 0, 0).build(), x, 0);
      g0(modelGeometry('fazenda'), x - 1.2, -1, { s: 1.15, y: 0.04 });
      if (n > 1) g0(modelGeometry('moinho'), x + 0.02, -1.02, { s: 1.15, y: 0.04 });
      if (n > 2) g0(modelGeometry('padaria'), x - 0.6, 0.05, { s: 1.05, y: 0.04 });
      const s = [C.gold, C.cream, C.wood];
      for (let k = 0; k < n * 2; k++)
        g0(
          new Mb().box(0.2, 0.16, 0.16, s[k % n]!, 0, 0, 0).build(),
          x + 0.72 + (k % 2) * 0.26,
          0.55 + Math.floor(k / 2) * 0.2,
          { y: 0.05 },
        );
      gente(x + 0.55, 0.95, '#5f94e0', 0.3, 0.24);
      if (n > 1) gente(x + 1.05, 0.2, '#fbfaf6', -0.4, 0.24);
      if (n > 2) gente(x - 0.85, 1.2, '#e2654c', 0.1, 0.24);
    });
    fecha();
    look([0.6, 5.2, 11.5], [0, 0.42, 0.2], 19.5);
  },
};
for (const n of [1, 2, 3, 4])
  cenas[`nivel-${n}`] = () => {
    dia();
    light([44, 46, 60], 40, [24, 0, 22]);
    bairro(n);
    look([97, 62, 94], [28, -2, 28.5], 21);
  };
cenas.vila = () => {
  dia();
  light([44, 46, 60], 40, [24, 0, 22]);
  g0(E.caixa(3), 31, 14);
  bairro(1);
  look([58, 22, 46], [22, 0, 15.5], 17);
};
for (const [i, f] of [1, 2, 3].entries())
  for (const c of ['obra', 'empresa'])
    cenas[`${c}-${f}`] = () => {
      so = f;
      cenas[c]!();
      const [x, dy] = c === 'obra' ? [(i - 1) * 3.3 + 0.2, 1.15] : [(i - 1) * 3.4, 0.45];
      if (c === 'obra') look([x + 2.6, 3.4, 9], [x, dy, 0], 21);
      else look([x + 1.8, 3.7, 6.6], [x, dy, 0.1], 22);
    };
for (const t of [1, 2])
  cenas[`troca-${t}`] = () => {
    dia();
    light([44, 46, 60], 40, [24, 0, 22]);
    bairro(1, t);
    look([76, 66, 88], [24.5, 0, 26], 27);
  };
/** Vista de cima, em escala: a foto cobre de -1,5 a 51,5 nos dois lados. */
cenas.planta = () => {
  dia();
  light([44, 46, 60], 40, [24, 0, 22]);
  bairro(4);
  cam.up.set(0, 0, -1);
  cam.near = 400;
  cam.far = 700;
  look([25, 26.5 / Math.tan((3 * Math.PI) / 180), 25], [25, 0, 25], 6);
};
const guarda = (
  x: number,
  z: number,
  roupa: string,
  chapeu: string,
  r = 0,
  s = 0.26,
  braco?: [number, number],
) => {
  const p = person({
    skin: ['#c98d5f', '#8a5a3c', '#e8b98f'][Math.abs(Math.round(x * 5 + z)) % 3]!,
    hair: '#33241c',
    shirt: roupa,
    pants: '#33415c',
    hat: chapeu,
    arms: braco,
  });
  p.scale.setScalar(s);
  put(p, x, 0.04, z).rotation.y = r;
};
const ruaX = (z: number, x0 = -12, x1 = 18) => {
  for (let x = x0; x < x1; x++) kind('rua', x, z, 0, 10);
};
const campoAberto = (sombra = 11) => {
  dia();
  light([8, 12, 11], sombra, [3, 0, 2]);
  chao(-40, -40, 50, 50);
};
/** A quadra padrão: rua nos quatro lados, luz, hidrante, tampas do esgoto, verde e 16 lotes. */
cenas.quadra = () => {
  dia();
  light([14, 16, 16], 12, [5.5, 0, 5.5]);
  chao(-40, -40, 50, 50);
  const via = new Set<string>();
  for (let i = -14; i < 22; i++) for (const r of [0, 10]) via.add(`${i},${r}`).add(`${r},${i}`);
  for (const c of via) {
    const [x, z] = c.split(',').map(Number) as [number, number];
    const t = (a: number, b: number) => via.has(`${a},${b}`);
    kind('rua', x, z, 0, +t(x, z - 1) | (+t(x + 1, z) * 2) | (+t(x, z + 1) * 4) | (+t(x - 1, z) * 8));
  }
  for (const x of [1, 9]) for (const z of [1, 9]) kind('poste', x, z);
  for (const [x, z] of [
    [5.5, 0.82],
    [0.82, 5.5],
    [10.18, 5.5],
    [5.5, 10.18],
  ] as const)
    g0(E.hidrante(), x, z, { s: 1.8 });
  for (const d of [2.5, 7.5])
    for (const [x, z] of [
      [d, 0.5],
      [0.5, d],
      [10.5, d],
      [d, 10.5],
    ] as const)
      g0(E.bueiro(), x, z, { s: 1.5 });
  g0(E.coreto(), 4.5, 4.5);
  const pr = [
    'casa',
    'lote',
    'sobrado',
    'lote',
    'padaria',
    'lote',
    'casa_grande',
    'lote',
    'casa',
    'fazenda',
    'lote',
    'sobrado',
    'lote',
    'casa',
    'lote',
    'loja',
  ];
  let i = 0;
  for (const z of [1, 3, 7, 9])
    for (const x of [3, 4.9, 5.1, 7]) {
      const px = x === 4.9 ? 2 : x === 5.1 ? 8 : x === 3 ? 4 : 6;
      kind(pr[i++]!, px, z);
    }
  for (const [x, z] of [
    [3.4, 5.4],
    [7.4, 5.4],
    [1.6, 4.4],
    [9.4, 6.6],
    [1.6, 6.6],
    [9.4, 4.4],
  ] as const)
    g0(new Mb().tree(0, 0, 1.3).build(), x, z);
  [C.red, C.gold, C.roofBlue].forEach((c, k) => g0(E.carro(c), 3 + k * 3, 10.68, { s: 1.2 }));
  for (let k = 0; k < 7; k++)
    gente(2 + k * 1.1, k % 2 ? 6.4 : 4.1, [C.red, C.gold, C.roofBlue, C.pink][k % 4]!, k, 0.2);
  fecha();
  look([20, 17, 24], [5.4, -0.4, 5.6], 22);
};
cenas.educacao = () => {
  campoAberto();
  ruaX(4);
  g0(E.creche(), -0.6, 1.8, { s: 1.05 });
  kind('escola', 3, 1.6);
  g0(E.tecnica(), 6.7, 1.7, { s: 1.1 });
  kind('universidade', 3, -1.6);
  g0(E.onibus(), 5.4, 4.68, { s: 1.35 });
  const cor = [C.red, C.gold, C.roofBlue, C.pink, C.roofTeal, C.orange];
  for (let i = 0; i < 12; i++)
    gente(-0.3 + i * 0.83, 3.82 + (i % 2) * 0.12, cor[i % 6]!, (i % 3) - 1, i < 5 ? 0.17 : 0.23);
  for (let i = 0; i < 9; i++) g0(new Mb().tree(0, 0, 1.4).build(), -3 + i * 1.7, i % 2 ? 0.2 : 5.9);
  for (let i = 0; i < 5; i++) kind('flores', i * 2.2 - 1, 5.4);
  fecha();
  look([12, 8.5, 17.5], [4.7, 0.6, 2.1], 19);
};
cenas.seguranca = () => {
  campoAberto();
  ruaX(4);
  g0(E.delegacia(), 0, 1.7, { s: 1.25 });
  g0(E.bombeiros(), 4.6, 1.7, { s: 1.25 });
  g0(E.viatura(), 1.2, 4.7, { s: 1.7 });
  g0(E.viatura(), 3.2, 4.3, { s: 1.7, r: Math.PI });
  g0(E.autobomba(), 6.4, 4.7, { s: 1.6 });
  for (let i = 0; i < 3; i++)
    guarda(0.6 + i * 0.75, 3.95, C.navy, '#1b2a4a', 0.2, 0.27, i === 1 ? [0, -2.7] : undefined);
  for (let i = 0; i < 4; i++) guarda(5 + i * 0.7, 3.9, C.orange, C.red, 0.1, 0.27);
  for (let i = 0; i < 8; i++) g0(new Mb().tree(0, 0, 1.4).build(), -2.4 + i * 1.8, i % 2 ? 1 : 6);
  ['casa', 'sobrado', 'casa'].forEach((k, i) => (kind(k, 9 + i * 1.3, 2.6), kind(k, -2.6 - i * 1.3, 2.6)));
  fecha();
  look([11, 8, 17.5], [4.1, 0.75, 2.5], 19);
};
cenas.ocorrencia = () => {
  campoAberto(8);
  ruaX(4);
  ['casa', 'sobrado', 'casa_grande', 'casa'].forEach((k, i) => kind(k, 0.4 + i * 1.9, 2.5));
  g0(new Mb().tree(0, 0, 1.4).tree(5.8, 0.4, 1.2).tree(7.6, -0.6, 1.5).build(), 0, 1.2);
  // Fumaça na chaminé, sem chama na casa: ninguém perde nada.
  for (let i = 0; i < 9; i++)
    put(
      mesh(
        new THREE.IcosahedronGeometry(0.13 + i * 0.045, 1),
        new THREE.MeshStandardMaterial({ color: '#6b7280', transparent: true, opacity: 0.85 - i * 0.07 }),
      ),
      2.75 + Math.sin(i * 1.4) * 0.12 + i * 0.07,
      0.95 + i * 0.2,
      2.9,
    );
  g0(E.autobomba(), 4.5, 4.35, { s: 1.8, r: Math.PI });
  g0(E.viatura(), 1.1, 4.7, { s: 1.6 });
  guarda(3.45, 4.0, C.orange, C.red, -2.75, 0.27, [-1.5, -1.5]);
  guarda(3.95, 3.85, C.orange, C.red, -2.5, 0.27, [-1.2, -0.4]);
  guarda(1.55, 4.05, C.navy, '#1b2a4a', 0.9, 0.27, [0, -2.6]);
  for (let i = 0; i < 26; i++) {
    const u = i / 25;
    put(
      ball(0.035 + u * 0.03, '#8fd8f5'),
      3.38 - u * 0.62,
      0.33 + u * 0.62 + Math.sin(u * Math.PI) * 0.32,
      3.9 - u * 0.85,
    );
  }
  for (const [x, c] of [
    [0.2, C.pink],
    [0.65, C.gold],
    [6.1, C.roofTeal],
    [6.6, C.purple],
  ] as const)
    gente(x, 4.05, c, x < 3 ? 1.2 : -1.2, 0.24);
  fecha();
  look([7.4, 5.6, 12.6], [3.4, 0.85, 3.1], 20);
};
cenas.quartel = () => {
  campoAberto(9);
  ruaX(5);
  const base = new THREE.Group();
  scene.add(base);
  g0(E.quartel(), 0, 0, { s: 1.25 });
  for (let i = 0; i < 12; i++)
    guarda(2.2 + (i % 4) * 0.6, 2.55 + Math.floor(i / 4) * 0.55, '#6f8455', '#55683f', 0, 0.24);
  guarda(3.1, 2.05, C.navy, C.gold, 0, 0.27, [0, -2.5]);
  for (const x of [2.05, 4.2]) guarda(x, 4.98, '#6f8455', '#55683f', 0, 0.24);
  g0(E.carro('#6f8455'), 0.4, 5.7, { s: 2 });
  g0(E.carro('#6f8455'), 1.7, 5.7, { s: 2 });
  for (let i = 0; i < 7; i++) g0(new Mb().tree(0, 0, 1.5).build(), -1.5 + i * 1.6, i % 2 ? -0.8 : 7);
  ['sobrado', 'casa'].forEach((k, i) => (kind(k, 7.2 + i * 1.4, 3.6), kind(k, -2 - i * 1.4, 3.6)));
  fecha();
  look([10.5, 8.6, 17], [3.2, 0.5, 2.7], 21);
};
/** Corte do chão: das casas à estação de tratamento e ao rio limpo. */
cenas.esgoto = () => {
  sky('#8fcff0', '#dff2f6');
  light([3, 12, 14], 13, [2, 0, 0]);
  const corte = 2.2;
  put(box(24, 0.22, 12, C.grass, 0.02), -2, -0.11, corte - 6);
  put(box(24, 0.7, 11.98, C.dirt, 0.02), -2, -0.57, corte - 6);
  put(box(24, 4, 11.96, C.dirtDark, 0.02), -2, -2.92, corte - 6);
  put(box(12, 0.1, 12, C.water, 0.02), 15.6, -0.42, corte - 6);
  put(box(12, 4, 11.97, C.waterDeep, 0.02), 15.6, -2.47, corte - 6);
  for (let i = 0; i < 26; i++)
    put(
      ball(0.07 + (i % 3) * 0.04, '#7a5638'),
      -8 + ((i * 3.7) % 17),
      -0.9 - ((i * 1.3) % 1.1),
      corte - 0.03,
    );
  ruaX(1.1, -14, 9);
  const casas = ['casa', 'sobrado', 'casa_grande', 'padaria', 'sobrado', 'casa'];
  const cano = (a: [number, number], b: [number, number], r: number, cor: string) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const o = mesh(new THREE.CylinderGeometry(r, r, Math.hypot(dx, dy), 18), cor);
    put(o, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, corte).rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
  };
  casas.forEach((k, i) => {
    const x = -7.2 + i * 1.75;
    kind(k, x, 0);
    const y = -0.98 - (x + 7.2) * 0.035;
    cano([x + 0.5, -0.1], [x + 0.5, y], 0.075, '#c9a24b');
    put(ball(0.13, '#c9a24b'), x + 0.5, y, corte);
  });
  cano([-14, -0.8], [3.7, -1.36], 0.17, '#c9a24b');
  cano([3.7, -1.36], [4.6, -0.08], 0.17, '#c9a24b');
  put(ball(0.18, '#c9a24b'), 3.7, -1.36, corte);
  g0(E.trataEsgoto(), 4, -1.6, { s: 1.25 });
  cano([7.6, -0.1], [7.6, -0.75], 0.17, '#5bb4e8');
  put(ball(0.18, '#5bb4e8'), 7.6, -0.75, corte);
  cano([7.6, -0.75], [9.9, -0.75], 0.17, '#5bb4e8');
  for (const [x, y, c] of [
    [11, -1.05, C.orange],
    [11.9, -1.5, C.gold],
    [10.7, -1.75, C.pink],
  ] as const) {
    const p = put(ball(0.16, c), x, y, corte);
    p.scale.set(1.5, 0.9, 0.4);
    put(cap(0.02, 0.16, c), x + 0.27, y, corte);
  }
  for (let i = 0; i < 6; i++)
    gente(-7 + i * 1.7, 1.02, [C.red, C.gold, C.roofBlue, C.pink][i % 4]!, 0.3, 0.22);
  g0(E.carro(C.red), -3, 1.78, { s: 1.4 });
  g0(E.carro(C.gold), 1.8, 1.78, { s: 1.4 });
  for (let i = 0; i < 9; i++) g0(new Mb().tree(0, 0, 1.4).build(), -8 + i * 1.7, -2 - (i % 2));
  fecha();
  look([4.6, 5.2, 21], [3.3, -0.35, 1], 21);
};
cenas.capa = () => {
  dia();
  light([64, 46, 44], 40, [28, 0, 24]);
  bairro(4);
  put(faixa('O BAIRRO CRESCE COM VOCÊ', '#c23b34', 9.6), 50, 11, 34).rotation.y = 0.5;
  look([88, 30, 70], [29, 1, 25], 20);
};
/** A mesma quadra: seca e vazia, ou viva; e antes e depois das pesquisas. */
const quadra = (bom: boolean, tec: boolean, perto = true) => {
  sky(bom ? '#8fcff0' : '#c9c4b4', bom ? '#e4f4f4' : '#e8e0cc');
  light([9, 12, 10], 12, [4, 0, 3], bom ? 2.3 : 1.7, bom ? 1.7 : 1.5);
  chao(-40, -40, 50, 50, bom ? C.grass : '#c9b878');
  for (let x = -12; x < 22; x++) kind('rua', x, 4, 0, 10);
  const casas = ['casa', 'sobrado', 'casa', 'loja', 'casa_grande', 'sobrado', 'padaria', 'casa'];
  casas.forEach((k, i) => kind(bom ? k : k === 'casa_grande' ? 'casa' : k, i + (i > 3 ? 1 : 0), 2.6));
  for (let i = 0; i < 14; i++) {
    const [x, z] = [-1 + ((i * 3.1) % 11), i % 2 ? 6 : 1 - (i % 3) * 0.8];
    if (bom) g0(new Mb().tree(0, 0, 1.5).build(), x, z);
    else
      g0(new Mb().cyl(0.03, 0.06, 0.5, C.wood, 0, 0, 0, 6).ball(0.16, '#b08a4a', 0, 0.55, 0).build(), x, z);
  }
  if (tec) {
    g0(E.trilho(true), -14, 7.4);
    for (let x = -13; x < 24; x++) g0(E.trilho(true), x, 7.4);
    g0(E.trem(['trigo', C.roofTeal, C.orange]), 7.6, 7.9);
    g0(E.solar(), -2.6, -0.2);
    g0(E.solar(), -2.6, -2.4);
    g0(E.estufa(), 9.6, 0);
    [-1, 2.4, 6].forEach((x, i) => g0(E.turbina(i), x, -4 - i * 0.4, { s: 1.15 }));
    g0(E.antena(), 10, 2.7);
    g0(E.saude(true), 4, -1.7);
    g0(E.caixa(3), 0.8, -1.8);
    for (let i = 0; i < 5; i++) kind('poste', i * 2.4 - 1, 5.2);
  } else if (bom) {
    g0(E.saude(), 4, -1.7);
    g0(E.caixa(3), 0.8, -1.8);
    for (let i = 0; i < 5; i++) kind('flores', i * 1.9 - 1, 5.6);
  }
  const cores = [C.red, C.gold, C.roofBlue, C.pink, C.roofTeal, C.orange, C.purple];
  if (bom)
    for (let i = 0; i < 9; i++)
      gente(-0.5 + i * 1.15, 3.75 + (i % 2) * 1.35, cores[i % 7]!, (i % 3) - 1, 0.24);
  else [1, 6].forEach((x) => gente(x, 3.8, '#8d8a80', 0.2, 0.24));
  (bom ? [2, 7] : []).forEach((x, i) => g0(E.carro(cores[i]!), x, 4.4 + i * 0.3, { s: 1.3 }));
  fecha();
  if (perto) look([12.5, 9, 18], [4.4, 0.6, 1.9], 19);
  else look([12, 8, 22], [3.6, 0.9, 1.6], 23);
};
cenas['atributo-baixo'] = () => quadra(false, false);
cenas['atributo-alto'] = () => quadra(true, false);
cenas['pesquisa-antes'] = () => quadra(true, false, false);
cenas['pesquisa-depois'] = () => quadra(true, true, false);

/** Uma peça sozinha, para as listas de obras, cadeias e pesquisas. */
const M = (k: string) => {
  const g = modelGeometry(k).clone();
  g.computeBoundingBox();
  const b = g.boundingBox!;
  return g.translate(-(b.min.x + b.max.x) / 2, 0, -(b.min.z + b.max.z) / 2);
};
const meio = (g: THREE.BufferGeometry) => {
  g.computeBoundingBox();
  const b = g.boundingBox!;
  return g.translate(-(b.min.x + b.max.x) / 2, 0, -(b.min.z + b.max.z) / 2);
};
const J =
  (...l: [THREE.BufferGeometry, number, number, number?, number?][]) =>
  () =>
    l.forEach(([g, x, z, r, s]) => g0(meio(g), x, z, { r, s }));
const trilhos = (n: number) =>
  Array.from(
    { length: n },
    (_, i) => [E.trilho(true), i - n / 2 + 0.5, 0.9] as [THREE.BufferGeometry, number, number],
  );
// nome: [montagem, tamanho da vista]
const pecas: Record<string, [() => void, number]> = {
  caixa: [J([E.caixa(3), 0, 0]), 3.5],
  posto: [J([E.saude(), 0, 0]), 2.6],
  feira: [J([E.feira(), 0, 0]), 2.6],
  coreto: [J([E.coreto(), 0, 0]), 2.2],
  tratamento: [J([E.tratamento(), 0, 0]), 2.6],
  hospital: [J([E.saude(true), 0, 0]), 3.2],
  armazem: [J([E.armazem(), 0, 0]), 2.7],
  estacao: [J([E.estacao(), 0, -0.9], ...trilhos(9), [E.trem(['trigo', C.roofTeal]), 0.2, 0.9]), 4.4],
  porto: [
    () => {
      put(box(60, 0.2, 60, '#4db9e0', 0.01), 31.5, 0.06, 0).castShadow = false;
      J([E.patio(1, 5), -0.6, 0], [E.guindaste(), 1.1, 0.9])();
      g0(E.navio(1), 3.1, 0.6, { y: 0.35, s: 0.75 });
    },
    5.4,
  ],
  teatro: [J([E.teatro(), 0, 0]), 2.8],
  estadio: [J([E.estadio(), 0, 0]), 3.4],
  aeroporto: [
    J(
      [E.terminal(), 0, -1.6, 0, 0.7],
      [E.torre(), 3, -1.3, 0, 0.9],
      [E.pista(7), 0, 0.7],
      [E.aviao(), 0, 0.7, 0, 0.9],
    ),
    5,
  ],
  fazenda: [J([M('fazenda'), 0, 0]), 1.25],
  moinho: [J([M('moinho'), 0, 0]), 1.25],
  padaria: [J([M('padaria'), 0, 0]), 1.25],
  madeireira: [J([M('madeireira'), 0, 0]), 1.25],
  serraria: [J([M('serraria'), 0, 0]), 1.25],
  marcenaria: [J([E.marcenaria(), 0, 0]), 1.25],
  mineradora: [J([M('mineradora'), 0, 0]), 1.25],
  siderurgica: [J([M('siderurgica'), 0, 0]), 1.5],
  maquinas: [J([E.maquinas(), 0, 0]), 1.25],
  agricultura: [J([E.campo(3.4), 0, 0], [E.irriga(), 0, -0.35], [E.trator(), 0.4, 0.75, 0, 1.5]), 2.7],
  educacao: [J([M('universidade'), 0, 0]), 2.9],
  energia: [
    J([E.solar(), -0.9, 0.3], [E.turbina(0.2), 0.8, -0.5, 0, 0.85], [E.turbina(0.9), 1.7, 0.1, 0, 0.7]),
    3.1,
  ],
  industria: [J([M('fabrica'), -0.5, 0], [E.maquinas(), 1.2, 0.3, 0, 1.2]), 2.7],
  infraestrutura: [
    J(
      [modelGeometry('rua', 10).clone(), -1, -0.6],
      [modelGeometry('rua', 10).clone(), 0, -0.6],
      [modelGeometry('rua', 10).clone(), 1, -0.6],
      [E.carro(C.red), 0.4, -0.45, 0, 1.3],
      ...trilhos(5),
      [E.trem(['trigo']), -0.2, 0.9],
    ),
    2.7,
  ],
  saude: [J([E.saude(true), 0, 0]), 3.2],
  computacao: [J([E.dados(), -0.4, 0], [E.antena(), 1.3, 0, 0, 0.9]), 2.6],
  defesa: [J([E.radar(), -0.5, 0, 0.5], [new Mb().flag(0, 0, 0, 1.5).build(), 0.9, 0.2, 0, 1.1]), 2.9],
  xerife: [J([E.xerife(), 0, 0]), 2.3],
  delegacia: [J([E.delegacia(), 0, 0], [E.viatura(), -0.6, 1.25, 0, 1.2]), 2.7],
  bombeiros: [J([E.bombeiros(), 0, 0], [E.autobomba(), 0.2, 1.3, 0, 1.2]), 3.3],
  quartel: [J([E.quartel(), 0, 0]), 3.7],
  creche: [J([E.creche(), 0, 0]), 2.4],
  tecnica: [J([E.tecnica(), 0, 0]), 2.7],
  esgoto: [J([E.esgoto(), 0, 0]), 2.1],
  trataesgoto: [J([E.trataEsgoto(), 0, 0]), 3.1],
  ciencia: [J([E.observatorio(), -1, 0.1], [E.foguete(), 1.1, 0]), 3.2],
};
for (const [nome, [monta, v]] of Object.entries(pecas))
  cenas[`p-${nome}`] = () => {
    dia();
    light([v * 0.9, v * 2, v * 1.4], v * 2);
    chao(-40, -40, nome === 'porto' ? 1.6 : 40, 40);
    monta();
    fecha();
    const alvo = v * 0.17;
    look([v * 1.5, v * 1.75 + alvo, v * 2.4], [nome === 'porto' ? 1.3 : 0, alvo, 0], 18.5);
  };

/** Uma peça para cada pesquisa de hoje (`SEED_TECHS`): o que aparece no bairro quando ela termina. */
const vila = (x: number, z: number, n = 4) => {
  for (let i = 0; i < n; i++) kind(['casa', 'sobrado', 'casa', 'casa_grande'][i % 4]!, x + i * 1.3, z);
};
const estrada = (z: number) => {
  for (let x = -9; x < 9; x++) kind('rua', x, z, 0, 10);
};
const turma = (l: [number, number][], s = 0.24) =>
  l.forEach(([x, z], i) => gente(x, z, [C.red, C.gold, C.roofBlue, C.pink, C.roofTeal][i % 5]!, 0.3, s));
const PEQ: Record<string, [() => void, number]> = {
  mecanizacao_agricola: [
    J([E.campo(3.6), 0, 0], [E.trator(), 0.5, 0.35, 0.1, 1.9], [E.trator(C.red), -0.9, -0.45, 0, 1.9]),
    2.3,
  ],
  irrigacao: [J([E.campo(3.6), 0, 0], [E.irriga(), 0, 0.1, 0, 1.15]), 2.3],
  agricultura_precisao: [
    () => {
      J([E.campo(3.6), 0, 0])();
      [
        [-0.9, 1.1, 0],
        [0.5, 0.85, 0.5],
        [1.1, 1.3, -0.5],
      ].forEach(([x, y, z]) => g0(E.drone(), x!, z!, { y, s: 1.3 }));
    },
    2.5,
  ],
  manejo_florestal: [
    () => {
      for (let i = 0; i < 15; i++)
        g0(
          new Mb().pine(0, 0, 0.8 + (i % 3) * 0.35).build(),
          -1.6 + (i % 5) * 0.8,
          -0.9 + Math.floor(i / 5) * 0.85,
        );
    },
    2.4,
  ],
  educacao_basica: [
    () => {
      J([M('escola'), 0, -0.5], [E.onibus(), 0.9, 1.35, 0, 1.3])();
      turma([
        [-1.3, 1.1],
        [-0.8, 1.25],
        [-0.3, 1.05],
        [0.1, 1.3],
      ]);
    },
    2.8,
  ],
  formacao_tecnica: [J([E.tecnica(), 0, 0], [E.trator(C.orange), 1.2, 1.3, 0.3, 1.3]), 2.8],
  universidades_avancadas: [J([M('universidade'), -0.9, 0.2], [E.predio(1.5, C.wallYellow), 1.7, -0.2]), 3.3],
  pos_graduacao: [
    J(
      [M('universidade'), -1.1, 0.3],
      [E.predio(2.7, C.wallBlue), 1.5, -0.3, 0, 0.9],
      [E.observatorio(), 2.9, 0.6, 0, 0.6],
    ),
    4,
  ],
  rede_eletrica: [
    () => {
      estrada(-0.1);
      vila(-2.4, -1.4);
      for (let i = 0; i < 4; i++) kind('poste', -2.5 + i * 1.4, 0.9);
    },
    2.5,
  ],
  energia_renovavel: [
    J([E.solar(), -0.9, 0.4], [E.turbina(0.2), 0.7, -0.4, 0, 0.8], [E.turbina(0.9), 1.6, 0.2, 0, 0.65]),
    3,
  ],
  hidreletrica: [J([E.represa(), 0, 0]), 2.8],
  rede_inteligente: [
    () => {
      estrada(0.2);
      J(
        [E.predio(1.5, C.wallBlue), -1.4, -1],
        [E.predio(1, C.wallGreen), 0.7, -1],
        [E.painel(), 2, -0.5, 0, 0.9],
      )();
      for (let i = 0; i < 3; i++) kind('poste', -2 + i * 1.6, 1.15);
    },
    3,
  ],
  automacao_industrial: [
    J([M('moinho'), -1.5, -0.2, 0, 1.2], [E.esteira(1.7), 0, 0.2], [M('padaria'), 1.5, -0.1, 0, 1.2]),
    2.3,
  ],
  logistica_industrial: [
    () => {
      estrada(0.2);
      J(
        [M('fabrica'), -0.7, -1.1],
        [E.caminhao(), 0.9, 0.86, 0, 1.5],
        [E.caminhao(C.red, C.metal), -0.9, 0.5, Math.PI, 1.5],
      )();
    },
    2.8,
  ],
  metalurgia_avancada: [J([M('siderurgica'), -0.8, 0, 0, 1.3], [E.forno(), 0.8, 0.1, 0, 1.1]), 2.2],
  industria_integrada: [
    J([M('fabrica'), -1.7, 0], [E.passarela(1.7), 0.1, 0.1], [E.maquinas(), 1.6, 0.1, 0, 1.4]),
    2.9,
  ],
  rodovias_modernas: [
    () => {
      estrada(-0.9);
      estrada(0.2);
      g0(new Mb().box(20, 0.09, 0.14, C.leafDark, 0, 0, 0).build(), 0, 0.15);
      [
        [-1.6, -0.55, C.red],
        [0.4, -0.2, C.white],
        [1.6, -0.55, C.gold],
        [-0.6, 0.55, C.roofTeal],
        [1.1, 0.9, C.roofBlue],
      ].forEach(([x, z, c]) => g0(E.carro(c as string), x as number, z as number, { s: 1.4 }));
    },
    2.3,
  ],
  ferrovias_modernas: [
    J([E.estacao(), 0, -0.9], ...trilhos(9), [E.trem(['trigo', C.roofTeal]), 0.2, 0.9]),
    3.7,
  ],
  portos_modernos: [pecas.porto![0], 5.2],
  cidades_inteligentes: [
    () => {
      estrada(0.2);
      J(
        [E.semaforo(), -1, 1.35, 0, 1.1],
        [E.painel(), 0.8, -0.5, 0, 1.2],
        [E.carro(C.gold), 1.4, 0.9, 0, 1.4],
      )();
      vila(-2.6, -1.3, 2);
    },
    2.4,
  ],
  saneamento: [J([E.trataEsgoto(), 0, 0]), 2.9],
  vacinacao_em_massa: [
    () => {
      J(
        [E.tenda(), -1, -0.2, 0, 1.3],
        [E.tenda('#cfeedd'), 0.4, -0.2, 0, 1.3],
        [E.ambulancia(), 1.8, 0.5, 0.3, 1.5],
      )();
      turma([
        [-1.3, 0.8],
        [-0.8, 0.9],
        [-0.2, 0.85],
        [0.3, 0.95],
        [0.8, 0.9],
      ]);
    },
    2.4,
  ],
  medicina_avancada: [
    () => {
      J([E.saude(true), 0, 0])();
      g0(E.helicoptero(), 0.95, 0.05, { y: 1.12, s: 0.8 });
      g0(E.ambulancia(), 0.9, 1.35, { s: 1.4 });
    },
    3.2,
  ],
  biotecnologia: [J([E.estufa(), -1, 0], [M('laboratorio'), 1.2, -0.1]), 2.8],
  computacao_basica: [J([M('escola'), -0.4, -0.3], [E.painel(), 1.6, 0.9, 0.2, 1]), 2.7],
  redes_de_dados: [
    J([E.predio(1.4, C.cream), -0.8, 0], [E.antena(), 0.9, 0.2, 0, 0.95], [E.antena(), 1.8, -0.3, 0, 0.7]),
    3,
  ],
  inteligencia_artificial: [J([E.dados(), 0, 0, 0, 1.2]), 1.9],
  criptografia: [J([M('banco_central'), -0.6, -0.2], [E.cofre(), 1.3, 0.6, 0.2, 1.1]), 2.5],
  comunicacoes_seguras: [J([E.quartel(), -0.7, 0, 0, 0.8], [E.antena(), 2.1, 0.3, 0, 1.2]), 3.7],
  doutrina_defesa: [
    () => {
      J([E.quartel(), 0, 0])();
      for (let i = 0; i < 8; i++)
        guarda(-0.85 + (i % 4) * 0.55, 0.15 + Math.floor(i / 4) * 0.5, '#6f8455', '#55683f', 0, 0.2);
    },
    3,
  ],
  logistica_militar: [
    () => {
      estrada(-0.4);
      J(
        [E.jipe(), 1.7, 0.3, 0, 1.9],
        [E.caminhao('#6f8455', '#55683f'), 0.3, 0.3, 0, 1.6],
        [E.caminhao('#6f8455', '#55683f'), -1.4, 0.3, 0, 1.6],
      )();
    },
    2.1,
  ],
  ciberdefesa: [
    J(
      [E.dados(), -0.4, 0],
      [E.painel(), 1.3, 0.3, -0.1, 1],
      [new Mb().flag(0, 0, 0, 1.4).build(), -1.6, 0.4],
    ),
    2.5,
  ],
  inteligencia_estrategica: [J([E.radar(), 0, 0, 0.5]), 3.1],
  astronomia: [J([E.observatorio(), 0, 0]), 2.3],
  satelites: [
    () => {
      J([E.parabolica(), -0.6, 0.1, 0.3, 1.1])();
      g0(E.satelite(), 1, -0.3, { y: 1.35, r: 0.5, s: 1.1 });
    },
    2.5,
  ],
  lancadores_orbitais: [J([E.foguete(), 0, 0]), 3.1],
  estacao_orbital: [() => {}, 2.4],
};
for (const [nome, [monta, v]] of Object.entries(PEQ))
  cenas[`pq-${nome}`] = () => {
    if (nome === 'estacao_orbital') {
      // A que passa no céu, à noite.
      sky('#0a1430', '#24407a');
      light([3, 5, 4], 5);
      for (let i = 0; i < 60; i++)
        put(
          ball(0.02 + (i % 3) * 0.012, '#fff'),
          ((i * 37) % 120) / 10 - 6,
          ((i * 53) % 70) / 10 - 3,
          -4,
        ).castShadow = false;
      const o = solo(E.orbital(), 0, 0, 0);
      o.rotation.set(0.75, 0.5, 0.2);
      look([0, 0.6, 7], [0, 0, 0], 20);
      return;
    }
    dia();
    light([v * 0.9, v * 2, v * 1.4], v * 2.2);
    chao(-40, -40, nome === 'portos_modernos' ? 1.6 : 40, 40);
    monta();
    fecha();
    const alvo = v * 0.17;
    look([v * 1.5, v * 1.75 + alvo, v * 2.4], [nome === 'portos_modernos' ? 1.3 : 0, alvo, 0], 18.5);
  };

/** Quem anda no mapa, em pé de igualdade com as peças: uma foto por tipo. */
const ANDA: Record<string, [() => void, number]> = {
  viatura: [J([E.viatura(), 0, 0]), 0.42],
  autobomba: [J([E.autobomba(), 0, 0]), 0.72],
  ambulancia: [J([E.ambulancia(), 0, 0]), 0.62],
  onibus: [J([E.onibus(), 0, 0]), 0.75],
  caminhao: [J([E.caminhao(), 0, 0]), 0.72],
  lixo: [J([E.lixo(), 0, 0]), 0.68],
  jipe: [J([E.jipe(), 0, 0]), 0.5],
  drone: [() => g0(E.drone(), 0, 0, { y: 0.28 }), 0.6],
  policial: [
    () =>
      [-0.18, 0.18].forEach((x, i) =>
        guarda(x, 0, C.navy, '#1b2a4a', 0.4 - i * 0.5, 0.26, i ? [0, -2.7] : undefined),
      ),
    0.6,
  ],
  bombeiro: [() => [-0.18, 0.18].forEach((x, i) => guarda(x, 0, C.orange, C.red, 0.4 - i * 0.5, 0.26)), 0.6],
  crianca: [
    () =>
      turma(
        [
          [-0.32, 0],
          [0, 0.1],
          [0.32, -0.02],
        ],
        0.2,
      ),
    0.6,
  ],
  tropa: [
    () => [-0.4, -0.13, 0.14, 0.41].forEach((x) => guarda(x, 0, '#6f8455', '#55683f', 0.2, 0.24)),
    0.68,
  ],
};
for (const [nome, [monta, v]] of Object.entries(ANDA))
  cenas[`a-${nome}`] = () => {
    dia();
    light([v * 0.9, v * 2, v * 1.4], v * 2.2);
    chao(-40, -40, 40, 40);
    g0(
      new Mb().box(60, 0.02, 1.1, C.asphalt, 0, 0, 0).box(60, 0.025, 0.03, C.line, 0, 0, 0.42).build(),
      0,
      0,
    );
    monta();
    fecha();
    look([v * 1.7, v * 1.35, v * 2.6], [0, v * 0.32, 0], 24);
  };

/** O bairro em movimento: cada veículo segue a sua rota. */
cenas.movimento = () => {
  dia();
  light([10, 14, 12], 15, [4, 0, 2]);
  chao(-40, -40, 60, 50);
  const via = new Set<string>();
  for (let i = -16; i < 26; i++) via.add(`${i},4`).add(`4,${i}`);
  for (const c of via) {
    const [x, z] = c.split(',').map(Number) as [number, number];
    const t = (a: number, b: number) => via.has(`${a},${b}`);
    kind('rua', x, z, 0, +t(x, z - 1) | (+t(x + 1, z) * 2) | (+t(x, z + 1) * 4) | (+t(x - 1, z) * 8));
  }
  g0(E.delegacia(), 5.6, 1.9);
  g0(E.bombeiros(), 9, 1.9);
  g0(E.creche(), 0.5, 1.9);
  g0(E.saude(true), -3.2, 1.9);
  kind('escola', 5.6, 5.4);
  kind('padaria', 9.4, 5.6);
  kind('mercado', 11, 5.5);
  ['casa', 'sobrado', 'casa_grande', 'casa', 'sobrado'].forEach(
    (k, i) => (kind(k, 2.7 - i * 1.3, 5.6), kind(k, 2.7 - i * 1.3, 7.4)),
  );
  ['sobrado', 'casa', 'casa_grande', 'casa'].forEach(
    (k, i) => (kind(k, 5.5 + i * 1.4, -0.4), kind(k, 2.4 - i * 1.5, -0.4)),
  );
  for (let i = 0; i < 16; i++) g0(new Mb().tree(0, 0, 1.3).build(), -7 + i * 1.5, i % 2 ? 9.2 : -1.8);
  for (let x = -18; x < 28; x++) g0(E.trilho(true), x, 10.2);
  fecha();
  const v = (geo: THREE.BufferGeometry, s: number) => {
    const m = solo(geo);
    m.scale.setScalar(s);
    return m;
  };
  // [veículo, eixo, faixa, sentido, começo, quanto anda]
  const frota: [THREE.Object3D, 'x' | 'z', number, 1 | -1, number, number][] = [
    [v(E.viatura(), 1.5), 'x', 4.7, 1, 1.2, 9],
    [v(E.autobomba(), 1.4), 'x', 4.7, 1, -1.6, 9],
    [v(E.ambulancia(), 1.35), 'x', 4.3, -1, 11, 8],
    [v(E.onibus(), 1.3), 'x', 4.3, -1, 6.6, 6],
    [v(E.caminhao(), 1.3), 'z', 4.3, 1, -1.5, 5],
    [v(E.lixo(), 1.3), 'z', 4.7, -1, 9.6, 5],
    [v(E.carro(C.gold), 1.35), 'x', 4.7, 1, 6.2, 9],
    [v(E.jipe(), 1.4), 'x', 4.3, -1, 14, 8],
  ];
  const trem = v(E.trem(['trigo', C.roofTeal, 'tabua', C.orange]), 1);
  const passos = [
    [C.navy, '#1b2a4a', 6.2],
    [C.navy, '#1b2a4a', 6.7],
    [C.orange, C.red, 9.6],
    [C.orange, C.red, 10.2],
  ].map(([r, h, x]) => {
    const p = person({
      skin: '#c98d5f',
      hair: '#33241c',
      shirt: r as string,
      pants: '#33415c',
      hat: h as string,
    });
    p.scale.setScalar(0.25);
    put(p, x as number, 0.04, 3.93).rotation.y = Math.PI / 2;
    return [p, x as number] as const;
  });
  const fila = [0, 1, 2, 3, 4].map((i) =>
    gente(0.6 + i * 0.45, 5.1, [C.red, C.gold, C.roofBlue, C.pink, C.roofTeal][i]!, Math.PI / 2, 0.18),
  );
  const a = put(faixa('DELEGACIA PRONTA', '#1f5fbf', 6), 0, 3.1, 2.2);
  a.scale.setScalar(0.72);
  anda = (u) => {
    for (const [o, eixo, f, s, c, l] of frota) {
      const p = c + s * u * l;
      if (eixo === 'x') o.position.set(p, 0.03, f);
      else o.position.set(f, 0.03, p);
      o.rotation.y = eixo === 'x' ? (s > 0 ? 0 : Math.PI) : s > 0 ? -Math.PI / 2 : Math.PI / 2;
    }
    trem.position.set(-3 + u * 12, 0, 10.7);
    passos.forEach(([p, x], i) => {
      p.position.x = x + u * 1.2;
      p.position.y = 0.04 + Math.abs(Math.sin(u * 28 + i)) * 0.025;
    });
    fila.forEach((p, i) => {
      p.position.x = 0.6 + i * 0.45 + u * 1.4;
      p.position.y = 0.04 + Math.abs(Math.sin(u * 30 + i)) * 0.03;
    });
    a.position.x = 4 + u * 7;
  };
  look([15.5, 11.5, 22], [4.6, 0.7, 4.1], 24);
};

/** Três níveis do porto e do aeroporto, cada um aberto por uma pesquisa. */
for (const n of [1, 2, 3]) {
  cenas[`porto-${n}`] = () => {
    dia();
    light([14, 20, 12], 17, [0, 0, 0]);
    mar();
    chao(-60, -40, 2, 40);
    g0(
      new Mb()
        .box(7, 0.06, 6 + n * 6, C.stoneDark, 0, 0, 0)
        .box(0.2, 0.12, 6 + n * 6, C.gold, 3.4, 0, 0)
        .build(),
      -1.6,
      0,
    );
    const cais = [[0], [-4.6, 4.6], [-8, 0, 8]][n - 1]!;
    cais.forEach((z, i) => {
      g0(E.patio(2, n === 1 ? 3 : 5, i + 1), -4.6, z - 2.2);
      g0(E.guindaste(), 1.8, z - (n > 1 ? 1.6 : 0), { s: 1.15 });
      if (n > 1) g0(E.guindaste(), 1.8, z + 1.6, { s: 1.15 });
      g0(E.navio(n === 1 ? 0.4 : 1, ['#1f3a68', '#8a3530', '#1f7a6b'][i]!), 5.2, z, {
        y: -0.35,
        s: n === 1 ? 0.8 : 0.95,
      });
    });
    if (n === 1) g0(E.armazem(), -8.4, -1);
    if (n > 1) {
      for (let z = -20; z < 20; z++) g0(E.trilho(false), -6.4, z);
      g0(E.trem(['trigo', C.roofTeal, 'tabua', C.orange]), -5.9, 5, { r: -Math.PI / 2 });
    }
    if (n === 3) {
      g0(E.torre(), -9.4, -1, { s: 1.5 });
      g0(E.solar(), -9.6, 3);
      g0(E.solar(), -9.6, 5.4);
      g0(E.farol(), 9, -11, { s: 1.3 });
    }
    g0(E.caminhao(), -7.4, 3, { s: 1.5, r: -Math.PI / 2 });
    for (let i = 0; i < 12; i++) g0(new Mb().tree(0, 0, 1.6).build(), -12 - (i % 3) * 1.6, -14 + i * 2.6);
    fecha();
    look([25, 17, 23], [-0.6, 0, 0.6], 27);
  };
  cenas[`aeroporto-${n}`] = () => {
    dia();
    light([14, 20, 14], 19, [0, 0, 0]);
    chao(-60, -60, 60, 60);
    const l = [15, 21, 27][n - 1]!;
    g0(E.pista(l), -l / 2, 3.4);
    if (n === 3) g0(E.pista(l), -l / 2, 6.6);
    g0(new Mb().box(6 + n * 4, 0.025, 2.6, C.asphalt, 0, 0, 0).build(), 0, 1.1);
    g0(E.terminal(), n === 3 ? -7.4 : -3, -2.2, { s: 1.1 });
    if (n === 3) g0(E.terminal(), 0.6, -2.2, { s: 1.1 });
    g0(E.torre(), n === 1 ? 4.6 : 8.4, -1.6, { s: 1 + n * 0.12 });
    if (n > 1) {
      if (n === 2) g0(E.armazem(), 4.6, -2.4, { s: 1.15 });
      g0(E.caminhao(), 6, 0.3, { s: 1.5 });
      g0(E.caminhao(C.red, C.metal), 4.4, 0.5, { s: 1.5 });
    }
    [[C.roofBlue], [C.roofBlue, C.red, C.gold], [C.roofBlue, C.red, C.gold, C.roofTeal, C.purple]][
      n - 1
    ]!.forEach((c, i, t) => g0(E.aviao(c), (i - (t.length - 1) / 2) * 3.3, 1.4, { y: 0.4, r: Math.PI / 2 }));
    if (n > 1) g0(E.aviao(C.roofTeal), -5, 3.5, { y: 0.4 });
    if (n === 3) g0(E.aviao(C.red), 4, 6.7, { y: 0.4 });
    for (let i = 0; i < 14; i++) g0(new Mb().tree(0, 0, 1.6).build(), -14 + i * 2.1, -4.6 - (i % 2));
    fecha();
    look([12, 14, 27], [0, 0, 1.2], 30);
  };
}

await document.fonts.load("800 40px 'Archivo Variable'");
cenas[cena]!();
const desenha = (u: number) => {
  anda(u);
  renderer.render(scene, cam);
};
Object.assign(globalThis, { desenha });
desenha(Number(q.get('u') ?? 0.5));
document.title = 'pronto';
