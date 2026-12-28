// Fotos das publicações automáticas do governo (doc 57): uma por obra, uma por pesquisa e o resumo.
// Com `?ver=1..3`, mostra o pátio e o avião da faixa de cada nível do aeroporto, com o código do aplicativo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Airfield } from '../../apps/web/src/world/airfield';
import { modelGeometry } from '../../apps/web/src/world/models';
import { Banner } from '../../apps/web/src/world/plane';
import { techModel } from '../../apps/web/src/world/tech-models';
import { COUNTRIES } from '../../packages/shared/src/port';
import { SEED_TECHS } from '../../packages/shared/src/research';
import { techProp } from '../../packages/shared/src/tech-props';
import { TOWN_WORKS } from '../../packages/shared/src/town';
import { worldKind } from '../../packages/shared/src/world';
import { box, cam, city, light, look, put, renderer, scene, sky } from './kit';

cam.far = 400;
const C = document.getElementById('c') as HTMLCanvasElement;
const limpa = () => {
  scene.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (g?.userData.solta) g.dispose();
  });
  scene.clear();
};
const solta = (g: THREE.BufferGeometry) => ((g.userData.solta = true), g);
const junta = (l: THREE.BufferGeometry[]) => {
  const m = new THREE.Mesh(solta(mergeGeometries(l, false)!), city);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
};

/** O bairro em volta: rua na frente, casas e árvores atrás. O assunto ocupa [0, w] × [0, h]. */
function volta(w: number, h: number, semente: number) {
  sky('#8fcff0', '#e4f4f4');
  const v = Math.max(w, h);
  light([w / 2 + v, v * 2 + 4, h + v], v * 1.4 + 6, [w / 2, 0, h / 2]);
  put(box(400, 0.3, 400, '#8fc866', 0.02), 0, -0.165, 0);
  const l: THREE.BufferGeometry[] = [];
  const poe = (k: string, x: number, z: number, m = 0) =>
    l.push(modelGeometry(k, m).clone().translate(x, 0, z));
  const z = Math.ceil(h) + 0.25;
  for (let x = -26; x < w + 26; x++) poe('rua', x, z, 10);
  const casas = ['casa', 'sobrado', 'arvore', 'casa_grande', 'arvore', 'loja', 'arvore'];
  let i = semente;
  for (let x = -18; x < w + 18; i++) {
    const k = casas[i % casas.length]!;
    poe(k, x, -2.6 - ((i * 3) % 2) * 0.5);
    x += (worldKind(k)?.w ?? 1) + 0.7;
  }
  for (let j = 0; j < 30; j++) {
    const x = -16 + ((j * 7.7 + semente) % (w + 32));
    if (x < -0.9 || x > w + 0.2) poe('arvore', x, ((j * 1.9) % (h + 1)) - 0.6);
  }
  junta(l);
}
/** `alto`: até onde vai a peça. A câmera enquadra o assunto inteiro. */
function mira(w: number, h: number, alto: number) {
  const r = Math.hypot(w, h * 0.8, alto * 1.3) / 2 + 0.35;
  const d = (r / Math.sin((26 * Math.PI) / 360)) * 0.82;
  const dir = new THREE.Vector3(0.42, 0.52, 1).normalize().multiplyScalar(d);
  const t = [w / 2, Math.min(alto * 0.36, 0.9), h / 2];
  look([t[0]! + dir.x, t[1]! + dir.y, t[2]! + dir.z], t, 26);
}
const topo = (g: THREE.BufferGeometry) => (g.computeBoundingBox(), g.boundingBox!.max.y);

const PEDIDOS = COUNTRIES.slice(0, 3).map((c) => ({ id: c.id, country: c.id }));
function patio(nivel: number) {
  const a = new Airfield(city);
  a.set({ x: 0, y: 0 }, nivel, PEDIDOS);
  return a;
}
function obra(kind: string, n: number) {
  const k = worldKind(kind)!;
  volta(k.w, k.h, n);
  const g = modelGeometry(kind).clone();
  junta([g]);
  const nivel = Number(kind.match(/^aeroporto(?:_(\d))?$/)?.[1] ?? 1);
  if (kind.startsWith('aeroporto')) {
    scene.add(patio(nivel).group);
    look([20.5, 9.6, 19], [12.6, 0, 4.1], 32);
  } else mira(Math.min(k.w, 18), k.h, topo(g));
}
function pesquisa(id: string, n: number) {
  const p = techProp(id)!;
  volta(p.w, p.h, n);
  const m = techModel(id)!;
  let alto = topo(m.still);
  junta([m.still.clone()]);
  for (const x of m.movers) {
    const o = put(new THREE.Mesh(x.geo, city), ...x.at);
    x.move(o, 9);
    alto = Math.max(alto, Math.min(o.position.y + 0.2, 3));
  }
  mira(p.w, p.h, alto);
}
function resumo() {
  volta(9, 5, 1);
  const l: THREE.BufferGeometry[] = [];
  for (const [k, x, z] of [
    ['posto_saude', 0.2, 0.3],
    ['feira', 3, 0.4],
    ['creche', 6, 0.3],
    ['coreto', 0.6, 2.7],
    ['caixa_dagua', 3.6, 2.8],
    ['posto_xerife', 6.2, 2.8],
  ] as const)
    l.push(modelGeometry(k).clone().translate(x, 0, z));
  junta(l);
  mira(8.4, 5, 2);
}

const foto = () => {
  renderer.render(scene, cam);
  return C.toDataURL('image/webp', 0.72);
};
const fotos: Record<string, () => void> = { resumo };
TOWN_WORKS.forEach((w, i) => (fotos[`work-${w.id}`] = () => obra(w.kind, i * 3)));
SEED_TECHS.forEach((t, i) => {
  if (techProp(t.id)) fotos[`tech-${t.id}`] = () => pesquisa(t.id, i * 2 + 1);
});

Object.assign(window, {
  nomes: Object.keys(fotos),
  tira: (n: string) => {
    limpa();
    fotos[n]!();
    return foto();
  },
  /** O pátio de um nível, com três pedidos, e a faixa passando. */
  nivel: (n: number, sair = 0) => {
    limpa();
    volta(29, 9, 2);
    junta([modelGeometry(n > 1 ? `aeroporto_${n}` : 'aeroporto').clone()]);
    const a = patio(n);
    if (sair) {
      a.set({ x: 0, y: 0 }, n, PEDIDOS.slice(1));
      a.update(0);
      a.update(sair);
    }
    scene.add(a.group);
    look([20.5, 9.6, 19], [12.6, 0, 4.1], 32);
    return foto();
  },
  /** A foto da tela do Aeroporto. */
  cena: (n: number) => {
    limpa();
    sky('#8fcff0', '#e4f4f4');
    light([24, 20, 20], 18, [11, 0, 4]);
    junta([modelGeometry(`cena:aeroporto:${n}:${PEDIDOS.map((p) => p.id).join('+')}`).clone()]);
    look([19, 9.6, 19], [11.6, 0, 4.1], 32);
    return foto();
  },
  faixa: (n: number) => {
    limpa();
    sky('#8fcff0', '#e4f4f4');
    light([4, 8, 6], 8);
    const o = new THREE.OrthographicCamera(-10, 10, 7.5, -7.5, 0.1, 400);
    o.position.set(90, 120, 90);
    o.lookAt(0, 0, 0);
    o.updateMatrixWorld();
    const b = new Banner(city);
    b.setLevel(n);
    b.set(5, [{ id: 'x', text: 'VOTE NA PRÓXIMA OBRA', route: null }]);
    b.launch();
    b.update(0, 0.01, o, new THREE.Vector3(), true);
    b.update(13, 13, o, new THREE.Vector3(), true);
    scene.add(b.group);
    renderer.render(scene, o);
    return C.toDataURL('image/webp', 0.8);
  },
});
document.title = 'pronto';
