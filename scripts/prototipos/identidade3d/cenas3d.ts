// Cenas da terceira rodada de estilos (doc 64): a cidade do jogo de dia, à noite, no pôr do sol, em
// quadrinhos, por dentro do gabinete e como caminho. Abre junto com as peças de `pecas3d.ts`.
import * as THREE from 'three';
import * as S from '../../../apps/web/src/world/service-models';
import { C, Mb, modelGeometry } from '../../../apps/web/src/world/models';
import { worldKind } from '../../../packages/shared/src/world';
import {
  area,
  coin,
  DIRS,
  type Dir,
  facet,
  type G,
  game,
  gemStar,
  mat,
  poly,
  renderer,
  shoot,
  slab,
  stages,
  V,
} from './pecas3d.ts';

let semente = 5;
const rnd = () => ((semente = (semente * 16807) % 2147483647) - 1) / 2147483646;
interface Luz {
  hemi: [string, string, number];
  sun: [string, number, number, number, number];
  noite?: boolean;
  toon?: boolean;
  ceu?: string[];
}
const DIA: Luz = { hemi: ['#ffffff', '#8b9a86', 1.7], sun: ['#fff1d6', 2.3, -3.2, 6, 4.4] };
const NOITE: Luz = { hemi: ['#7f98ff', '#232c5e', 1.25], sun: ['#8fa8ff', 0.75, -3.2, 6, 4.4], noite: true };
const TARDE: Luz = { hemi: ['#ffd9c9', '#7a5a8c', 1.45], sun: ['#ffb070', 2.7, -6, 2.6, 2.2] };
const GIBI: Luz = { hemi: ['#ffffff', '#9aa58a', 1.2], sun: ['#ffffff', 2.4, -3.2, 6, 4.4], toon: true };
const toon = (() => {
  const t = new THREE.DataTexture(
    new Uint8Array([120, 120, 120, 255, 205, 205, 205, 255, 255, 255, 255, 255]),
    3,
    1,
  );
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap: t,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
})();
/** As janelas e lâmpadas que o Mundo acende à noite. */
function acesas(g: G): G | null {
  const f = g.getAttribute('fx');
  const p = g.getAttribute('position');
  if (!f) return null;
  const out: number[] = [];
  for (let i = 0; i < p.count; i += 3)
    if (f.getY(i) > 0.3) for (let k = i; k < i + 3; k++) out.push(p.getX(k), p.getY(k), p.getZ(k));
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return o;
}
interface Quadro {
  w: number;
  h: number;
  cam: THREE.Camera;
  luz: Luz;
  alcance?: number;
  centro?: THREE.Vector3;
  qual?: number;
  corte?: readonly [number, number, number, number];
}
function cena(gs: G[], q: Quadro, depois?: (s: THREE.Scene) => void) {
  const s = new THREE.Scene();
  const { luz } = q;
  s.add(new THREE.HemisphereLight(...luz.hemi));
  const sun = new THREE.DirectionalLight(luz.sun[0], luz.sun[1]);
  const c = q.centro ?? V(0, 0, 0);
  const a = q.alcance ?? 12;
  sun.position.set(luz.sun[2], luz.sun[3], luz.sun[4]).multiplyScalar(4).add(c);
  sun.target.position.copy(c);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -a, right: a, top: a, bottom: -a, near: 0.1, far: 90 });
  s.add(sun, sun.target);
  for (const g of gs) {
    const m = new THREE.Mesh(g, luz.toon ? toon : mat);
    m.castShadow = m.receiveShadow = true;
    s.add(m);
    if (luz.noite) {
      const l = acesas(g);
      if (l) {
        const z = new THREE.Mesh(
          l,
          new THREE.MeshBasicMaterial({
            color: '#ffd27a',
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          }),
        );
        s.add(z);
      }
    }
  }
  depois?.(s);
  renderer.setSize(q.w * 2, q.h * 2, false);
  renderer.render(s, q.cam);
  const cv = document.createElement('canvas');
  cv.width = q.w * 2;
  cv.height = q.h * 2;
  const x = cv.getContext('2d')!;
  if (luz.ceu) {
    const g = x.createLinearGradient(0, 0, 0, q.h * 1.3);
    luz.ceu.forEach((k, i) => g.addColorStop(i / (luz.ceu!.length - 1), k));
    x.fillStyle = g;
    x.fillRect(0, 0, cv.width, cv.height);
  }
  x.drawImage(renderer.domElement, 0, 0);
  if (luz.toon) {
    // Traço preto: as arestas, engrossadas com quatro passadas de meio ponto.
    const t = new THREE.Scene();
    const tapa = new THREE.MeshBasicMaterial({
      colorWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const l = new THREE.LineBasicMaterial({ color: '#1a1420' });
    for (const g of gs)
      t.add(new THREE.Mesh(g, tapa), new THREE.LineSegments(new THREE.EdgesGeometry(g, 24), l));
    renderer.render(t, q.cam);
    for (const [i, j] of [
      [-1, 0],
      [1, 0],
      [0, 1],
      [0, -1],
      [0, 0],
    ] as const)
      x.drawImage(renderer.domElement, i, j);
  }
  if (!q.corte) return cv.toDataURL('image/webp', q.qual ?? 0.8);
  const [cx, cy, cw, ch] = q.corte.map((n) => n * 2) as [number, number, number, number];
  const p = document.createElement('canvas');
  p.width = cw;
  p.height = ch;
  p.getContext('2d')!.drawImage(cv, -cx, -cy);
  return p.toDataURL('image/webp', q.qual ?? 0.8);
}
/** Câmera do mapa: `u` pontos da tela por casa. */
function doAlto(w: number, h: number, u: number, alvo: THREE.Vector3, dir = DIRS.i) {
  const c = new THREE.OrthographicCamera(-w / 2 / u, w / 2 / u, h / 2 / u, -h / 2 / u, 0.1, 200);
  c.position.copy(alvo).addScaledVector(dir, 60);
  c.lookAt(alvo);
  c.updateMatrixWorld();
  return c;
}
const naTela = (p: THREE.Vector3, c: THREE.Camera, w: number, h: number) => {
  const v = p.clone().project(c);
  return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h] as const;
};
const TAM = 5;
/** Quarteirões de 4 × 4 com ruas em volta. O lote da obra fica no quarteirão do meio. */
function bairro(n = 4) {
  semente = 11;
  const chao = new Mb();
  const l: G[] = [];
  const poe = (k: string, x: number, z: number, m = 0) =>
    l.push(modelGeometry(k, m).clone().translate(x, 0, z));
  const a = -n * TAM;
  const b = (n + 1) * TAM;
  chao.box(b - a, 0.1, b - a, C.grass, (a + b) / 2, -0.1, (a + b) / 2);
  const rua = (v: number) => ((v % TAM) + TAM) % TAM === 4;
  for (let x = a; x < b; x++)
    for (let z = a; z < b; z++)
      if (rua(x) || rua(z)) poe('rua', x, z, rua(x) && rua(z) ? 15 : rua(x) ? 5 : 10);
  const grandes = [
    'escola',
    'mercado',
    'ministerio',
    'parque',
    'residencial',
    'banco_central',
    'museu',
    'coreto',
    'universidade',
    'feira',
    'laboratorio',
    'tribunal',
    'residencial',
    'creche',
    'pronto_socorro',
  ];
  let g = 0;
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const [ox, oz] = [i * TAM, j * TAM];
      const uso = Array.from({ length: 4 }, () => [false, false, false, false]);
      const cabe = (k: string, x: number, z: number) => {
        const q = worldKind(k)!;
        if (x + q.w > 4 || z + q.h > 4) return false;
        for (let u = 0; u < q.w; u++) for (let v = 0; v < q.h; v++) if (uso[x + u]![z + v]) return false;
        for (let u = 0; u < q.w; u++) for (let v = 0; v < q.h; v++) uso[x + u]![z + v] = true;
        poe(k, ox + x, oz + z);
        return true;
      };
      if (!i && !j) for (let u = 0; u < 3; u++) for (let v = 1; v < 3; v++) uso[u]![v] = true;
      else cabe(grandes[g++ % grandes.length]!, rnd() > 0.5 ? 0 : 1, rnd() > 0.5 ? 0 : 2);
      for (let x = 0; x < 4; x++)
        for (let z = 0; z < 4; z++) {
          if (uso[x]![z]) continue;
          const r = rnd();
          if (r < 0.34) cabe(r < 0.18 ? 'casa' : 'sobrado', x, z);
          else if (r < 0.44) cabe('loja', x, z);
          else if (r < 0.52) cabe('flores', x, z);
          else chao.tree(ox + x + 0.3 + rnd() * 0.4, oz + z + 0.3 + rnd() * 0.4, 1.2 + rnd() * 0.5);
        }
    }
  const carros = [S.taxi, S.ambulance, S.coletor, S.onibusNovo];
  for (let i = 0; i < 26; i++) {
    const v = (Math.floor(rnd() * (2 * n + 1)) - n) * TAM + 4.36;
    const t = a + rnd() * (b - a);
    const c = carros[i % 4]!().build().scale(0.8, 0.8, 0.8);
    l.push(i % 2 ? c.translate(t, 0.04, v) : c.rotateY(-Math.PI / 2).translate(v, 0.04, t));
  }
  chao.box(2.9, 0.05, 1.9, C.sand, 1.5, 0, 2);
  return { chao: chao.build(), l };
}
/** O posto de saúde no lote, do tamanho do mapa. */
const LOTE = V(1.5, 0.05, 2);
const etapas = () =>
  stages('posto_saude', 8, [3, 6, 7, 8]).map((s) => {
    const p = (g: G) => g.scale(1.45, 1.45, 1.45).translate(LOTE.x, LOTE.y, LOTE.z);
    return { all: p(s.all), add: s.add && p(s.add) };
  });
/** Onde a obra aparece na tela: só esse pedaço muda de um dia para o outro. */
const CORTE = [40, 230, 340, 250] as const;
function cidade(luz: Luz) {
  const { chao, l } = bairro();
  const gs = [chao, ...l];
  const st = etapas();
  const [w, h] = [390, 720];
  const alto = doAlto(w, h, luz.toon ? 60 : 44, V(1.8, 0, 1));
  const perto = doAlto(w, h, 74, V(1.5, 0.2, 2.5));
  const out: Record<string, string> = {};
  out.casa = cena([...gs, st[3]!.all], { w, h, cam: alto, luz, alcance: 14 });
  // A obra: uma cena por dia, e só a peça nova, para ela cair no lugar.
  st.forEach(
    (s, i) =>
      (out[`obra${i}`] = cena([...gs, s.all], {
        w,
        h,
        cam: perto,
        luz,
        alcance: 9,
        qual: 0.76,
        corte: i ? CORTE : undefined,
      })),
  );
  st.forEach((s, i) => {
    if (s.add)
      out[`mais${i}`] = cena([s.add], {
        w,
        h,
        cam: perto,
        luz: { ...luz, ceu: undefined },
        alcance: 9,
        qual: 0.85,
        corte: CORTE,
      });
  });
  return { img: out, lote: naTela(LOTE, perto, w, h) };
}
function tarde() {
  semente = 23;
  const luz: Luz = { ...TARDE, ceu: ['#4b3a86', '#b2508f', '#ff8d6b', '#ffd08a'] };
  const y = (x: number, z: number) =>
    Math.sin(x * 0.4) * 0.35 + Math.cos(z * 0.5 + x * 0.2) * 0.3 + Math.max(0, (-z - 15) / 6) * 1.6;
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const pt = Array.from({ length: 34 }, (_, j) =>
    Array.from({ length: 30 }, (_, i) => {
      const x = (i - 15) * 1.5 + (rnd() - 0.5) * 0.8;
      const z = 9 - j * 1.3 + (rnd() - 0.5) * 0.7;
      return V(x, y(x, z), z);
    }),
  );
  for (let j = 0; j < 33; j++)
    for (let i = 0; i < 29; i++) {
      const [p, q, r, s] = [pt[j]![i]!, pt[j]![i + 1]!, pt[j + 1]![i]!, pt[j + 1]![i + 1]!];
      for (const t of [
        [p, q, r],
        [q, s, r],
      ]) {
        c.set(['#5fae86', '#57a37d', '#6cb98f'][Math.floor(rnd() * 3)]!);
        for (const v of t) {
          pos.push(v.x, v.y, v.z);
          col.push(c.r, c.g, c.b);
        }
      }
    }
  const chao = new THREE.BufferGeometry();
  chao.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  chao.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  chao.computeVertexNormals();
  const m = new Mb();
  const at = (k: string, s: number, x: number, z: number, r = 0) =>
    m.piece(
      game(k, s)
        .rotateY(r)
        .translate(x, y(x, z) + 0.05, z),
    );
  at('escola', 3, -2.3, -3.4, 0.3);
  at('sobrado', 1.5, 1.1, -3, -0.2);
  at('casa', 1.4, 2.9, -2.2, -0.3);
  at('residencial', 2, 4.2, -6);
  at('ministerio', 2.4, 0.4, -7.4);
  at('congresso', 5, -3.6, -11, 0.1);
  at('escritorio', 1.4, 3.1, -9);
  at('residencial', 2, 5.4, -10);
  at('casa', 1.3, -4.8, -5);
  for (let i = 0; i < 60; i++) {
    const x = -12 + rnd() * 24;
    const z = 1 - rnd() * 17;
    if (Math.abs(x) < 5 && z > -12 && z < -1.2) continue;
    if (i % 2) m.pine(x, z, 2 + rnd() * 1.4, y(x, z));
    else m.tree(x, z, 2 + rnd(), y(x, z));
  }
  for (let i = 0; i < 11; i++) {
    const x = -15 + i * 3 + rnd() * 1.4;
    const h = 4.5 + rnd() * 5;
    m.cone(3 + rnd() * 1.4, h, ['#7b5a9e', '#8c639f', '#6b4f92'][i % 3]!, x, 1, -30 - rnd() * 4, 5);
    m.cone(1 + rnd() * 0.3, h * 0.3, '#ffd9c0', x, 1 + h * 0.72, -29.9, 5);
  }
  const cam = new THREE.PerspectiveCamera(40, 390 / 720, 0.1, 120);
  cam.position.set(0.6, 5.2, 11);
  cam.lookAt(0, 2.1, -6);
  cam.updateMatrixWorld();
  return cena([chao, m.build()], { w: 390, h: 720, cam, luz, alcance: 17, centro: V(0, 0, -7) }, (s) => {
    const sol = new THREE.Mesh(
      new THREE.CircleGeometry(4.6, 10),
      new THREE.MeshBasicMaterial({ color: '#ffe3a1' }),
    );
    sol.position.set(3, 9, -44);
    s.add(sol);
  });
}
const cy = (a: number, b: number, h: number, n: number) => new THREE.CylinderGeometry(a, b, h, n);
/** Cidadão de corpo inteiro: cabeça grande, colete de obra e capacete. */
function heroi(o: { pele: string; cabelo: string; roupa: string; capacete?: string; braco?: number }) {
  const m = new Mb();
  const pe = (s: number) => {
    m.add(slab(0.26, 0.15, 0.4, 0.06), '#2c3442', s * 0.17, 0, 0.05);
    m.add(cy(0.13, 0.11, 0.44, 6), '#2f4a80', s * 0.16, 0.35, 0);
  };
  pe(-1);
  pe(1);
  m.add(cy(0.28, 0.26, 0.14, 8), '#24395f', 0, 0.6, 0).box(0.12, 0.08, 0.04, C.gold, 0, 0.57, 0.26);
  m.add(cy(0.34, 0.28, 0.56, 8).scale(1, 1, 0.82), o.roupa, 0, 0.94, 0);
  if (o.capacete)
    for (const s of [-1, 1])
      m.box(0.07, 0.5, 0.05, '#ffe26b', s * 0.15, 0.7, 0.245).box(
        0.07,
        0.5,
        0.05,
        '#ffe26b',
        s * 0.15,
        0.7,
        -0.27,
      );
  else
    m.add(
      poly(
        [
          [-0.12, 0.1],
          [0.12, 0.1],
          [0, -0.12],
        ],
        0.03,
        0,
      ),
      C.white,
      0,
      1.12,
      0.27,
    ).add(new THREE.OctahedronGeometry(0.045), C.gold, 0.17, 1.02, 0.27);
  m.add(cy(0.1, 0.12, 0.12, 6), o.pele, 0, 1.26, 0);
  const cab = new THREE.IcosahedronGeometry(0.36, 1).scale(1, 0.98, 0.94);
  m.add(cab, o.pele, 0, 1.6, 0);
  m.add(new THREE.OctahedronGeometry(0.06), o.pele, 0, 1.55, 0.35);
  for (const s of [-1, 1]) {
    m.add(new THREE.BoxGeometry(0.06, 0.09, 0.03), '#22242c', s * 0.13, 1.63, 0.325);
    m.add(new THREE.BoxGeometry(0.12, 0.03, 0.03), o.cabelo, s * 0.13, 1.73, 0.33);
    m.add(new THREE.IcosahedronGeometry(0.07, 0), o.pele, s * 0.35, 1.58, 0);
  }
  m.add(new THREE.BoxGeometry(0.14, 0.03, 0.03), '#8c3b34', 0, 1.44, 0.315);
  if (o.capacete) {
    m.add(new THREE.SphereGeometry(0.4, 9, 4, 0, 6.3, 0, 1.57), o.capacete, 0, 1.72, 0).add(
      cy(0.46, 0.48, 0.05, 9),
      o.capacete,
      0,
      1.73,
      0.05,
    );
    m.box(0.1, 0.1, 0.76, '#ffe26b', 0, 2.05, 0);
  } else m.add(new THREE.IcosahedronGeometry(0.4, 1).scale(1, 0.72, 1), o.cabelo, 0, 1.82, -0.06);
  // Braço esquerdo na cintura, direito erguido ou solto.
  m.add(cy(0.09, 0.1, 0.36, 6).rotateZ(0.7), o.roupa, -0.42, 1.04, 0).add(
    cy(0.075, 0.085, 0.3, 6).rotateZ(-0.8),
    o.pele,
    -0.43,
    0.8,
    0.04,
  );
  const b = o.braco ?? 0;
  const j = V(0.36, 1.12, 0);
  const d = V(Math.cos(b), Math.sin(b), 0.1).normalize();
  const reta = (g: G) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d));
  const e = j.clone().addScaledVector(d, 0.17);
  const f = j.clone().addScaledVector(d, 0.46);
  const p = j.clone().addScaledVector(d, 0.66);
  m.add(reta(cy(0.09, 0.1, 0.36, 6)), o.roupa, e.x, e.y, e.z).add(
    reta(cy(0.075, 0.085, 0.3, 6)),
    o.pele,
    f.x,
    f.y,
    f.z,
  );
  m.add(new THREE.IcosahedronGeometry(0.11, 0), o.pele, p.x, p.y, p.z);
  return { m, mao: p };
}
const obreiro = () => {
  const { m, mao } = heroi({
    pele: '#a86b45',
    cabelo: '#2a2023',
    roupa: '#f08a3c',
    capacete: C.gold,
    braco: 1.05,
  });
  m.add(cy(0.035, 0.04, 0.8, 6).rotateZ(0.25), C.wood, mao.x - 0.06, mao.y + 0.16, mao.z).add(
    slab(0.44, 0.18, 0.18, 0.05).rotateZ(0.25),
    C.metal,
    mao.x - 0.16,
    mao.y + 0.5,
    mao.z,
  );
  return m;
};
const prefeita = () => heroi({ pele: '#c98d62', cabelo: '#4a2a1c', roupa: '#c2493c', braco: 0.55 }).m;

function gabinete() {
  semente = 41;
  const m = new Mb();
  const parede = '#3f7f86';
  // Chão de tábuas, tapete e as duas paredes, com a janela para a cidade.
  for (let i = 0; i < 12; i++)
    m.box(0.62, 0.1, 15, ['#c08a57', '#b57f4e', '#c99462'][i % 3]!, -3.4 + i * 0.62, -0.1, 3.5);
  m.add(slab(4.4, 0.04, 3, 0.5), '#b8483e', 0, 0, 0.9).add(slab(4, 0.05, 2.6, 0.45), '#d86a55', 0, 0, 0.9);
  m.box(7.6, 1.6, 0.2, parede, 0, 0, -2.6)
    .box(7.6, 5, 0.2, parede, 0, 4.4, -2.6)
    .box(1.75, 2.9, 0.2, parede, -2.9, 1.55, -2.6)
    .box(1.75, 2.9, 0.2, parede, 2.9, 1.55, -2.6);
  m.box(7.6, 0.24, 0.3, '#f0e2c4', 0, 0, -2.5)
    .box(4.3, 0.18, 0.5, '#f0e2c4', 0, 1.5, -2.5)
    .box(4.3, 0.16, 0.36, '#f0e2c4', 0, 4.36, -2.5);
  for (const x of [-2.06, 0, 2.06]) m.box(0.13, 2.9, 0.3, '#f0e2c4', x, 1.6, -2.5);
  for (const s of [-1, 1])
    m.add(
      poly(
        [
          [0, 0],
          [0.55, 0],
          [0.42, 1.4],
          [0.6, 3],
          [0, 3],
        ],
        0.16,
        0.02,
      ).scale(-s, 1, 1),
      '#d6a63a',
      s * 2.5,
      1.45,
      -2.3,
    );
  // Mesa, com a maquete da obra, carimbos e luminária.
  m.add(slab(3.5, 0.16, 1.5, 0.14), '#8a5530', 0, 1.02, 0.7);
  m.box(0.8, 1.02, 1.2, '#74451f', -1.2, 0, 0.7)
    .box(0.8, 1.02, 1.2, '#74451f', 1.2, 0, 0.7)
    .box(1.6, 0.7, 0.1, '#74451f', 0, 0.3, 0.9);
  for (const s of [-1.2, 1.2])
    for (const y of [0.2, 0.58])
      m.box(0.62, 0.3, 0.05, '#8f5c34', s, y, 1.31).box(0.16, 0.05, 0.05, C.gold, s, y + 0.14, 1.35);
  m.piece(game('posto_saude', 1.5).translate(0, 1.2, 0.72));
  m.add(slab(0.5, 0.05, 0.62, 0.05).rotateY(0.2), C.white, 1.25, 1.18, 0.85);
  for (const [c, x, z] of [
    [C.leaf, 1.1, 0.4],
    [C.red, 1.45, 0.42],
  ] as const)
    m.box(0.22, 0.1, 0.16, c, x, 1.18, z)
      .add(cy(0.05, 0.07, 0.16, 6), c, x, 1.36, z)
      .ball(0.08, c, x, 1.47, z);
  m.add(cy(0.16, 0.2, 0.06, 7), C.gold, -1.35, 1.21, 0.5)
    .add(cy(0.025, 0.025, 0.5, 5), C.gold, -1.35, 1.46, 0.5)
    .add(cy(0.12, 0.26, 0.24, 7), '#3f9a7c', -1.35, 1.78, 0.5);
  // Urna num pedestal, caixa com capacete, estante com troféu e livros.
  m.add(slab(0.95, 0.7, 0.95, 0.1), C.stone, -2.45, 0, 1.75)
    .box(0.72, 0.56, 0.62, C.roofBlue, -2.45, 0.7, 1.75)
    .add(slab(0.84, 0.1, 0.74, 0.08), '#6d9bdc', -2.45, 1.24, 1.75)
    .box(0.44, 0.02, 0.09, C.dark, -2.45, 1.34, 1.75);
  m.add(gemStar(0.17, 0.05), C.gold, -2.45, 0.98, 2.07);
  m.box(0.95, 0.62, 0.8, '#5f7a4a', 2.4, 0, 1.9)
    .add(slab(1.02, 0.1, 0.86, 0.06), '#46603a', 2.4, 0.6, 1.9)
    .add(new THREE.SphereGeometry(0.33, 8, 4, 0, 6.3, 0, 1.57), '#7b9a5c', 2.4, 0.74, 1.9)
    .add(cy(0.38, 0.4, 0.05, 8), '#6b884f', 2.4, 0.74, 1.94);
  m.box(1.3, 3, 0.5, '#8a5530', -2.75, 0, -2.1);
  for (const y of [0.12, 1.05, 1.98]) {
    m.box(1.14, 0.8, 0.06, '#5d3717', -2.75, y, -1.86);
    let x = -3.24;
    for (let i = 0; i < 6; i++) {
      const w = 0.1 + rnd() * 0.07;
      if (y < 1.9 || i < 3)
        m.box(
          w,
          0.42 + rnd() * 0.24,
          0.3,
          [C.red, C.roofBlue, C.gold, C.roofTeal, C.cream][i % 5]!,
          x + w / 2,
          y,
          -1.72,
        );
      x += w + 0.03;
    }
  }
  m.add(cy(0.17, 0.07, 0.24, 7), C.gold, -2.4, 2.32, -1.7).add(
    cy(0.07, 0.12, 0.2, 6),
    C.goldDark,
    -2.4,
    2.1,
    -1.7,
  );
  m.add(cy(0.26, 0.2, 0.36, 7), '#d97b4f', 2.75, 0.18, -1.7);
  for (let i = 0; i < 7; i++)
    m.add(
      new THREE.IcosahedronGeometry(0.32 - i * 0.02, 0),
      i % 2 ? C.leaf : C.leafDark,
      2.75 + Math.sin(i * 2) * 0.24,
      0.62 + i * 0.17,
      -1.7 + Math.cos(i * 2) * 0.2,
    );
  // Retrato do cidadão e a medalha na parede.
  m.box(0.9, 1.1, 0.08, C.goldDark, 2.85, 2.7, -2.46).box(0.74, 0.94, 0.09, '#8fd0ea', 2.85, 2.78, -2.45);
  m.add(new THREE.IcosahedronGeometry(0.2, 1), '#a86b45', 2.85, 3.3, -2.38)
    .add(cy(0.14, 0.3, 0.3, 7), C.roofBlue, 2.85, 2.94, -2.38)
    .add(new THREE.IcosahedronGeometry(0.215, 1).scale(1, 0.6, 1), '#2a2023', 2.85, 3.42, -2.4);
  // A cidade lá fora.
  const f = new Mb().box(40, 0.1, 24, C.grass, 0, -0.4, -16);
  for (const [k, s, x, z] of [
    ['congresso', 4.4, 0.1, -9.5],
    ['escola', 2.4, -2.7, -6],
    ['sobrado', 1.1, -0.9, -5],
    ['casa', 1, 0.5, -4.7],
    ['ministerio', 1.9, 2.2, -5.9],
    ['residencial', 1.8, -5, -11],
    ['residencial', 1.8, 4.6, -11],
  ] as const)
    f.piece(game(k, s).translate(x, 0, z));
  for (let i = 0; i < 34; i++) f.tree(-9 + rnd() * 18, -4.4 - rnd() * 12, 1.4 + rnd() * 0.8);
  for (let i = 0; i < 7; i++)
    f.cone(3.4, 3 + rnd() * 3, i % 2 ? '#7fb3a4' : '#6fa596', -12 + i * 4, -0.4, -26, 5);
  const cam = new THREE.PerspectiveCamera(50, 390 / 720, 0.1, 100);
  cam.position.set(0, 5.4, 12.2);
  cam.lookAt(0, 2.2, -0.6);
  cam.updateMatrixWorld();
  const luz: Luz = { ...DIA, sun: ['#ffe8c4', 2.1, -2.6, 5, 5.2], ceu: ['#6fc0ec', '#d8f0f5'] };
  const pontos = Object.fromEntries(
    Object.entries({
      mundo: V(0, 3, -2.5),
      obra: V(0, 1.7, 0.8),
      governo: V(-2.45, 1.1, 1.9),
      conflito: V(2.4, 0.7, 2),
      estudo: V(-2.75, 1.7, -1.8),
      cidadao: V(2.85, 3.2, -2.4),
      despacho: V(1.28, 1.35, 0.6),
    }).map(([k, p]) => [k, naTela(p, cam, 390, 720)]),
  );
  return {
    img: cena([facet(m.build(), 0.025), f.build()], {
      w: 390,
      h: 720,
      cam,
      luz,
      alcance: 11,
      centro: V(0, 0, -2),
    }),
    pontos,
  };
}
/** O caminho do dia: estrada em curvas com um lugar em cada parada. */
const PARADAS: [string, number, number, number][] = [
  ['escola', 105, 1200, 1.9],
  ['estadio', 285, 1040, 1.9],
  ['fabrica', 105, 880, 1.7],
  ['mercado', 285, 715, 1.8],
  ['quartel', 105, 550, 2],
  ['congresso', 285, 385, 1.9],
  ['casa_grande', 105, 225, 1.5],
];
function jornada() {
  semente = 77;
  const [w, h, u] = [390, 1360, 74];
  const dir = V(0, 0.8, 0.6);
  const cam = doAlto(w, h, u, V(0, 0, 0), dir);
  const chao = (px: number, py: number) => V((px - w / 2) / u, 0, (py - h / 2) / u / 0.8);
  const m = new Mb();
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const grade = Array.from({ length: 34 }, (_, j) =>
    Array.from({ length: 13 }, (_, i) =>
      V(
        (i - 6) * 0.62 + (rnd() - 0.5) * 0.36,
        (rnd() - 0.5) * 0.16 - 0.1,
        (j - 17) * 0.7 + (rnd() - 0.5) * 0.4,
      ),
    ),
  );
  for (let j = 0; j < 33; j++)
    for (let i = 0; i < 12; i++) {
      const [p, q, r, s] = [grade[j]![i]!, grade[j]![i + 1]!, grade[j + 1]![i]!, grade[j + 1]![i + 1]!];
      // O clima muda pelo caminho: campo, areia e, no alto, o campo florido.
      const z = (j - 17) * 0.7;
      const tons =
        z > 2.6
          ? ['#9fd46b', '#93ca61', '#a9db78']
          : z > -2.8
            ? ['#f0d493', '#e8c983', '#f6deA4']
            : ['#7ed0b4', '#72c5a8', '#8bd9be'];
      for (const t of [
        [p, r, q],
        [q, r, s],
      ]) {
        c.set(tons[Math.floor(rnd() * 3)]!);
        for (const v of t) {
          pos.push(v.x, v.y, v.z);
          col.push(c.r, c.g, c.b);
        }
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const curva = new THREE.CatmullRomCurve3([
    chao(195, 1410),
    ...PARADAS.map(([, x, y]) => chao(x + (x < 195 ? 62 : -62), y + 42)),
    chao(195, 120),
    chao(195, -60),
  ]);
  const faixa = (l: number, y: number, a: number, b: number, cor: string) => {
    const p: number[] = [];
    const N = Math.max(2, Math.round((b - a) * 90));
    for (let i = 0; i < N; i++) {
      const [s, t] = [a + ((b - a) * i) / N, a + ((b - a) * (i + 1)) / N];
      const q = [s, t].flatMap((k) => {
        const o = curva.getPoint(k);
        const n = curva.getTangent(k);
        return [V(o.x - n.z * l, y, o.z + n.x * l), V(o.x + n.z * l, y, o.z - n.x * l)];
      });
      for (const v of [q[0]!, q[1]!, q[2]!, q[1]!, q[3]!, q[2]!]) p.push(v.x, v.y, v.z);
    }
    const f = new THREE.BufferGeometry();
    f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    f.computeVertexNormals();
    if (f.getAttribute('normal').getY(0) < 0) {
      const v = f.getAttribute('position');
      for (let i = 0; i < v.count; i += 3) {
        const [x, yy, z] = [v.getX(i), v.getY(i), v.getZ(i)];
        v.setXYZ(i, v.getX(i + 1), v.getY(i + 1), v.getZ(i + 1));
        v.setXYZ(i + 1, x, yy, z);
      }
      f.computeVertexNormals();
    }
    m.add(f, cor, 0, 0, 0);
  };
  faixa(0.36, 0.03, 0, 1, '#fbf3dc');
  faixa(0.29, 0.05, 0, 1, '#69758a');
  for (let i = 0; i < 48; i++) faixa(0.025, 0.07, i / 48 + 0.003, i / 48 + 0.012, C.white);
  for (const [k, x, y, s] of PARADAS) {
    const p = chao(x, y - 12);
    m.add(cy(1.02, 1.08, 0.12, 8).rotateY(0.39), '#fbf3dc', p.x, 0.02, p.z);
    m.piece(game(k, s * 0.94).translate(p.x, 0.09, p.z));
  }
  for (let i = 0; i < 110; i++) {
    const [x, y] = [10 + rnd() * 370, 40 + rnd() * 1300];
    const p = chao(x, y);
    const longe = PARADAS.every(([, a, b]) => Math.hypot(a - x, b - y) > 96);
    let perto = 9;
    for (let k = 0; k <= 90; k++) perto = Math.min(perto, curva.getPoint(k / 90).distanceTo(p));
    if (!longe || perto < 0.62) continue;
    if (y > 960) m.tree(p.x, p.z, 1 + rnd() * 0.5);
    else if (y > 640 && i % 3)
      m.add(new THREE.IcosahedronGeometry(0.14 + rnd() * 0.12, 0), C.stoneDark, p.x, 0.06, p.z);
    else if (y > 640)
      m.cyl(0.07, 0.08, 0.5, C.leafDark, p.x, 0, p.z, 6)
        .box(0.24, 0.08, 0.08, C.leafDark, p.x + 0.08, 0.22, p.z)
        .box(0.07, 0.2, 0.08, C.leafDark, p.x + 0.2, 0.24, p.z);
    else m.pine(p.x, p.z, 1 + rnd() * 0.5);
  }
  return cena([g, m.build()], { w, h, cam, luz: DIA, alcance: 13 });
}
/** Uma vista por área do jogo: a rua na altura dos olhos, com o prédio daquele assunto no meio. */
const VISTAS: Record<string, [string, number, number, number][]> = {
  casa: [
    ['escola', 3, -2.9, -1.6],
    ['casa', 1.5, -0.4, -0.7],
    ['sobrado', 1.5, 1.4, -1],
    ['loja', 1.5, 3.2, -0.7],
    ['residencial', 1.7, 4.9, -2],
    ['residencial', 1.7, 0.6, -3.2],
  ],
  cidade: [
    ['posto_saude', 2.2, -3.6, -1],
    ['mercado', 2.8, -0.9, -1.5],
    ['coreto', 1.5, 1.4, -0.5],
    ['museu', 2.8, 3.8, -1.6],
    ['escritorio', 1.4, 1.7, -3.2],
    ['residencial', 1.6, -5, -3],
  ],
  empresa: [
    ['fabrica', 3.2, -2.8, -1.4],
    ['armazem', 2.4, 0.4, -1.2],
    ['fazenda', 3, 3.6, -1.4],
    ['caixa_dagua', 0.9, 1.6, -2.8],
  ],
  jogos: [
    ['estadio', 3.6, -2.6, -2],
    ['feira', 2.4, 0.7, -0.8],
    ['teatro', 2.8, 3.6, -1.6],
    ['quadra', 1.8, -4.8, -0.2],
  ],
  conflito: [
    ['quartel', 5, 0, -2.2],
    ['posto_xerife', 1.6, -4.2, -0.8],
    ['armazem', 1.9, 4.3, -1],
  ],
  governo: [
    ['congresso', 4.6, 0, -2.6],
    ['tribunal', 2.4, -3.9, -1.2],
    ['banco_central', 2.3, 3.8, -1.2],
  ],
  cidadao: [
    ['casa_grande', 2.4, 0.2, -1],
    ['sobrado', 1.5, -2.2, -1],
    ['casa', 1.5, 2.6, -0.8],
    ['biblioteca', 2.4, -4.3, -1.8],
    ['universidade', 2.8, 4.8, -2.2],
  ],
};
function vista(nome: string, luz: Luz) {
  semente = 31 + nome.length * 7;
  const [w, h] = [390, 210];
  const m = new Mb();
  m.box(60, 0.1, 40, C.grass, 0, -0.1, -10);
  // Morros facetados ao fundo, a calçada e a rua na frente.
  const morro = luz.noite ? ['#26327a', '#2c3a88', '#222c6c'] : ['#8ccf9a', '#7cc08c', '#9ad8a6'];
  for (let i = 0; i < 13; i++)
    m.cone(1.9 + rnd() * 1.1, 1.5 + rnd() * 1.5, morro[i % 3]!, -10.8 + i * 1.8, 0, -9 - rnd() * 2, 5);
  m.box(40, 0.05, 0.5, '#f1e7cf', 0, 0, 0.75).box(40, 0.03, 1.5, '#69758a', 0, 0, 1.75);
  for (let i = 0; i < 16; i++) m.box(0.42, 0.02, 0.07, C.white, -8 + i * 1.05, 0.03, 1.72);
  const l: G[] = [];
  for (const [k, s, x, z] of VISTAS[nome]!) {
    let g: G;
    try {
      g = game(k, s);
    } catch {
      g = game('sobrado', s * 0.6);
    }
    l.push(g.translate(x, 0, z));
  }
  for (let i = 0; i < 22; i++) {
    const [x, z] = [-6.4 + rnd() * 12.8, -3.6 - rnd() * 2.4];
    if (i % 2) m.pine(x, z, 2.3 + rnd());
    else m.tree(x, z, 2 + rnd());
  }
  for (const x of [-5.5, -1.7, 2.3, 5.4]) m.tree(x + rnd() * 0.3, 0.3, 1.5);
  const carros = [S.taxi, S.onibusNovo, S.coletor, S.ambulance];
  [-3.2, 2.4].forEach((x, i) =>
    l.push(
      carros[(nome.length + i * 3) % 4]!()
        .build()
        .scale(1.1, 1.1, 1.1)
        .translate(x, 0.04, 1.5 + i * 0.45),
    ),
  );
  const cam = new THREE.PerspectiveCamera(20, w / h, 0.1, 120);
  cam.position.set(0, 3.1, 14.5);
  cam.lookAt(0, 1.62, 0);
  cam.updateMatrixWorld();
  return cena([m.build(), ...l], { w, h, cam, luz, alcance: 10, qual: 0.78 }, (cen) => {
    if (luz.noite) {
      const lua = new THREE.Mesh(
        new THREE.CircleGeometry(0.75, 9),
        new THREE.MeshBasicMaterial({ color: '#ffe9a8' }),
      );
      lua.position.set(4.6, 4.6, -12);
      cen.add(lua);
      const estrela = new THREE.MeshBasicMaterial({ color: '#cdd6ff' });
      for (let i = 0; i < 26; i++) {
        const e = new THREE.Mesh(new THREE.CircleGeometry(0.035 + rnd() * 0.03, 4), estrela);
        e.position.set(-9 + rnd() * 18, 3 + rnd() * 4, -13);
        cen.add(e);
      }
    } else {
      const nuvem = new Mb();
      for (const [x, y] of [
        [-4.6, 4.5],
        [1.4, 5.1],
        [5.4, 4.3],
      ] as const)
        for (const [i, r] of [0.42, 0.62, 0.45].entries())
          nuvem.add(new THREE.IcosahedronGeometry(r, 0), C.white, x + (i - 1) * 0.62, y, -12);
      cen.add(new THREE.Mesh(nuvem.build(), mat));
    }
  });
}
const vistas = (luz: Luz) => ({
  img: Object.fromEntries(Object.keys(VISTAS).map((n) => [n, vista(n, luz)])),
});
/** O chão da arena: praça em perspectiva, com a cidade em volta e luz de fim de tarde. */
function arena() {
  semente = 9;
  const m = new Mb();
  m.add(cy(30, 30, 0.1, 24), '#5a4bc0', 0, -0.35, -4);
  m.add(cy(3.7, 3.9, 0.3, 10), '#8f7bf0', 0, -0.15, 0)
    .add(cy(3.1, 3.3, 0.16, 10), '#ffd23f', 0, 0.06, 0)
    .add(cy(2.9, 3, 0.18, 10), '#a996ff', 0, 0.09, 0);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.283 + 0.314;
    m.add(
      slab(0.7, 0.05, 0.3, 0.06).rotateY(-a + 1.57),
      '#ffd23f',
      Math.cos(a) * 2.45,
      0.18,
      Math.sin(a) * 2.45,
    );
  }
  const k = [
    'residencial',
    'ministerio',
    'escritorio',
    'escola',
    'banco_central',
    'residencial',
    'escritorio',
    'museu',
    'tribunal',
  ];
  k.forEach((q, i) =>
    m.piece(
      game(q, 2.6)
        .scale(1, 1.5, 1)
        .translate(-9.6 + i * 2.4, 0, -6.5 - (i % 2) * 2),
    ),
  );
  for (let i = 0; i < 24; i++) m.tree(-9 + rnd() * 18, -4.2 - rnd() * 0.8, 1 + rnd() * 0.5);
  for (const s of [-1, 1])
    m.cyl(0.05, 0.06, 4.2, C.white, s * 2.3 - 0.3, 0, -2.6, 6).box(
      0.9,
      1.4,
      0.05,
      s < 0 ? '#ff5d73' : '#21c7b7',
      s * 2.3 + 0.15,
      2.7,
      -2.6,
    );
  const cam = new THREE.PerspectiveCamera(46, 390 / 720, 0.1, 100);
  cam.position.set(0, 3.6, 12.6);
  cam.lookAt(0, 2.3, 0);
  cam.updateMatrixWorld();
  const luz: Luz = {
    hemi: ['#c9b8ff', '#4b3aa8', 1.8],
    sun: ['#ffd9a8', 2, -4, 5, 4],
    ceu: ['#2d1f86', '#6a45d8', '#ff7fa8'],
  };
  return {
    img: cena([m.build()], { w: 390, h: 720, cam, luz, alcance: 12 }),
    pe: naTela(V(0, 0.2, 0.3), cam, 390, 720),
  };
}
const avulsas = () => {
  const out: Record<string, { w: number; h: number; url: string }> = {};
  const faz = (n: string, g: G, d: Dir, w: number) => (out[n] = shoot(facet(g, 0.035), d, w));
  faz('obreiro', obreiro().build(), 'q', 210);
  faz('prefeita', prefeita().build(), 'q', 170);
  (['escola', 'museu', 'fabrica', 'ministerio', 'quartel', 'praca'] as const).forEach((k) =>
    faz(`t_${k}`, area(k, 3, k === 'ministerio' ? 1.2 : 1.34).build(), 'i', 250),
  );
  faz('t_obra', area('site:posto_saude:1', 3).build(), 'i', 250);
  faz('t_congresso', area('congresso', 2, 1.4).build(), 'i', 250);
  const mo = new Mb();
  coin(mo);
  mo.add(gemStar(0.27, 0.08), C.white, 0, 0, 0.13);
  faz('moeda', mo.build(), 'q', 44);
  return out;
};
Object.assign(window, {
  cenas: {
    dia: () => cidade(DIA),
    noite: () => cidade(NOITE),
    gibi: () => cidade(GIBI),
    tarde: () => ({ img: { casa: tarde() } }),
    gabinete: () => ((q) => ({ ...q, img: { casa: q.img } }))(gabinete()),
    jornada: () => ({ img: { casa: jornada() } }),
    vista_dia: () => vistas({ ...DIA, ceu: ['#8fd0f7', '#d9eefc', '#d9eefc'] }),
    vista_noite: () => vistas({ ...NOITE, ceu: ['#0b0f33', '#232c74', '#3a4596'] }),
    arena: () => ((q) => ({ ...q, img: { casa: q.img } }))(arena()),
  },
  avulsas,
});
document.title = 'pronto';
