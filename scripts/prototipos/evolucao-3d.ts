// Cenas do bairro que evolui (doc 50). `cena` escolhe o desenho; `desenha(u)` anda o tempo de 0 a 1.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { C, Mb, modelGeometry } from '../../apps/web/src/world/models';
import { starterWorld } from '../../packages/shared/src/world-template';
import { worldKind } from '../../packages/shared/src/world';
import * as E from './evolucao-pecas';
import { box, cam, city, F, light, look, mesh, person, put, renderer, scene, sky, tex } from './kit';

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

/** O bairro inteiro em cada nível. As ruas e o centro são os do bairro inicial do jogo. */
function bairro(n: number) {
  mar();
  chao(0, 0, n >= 3 ? 52 : 40, n >= 4 ? 52 : 40);
  const usado = new Set<string>();
  const toma = (x: number, z: number, w: number, h: number) => {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) usado.add(`${x + i},${z + j}`);
  };
  const novo = (geo: THREE.BufferGeometry, x: number, z: number, w: number, h: number) => (
    toma(x, z, w, h),
    g0(geo, x, z)
  );
  const casaN = ['casa', 'sobrado', 'casa_grande'];
  if (n >= 2) {
    novo(E.caixa(3), 31, 12, 2, 2);
    novo(E.saude(n >= 3), 34, 12, 3, 2);
    novo(E.feira(), 31, 16, 3, 2);
    novo(E.coreto(), 36, 16, 2, 2);
  }
  if (n >= 3) {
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
    novo(E.estadio(), 2, 2, 4, 3);
    novo(E.observatorio(), 7, 7, 2, 2);
    for (const [i, x] of [12, 15, 21, 24, 27].entries())
      novo(
        E.predio(2.2 + ((i * 7) % 4) * 0.7, [C.wallBlue, C.cream, C.wallPink, C.wallGreen][i % 4]!),
        x,
        6,
        2,
        2,
      );
    for (const [i, x] of [11, 14, 17].entries())
      novo(E.predio(1.8 + i * 0.6, [C.wallYellow, C.wallBlue, C.cream][i]!), x, 32, 2, 2);
  }
  const objs = starterWorld();
  const rua = new Set(objs.filter((o) => o.kind === 'rua').map((o) => `${o.x},${o.y}`));
  const extra: [number, number][] = [];
  if (n >= 3) for (let i = 40; i < 46; i++) for (const r of [10, 20, 30]) extra.push([i, r]);
  if (n >= 4) for (let i = 41; i < 43; i++) for (const r of [10, 20, 30]) extra.push([r, i]);
  if (n >= 4) for (let i = 1; i < 40; i++) if (!rua.has(`${i},42`)) extra.push([i, 42]);
  extra.forEach(([x, z]) => rua.add(`${x},${z}`));
  const mask = (x: number, z: number) =>
    (rua.has(`${x},${z - 1}`) ? 1 : 0) |
    (rua.has(`${x + 1},${z}`) ? 2 : 0) |
    (rua.has(`${x},${z + 1}`) ? 4 : 0) |
    (rua.has(`${x - 1},${z}`) ? 8 : 0);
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
      (o.x > 29 || o.y > 29 || o.y < 10) &&
      bx &&
      o.x > 0 &&
      o.y > 0 &&
      o.x < 39 &&
      o.y < 39 &&
      (o.x * 5 + o.y * 3) % 7 < (n === 4 ? 5 : 3)
    )
      kind(
        n === 4 && (o.x + o.y) % 3 === 0 ? 'escritorio' : casaN[(o.x + o.y) % 3]!,
        o.x,
        o.y,
        (o.x + o.y) % 4,
      );
    else if (n === 1 && o.kind === 'sobrado') kind('casa', o.x, o.y, o.rot);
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
        if (beira && (x + z) % 2 === 0 && longe < [0, 0, 17, 25, 60][n]! && mato.has(`${x},${z}`) === false)
          kind(
            n === 4 && (x * 3 + z) % 7 === 0 ? 'escritorio' : casaN[(x * 5 + z) % (n > 2 ? 3 : 2)]!,
            x,
            z,
            a === 9 ? 3 : a === 1 ? 1 : b === 1 ? 2 : 0,
          );
      }
  }
  extra.forEach(([x, z]) => kind('rua', x, z, 0, mask(x, z)));
  const carros = [C.red, C.white, C.gold, C.roofBlue, C.roofTeal];
  for (let i = 0; i < n * 9; i++) {
    const ao = i % 2;
    const p = ((i * 11.7) % 38) + 0.5;
    const r = [10, 20, 30][i % 3]!;
    g0(E.carro(carros[i % 5]!), ao ? p : r + 0.32, ao ? r + 0.68 : p, { r: ao ? 0 : Math.PI / 2 });
  }
  if (n >= 3) {
    for (let z = 0; z < (n >= 4 ? 52 : 40); z++) g0(E.trilho(false), 41, z);
    g0(E.estacao(), 40.6, 18.2, { r: Math.PI / 2 });
    g0(E.trem(['trigo', 'tabua', C.roofTeal, 'minerio', C.orange]), 41.5, 26, { r: -Math.PI / 2 });
    porto(50, 6, n);
    for (const [x, z] of [
      [45, 34],
      [48, 36],
      [45, 38],
    ] as const)
      g0(E.turbina(x), x, z, { s: 1.4 });
  }
  if (n >= 4) aeroporto(6, 44);
  fecha();
}
function porto(x: number, z: number, n = 3) {
  g0(
    new Mb().box(8, 0.06, 26, C.stoneDark, 0, 0, 0).box(0.2, 0.12, 26, C.gold, 3.8, 0, 0).build(),
    x - 1.9,
    z + 13,
  );
  g0(E.patio(3, 8), x - 5, z + 1);
  g0(E.patio(3, 8, 3), x - 5, z + 14);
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
    light([20, 26, -8], 24, [48, 0, 18]);
    bairro(3);
    look([78, 21, 42], [51, 1, 18.5], 28);
  },
  navio: () => {
    dia();
    light([20, 26, -8], 24, [48, 0, 18]);
    bairro(3);
    const barco = solo(E.navio(0.72, '#1f7a6b'), 66, -0.44, 16);
    barco.scale.setScalar(1.25);
    anda = (u) => (barco.position.z = 8 + u * 9);
    look([86, 20, 32], [55, 0, 15.5], 27);
  },
  trem: () => {
    dia();
    light([52, 26, 40], 20, [41, 0, 22]);
    bairro(3);
    const t = solo(E.trem(['trigo', 'trigo', C.roofTeal]), 41.5, 0, 30);
    t.rotation.y = -Math.PI / 2;
    t.visible = false;
    look([47.5, 5.4, 32.5], [39.8, 0.6, 21.6], 32);
  },
  aeroporto: () => {
    dia();
    light([30, 30, 66], 26, [20, 0, 46]);
    bairro(4);
    const a = put(faixa('PORTO: NAVIO SAI EM 2 H', '#2f63b5', 7.4), 25, 6.2, 47);
    a.scale.setScalar(1.05);
    anda = (u) => (a.position.x = 20 + u * 9);
    look([31, 11.5, 68], [19.5, 2.2, 45], 27);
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
    look([95, 60, 92], [28.5, -1, 25.5], 22);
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

await document.fonts.load("800 40px 'Archivo Variable'");
cenas[cena]!();
const desenha = (u: number) => {
  anda(u);
  renderer.render(scene, cam);
};
Object.assign(globalThis, { desenha });
desenha(Number(q.get('u') ?? 0.5));
document.title = 'pronto';
