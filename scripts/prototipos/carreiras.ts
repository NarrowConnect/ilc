// Cenas dos doze jogos de carreira (doc 41, seção 8): dois por carreira.
import * as THREE from 'three';
import { C } from '../../apps/web/src/world/models';
import {
  anel,
  ball,
  box,
  caminhao3d,
  cap,
  cyl,
  F,
  hud,
  ico,
  light,
  look,
  mat,
  mesh,
  model,
  person,
  placa,
  put,
  simbolo,
  sky,
  tex,
  viga,
} from './kit';

const pausa = `<div class="p i">${ico('Pause')}</div>`;
const relogio = (t: string) => `<div class="p">${ico('Timer')}<b>${t}</b></div>`;
const topo = (a: string, b: string) => `<div class="top">${pausa}${a}<div class="grow"></div>${b}</div>`;
const brilho = (c: string, o = 1) =>
  new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o });

/** Sala com janela larga ao fundo, por onde aparece a cidade. */
function sala(parede: string, piso: string, janela = true) {
  put(box(30, 0.2, 14, piso), 0, -2.9, 0);
  if (!janela) return void put(box(30, 16, 0.3, parede), 0, 3, -4);
  put(box(30, 5, 0.3, parede), 0, -0.6, -4);
  put(box(30, 5, 0.3, parede), 0, 8.6, -4);
  for (const x of [-2.3, 2.3]) put(box(0.22, 4.4, 0.34, C.white), x, 4, -3.95);
  put(box(30, 0.2, 0.6, C.white), 0, 1.9, -3.85);
}
/** Papel inclinado sobre a mesa. */
function papel(w: number, d: number, x: number, y: number, z: number, r: number, t: THREE.Texture, a = 0.6) {
  const g = new THREE.Group();
  put(box(w, 0.03, d, '#e8e2d4', 0.012), 0, 0, 0, g);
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
  put(g, x, y, z).rotation.set(a, r, 0);
}
const frasco = (c: string | null, s: string | null, k = 1) => {
  const g = new THREE.Group();
  const perfil = [
    [0, 0],
    [0.3, 0],
    [0.34, 0.06],
    [0.33, 0.14],
    [0.13, 0.5],
    [0.12, 0.72],
    [0.16, 0.75],
    [0.16, 0.8],
  ].map(([a, b]) => new THREE.Vector2(a, b));
  const vidro = mat('#dff1f7', { transparent: true, opacity: 0.2, roughness: 0.12 });
  put(mesh(new THREE.LatheGeometry(perfil, 36), vidro), 0, 0, 0, g);
  if (c) {
    const l = [
      [0, 0.02],
      [0.3, 0.02],
      [0.32, 0.08],
      [0.31, 0.14],
      [0.16, 0.44],
      [0, 0.44],
    ].map(([a, b]) => new THREE.Vector2(a, b));
    put(mesh(new THREE.LatheGeometry(l, 36), mat(c, { roughness: 0.3 })), 0, 0, 0, g).scale.setScalar(1.03);
    put(cyl(0.12, 0.1, 0.14, '#b98a5e'), 0, 0.83, 0, g);
  }
  if (s) {
    const p = put(
      mesh(
        new THREE.PlaneGeometry(0.3, 0.3),
        new THREE.MeshBasicMaterial({ map: simbolo(s), transparent: true }),
      ),
      0,
      0.18,
      0.36,
      g,
    );
    p.castShadow = false;
  }
  g.scale.setScalar(k);
  return g;
};
const engrenagem = (dentes: number[], c: string) => {
  const g = new THREE.Group();
  put(cyl(0.4, 0.4, 0.18, c, 40), 0, 0, 0, g);
  for (const i of dentes) {
    const a = (i / 10) * Math.PI * 2;
    put(box(0.17, 0.18, 0.2, c, 0.03), Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45, g).rotation.y = a;
  }
  put(cyl(0.25, 0.25, 0.2, '#8390a6', 36), 0, 0, 0, g);
  put(cyl(0.13, 0.13, 0.21, '#2c3442', 28), 0, 0, 0, g);
  return g;
};
function barraca(x: number, z: number, s: number, cor: string, preco: string) {
  const g = new THREE.Group();
  for (const a of [-1.3, 1.3]) for (const b of [-0.5, 0.6]) put(box(0.1, 2.7, 0.1, C.wood), a, 1.35, b, g);
  put(box(2.8, 0.9, 1.1, '#a8764c', 0.05), 0, 0.45, 0.1, g);
  put(box(3, 0.1, 1.3, '#c08850', 0.03), 0, 0.94, 0.12, g);
  for (let i = 0; i < 7; i++) {
    const c = i % 2 ? '#fbfaf6' : cor;
    put(box(0.44, 0.07, 1.7, c, 0.02), -1.32 + i * 0.44, 2.86, 0.15, g).rotation.x = 0.3;
    put(cyl(0.22, 0.22, 0.07, c), -1.32 + i * 0.44, 2.6, 0.97, g).rotation.x = Math.PI / 2;
  }
  put(box(1.12, 0.6, 0.06, '#2c3442', 0.04), 0, 0.46, 0.72, g);
  put(placa(preco, 1.05, 0.46, { cor: '#fff', s: 160 }), 0, 0.46, 0.76, g).castShadow = false;
  put(g, x, 0, z).scale.setScalar(s);
  return g;
}

export const carreiras: Record<string, () => void> = {
  dados() {
    sky('#7fc3ea', '#e9f4ee');
    light([-5, 9, 10], 9, [0, 1, 0], 2, 1.8);
    look([0, 3.9, 13.4], [0, 0.95, 0], 40);
    sala('#cfe0e6', '#93a7b2');
    model('laboratorio', -1.7, -12, { y: -0.6, s: 2.6 });
    model('arvore', 2.2, -10, { y: 0.2, s: 2.4 });
    put(box(7, 0.22, 4, '#f3f1ea', 0.06), 0, -0.11, 0.6);
    put(box(6.6, 2.6, 0.2, '#b9c7cf'), 0, -1.5, 2.2);
    put(box(4.15, 3.75, 0.12, '#fbfaf6', 0.05), 0, 1.85, -0.75);
    const k = 0.165;
    for (const v of [5, 10, 15, 20]) {
      put(box(3.5, 0.025, 0.03, '#c5ccd6', 0.005), 0.2, v * k, -0.68).castShadow = false;
      put(placa(String(v), 0.4, 0.26, { cor: '#566174', s: 190 }), -1.79, v * k, -0.66).castShadow = false;
    }
    const dias = [
      ['Seg', 12],
      ['Ter', 13],
      ['Qua', 19],
      ['Qui', 14],
      ['Sex', 15],
    ] as const;
    dias.forEach(([d, v], i) => {
      const x = -1.18 + i * 0.7;
      put(box(0.5, v * k, 0.5, C.roofBlue, 0.05), x, (v * k) / 2, 0);
      put(placa(d, 0.5, 0.26, { cor: '#fff', s: 185 }), x, 0.72, 0.27).castShadow = false;
    });
    anel(0.44, 0.22, 19 * k + 0.02, 0.05, true);
    // bancada
    put(frasco(C.roofTeal, null, 1.15), -1.55, 0, 2);
    put(frasco(C.orange, null, 0.85), -0.85, 0, 2.15);
    for (const [i, c] of ['#4f7fc4', C.red, C.gold].entries())
      put(box(1.15, 0.14, 0.8, c, 0.03), 1.3, 0.08 + i * 0.145, 1.95).rotation.y = i * 0.12;
    hud(`${topo(relogio('1:08'), `<div class="p">${ico('Check')}<b>3</b><small>de 5</small></div>`)}
      <div class="band"><small>Preço do pão, em Đ, na tabela oficial</small><div class="tab">${[
        ['Seg', 12],
        ['Ter', 13],
        ['Qua', 13],
        ['Qui', 14],
        ['Sex', 15],
      ]
        .map(([d, v]) => `<span>${d}<b>${v}</b></span>`)
        .join('')}</div></div>
      <div class="tip">Toque na barra que não bate com a tabela</div>`);
  },

  mistura() {
    sky('#dfeef0', '#9fc0c6');
    light([-4, 6, 10], 8, [0, 0, 0], 2, 1.9);
    look([0, 0.3, 16], [0, -0.35, 0], 40);
    put(box(9, 14, 0.3, '#b7d0d4'), 0, 0, -1);
    const cor = [
      ['#e0524a', 'c'],
      [C.gold, 'e'],
      ['#4f7fc4', 'q'],
      ['#5dbb57', 't'],
      ['#9a7ad6', 'g'],
      [C.orange, 'm'],
    ] as const;
    const fila = (y: number, v: (number | null)[], certo?: number, quase?: number) => {
      put(box(5, 0.12, 0.9, '#a8764c', 0.03), 0, y - 0.06, 0);
      v.forEach((n, i) =>
        put(
          frasco(n === null ? null : cor[n]![0], n === null ? null : cor[n]![1], 1.02),
          -1.95 + i * 0.86,
          y,
          0,
        ),
      );
      if (certo === undefined) return;
      put(box(0.86, 0.86, 0.16, '#2c3442', 0.08), 1.85, y + 0.45, 0.05);
      for (let i = 0; i < 4; i++) {
        const c = i < certo ? '#58d08a' : i < certo + quase! ? '#ffd45e' : '#4b566a';
        put(
          ball(0.135, i < certo + quase! ? brilho(c) : c),
          1.65 + (i % 2) * 0.4,
          y + 0.65 - Math.floor(i / 2) * 0.4,
          0.15,
        );
      }
    };
    // Fórmula: azul, vermelho, verde, amarelo. As respostas abaixo foram conferidas com ela.
    put(box(4.1, 1.15, 0.8, C.navy, 0.1), -0.3, 3.15, 0);
    for (let i = 0; i < 4; i++)
      put(placa('?', 0.7, 0.8, { cor: '#fff', s: 210 }), -1.62 + i * 0.88, 3.15, 0.42).castShadow = false;
    fila(1.2, [0, 1, 4, 5], 0, 2);
    fila(-0.1, [1, 0, 2, 4], 1, 2);
    fila(-1.4, [2, 0, 1, 5], 2, 1);
    fila(-2.7, [2, 0, 3, null]);
    anel(0.4, 0.63, -2.32, 0.4);
    put(box(5.4, 0.16, 1, '#f3f1ea', 0.05), 0, -4.42, 0.3);
    cor.forEach(([c, s], i) => put(frasco(c, s, 0.92), -2.05 + i * 0.82, -4.34, 0.4));
    hud(`${topo(`<div class="p">${ico('FlaskConical')}<b>4</b><small>de 8</small></div>`, `<div class="p"><i style="width:12px;height:12px;border-radius:50%;background:#58d08a"></i><small>no lugar</small><i style="width:12px;height:12px;border-radius:50%;background:#ffd45e"></i><small>fora dele</small></div>`)}
      <div class="tip">Escolha o frasco que falta</div>`);
  },

  rede() {
    sky('#8ecdf0', '#dff0f2');
    light([-6, 13, 7], 9, [0, 0, 0], 2.3, 1.7);
    look([0, 10.6, 8.4], [0, 0, -0.1], 42);
    put(box(60, 0.2, 60, C.grass), 0, -0.16, 0);
    // Aberturas de cada peça: norte 1, leste 2, sul 4, oeste 8.
    const g = [
      [5, 6, 5, 12, 5],
      [5, 9, 5, 3, 5],
      [5, 12, 5, 6, 10],
      [3, 10, 15, 10, 9],
      [6, 9, 5, 3, 12],
      [3, 10, 5, 12, 9],
    ];
    const lig = [
      [1, -1, 0, 4],
      [2, 0, 1, 8],
      [4, 1, 0, 1],
      [8, 0, -1, 2],
    ] as const;
    const cheio = new Set<string>();
    const fila = [[5, 2]];
    while (fila.length) {
      const [r, c] = fila.pop()! as [number, number];
      if (cheio.has(`${r},${c}`)) continue;
      cheio.add(`${r},${c}`);
      for (const [b, dr, dc, volta] of lig)
        if (g[r]![c]! & b && (g[r + dr]?.[c + dc] ?? 0) & volta) fila.push([r + dr, c + dc]);
    }
    const t = 0.86;
    g.forEach((l, r) =>
      l.forEach((m, c) => {
        const [x, z] = [(c - 2) * t, (r - 2.3) * t];
        const agua = cheio.has(`${r},${c}`);
        const cor = agua ? '#35a8e6' : '#a7b1c0';
        put(box(0.8, 0.14, 0.8, agua ? '#f1e3bd' : '#d9c79a', 0.05), x, 0.02, z);
        put(ball(0.15, cor), x, 0.2, z);
        for (const [b, dr, dc] of lig)
          if (m & b) {
            viga([x, 0.2, z], [x + dc * 0.4, 0.2, z + dr * 0.4], 0.12, cor);
            viga(
              [x + dc * 0.31, 0.2, z + dr * 0.31],
              [x + dc * 0.4, 0.2, z + dr * 0.4],
              0.155,
              agua ? '#1f7fb8' : '#8390a6',
            );
          }
      }),
    );
    anel(0.5, 2 * t, 0.45, -0.3 * t, true);
    const gota = (x: number, ok: boolean) => {
      const c = ok ? brilho('#35a8e6') : mat('#8390a6');
      put(ball(0.2, c), x, 1.72, -3.15);
      put(mesh(new THREE.ConeGeometry(0.17, 0.32, 20), c), x, 1.96, -3.15);
    };
    model('sobrado', -2 * t, -3.35, { s: 1.25 });
    model('casa', 0, -3.3, { s: 1.35 });
    model('loja', 2 * t, -3.3, { s: 1.35 });
    gota(-2 * t, true);
    gota(0, true);
    gota(2 * t, false);
    // reservatório
    put(cyl(0.62, 0.62, 0.7, '#e8edf3'), 0, 0.42, 3.55);
    put(cyl(0.64, 0.64, 0.12, '#35a8e6'), 0, 0.55, 3.55);
    put(mesh(new THREE.ConeGeometry(0.7, 0.3, 30), C.roofBlue), 0, 0.92, 3.55);
    viga([0, 0.2, 3.1], [0, 0.2, 2.6], 0.13, '#35a8e6');
    for (const [x, z] of [
      [-2.1, 3.6],
      [2.1, 3.7],
      [-1.35, 4.2],
      [1.3, 4.3],
    ] as const)
      model('arvore', x, z, { s: 0.95 });
    hud(`${topo(relogio('0:47'), `<div class="p">${ico('House')}<b>2</b><small>de 3 com água</small></div>`)}
      <div class="tip">Toque na peça para girar</div>`);
  },

  ponte() {
    sky('#6fbbe8', '#e6f3f0');
    light([-5, 10, 9], 11, [0, 0, 0], 2.3, 1.7);
    look([0, 2.5, 10.6], [0, 0.35, 0], 38);
    put(box(60, 0.2, 40, '#4fb4e0'), 0, -2.5, -8);
    for (const s of [-1, 1]) {
      put(box(8, 3.4, 5.4, '#b98a5e', 0.15), s * 7.3, -1.86, -0.4);
      put(box(8.1, 0.24, 5.5, C.grass, 0.08), s * 7.3, -0.16, -0.4);
      put(box(8, 0.08, 1.5, C.asphalt, 0.01), s * 7.28, -0.02, 0);
      put(box(1.1, 2.7, 2, '#cfc6b3', 0.06), s * 3.6, -1.55, 0);
    }
    for (const [x, s] of [
      [-9, 7],
      [-1, 9],
      [8, 7],
    ] as const)
      put(mesh(new THREE.ConeGeometry(s, s * 0.7, 7), '#8fb6c2'), x, 0, -22);
    model('casa', -5.6, -1.9, { s: 1.4 });
    model('arvore', -4.1, -2, { s: 1.2 });
    model('fabrica', 5.7, -2, { s: 1.15 });
    model('pinheiro', 4.1, -2.1, { s: 1.2 });
    put(box(6.5, 0.1, 1.3, '#a56b3e', 0.02), 0, -0.02, 0);
    const baixo = [-3.2, -1.6, 0, 1.6, 3.2];
    const alto = [-2.4, -0.8, 0.8, 2.4];
    const carga = ['#4fae6a', '#4fae6a', '#e5b53a', '#d9534b', '#d9534b', '#e5b53a', '#4fae6a', '#4fae6a'];
    for (const z of [-0.72, 0.72]) {
      baixo.forEach((x, i) => {
        put(ball(0.11, '#f3f1ea'), x, 0, z);
        if (i) viga([baixo[i - 1]!, 0, z], [x, 0, z], 0.06, '#4fae6a');
      });
      alto.forEach((x, i) => {
        put(ball(0.11, '#f3f1ea'), x, 1.5, z);
        if (i) viga([alto[i - 1]!, 1.5, z], [x, 1.5, z], 0.06, i === 2 ? '#e5b53a' : '#4fae6a');
        viga([baixo[i]!, 0, z], [x, 1.5, z], 0.06, carga[i * 2]!);
        viga([x, 1.5, z], [baixo[i + 1]!, 0, z], 0.06, carga[i * 2 + 1]!);
      });
    }
    const c = put(caminhao3d(), 0.1, 0.03, 0);
    c.rotation.y = -Math.PI / 2;
    c.scale.setScalar(0.92);
    hud(`${topo(`<div class="p">${ico('Hammer')}<b>68%</b><small>do material</small></div>`, `<div class="p"><small>Teste</small><b>1</b><small>de 3</small></div>`)}
      <div class="leg p"><span><i style="background:#4fae6a"></i>Firme</span><span><i style="background:#e5b53a"></i>No limite</span><span><i style="background:#d9534b"></i>Reforçar</span></div>
      <div class="tip" style="left:auto;right:14px;bottom:16px;transform:none">Toque numa viga para trocar</div>`);
  },

  carga() {
    sky('#7fc3ea', '#e3f0ee');
    light([-4, 7, 11], 9, [0, 0, 0], 2.1, 1.8);
    look([0, 0.3, 17.4], [0, -0.15, 0], 40);
    put(box(60, 0.2, 90, C.grass), 0, -3.6, -14);
    put(box(60, 0.2, 9, C.asphalt), 0, -3.55, 0);
    model('fabrica', -2.4, -9, { y: -3.4, s: 2.8 });
    model('arvore', 3.4, -8, { y: -3.4, s: 2.2 });
    const k = 0.68;
    const [x0, y0] = [-3 * k, -2.1];
    put(box(6 * k + 0.4, 6 * k + 0.4, 0.2, '#5a6780', 0.05), 0, y0 + 3 * k, -1.2);
    for (const s of [-1, 1]) {
      put(box(0.2, 6 * k + 0.4, 1.5, '#dfe5ee', 0.04), s * (3 * k + 0.1), y0 + 3 * k, -0.5);
      const porta = put(box(0.52, 6 * k + 0.4, 0.12, C.red, 0.04), s * (3 * k + 0.44), y0 + 3 * k, 0.3);
      porta.rotation.y = s * 0.5;
      for (const dx of [0, 0.36])
        put(cyl(0.42, 0.42, 0.3, '#232935'), s * (1.75 - dx), y0 - 0.95, -0.2).rotation.z = Math.PI / 2;
    }
    put(box(6 * k + 0.4, 0.2, 1.5, '#dfe5ee', 0.04), 0, y0 - 0.1, -0.5);
    put(box(6 * k + 0.2, 0.3, 1.2, '#2c3442', 0.04), 0, y0 - 0.38, -0.5);
    const fragil = tex(256, 128, (x) => {
      x.fillStyle = '#fff';
      x.fillRect(0, 0, 256, 128);
      x.fillStyle = '#c93f45';
      x.font = F(54, 850);
      x.textAlign = 'center';
      x.fillText('FRÁGIL', 128, 68);
    });
    const caixa = (x: number, y: number, w: number, h: number, c: string, f = false, z = -0.4) => {
      const g = new THREE.Group();
      put(box(w * k - 0.05, h * k - 0.05, 0.9, c, 0.05), 0, 0, 0, g);
      if (!f) put(box(0.13, h * k - 0.03, 0.92, '#f3e3bf', 0.02), 0, 0, 0, g);
      else
        put(
          mesh(new THREE.PlaneGeometry(0.8, 0.4), new THREE.MeshBasicMaterial({ map: fragil })),
          0,
          0,
          0.46,
          g,
        ).castShadow = false;
      put(g, x, y, z);
    };
    const no = (c: number, l: number, w: number, h: number, cor: string, f = false) =>
      caixa(x0 + (c + w / 2) * k, y0 + (l + h / 2) * k, w, h, cor, f);
    no(0, 0, 3, 2, '#c08850');
    no(3, 0, 3, 1, C.roofBlue);
    no(3, 1, 2, 2, '#d9a468');
    no(5, 1, 1, 3, C.roofTeal);
    no(0, 2, 2, 2, C.orange);
    no(2, 2, 1, 1, C.purple);
    no(2, 3, 3, 1, '#a56b3e');
    const vaga = put(
      mesh(new THREE.BoxGeometry(2 * k, k, 0.5), brilho('#fff', 0.45)),
      x0 + 1 * k,
      y0 + 4.5 * k,
      -0.4,
    );
    vaga.castShadow = false;
    caixa(x0 + 1 * k, y0 + 7.1 * k, 2, 1, '#8fc7e0', true);
    for (let i = 0; i < 3; i++)
      put(ball(0.06, brilho('#fff')), x0 + k, y0 + 6.35 * k - i * 0.27, 0.2).castShadow = false;
    put(box(3.5, 0.14, 1.1, '#8a5f3d', 0.03), 0, -3.38, 2.9);
    caixa(-0.75, -2.97, 2, 1, '#c08850', false, 2.9);
    caixa(0.8, -2.97, 1, 1, C.purple, false, 2.9);
    hud(`${topo(relogio('0:58'), `<div class="p">${ico('Package')}<b>67%</b><small>cheio</small></div>`)}
      <div class="tip">Toque para girar e arraste para encaixar</div>`);
  },

  linha() {
    sky('#c7d2dc', '#8f9fae');
    light([-5, 12, 8], 10, [0, 0, 0], 2.2, 1.7);
    look([0, 8.8, 9.2], [0, 0, -0.1], 42);
    put(box(40, 0.2, 40, '#a9b5c0'), 0, -1.2, 0);
    for (const x of [-2.1, 2.1]) put(box(0.12, 0.02, 40, C.gold, 0.005), x * 1.25, -1.08, 0);
    put(box(2.1, 0.34, 16, '#39434f', 0.05), 0, -0.2, -1);
    for (let i = 0; i < 30; i++) put(box(1.9, 0.02, 0.06, '#4b5766', 0.005), 0, -0.02, 5.6 - i * 0.5);
    for (const s of [-1, 1]) {
      put(box(0.16, 0.46, 16, C.roofBlue, 0.05), s * 1.1, -0.15, -1);
      for (const z of [-5, -2, 1, 4]) put(box(0.18, 1, 0.18, '#2c3442'), s * 1, -0.75, z);
    }
    const todos = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const pecas = [
      [0.05, 4.1, 0],
      [-0.25, 2.55, 0.2],
      [0.2, 0.95, 0],
      [-0.1, -0.7, 0.3],
      [0.15, -5.1, 0.1],
      [-0.15, -6.5, 0],
    ] as const;
    pecas.forEach(
      ([x, z, r], i) =>
        (put(engrenagem(i === 2 ? [2, 3, 4, 5, 6, 8] : todos, '#d5deea'), x, 0.11, z).rotation.y = r),
    );
    anel(0.76, 0.2, 0.3, 0.98, true);
    for (let i = 0; i < 3; i++) {
      const c = put(mesh(new THREE.ConeGeometry(0.15, 0.24, 3), brilho('#fff')), 1.0 + i * 0.27, 0.32, 0.95);
      c.rotation.set(0, 0, -Math.PI / 2);
      c.castShadow = false;
    }
    // máquina de conferência
    for (const s of [-1, 1]) put(box(0.4, 2.1, 1.1, C.roofTeal, 0.08), s * 1.42, 0.0, -2.9);
    put(box(3.3, 0.7, 1.2, C.roofTeal, 0.1), 0, 1.3, -2.9);
    put(box(1.7, 0.36, 0.06, '#1b2a33', 0.04), 0, 1.3, -2.28);
    for (const [i, c] of ['#58d08a', '#58d08a', '#ffd45e'].entries())
      put(ball(0.1, brilho(c)), -0.45 + i * 0.45, 1.3, -2.23);
    // caixas laterais
    const cesto = (x: number, c: string) => {
      for (const s of [-1, 1]) {
        put(box(0.08, 0.8, 1.7, c, 0.03), x + s * 0.5, -0.7, 1.1);
        put(box(1.08, 0.8, 0.08, c, 0.03), x, -0.7, 1.1 + s * 0.85);
      }
      put(box(1, 0.06, 1.7, '#2c3442'), x, -1.05, 1.1);
    };
    cesto(1.85, C.red);
    put(engrenagem([0, 2, 3, 4, 7, 8], '#b9a6a0'), 1.82, -0.75, 0.75).rotation.set(0.3, 0.4, 0.2);
    put(engrenagem([1, 2, 3, 6, 7], '#b9a6a0'), 1.88, -0.62, 1.45).rotation.set(-0.2, 0.1, -0.2);
    const op = put(
      person({
        skin: '#c98d62',
        hair: '#3a261c',
        shirt: C.orange,
        pants: C.navy,
        hat: C.gold,
        arms: [-0.9, -0.9],
      }),
      -1.75,
      -1.1,
      -0.1,
    );
    op.rotation.y = 1.2;
    op.scale.setScalar(1.15);
    hud(`${topo(relogio('0:34'), `<div class="p">${ico('Check')}<b>18</b><small>certas</small></div>`)}
      <div class="tip">Deslize para fora as peças com defeito</div>`);
  },

  preco() {
    sky('#69b7e8', '#eaf3e6');
    light([-5, 10, 8], 11, [0, 1, 0], 2.3, 1.7);
    look([0, 4.3, 12.2], [0, 0.55, 0], 40);
    put(box(60, 0.2, 60, '#e3d6b8'), 0, -0.1, 0);
    put(box(60, 0.21, 30, C.grass), 0, -0.1, -20);
    model('mercado', 0, -9.5, { s: 2.4 });
    model('arvore', -3.9, -8, { s: 2 });
    model('arvore', 3.9, -8, { s: 2 });
    barraca(-2.1, -4.2, 0.8, C.roofBlue, 'Đ 5,00');
    barraca(2.1, -4.2, 0.8, C.roofTeal, 'Đ 4,00');
    barraca(0, 0, 1.05, C.red, 'Đ 4,50');
    const vend = put(
      person({ skin: '#f0c39c', hair: '#6b4028', shirt: '#fbfaf6', pants: C.navy, long: true }),
      0,
      0.1,
      -0.35,
    );
    vend.scale.setScalar(1.18);
    for (let l = 0; l < 2; l++)
      for (let i = 0; i < 5; i++) {
        const p = put(
          cap(0.13, 0.2, i % 2 ? '#d58a3f' : '#c77a35'),
          -0.95 + i * 0.47,
          1.14 + l * 0.02,
          0.62 - l * 0.38,
        );
        p.rotation.set(0, 0.25, Math.PI / 2);
      }
    const cli = (x: number, z: number, r: number, o: Parameters<typeof person>[0]) => {
      const p = put(person(o), x, 0, z);
      p.rotation.y = r;
      p.scale.setScalar(1.12);
    };
    cli(-1.28, 1.95, 2.2, { skin: '#7d4f34', hair: '#1d1a1c', shirt: C.purple, pants: '#3b4a66' });
    cli(1.28, 1.8, -2.1, {
      skin: '#c98d62',
      hair: '#3a261c',
      shirt: C.roofTeal,
      pants: '#4a4f63',
      arms: [-1, 0],
    });
    hud(`${topo(`<div class="p"><small>Dia</small><b>3</b><small>de 7</small></div><div class="p">${ico('Sun')}<small>Sol</small></div>`, `<div class="p">${ico('Croissant')}<b>24</b></div>`)}
      <div class="base"><div class="card"><small>Os vizinhos cobram Đ 4,00 e Đ 5,00</small><div class="passo" style="margin-top:9px"><div class="round">${ico('Minus')}</div><b>Đ 4,50</b><div class="round">${ico('Plus')}</div></div></div><div class="acao">Abrir a barraca</div></div>`);
  },

  banco() {
    sky('#7fc3ea', '#eef3e8');
    light([-5, 9, 9], 10, [0, 1, 0], 2.1, 1.8);
    look([0, 4.2, 12.2], [0, 0.35, 0], 40);
    sala('#2b4470', '#20304d');
    put(box(60, 0.2, 40, C.grass), 0, 1.5, -26);
    model('banco_central', 0, -11, { y: 1.6, s: 1.75 });
    put(box(7, 0.24, 4.6, '#6d4a31', 0.08), 0, -0.12, 0.9);
    put(box(6.4, 2.6, 0.2, '#5a3c28'), 0, -1.5, 2.8);
    const medidor = (x: number, nome: string, valor: string, a: number, bom: [number, number]) => {
      const t = tex(512, 512, (c) => {
        c.fillStyle = '#fbfaf6';
        c.fillRect(0, 0, 512, 512);
        const arco = (de: number, ate: number, cor: string) => {
          c.strokeStyle = cor;
          c.lineWidth = 46;
          c.beginPath();
          c.arc(256, 270, 178, Math.PI * (1 + de), Math.PI * (1 + ate));
          c.stroke();
        };
        arco(0, 1, '#d9534b');
        arco(Math.max(0, bom[0] - 0.17), Math.min(1, bom[1] + 0.17), '#e5b53a');
        arco(bom[0], bom[1], '#4fae6a');
        c.fillStyle = '#1b2230';
        c.textAlign = 'center';
        c.font = F(86, 820);
        c.fillText(valor, 256, 368);
        c.font = F(48, 650);
        c.fillText(nome, 256, 436);
      });
      put(cyl(0.98, 0.98, 0.2, C.gold, 60), x, 1.12, 0).rotation.x = Math.PI / 2;
      put(
        mesh(new THREE.CircleGeometry(0.9, 60), new THREE.MeshBasicMaterial({ map: t })),
        x,
        1.12,
        0.11,
      ).castShadow = false;
      put(box(0.9, 0.24, 0.6, C.goldDark, 0.05), x, 0.1, 0);
      const ang = Math.PI * (1 - a);
      viga([x, 1.07, 0.16], [x + Math.cos(ang) * 0.6, 1.07 + Math.sin(ang) * 0.6, 0.16], 0.026, '#1b2230');
      put(ball(0.075, '#1b2230'), x, 1.07, 0.16);
    };
    medidor(-1.02, 'Inflação', '7,4%', 0.76, [0.18, 0.45]);
    medidor(1.02, 'Emprego', '91%', 0.78, [0.68, 1]);
    papel(
      2.7,
      1.15,
      0,
      0.36,
      1.75,
      0.03,
      tex(1080, 460, (x) => {
        x.fillStyle = '#fbfaf6';
        x.fillRect(0, 0, 1080, 460);
        x.fillStyle = '#1b2230';
        x.textAlign = 'center';
        x.font = F(48, 820);
        x.fillText('DIÁRIO OFICIAL', 540, 58);
        x.fillRect(50, 98, 980, 5);
        x.font = F(82, 820);
        x.fillText('Safra menor', 540, 190);
        x.fillText('encarece o pão', 540, 285);
        x.fillStyle = '#c9cdd4';
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 2; j++) x.fillRect(60 + j * 500, 356 + i * 30, 460, 11);
      }),
    );
    hud(`${topo(`<div class="p">${ico('Landmark')}<b>4</b><small>de 8</small></div>`, `<div class="p">${ico('Star')}<b>640</b></div>`)}
      <div class="base"><div class="card sel">Subir os juros<small>Segura os preços, mas esfria o emprego</small></div><div class="card">Trazer trigo de fora<small>Ajuda no pão, mas gasta reserva</small></div><div class="card">Esperar uma rodada<small>Sem custo agora; os preços podem subir</small></div></div>`);
  },

  contradicao() {
    sky('#7a5638', '#4d3524');
    light([-4, 8, 9], 9, [0, 1, 0], 2.1, 1.8);
    look([0, 4.1, 11.4], [0, 0.35, 0], 40);
    put(box(30, 16, 0.3, '#a37550'), 0, 3, -4);
    for (let i = -4; i < 5; i++) put(box(0.12, 16, 0.12, '#8a5f3d', 0.02), i * 1.25, 3, -3.8);
    put(box(30, 0.2, 14, '#7b2f38'), 0, -1.1, 0);
    put(box(3.4, 2.2, 0.9, '#6d4a31', 0.08), 0, 0.6, -3.1);
    put(box(3.7, 0.16, 1.1, '#8a5f3d', 0.04), 0, 1.75, -3.1);
    const juiz = put(
      person({ skin: '#7d4f34', hair: '#d7d9de', shirt: '#22262f', pants: '#22262f', long: true }),
      0,
      1.0,
      -3.55,
    );
    juiz.scale.setScalar(1.0);
    put(box(0.5, 0.12, 0.22, C.wood, 0.05), 1.05, 1.92, -2.8);
    const t = put(
      person({ skin: '#f0c39c', hair: '#b5652f', shirt: C.roofTeal, pants: '#3b4a66', arms: [-0.5, -0.2] }),
      0,
      -0.45,
      -0.75,
    );
    t.scale.setScalar(1.3);
    put(box(1.9, 1.15, 0.2, '#8a5f3d', 0.05), 0, -0.25, 0.1);
    put(box(2.1, 0.14, 0.4, '#a8764c', 0.04), 0, 0.38, 0.1);
    put(box(7, 0.2, 3, '#8a5f3d', 0.05), 0, -1.0, 2.1);
    papel(
      1.5,
      1.15,
      -0.85,
      -0.45,
      1.75,
      0.05,
      tex(900, 690, (x) => {
        x.fillStyle = '#fff';
        x.fillRect(0, 0, 900, 690);
        x.fillStyle = '#26385c';
        x.fillRect(36, 36, 828, 500);
        x.fillStyle = '#4f8a4d';
        x.fillRect(36, 420, 828, 116);
        x.fillStyle = '#e8e2d4';
        x.beginPath();
        x.ellipse(450, 445, 230, 52, 0, 0, 7);
        x.fill();
        x.fillRect(425, 270, 50, 170);
        x.fillStyle = '#58c4ea';
        x.beginPath();
        x.ellipse(450, 435, 196, 34, 0, 0, 7);
        x.fill();
        x.strokeStyle = '#a6e4fa';
        x.lineWidth = 15;
        for (const d of [-160, -90, 90, 160]) {
          x.beginPath();
          x.moveTo(450, 262);
          x.quadraticCurveTo(450 + d * 0.7, 130, 450 + d, 425);
          x.stroke();
        }
        x.fillStyle = '#ffd98a';
        x.beginPath();
        x.arc(740, 130, 42, 0, 7);
        x.fill();
        x.fillStyle = '#1b2230';
        x.font = F(68, 780);
        x.fillText('Praça, 20h10', 44, 618);
      }),
    );
    papel(
      1.2,
      1.15,
      0.85,
      -0.45,
      1.75,
      -0.05,
      tex(720, 690, (x) => {
        x.fillStyle = '#f7eeda';
        x.fillRect(0, 0, 720, 690);
        x.fillStyle = C.roofBlue;
        x.fillRect(0, 0, 720, 130);
        x.fillStyle = '#fff';
        x.font = F(66, 820);
        x.fillText('ÔNIBUS 12', 44, 70);
        x.fillStyle = '#1b2230';
        x.font = F(60, 760);
        x.fillText('Parada: Praça', 44, 240);
        x.fillText('Chegada:', 44, 380);
        x.font = F(130, 830);
        x.fillText('19h55', 44, 520);
      }),
    );
    hud(`${topo(`<div class="p">${ico('Gavel')}<b>2</b><small>de 3</small></div>`, `<div class="p">${ico('Star')}<b>1</b><small>acerto</small></div>`)}
      <div class="band"><small>Depoimento de Lina</small>Toque na frase que não bate com as provas.</div>
      <div class="base"><div class="card">“Cheguei à praça de ônibus, antes das 20h.”</div><div class="card sel">“Às 20h10, a fonte estava desligada.”</div><div class="card">“Fiquei ali até mais tarde.”</div></div>`);
  },

  acordo() {
    sky('#7fc3ea', '#e9f4ee');
    light([-5, 9, 9], 9, [0, 1, 0], 2.1, 1.8);
    look([0, 4.6, 11.6], [0, 0.05, 0], 40);
    sala('#e9dcc0', '#a8764c');
    model('tribunal', 0, -13, { y: 0.4, s: 2.4 });
    const pes = (x: number, r: number, o: Parameters<typeof person>[0]) => {
      const p = put(person(o), x, -1.05, -1.1);
      p.rotation.y = r;
      p.scale.setScalar(1.55);
    };
    pes(-1.12, 0.35, {
      skin: '#9c6440',
      hair: '#1d1a1c',
      shirt: C.orange,
      pants: C.navy,
      arms: [-0.7, -0.5],
    });
    pes(1.12, -0.35, {
      skin: '#f0c39c',
      hair: '#8b8f99',
      shirt: C.purple,
      pants: '#4a4f63',
      bravo: true,
      long: true,
    });
    put(cyl(2.15, 2.15, 0.18, '#a8764c', 60), 0, 0.02, 0.85);
    put(cyl(0.4, 0.6, 2.4, '#8a5f3d'), 0, -1.3, 0.85);
    // a briga, em miniatura
    put(box(3, 0.12, 1.45, C.grass, 0.05), 0, 0.17, 1.05);
    model('casa', -0.98, 1.0, { y: 0.22, s: 0.85 });
    model('sobrado', 0.98, 1.0, { y: 0.22, s: 0.85 });
    for (let i = 0; i < 6; i++) put(box(0.07, 0.3, 0.2, '#fbfaf6', 0.015), 0, 0.37, 0.45 + i * 0.24);
    viga([-0.3, 0.2, 0.95], [-0.24, 0.85, 0.95], 0.055, C.wood);
    for (const [x, y, r] of [
      [-0.25, 1.05, 0.3],
      [0.08, 1.0, 0.27],
      [-0.1, 1.27, 0.24],
    ] as const)
      put(mesh(new THREE.IcosahedronGeometry(r, 1), mat(C.leaf, { flatShading: true })), x, y, 0.95);
    for (const [x, y, z] of [
      [-0.3, 0.95, 1.24],
      [0.0, 1.1, 1.22],
      [0.2, 0.9, 1.2],
      [0.22, 1.08, 1.17],
    ] as const)
      put(ball(0.055, C.gold), x, y, z);
    hud(`${topo(`<div class="p">${ico('Handshake')}<b>3</b><small>de 6</small></div>`, relogio('1:20'))}
      <div class="humor"><div class="card">Beto<small>Quer guardar a árvore</small><i style="--v:78%"></i></div><div class="card">Dora<small>Não quer varrer folhas</small><i style="--v:35%"></i></div></div>
      <div class="base"><div class="tres"><div class="card">Podar o galho</div><div class="card sel">Beto varre toda semana</div><div class="card">Dividir as frutas</div></div><div class="acao">Propor o acordo</div></div>`);
  },

  campo() {
    sky('#8ecdf0', '#e6efdc');
    light([-6, 13, 6], 9, [0, 0, 0], 2.3, 1.7);
    look([0, 11.4, 8.6], [0, 0, 0.05], 44);
    put(box(60, 0.2, 60, '#c9b27c'), 0, -0.2, 0);
    const minas = new Set(['0,1', '1,4', '2,0', '2,3', '3,5', '4,1', '4,2', '5,4', '6,0']);
    const abertas = new Set([
      '7,0',
      '7,1',
      '7,2',
      '7,3',
      '7,4',
      '7,5',
      '6,1',
      '6,2',
      '6,3',
      '6,4',
      '6,5',
      '5,1',
      '5,2',
      '5,3',
      '4,3',
      '4,4',
      '3,3',
      '3,4',
    ]);
    const marcadas = new Set(['4,2', '5,4', '6,0']);
    const cor = ['', '#1f5fa8', '#2d7a3e', '#c0392b', '#6b3fa0'];
    const t = 0.76;
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 6; c++) {
        const [x, z] = [(c - 2.5) * t, (r - 3.5) * t];
        const id = `${r},${c}`;
        if (!abertas.has(id)) {
          put(box(0.72, 0.36, 0.72, (r + c) % 2 ? C.grass : C.grassDark, 0.07), x, 0.1, z);
          if (marcadas.has(id)) {
            viga([x, 0.25, z], [x, 0.95, z], 0.03, '#f3f1ea');
            put(box(0.36, 0.25, 0.04, C.red, 0.02), x + 0.18, 0.8, z);
          }
          continue;
        }
        put(box(0.72, 0.1, 0.72, '#ead9ae', 0.03), x, -0.05, z);
        let n = 0;
        for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (minas.has(`${r + a},${c + b}`)) n++;
        if (n) {
          const p = put(placa(String(n), 0.56, 0.56, { cor: cor[n]!, s: 220 }), x, 0.012, z);
          p.rotation.x = -Math.PI / 2;
          p.castShadow = false;
        }
      }
    anel(0.36, 1.5 * t, 0.5, -1.5 * t, true);
    // abrigo do outro lado e quem espera
    const lona = new THREE.Shape(
      [
        [-1.0, 0],
        [1.0, 0],
        [0, 1.0],
      ].map(([a, b]) => new THREE.Vector2(a, b)),
    );
    put(mesh(new THREE.ExtrudeGeometry(lona, { depth: 1.1, bevelEnabled: false }), '#f3f1ea'), 0, -0.1, -4.9);
    put(box(0.5, 0.14, 0.03, C.roofTeal, 0.01), 0, 0.42, -3.78);
    put(box(0.14, 0.5, 0.03, C.roofTeal, 0.01), 0, 0.42, -3.78);
    for (const [x, z] of [
      [-2, -4.1],
      [2, -4.2],
      [-1.6, -5],
      [1.7, -5.1],
    ] as const)
      model('pinheiro', x, z, { s: 1.1 });
    const gente = [
      [-1.15, 3.75, { skin: '#c98d62', hair: '#3a261c', shirt: C.orange, pants: '#3b4a66' }],
      [-0.4, 3.95, { skin: '#f0c39c', hair: '#b5652f', shirt: C.pink, pants: '#4a4f63', long: true }],
      [0.35, 3.8, { skin: '#7d4f34', hair: '#1d1a1c', shirt: C.gold, pants: C.navy }],
      [
        1.2,
        3.7,
        {
          skin: '#c98d62',
          hair: '#3a261c',
          shirt: '#5c7048',
          pants: '#48583a',
          hat: '#48583a',
          arms: [-2.6, 0],
        },
      ],
    ] as const;
    for (const [x, z, o] of gente) {
      const p = put(person({ ...o, arms: 'arms' in o ? [o.arms[0], o.arms[1]] : undefined }), x, -0.1, z);
      p.rotation.y = Math.PI;
      p.scale.setScalar(0.72);
    }
    hud(`${topo(relogio('1:32'), `<div class="p">${ico('Flag')}<b>3</b><small>de 9</small></div>`)}
      <div class="tip">Toque para abrir, segure para marcar</div>`);
  },

  radar() {
    sky('#16233a', '#3a5a78');
    light([-4, 9, 7], 8, [0, 0, 0], 1.7, 1.3);
    look([0, 7.2, 8.6], [0, 0.0, 0.6], 45);
    put(box(30, 0.2, 14, '#253247'), 0, -1.6, 0);
    put(box(30, 5, 0.3, '#32445f'), 0, -0.4, -4);
    put(box(7.5, 1.2, 6.4, '#46597a', 0.2), 0, -0.75, 0.6);
    put(cyl(1.93, 2.0, 0.24, '#aab6c6', 72), 0, -0.08, 0);
    const contatos = [
      [300, 330, 'c', 'Civil'],
      [690, 300, 't', 'Amigo'],
      [330, 700, 't', 'Amigo'],
      [650, 640, 'q', '?'],
    ] as const;
    const tela = tex(1024, 1024, (x) => {
      x.fillStyle = '#0c2b24';
      x.fillRect(0, 0, 1024, 1024);
      // corredor civil
      x.save();
      x.translate(512, 512);
      x.rotate(-0.55);
      x.fillStyle = 'rgba(120,200,255,.16)';
      x.fillRect(-620, -290, 1240, 150);
      x.restore();
      const g = x.createConicGradient(-1.1, 512, 512);
      g.addColorStop(0, 'rgba(88,232,150,0)');
      g.addColorStop(0.8, 'rgba(88,232,150,0)');
      g.addColorStop(1, 'rgba(88,232,150,.55)');
      x.fillStyle = g;
      x.beginPath();
      x.arc(512, 512, 500, 0, 7);
      x.fill();
      x.strokeStyle = 'rgba(120,240,175,.55)';
      x.lineWidth = 5;
      for (const r of [165, 330, 495]) {
        x.beginPath();
        x.arc(512, 512, r, 0, 7);
        x.stroke();
      }
      x.beginPath();
      x.moveTo(12, 512);
      x.lineTo(1012, 512);
      x.moveTo(512, 12);
      x.lineTo(512, 1012);
      x.stroke();
      x.textAlign = 'center';
      for (const [a, b, s, nome] of contatos) {
        const alvo = s === 'q';
        x.fillStyle = alvo ? '#ffd45e' : s === 'c' ? '#9ad4ff' : '#7df0b0';
        x.beginPath();
        if (s === 'c') x.arc(a, b, 25, 0, 7);
        else if (s === 't')
          [
            [0, -32],
            [30, 24],
            [-30, 24],
          ].forEach(([p, q]) => x.lineTo(a + p!, b + q!));
        else x.rect(a - 25, b - 25, 50, 50);
        x.fill();
        x.font = F(44, 750);
        x.fillText(alvo ? 'Contato 7' : nome, a, b + (alvo ? -82 : 66));
        if (!alvo) continue;
        x.strokeStyle = '#fff';
        x.lineWidth = 8;
        x.beginPath();
        x.arc(a, b, 58, 0, 7);
        x.stroke();
        x.setLineDash([12, 16]);
        x.strokeStyle = '#ffd45e';
        x.beginPath();
        x.moveTo(a + 45, b + 100 - 60);
        x.lineTo(a + 190, b + 150);
        x.stroke();
        x.setLineDash([]);
      }
    });
    const d = put(
      mesh(new THREE.CircleGeometry(1.8, 90), new THREE.MeshBasicMaterial({ map: tela })),
      0,
      0.05,
      0,
    );
    d.rotation.x = -Math.PI / 2;
    d.castShadow = false;
    for (let i = 0; i < 5; i++) {
      put(cyl(0.17, 0.19, 0.16, '#222c3d'), -1.45 + i * 0.44, -0.06, 2.5);
      put(box(0.04, 0.03, 0.17, '#fff', 0.01), -1.45 + i * 0.44, 0.03, 2.46).rotation.y = i * 0.7 - 1;
    }
    for (const [i, c] of ['#58d08a', '#ffd45e', '#e0524a'].entries())
      put(ball(0.13, brilho(c)), 0.86 + i * 0.32, -0.1, 2.5);
    // torre e mar na janela
    put(box(60, 0.2, 30, '#234a68'), 0, 1.3, -20);
    hud(`${topo(relogio('0:41'), `<div class="p">${ico('Check')}<b>7</b><small>de 10</small></div>`)}
      <div class="band"><small>Contato 7</small>Diz ser civil, a 910 km/h, fora do corredor azul.</div>
      <div class="base"><div class="card" style="text-align:center;font-size:14px">Civil voa dentro do corredor, até 600 km/h</div><div class="tres">${[
        ['Shield', 'Amigo'],
        ['Plane', 'Civil'],
        ['CircleHelp', 'Desconhecido'],
      ]
        .map(
          ([i, n]) =>
            `<div class="card" style="padding:12px 4px;font-size:14px">${ico(i!, 24)}<br>${n}</div>`,
        )
        .join('')}</div></div>`);
  },
};
