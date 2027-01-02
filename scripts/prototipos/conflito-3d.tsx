/** @jsxImportSource react */
/// <reference types="vite/client" />
// Cenas em 3D do plano do Conflito (doc 59): /conflito-3d.html?cena=<nome>. Fotografadas por conflito.mjs.
import '@fontsource-variable/archivo/wdth.css';
import * as Icones from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { initialWarState, DEFAULT_DIVISION_SPECS, DEFAULT_WAR_RULES } from '@nd/shared';
import { box, cyl, put, Scene3D } from '../../apps/web/src/arcade/kit';
import { WarView } from '../../apps/web/src/conflict/war-scene';
import type { War } from '../../apps/web/src/conflict/types';
import './conflito-3d.css';
import { AZUL, Campo, MEXE, carrega, OURO, RUBRO, sorte, type P, type Terreno } from './conflito-pecas';

import { CEU_F, FORCAS, LONGE } from './conflito-forcas';
import { CEU, IDEIAS } from './conflito-ideias';
import { TERRENOS, VIRADAS } from './conflito-terrenos';
import { EXEMPLO, LIMITES, PESADOS, TUDO } from './textos-unico.mjs';

type V = [number, number, number];
interface Selo {
  p: V;
  t?: string;
  i?: string;
  c?: 'dg' | 'ini' | 'ami' | 'alvo' | '';
  hp?: number;
  g?: boolean;
}
const q = new URLSearchParams(location.search);
const cena = q.get('cena')!;
const palco = document.getElementById('palco')!;
const PI = Math.PI;
let selos: Selo[] = [];
let ponto: (p: V) => { x: number; y: number };

function monta(
  ceu: [string, string] = ['#7fc4ea', '#dcedf2'],
  sombra = 17,
  nevoa: [number, number] = [34, 80],
) {
  const s = new Scene3D(palco, { sky: ceu, shadow: sombra, amb: 1.75, fog: nevoa });
  s.sun.shadow.mapSize.set(4096, 4096);
  s.light([-12, 22, 12], [0, 0, 0]);
  ponto = (p) => s.spot(p);
  return s;
}

/** O campo da primeira batalha: rio com ponte, base inimiga ao fundo, estrada ligando tudo. */
function base(
  s: Scene3D,
  t: Terreno = 'planicie',
  o: { ponte?: 'ok' | 'quebrada'; deposito?: boolean; vazio?: boolean } = {},
) {
  const c = new Campo(s.scene, t);
  const rio = (x: number) => 0.9 + Math.sin(x * 0.32) * 0.8;
  if (t !== 'deserto' && t !== 'cidade' && t !== 'costa') c.rio = rio;
  c.chao(
    [
      [
        [-1.5, 13],
        [-1.2, 6],
        [-0.2, 0.9],
        [0.6, -3],
        [0.5, -7],
      ],
      [
        [0.6, -3.2],
        [-6, -4],
        [-9, -6.5],
      ],
      [
        [0.6, -3.2],
        [7.5, -4.6],
      ],
    ],
    t === 'costa',
  );
  if (c.rio) c.ponte(-0.2, rio(-0.2), 3.6, 0.12, o.ponte === 'quebrada');
  const livre = (x: number, z: number) =>
    !(Math.abs(x) < 11.5 && z > -8.6 && z < 9) && !(Math.abs(x) < 3 && z > 8);
  const arv = {
    planicie: ['arvore', 95],
    montanha: ['pinheiro', 60],
    floresta: ['pinheiro', 230],
    deserto: ['', 0],
    cidade: ['arvore', 14],
    costa: ['arvore', 16],
  }[t] as [string, number];
  if (arv[1]) c.bosque(arv[1], livre, arv[0]);
  if (t === 'floresta')
    c.bosque(
      34,
      (x, z) =>
        !livre(x, z) &&
        Math.abs(x) > 4 &&
        !(z < -2 && Math.abs(x) < 9.5) &&
        !(z > 2.5 && z < 7 && Math.abs(x) < 7),
      'pinheiro',
      0.85,
      7,
    );
  if (t === 'planicie')
    c.mata([
      [-8.5, 3.6, 0.9, 'arvore'],
      [-9.6, 4.6, 1, 'arvore'],
      [8.6, 5.6, 0.9, 'arvore'],
      [9.6, 4.8, 0.8, 'pinheiro'],
      [10.6, -0.6, 0.9, 'arvore'],
      [-11, -1, 0.9, 'pinheiro'],
    ]);
  if (t === 'montanha' || t === 'planicie')
    for (let i = 0; i < 16; i++)
      c.monte(
        -36 + i * 4.7,
        -11.5 - sorte(i) * 2.5,
        2.6 + sorte(i, 1) * 1.4,
        (t === 'montanha' ? 5 : 3.4) + sorte(i, 2) * 2,
      );
  if (t === 'montanha')
    for (const [x, z, r, h] of [
      [-10.5, 4.5, 2.2, 3.2],
      [10.5, 3, 2.4, 3.6],
      [-12, -3, 2.2, 3.4],
    ] as const)
      c.monte(x, z, r, h, false);
  for (let i = 0; i < (t === 'montanha' || t === 'deserto' ? 34 : 12); i++) {
    const [x, z] = [(sorte(i, 11) - 0.5) * 30, (sorte(i, 12) - 0.5) * 20];
    if (!(Math.abs(x) < 7 && z > -8) && !(c.rio && Math.abs(z - rio(x)) < 1.8))
      c.pedra(x, z, 0.2 + sorte(i, 13) * 0.45, t === 'deserto' ? '#c79a62' : '#9a978f');
  }
  if (t === 'deserto')
    for (let i = 0; i < 9; i++) {
      const [x, z] = [(i % 2 ? 1 : -1) * (6 + sorte(i, 3) * 8), 8 - i * 1.7];
      const k = new THREE.Group();
      put(cyl(0.16, 0.18, 1.5, '#5f9a56'), 0, 0.75, 0, k);
      put(cyl(0.1, 0.1, 0.6, '#5f9a56'), 0.32, 0.9, 0, k);
      put(cyl(0.09, 0.09, 0.4, '#5f9a56'), 0.18, 0.65, 0, k).rotation.z = PI / 2;
      c.por(k, x, z);
    }
  if (t === 'cidade') {
    const pr: [string, number, number, number][] = [
      ['casa_grande', -8, 1.6, 0],
      ['casa_grande', 7.6, 2.6, 0],
      ['casa_grande', -8.4, 6, 0],
      ['casa_grande', 8.2, 6.8, 0],
      ['armazem', -12.6, 3.5, 0],
      ['armazem', 12.8, 2, 0],
      ['banco_central', -13, -2.6, 0],
      ['escola_tecnica', 12.6, -4, 0],
      ['casa_grande', -4.6, 2.2, 0],
      ['casa_grande', 4.2, 3, 0],
      ['teatro', 0, -11, 0],
      ['casa_grande', -7, -10.8, 0],
      ['casa_grande', 7, -10.8, 0],
    ];
    for (const [k, x, z, r] of pr) c.casa(k, x, z, r, 2);
  }
  if (o.vazio) return c;
  // Base inimiga
  const cor = t === 'deserto' ? '#cdae78' : t === 'cidade' ? '#9aa1ab' : '#a8a194';
  c.muro([-4.6, -4.7], [-0.7, -4.4], cor);
  c.muro([1.9, -4.4], [5, -4.7], cor);
  c.muro([-4.6, -4.7], [-5.1, -8.2], cor);
  c.muro([5, -4.7], [5.5, -8.2], cor);
  c.torre(-0.95, -5.1);
  c.torre(2.15, -5.1);
  c.barraca(-3.3, -6.6, 0.3, 1.1);
  c.barraca(3.9, -7, -0.3);
  c.barraca(0.7, -7.9, 0, 1.5, '#8b4a45');
  c.bandeira(2.3, -7.6, RUBRO, 3);
  if (o.deposito !== false) c.deposito(7.7, -5.4, -0.25);
  c.antena(-8.8, -6.6, 4.2);
  c.sacos(-7.4, -4.6, 5, 0.2);
  return c;
}
const olha = (s: Scene3D, p: V, a: V, f = 34) => {
  s.look(p, a, f);
  alvo = a;
};
let alvo: V = [0, 0, 0];
const RIO = (x: number) => 0.9 + Math.sin(x * 0.32) * 0.8;

/** Uma batalha no meio, com cinco pelotões. */
function batalha(c: Campo, com = true, tela = false) {
  c.pelotao(-4.6, 3.9, PI - 0.35, OURO, 8);
  c.pelotao(-0.9, 5.2, PI, OURO, 4, 'parado');
  c.carro('blindada', tela ? 2 : 2.6, 3.9, PI + 0.15, OURO, true);
  const [ax, az] = tela ? [4.9, 3.3] : [5.7, 5.9];
  c.canhao(ax, az, PI + 0.1, OURO);
  c.pelotao(ax - 0.1, az + 1, PI, OURO, 3, 'parado');
  c.sacos(-4.8, 2.95, 5, -0.2);
  c.pelotao(-2.6, -2.7, 0.1, RUBRO, 6);
  c.pelotao(3.9, -2.6, -0.1, RUBRO, 6);
  c.sacos(3.8, -1.7, 5, 0.1);
  c.sacos(-2.6, -1.8, 5, 0);
  if (com) {
    c.tiros([-4.5, 3.4], [-2.7, -2.2], 6);
    c.tiros([3.6, -2.2], [2.6, 3.5], 5, 2);
    c.tiros([2.6, 3], [3.8, -2], 2, 4);
  }
}

const CENAS: Record<string, () => void | Promise<void>> = {
  capa() {
    const s = monta(['#4e88c2', '#f6d9b0'], 17, [26, 66]);
    s.sun.color.set('#ffd9a0');
    const c = base(s);
    c.carro('blindada', 3.4, 4.6, PI + 0.2, OURO);
    c.carro('mecanizada', -4.9, 3.5, PI - 0.1, OURO);
    c.pelotao(-1.6, 5.6, PI, OURO, 8, 'marcha', false);
    c.pelotao(5.9, 6.6, PI + 0.2, OURO, 8, 'marcha', false);
    c.heroi('comandante', 0.75, 7.3, PI + 0.35, OURO, 1.35).pose({
      right: [-0.2, 0.62, 0.22],
      left: [0.14, 0.24, 0.05],
      face: 0,
    });
    c.bandeira(-0.15, 7.7, '#1f3a68', 2.6);
    c.pelotao(-2.6, -2.7, 0.1, RUBRO, 6, 'combate', false);
    c.pelotao(3.6, -2.7, -0.2, RUBRO, 6, 'combate', false);
    c.sacos(3.6, -1.8, 5, 0.1);
    c.sacos(-2.6, -1.8, 5);
    c.explosao(8, 0.5, -5, 1.7);
    c.tiros([3.4, 4], [3.7, -2.2], 3);
    c.tiros([-3, -2.2], [-4.8, 3], 5, 3);
    c.fumo(-8, 0, -4, 6, '#d8dade', 0.4, 1.6);
    olha(s, [-2.6, 5, 16.2], [1.1, 0.7, -1.6], 37);
  },
  campo() {
    const s = monta();
    const c = base(s);
    batalha(c);
    c.anel(7.7, -5.2, 1.9, '#ffffff', 0.2);
    c.anel(0.7, -7.6, 1.4, '#ffffff', 0.2);
    olha(s, [0, 15.5, 17.5], [0, 0, -1.1], 38);
    selos = [
      { p: [-4.6, 1.4, 3.9], t: 'Infantaria', i: 'Swords', c: 'dg', hp: 80, g: true },
      { p: [-0.9, 1.4, 5.2], t: 'Engenheiros', i: 'Bomb', c: 'dg', hp: 100, g: true },
      { p: [2.6, 1.6, 3.9], t: 'Blindada', i: 'CircleGauge', c: 'dg', hp: 65, g: true },
      { p: [6, 1.6, 6.4], t: 'Artilharia', i: 'Crosshair', c: 'dg', hp: 100, g: true },
      { p: [-2.6, 1.4, -2.7], i: 'Swords', c: 'ini', hp: 55 },
      { p: [3.9, 1.4, -2.6], i: 'Swords', c: 'ini', hp: 90 },
      { p: [7.7, 2.2, -5.4], t: 'Destruir o depósito', i: 'Bomb', c: 'alvo', g: true },
      { p: [0.4, 2.2, -8], t: 'Prender o coronel', i: 'Lock', c: 'alvo', g: true },
      { p: [-8.8, 4.7, -6.6], t: 'Rádio inimigo', i: 'RadioTower', c: '', g: true },
    ];
  },
  'h-batalha'() {
    const s = monta();
    const c = base(s);
    batalha(c, true, true);
    c.anel(-0.9, 5.2, 1.3, '#ffffff', 0.35);
    c.seta(
      [
        [-0.9, 4],
        [-0.3, 0.9],
        [0.4, -2],
      ],
      '#ffffff',
      0.24,
    );
    c.explosao(3.4, 0.2, -1.2, 0.55);
    olha(s, [0, 13.2, 15], [0, 0, 0.1], 36);
    selos = SELOS();
  },
  'h-pausa'() {
    const s = monta(['#6f9fbd', '#c4d2d8']);
    s.sun.intensity = 1.6;
    const c = base(s);
    batalha(c, false, true);
    c.seta(
      [
        [-0.9, 4],
        [-0.5, 0.9],
        [0.4, -3.3],
        [5.4, -4.6],
      ],
      '#ffffff',
      0.42,
    );
    c.anel(4.9, 3.6, 1.4, '#ffffff', 0.35);
    c.seta(
      [
        [4.9, 2.3],
        [4.8, 0.4],
        [4.3, -1.2],
      ],
      '#ff6b5e',
      0.42,
    );
    c.anel(4, -2.6, 1.9, '#ff6b5e', 0.4);
    c.anel(7.6, -5.2, 1.8, '#ffffff', 0.3);
    olha(s, [0, 13.2, 15], [0, 0, 0.1], 36);
    selos = [...SELOS(), { p: [4, 0.6, -2.6], t: 'Barragem', i: 'Crosshair', c: 'alvo' }];
  },
  'h-ordem'() {
    const s = monta();
    const c = base(s);
    batalha(c, true, true);
    c.anel(2, 3.9, 1.4, '#ffffff', 0.35);
    c.anel(3.9, -2.5, 1.75, '#ff6b5e', 0.35);
    c.seta(
      [
        [1.6, 2.9],
        [0.3, 1.8],
        [0.2, 0],
        [2.4, -1.7],
      ],
      '#ff6b5e',
      0.42,
    );
    olha(s, [0, 13.2, 15], [0, 0, 0.1], 36);
    selos = SELOS().filter((x) => x.p[0] !== 3.9);
  },
  'h-feito'() {
    const s = monta();
    const c = base(s);
    c.explosao(7.7, 0.5, -5.2, 1.5);
    c.pelotao(5.4, -1.9, PI - 0.5, OURO, 4);
    c.pelotao(-3.4, -0.9, PI, OURO, 8);
    c.carro('blindada', 2, -1.6, PI, OURO, true);
    c.canhao(4.9, 3.3, PI + 0.1, OURO);
    c.pelotao(4.8, 4.3, PI, OURO, 3, 'parado');
    c.seta(
      [
        [-10.8, -4.6],
        [-8.4, -4],
        [-6.2, -2.6],
      ],
      '#ff6b5e',
      0.5,
    );
    olha(s, [0, 13.2, 15], [0, 0, 0.1], 36);
    selos = [
      { p: [-3.4, 1.4, -0.9], i: 'Swords', c: 'dg', hp: 75 },
      { p: [5.4, 1.4, -1.9], i: 'Bomb', c: 'dg', hp: 100 },
      { p: [2, 1.6, -1.6], i: 'CircleGauge', c: 'dg', hp: 60 },
      { p: [5, 1.5, 3.4], i: 'Crosshair', c: 'dg', hp: 100 },
    ];
  },
  'h-dupla'() {
    const s = monta();
    const c = base(s);
    c.pelotao(-4.6, 3.9, PI - 0.35, OURO, 8);
    c.sacos(-4.8, 2.95, 5, -0.2);
    c.pelotao(-0.9, 5, PI, OURO, 4, 'parado');
    c.anel(-0.9, 5, 1.3, '#ffffff', 0.35);
    c.seta(
      [
        [-0.9, 3.8],
        [-0.3, 0.9],
        [0.4, -2],
      ],
      '#ffffff',
      0.4,
    );
    c.carro('mecanizada', 1.9, 3.6, PI - 0.2, AZUL, true);
    c.pelotao(4.7, 3.7, PI - 0.2, AZUL, 4);
    c.seta(
      [
        [6.4, 2.6],
        [7.4, 0.6],
        [7.7, -2.4],
      ],
      '#4d93e6',
      0.4,
    );
    c.pelotao(-2.6, -2.7, 0.1, RUBRO, 6);
    c.pelotao(3.9, -2.6, -0.1, RUBRO, 6);
    c.sacos(3.8, -1.7, 5, 0.1);
    c.tiros([-4.5, 3.4], [-2.7, -2.2], 6);
    c.tiros([3, 2.6], [3.8, -2], 2, 4);
    olha(s, [0, 13.2, 15], [0, 0, 0.1], 36);
    selos = [
      { p: [-4.6, 1.4, 3.9], i: 'Swords', c: 'dg', hp: 80 },
      { p: [-0.9, 1.4, 5], i: 'Bomb', c: 'dg', hp: 100 },
      { p: [1.9, 1.6, 3.6], t: 'Lia', i: 'Shield', c: 'ami', hp: 90 },
      { p: [4.7, 1.4, 3.7], t: 'Lia', i: 'Binoculars', c: 'ami', hp: 65 },
      { p: [-2.6, 1.4, -2.7], i: 'Swords', c: 'ini', hp: 55 },
      { p: [3.9, 1.4, -2.6], i: 'Swords', c: 'ini', hp: 90 },
      { p: [7.7, 2.1, -5.4], i: 'Target', c: 'alvo' },
    ];
  },
  'h-treino'() {
    const s = monta();
    const c = base(s, 'planicie', { deposito: true });
    c.pelotao(-2.6, 5, PI, OURO, 8, 'parado');
    c.anel(-2.6, 5, 1.35, '#ffffff', 0.4);
    c.anel(-0.5, -1.6, 1.1, '#ffffff', 0.4);
    c.seta(
      [
        [-2.2, 3.8],
        [-0.4, 1.4],
        [-0.5, -0.6],
      ],
      '#ffffff',
      0.3,
    );
    c.pelotao(3.6, -2.7, -0.1, RUBRO, 4);
    olha(s, [0, 13.2, 15], [0, 0, 0.1], 36);
    selos = [
      { p: [-2.6, 1.4, 5], i: 'Swords', c: 'dg', hp: 100 },
      { p: [3.6, 1.4, -2.7], i: 'Swords', c: 'ini', hp: 100 },
    ];
  },
  // ── Objetivos
  'o-destruir'() {
    const s = monta();
    const c = base(s);
    c.carro('blindada', 3.4, -0.9, PI - 0.75, OURO);
    c.pelotao(5.9, -0.6, PI - 0.35, OURO, 6, 'combate', false);
    c.explosao(7.9, 0.5, -5.2, 1.5);
    c.tiros([3.6, -1.4], [7.2, -4.4], 3);
    olha(s, [2.2, 4.4, 5.6], [6.3, 0.8, -4], 38);
  },
  'o-explodir'() {
    const s = monta();
    const c = base(s, 'planicie', { ponte: 'quebrada' });
    c.explosao(-0.2, 0.3, RIO(-0.2), 1.35);
    c.pelotao(-4.2, 4.6, PI - 0.9, OURO, 4, 'parado', false);
    c.sacos(-3.3, 3.8, 4, -0.8);
    c.carro('mecanizada', 0.6, -3.6, 0.1, RUBRO);
    olha(s, [-7.4, 4, 8.4], [-0.6, 0.5, 0.3], 38);
  },
  'o-coronel'() {
    const s = monta();
    base(s);
    CORONEL[3]!(s);
  },
  'o-resgatar'() {
    const s = monta();
    const c = base(s, 'floresta');
    c.pelotao(-3.2, 5.6, 0.6, OURO, 4, 'marcha', false);
    for (const [x, z, k] of [
      [-1.7, 4.6, 0],
      [-1.1, 5.3, 1],
      [-0.6, 4.4, 2],
    ] as const)
      c.heroi('recruta', x, z, -PI / 2 - 0.5, '#7fa6d8', 1.35).walk(k * 0.3);
    c.carro('motorizada', -5.4, 6.6, -0.6, OURO);
    c.sacos(1.7, 4.2, 4, PI / 2);
    c.barraca(1.6, 6.1, -PI / 2, 1, '#8b4a45');
    olha(s, [-1.4, 3.4, 11.2], [-1.8, 0.6, 4.6], 38);
  },
  'o-radio'() {
    const s = monta();
    const c = base(s);
    c.pelotao(-6.3, -3.4, -2.1, OURO, 8, 'combate', false);
    c.pelotao(-9.2, -4.7, 1.2, RUBRO, 3, 'combate', false);
    c.bandeira(-6.4, -5.8, '#1f3a68', 2.6);
    c.tiros([-6.6, -4], [-8.6, -5], 3);
    olha(s, [-3.6, 4.4, 2.6], [-8, 1.5, -6], 40);
  },
  'o-escoltar'() {
    const s = monta(['#7fc4ea', '#f3e3c4']);
    const c = base(s, 'deserto', { vazio: true });
    c.andam = true;
    c.carro('motorizada', -1.4, 7.6, PI - 0.1, OURO);
    c.carro('motorizada', -1.1, 5, PI - 0.1, OURO);
    c.carro('mecanizada', -0.8, 2.2, PI - 0.2, OURO);
    c.pelotao(1.5, 4.4, PI, OURO, 4, 'marcha', false);
    c.pelotao(-3.7, 5.2, PI, OURO, 4, 'marcha', false);
    c.explosao(3.6, 0.1, 1.6, 0.8);
    c.pelotao(6, -1.2, -0.6, RUBRO, 4, 'combate', false);
    c.monte(8, -2.4, 2, 2.6, false);
    olha(s, [-6.8, 5.2, 12], [0, 0.4, 3], 38);
  },
  'o-defender'() {
    const s = monta();
    const c = base(s, 'planicie', { vazio: true });
    c.casa('casa_grande', -3.6, 6, 0, 1.7);
    c.casa('casa_grande', 3.4, 6.4, 0, 1.7);
    c.casa('escola_tecnica', -7, 5.6, 0, 1.4);
    c.sacos(-3.2, 2.9, 6, 0);
    c.sacos(2.6, 3, 6, 0);
    c.pelotao(-3.1, 3.7, PI, OURO, 8, 'combate', false);
    c.pelotao(2.6, 3.8, PI, OURO, 8, 'combate', false);
    c.torre(6.2, 4.4, OURO);
    c.pelotao(-3.6, -2.6, 0, RUBRO, 8, 'combate', false);
    c.pelotao(0.4, -3.4, 0, RUBRO, 6, 'marcha', false);
    c.carro('mecanizada', 4, -2.8, 0.1, RUBRO);
    c.tiros([-3, 2.7], [-3.6, -2], 5);
    c.tiros([4, -2.4], [2.8, 2.8], 4, 2);
    c.explosao(5, 0.1, 1.6, 0.6);
    olha(s, [-1.2, 8.4, 14.6], [0, 0.2, 1.2], 38);
  },
  'o-artilharia'() {
    const s = monta();
    const c = base(s, 'planicie', { deposito: false });
    c.canhao(6.4, -1.9, 0.15, RUBRO);
    c.canhao(9, -2.6, 0.1, RUBRO);
    c.sacos(6.4, -0.9, 5, 0);
    c.sacos(9, -1.6, 5, 0);
    c.explosao(9, 0.3, -2.8, 1);
    c.pelotao(6.7, -3.3, 0, RUBRO, 3, 'combate', false);
    c.pelotao(4, -3.4, 1.4, OURO, 4, 'combate', false);
    c.tiros([4.6, -3.2], [6.2, -2.8], 3);
    c.caixa(7.6, -2.6);
    olha(s, [3, 4.6, 4.4], [6.5, 0.4, -2.6], 38);
  },
  'o-parar'() {
    const s = monta();
    const c = base(s, 'floresta', { vazio: true });
    c.carro('motorizada', -0.2, -2.2, 0, RUBRO);
    c.carro('motorizada', 0.5, -5, 0.15, RUBRO);
    for (let i = 0; i < 3; i++)
      c.por(cyl(0.2, 0.2, 2.8, '#7a5235'), -0.9, 4.3 + i * 0.4, 0, 1, 0.22 + (i % 2) * 0.24).rotation.z =
        PI / 2;
    c.pelotao(-3.9, 3.8, PI - 0.9, OURO, 4, 'combate', false);
    c.pelotao(2.5, 4, PI + 0.6, OURO, 4, 'combate', false);
    c.pelotao(1.7, -1.9, 0.2, RUBRO, 3, 'combate', false);
    c.tiros([-3.4, 3.2], [-0.4, -1.4], 4);
    olha(s, [-4.4, 5.6, 9.4], [-0.2, 0.3, 0.6], 38);
  },
  'o-montar'() {
    const s = monta();
    const c = base(s, 'planicie', { ponte: 'quebrada' });
    const z = RIO(-0.2);
    for (let i = 0; i < 5; i++)
      c.por(box(1.5, 0.1, 0.24, '#d9a45f', 0.01), -0.2, z + 1.5 - i * 0.32, 0.12, 1, 0.5);
    for (const [x, d, a] of [
      [-1.15, 1.9, 1.9],
      [0.85, 1.6, -1.9],
    ] as const)
      c.heroi('recruta', x, z + d, a, '#e08a2e', 1.35).pose({
        right: [-0.08, 0.3, 0.24],
        left: [0.08, 0.3, 0.24],
        lean: 0.35,
      });
    for (const [x, d] of [
      [-1.9, 3.1],
      [-1.3, 3.5],
    ] as const)
      c.heroi('recruta', x, z + d, 2.4, '#e08a2e', 1.35).walk(0.3);
    for (let i = 0; i < 5; i++)
      c.por(box(1.6, 0.1, 0.26, '#d9a45f', 0.01), -3, z + 2.6, 0.3, 1, 0.08 + i * 0.12);
    c.sacos(1.9, z + 1.6, 5, 0);
    c.pelotao(2.6, z + 2.6, PI, OURO, 6, 'combate', false);
    c.pelotao(1.6, -2.6, 0, RUBRO, 4, 'combate', false);
    c.tiros([2.4, 3], [1.6, -2], 3);
    olha(s, [-4.6, 4.8, 8.6], [0, 0.3, 1.2], 38);
  },
  'o-mapa'() {
    const s = monta(['#0d1b38', '#2c4369']);
    s.sun.intensity = 0.8;
    s.sun.color.set('#9db8ff');
    const c = base(s);
    s.scene.traverse((o) => {
      if (o instanceof THREE.HemisphereLight || o instanceof THREE.AmbientLight) o.intensity *= 0.42;
    });
    const mesa = new THREE.Group();
    put(box(1.3, 0.07, 0.8, '#8a5f3d', 0.01), 0, 0.5, 0, mesa);
    for (const a of [-0.55, 0.55]) put(box(0.07, 0.5, 0.6, '#6b4a30', 0.01), a, 0.25, 0, mesa);
    put(box(0.8, 0.02, 0.52, '#fff3cf', 0.005), 0, 0.55, 0, mesa);
    c.por(mesa, 1, -5.7, 0.2);
    const luz = new THREE.PointLight('#ffc76a', 26, 7);
    luz.position.set(1, 2.1, -5.3);
    s.scene.add(luz);
    put(
      new THREE.Mesh(new THREE.SphereGeometry(0.1), new THREE.MeshBasicMaterial({ color: '#ffe2a0' })),
      1.5,
      0.68,
      -5.6,
      c.g,
    );
    for (const [x, z, a] of [
      [0.1, -5, 2.3],
      [-0.7, -4.3, 2.5],
    ] as const)
      c.heroi('recruta', x, z, a, '#6f9a4c', 1.35).walk(0.25);
    const feixe = new THREE.Mesh(
      new THREE.ConeGeometry(1.2, 4.4, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#ffe9a8',
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    feixe.position.set(3.4, 1.1, -3.6);
    feixe.rotation.set(-0.85, 0, 0.75);
    c.g.add(feixe);
    c.anel(4.6, -2.3, 1.1, '#ffe9a8', 0.3);
    c.pelotao(3.8, -6.2, 0.6, RUBRO, 2, 'parado', false);
    olha(s, [-2.6, 4, 0.6], [0.9, 0.7, -5], 38);
  },
  'o-moradores'() {
    const s = monta();
    const c = base(s, 'planicie', { vazio: true });
    c.casa('casa_grande', -5.4, 5.2, 0, 1.8);
    c.casa('casa_grande', -8.2, 3.6, 0, 1.6);
    c.fumo(-7.6, 1.6, 3.2, 8, '#5b5d63', 0.45, 2.8);
    for (const [x, z, k, cor] of [
      [-3.4, 5.4, 0, '#4d93e6'],
      [-2.6, 6, 1, '#c86b9a'],
      [-2.2, 5, 2, '#5fae6e'],
      [-3.1, 6.4, 3, '#a47bd1'],
    ] as const)
      civil(c, x, z, cor, k);
    c.carro('motorizada', 0.9, 6.3, PI / 2 + 0.3, OURO);
    c.pelotao(-0.7, 3.4, PI, OURO, 6, 'combate', false);
    c.heroi('veterano', -1.2, 6.6, -PI / 2, OURO, 1.3).pose({ right: [-0.24, 0.6, 0.1] });
    olha(s, [-2.6, 4.2, 12.6], [-2.4, 0.8, 4.4], 38);
  },
  ...Object.fromEntries(
    [0, 1, 2, 3].map((i) => [
      `c-${i + 1}`,
      () => {
        const s = monta();
        base(s);
        CORONEL[i]!(s);
      },
    ]),
  ),
  // ── Terrenos: cada um tem o próprio campo por dentro (conflito-terrenos.ts)
  ...Object.fromEntries(
    (['planicie', 'montanha', 'floresta', 'deserto', 'cidade', 'costa'] as const).map((t) => [
      `t-${t}`,
      () => {
        const s = monta(t === 'deserto' ? ['#7fc4ea', '#f3e3c4'] : undefined);
        TERRENOS[t](new Campo(s.scene, t));
        const largo = t === 'costa' || t === 'montanha';
        olha(
          s,
          largo ? [-3.5, 13, 17.5] : [-4.5, 11.6, 14.6],
          [0, 0, t === 'costa' ? -0.2 : -1],
          largo ? 42 : 40,
        );
      },
    ]),
  ),
  // ── Habilidades que mudam o jogo
  ...Object.fromEntries(
    Object.entries(VIRADAS).map(([k, f]) => [
      k,
      () => {
        const s = monta();
        const { de, para, fov } = f(new Campo(s.scene));
        olha(s, de, para, fov);
      },
    ]),
  ),
  // ── As vinte ideias da versão 3, os coronéis e a província reconstruída
  ...Object.fromEntries(
    Object.entries({ ...IDEIAS, ...FORCAS }).map(([k, f]) => [
      k,
      () => {
        const s = LONGE.test(k) ? monta(CEU[k] ?? CEU_F[k], 17, [34, 95]) : monta(CEU[k] ?? CEU_F[k], 11);
        const r = f(new Campo(s.scene));
        if (r.luz) s.sun.color.set(r.luz);
        olha(s, r.de, r.para, r.fov);
        selos = r.selos ?? [];
      },
    ]),
  ),
  // ── Tropas
  ...Object.fromEntries(
    [
      'infantaria',
      'batedores',
      'socorristas',
      'engenheiros',
      'motorizada',
      'artilharia',
      'mecanizada',
      'blindada',
    ].map((u) => [
      `u-${u}`,
      () => {
        const s = monta(['#8ccbee', '#dff0f2'], 6);
        const c = new Campo(s.scene);
        c.chao();
        c.bosque(46, (_, z) => z < -3.2 && z > -7.4, 'arvore', 0.9);
        const p = (n: number, x = 0, pose: 'parado' | 'marcha' | 'combate' = 'parado') =>
          c.pelotao(x, 0, 0.35, OURO, n, pose, false);
        if (u === 'infantaria') p(8, 0, 'combate');
        if (u === 'batedores') {
          c.mata([
            [-1.7, -0.5, 0.45, 'arvore'],
            [1.6, -0.7, 0.4, 'arvore'],
            [-1.3, 0.8, 0.3, 'arvore'],
            [1.75, 0.6, 0.28, 'arvore'],
          ]);
          for (const [x, z, r] of [
            [-0.65, 0.2, 0.2],
            [0.05, 0.55, 0.5],
            [0.7, 0, 0.9],
          ] as const) {
            const h = c.heroi('recruta', x, z, r, '#6f9a4c', 1.5);
            h.pose({
              right: [-0.05, 0.6, 0.17],
              left: [0.05, 0.6, 0.17],
              y: -0.05,
              lean: 0.15,
              leftFoot: [0.08, 0, 0.09],
              rightFoot: [-0.08, 0, -0.08],
            });
            for (const k of [-0.035, 0.035])
              put(cyl(0.025, 0.03, 0.1, '#23282f'), k, 0.6, 0.19, h).rotation.x = PI / 2;
          }
        }
        if (u === 'socorristas') {
          const maca = new THREE.Group();
          put(box(0.55, 0.06, 1.5, '#f2f4f7', 0.02), 0, 0.42, 0, maca);
          for (const k of [-0.27, 0.27]) put(box(0.05, 0.05, 2, '#a8764a', 0.01), k, 0.42, 0, maca);
          c.por(maca, 0, 0.2, 1.1);
          const cx = put(box(0.42, 0.3, 0.3, '#f5f7f8', 0.03), 1.5, 0.15, 0.9, c.g);
          put(box(0.2, 0.06, 0.02, '#23885c', 0.005), 0, 0, 0.16, cx);
          put(box(0.06, 0.2, 0.02, '#23885c', 0.005), 0, 0, 0.16, cx);
          for (const [x, z] of [
            [-1, 0.7],
            [1, -0.32],
          ] as const)
            c.heroi('recruta', x, z, 1.1, '#2f9e6b', 1.4).walk(0.2, {
              left: [0.15, 0.3, 0.1],
              right: [-0.15, 0.3, 0.1],
            });
        }
        if (u === 'engenheiros') {
          c.sacos(0.9, -0.5, 4, -0.2);
          for (const [x, z, r] of [
            [-0.75, 0.3, 0.7],
            [0.75, 0.45, -0.7],
          ] as const)
            c.heroi('recruta', x, z, r, '#e08a2e', 1.5).pose({
              right: [-0.08, 0.2, 0.24],
              left: [0.08, 0.2, 0.24],
              lean: 0.45,
              y: -0.07,
              leftFoot: [0.09, 0, 0.1],
              rightFoot: [-0.08, 0, -0.08],
            });
          for (let i = 0; i < 3; i++)
            put(cyl(0.09, 0.09, 0.55, '#c8483c'), -0.17 + i * 0.17, 0.1, 0.95, c.g).rotation.x = PI / 2;
          put(box(0.5, 0.08, 0.2, '#2f3540', 0.02), 0, 0.2, 0.95, c.g);
          c.caixa(-1.6, -0.2, 0, 0.5);
        }
        if (u === 'artilharia') {
          c.canhao(0.1, 0, 0.75, OURO).scale.setScalar(1.6);
          c.heroi('recruta', -1.2, 0.3, 0.8, OURO, 1.3).pose({
            left: [0.1, 0.3, 0.2],
            right: [-0.1, 0.3, 0.2],
          });
          for (let i = 0; i < 4; i++)
            put(
              cyl(0.02, 0.09, 0.42, '#c9a13b'),
              1.35 + (i % 2) * 0.22,
              0.21,
              0.7 + Math.floor(i / 2) * 0.22,
              c.g,
            );
          c.caixa(-1.4, -0.7, 0, 0.5);
        }
        if (u === 'motorizada' || u === 'mecanizada' || u === 'blindada')
          c.carro(u, 0, 0.2, 0.75, OURO, false, 3);
        olha(s, [0, 2.7, 6], [0, 0.55, 0], u === 'infantaria' ? 27 : 26);
      },
    ]),
  ),
  // ── Quartel
  'q-1': () => quartel(1),
  'q-2': () => quartel(2),
  'q-3': () => quartel(3),
  quartel: () => quartel(3, true),
  'm-quartel': () => quartel(2, false, true),
  // ── O quartel cheio de cada patente (doc 67)
  ...Object.fromEntries(LIMITES.map((_, i) => [`l-${i}`, () => patio(i)])),
  // ── Mapa de guerra
  'g-hoje': () => guerra('hoje'),
  'g-novo': () => guerra('novo'),
  'm-mapa': () => guerra('celular'),
  'm-frente': () => guerra('frente'),
};
const SELOS = (): Selo[] => [
  { p: [-4.6, 1.4, 3.9], i: 'Swords', c: 'dg', hp: 80 },
  { p: [-0.9, 1.4, 5.2], i: 'Bomb', c: 'dg', hp: 100 },
  { p: [2, 1.6, 3.9], i: 'CircleGauge', c: 'dg', hp: 65 },
  { p: [5, 1.5, 3.4], i: 'Crosshair', c: 'dg', hp: 100 },
  { p: [-2.6, 1.4, -2.7], i: 'Swords', c: 'ini', hp: 55 },
  { p: [3.9, 1.4, -2.6], i: 'Swords', c: 'ini', hp: 90 },
  { p: [7.7, 2.1, -5.4], i: 'Target', c: 'alvo' },
];

/** Morador a pé, com roupa comum: peças simples, sem farda. */
function civil(c: Campo, x: number, z: number, cor: string, k: number) {
  const g = new THREE.Group();
  const pele = ['#e2b08a', '#8a5a3c', '#c98f66', '#f0c7a2'][k]!;
  for (const [a, b] of [
    [-0.09, 0.1],
    [0.09, -0.1],
  ] as const)
    put(box(0.13, 0.36, 0.15, '#3a4766', 0.03), a, 0.18, b, g).rotation.x = -b * 4;
  put(box(0.4, 0.44, 0.26, cor, 0.07), 0, 0.56, 0, g);
  for (const a of [-0.26, 0.26]) put(box(0.1, 0.36, 0.12, cor, 0.04), a, 0.55, 0.06, g).rotation.x = -0.5;
  put(
    new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshLambertMaterial({ color: pele })),
    0,
    0.96,
    0,
    g,
  );
  put(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.215, 16, 10, 0, PI * 2, 0, 1.5),
      new THREE.MeshLambertMaterial({ color: ['#3b2a20', '#1d1715', '#7a4a28', '#c9ced6'][k]! }),
    ),
    0,
    0.99,
    -0.03,
    g,
  );
  if (k % 2) put(box(0.26, 0.24, 0.16, '#a8764a', 0.03), 0.32, 0.34, 0.12, g);
  c.por(g, x, z, PI / 2 - 0.15, 1.05);
}
/** Prender o coronel em quatro quadros: achar, cercar, tomar a guarda, levar. */
const CORONEL = [
  (s: Scene3D) => {
    const c = new Campo(s.scene);
    c.chao = () => c;
    for (const [x, z, r] of [
      [-2.9, -2.3, PI - 0.6],
      [-2.1, -2, PI - 0.4],
    ] as const)
      c.heroi('recruta', x, z, r, '#6f9a4c', 1).pose({
        right: [-0.05, 0.6, 0.17],
        left: [0.05, 0.6, 0.17],
        y: -0.06,
        lean: 0.2,
        leftFoot: [0.08, 0, 0.09],
        rightFoot: [-0.08, 0, -0.08],
      });
    c.mata([
      [-3.6, -2.1, 0.4, 'arvore'],
      [-1.4, -1.7, 0.35, 'arvore'],
    ]);
    c.heroi('comandante', 0.7, -6.1, 0, RUBRO, 1.2);
    c.anel(0.7, -6.1, 0.8, '#ffffff', 0.3);
    c.pelotao(-1.6, -6.4, 0, RUBRO, 2, 'parado', false);
    c.pelotao(2.9, -6.2, 0, RUBRO, 2, 'parado', false);
    selos = [{ p: [0.7, 1.4, -6.1], t: 'Coronel', i: 'Star', c: 'ini', g: true }];
    olha(s, [-4.4, 4.6, 2.6], [0, 0.4, -5.4], 36);
  },
  (s: Scene3D) => {
    const c = new Campo(s.scene);
    c.pelotao(-2.6, -2.2, PI - 0.5, OURO, 6, 'combate');
    c.pelotao(4, -2.4, PI + 0.6, OURO, 6, 'combate');
    c.carro('mecanizada', 0.7, -1, PI, OURO, true);
    c.heroi('comandante', 0.7, -6.1, 0, RUBRO, 1.2);
    c.pelotao(0.6, -3.7, 0, RUBRO, 4, 'combate', false);
    c.tiros([-2.4, -2.6], [0.4, -3.6], 3);
    c.tiros([3.8, -2.8], [0.9, -3.6], 3, 2);
    c.fumo(4.6, 0, -5, 5, '#d8dade', 0.35, 1.2);
    olha(s, [-0.4, 7.4, 5.4], [0.7, 0, -3.6], 38);
  },
  (s: Scene3D) => {
    const c = new Campo(s.scene);
    for (const [x, z, r] of [
      [-0.7, -5.4, 1.9],
      [2.1, -5.5, -1.9],
      [0.1, -4.4, PI - 0.3],
      [1.4, -4.4, PI + 0.3],
    ] as const)
      c.heroi('recruta', x, z, r, OURO, 1, true);
    c.heroi('comandante', 0.7, -5.9, 0, RUBRO, 1.2).pose({
      right: [-0.17, 0.72, 0.05],
      left: [0.17, 0.72, 0.05],
    });
    c.anel(0.7, -5.9, 1.9, '#ffffff', 0.25);
    selos = [{ p: [0.7, 1.75, -5.9], t: 'Cercado: 5 s', i: 'Lock', c: 'alvo', g: true }];
    olha(s, [-1.8, 3, 0.2], [0.7, 0.6, -5.8], 36);
  },
  (s: Scene3D) => {
    const c = new Campo(s.scene);
    c.heroi('comandante', 0.7, -2.3, 0.1, RUBRO, 1.2).walk(0.15, {
      right: [-0.03, 0.27, 0.17],
      left: [0.03, 0.27, 0.17],
      head: [0, 0.25],
    });
    c.heroi('veterano', -0.15, -2.2, 0.1, OURO, 1.15).walk(0.4);
    c.heroi('veterano', 1.55, -2.3, 0.1, OURO, 1.15).walk(0.65);
    c.pelotao(0.8, -3.7, 0.1, OURO, 4, 'marcha', false);
    c.carro('motorizada', 3.4, -0.5, 0.5, OURO);
    c.fumo(-3.4, 0, -6.4, 6, '#6b6d73', 0.35, 2);
    olha(s, [-1.7, 2.5, 3.6], [1, 0.75, -2.6], 34);
  },
];

/** Todos os pelotões que cabem numa patente, em formação: cada base é uma vaga (doc 67). */
function patio(i: number) {
  const s = monta(undefined, 16);
  const c = new Campo(s.scene);
  c.chao([]);
  c.bosque(60, (x, z) => Math.abs(x) > 10.5 || z < -8, 'arvore', 0.95);
  c.bandeira(-9.9, -5.4, '#1f3a68', 3);
  // O chão ondula: a tropa e as bases ficam logo acima dele.
  c.alt = () => 0.3;
  const fila = Object.entries(EXEMPLO[i]!).flatMap(([id, n]) => Array.from({ length: n }, () => id));
  fila.forEach((id, n) => {
    const [x, z] = [((n % 5) - 2) * 3.5, 2.6 - Math.floor(n / 5) * 3.5];
    put(box(3, 0.06, 3, PESADOS.includes(id) ? '#c9a13b' : '#e6dfcb', 0.02), x, 0.3, z, c.g);
    if (id === 'motorizada' || id === 'mecanizada' || id === 'blindada')
      c.carro(id, x, z, 0.35, OURO, false, 2.5);
    else if (id === 'artilharia') {
      c.canhao(x, z, 0.5, OURO).scale.setScalar(1.35);
      c.pelotao(x - 0.8, z + 0.5, 0.2, OURO, 2, 'parado', false);
    } else c.pelotao(x, z + 0.1, 0.1, OURO, TUDO.find((t) => t.id === id)!.gente, 'parado', false);
  });
  for (let n = fila.length; n < 15; n++)
    put(box(3, 0.03, 3, '#7fb35a', 0.02), ((n % 5) - 2) * 3.5, 0.28, 2.6 - Math.floor(n / 5) * 3.5, c.g);
  olha(s, [0, 15, 17], [0, 0, -0.9], 33);
}

/** O quartel do jogador em três tamanhos. */
function quartel(n: number, nomes = false, emPe = false) {
  const s = monta(undefined, 14);
  const c = new Campo(s.scene);
  c.chao([
    [
      [0, 15],
      [0, 5],
      [0, -5],
    ],
    [
      [-8, 0.6],
      [8, 0.6],
    ],
  ]);
  const lim = n === 1 ? 5.4 : n === 2 ? 7.4 : 9;
  const cor = n === 1 ? '#a8764a' : '#b3ab9c';
  const zf = n === 1 ? -4 : -6;
  const zp = 5.6;
  c.muro([-lim, zf], [lim, zf], cor);
  c.muro([-lim, zf], [-lim, zp], cor);
  c.muro([lim, zf], [lim, zp], cor);
  c.muro([-lim, zp], [-1.2, zp], cor);
  c.muro([1.2, zp], [lim, zp], cor);
  c.torre(-1.5, zp + 0.1, OURO);
  if (n > 1) c.torre(1.5, zp + 0.1, OURO);
  c.bosque(70, (x, z) => Math.abs(x) > lim + 1.6 || z < zf - 1.4, 'arvore', 0.95);
  c.bandeira(0, n === 1 ? -1.6 : -2.4, '#1f3a68', 3.2);
  // Alojamento
  c.barraca(-3.6, -2.4, 0.15, 1.2);
  if (n > 1) c.barraca(-5.6, -3.6, 0.15, 1.2);
  if (n > 2) c.barraca(-7.4, -2, 0.3, 1.2);
  // Campo de treino
  for (let i = 0; i < 3; i++) {
    const a = new THREE.Group();
    put(cyl(0.42, 0.42, 0.08, '#f2f4f7'), 0, 0.85, 0, a).rotation.x = PI / 2;
    put(cyl(0.27, 0.27, 0.09, '#c8483c'), 0, 0.85, 0.03, a).rotation.x = PI / 2;
    put(cyl(0.11, 0.11, 0.1, '#f2f4f7'), 0, 0.85, 0.06, a).rotation.x = PI / 2;
    put(box(0.07, 0.6, 0.07, '#7a5235', 0.01), 0, 0.3, 0, a);
    c.por(a, -4.4 + i * 1.05, 4.7);
  }
  c.pelotao(-3.4, 2.5, 0, OURO, 8, 'combate', false);
  c.heroi('veterano', -1.5, 3.1, -1.6, OURO, 1.2).pose({ right: [-0.24, 0.5, 0.14] });
  // Depósito
  c.casa('armazem', n === 1 ? 3.4 : 4.6, -2.6, 0, 1.6);
  c.caixa(2.5, -0.5);
  c.caixa(2.95, -0.55);
  c.caixa(2.7, -0.5, 0.36);
  if (n > 1) {
    // Oficina
    const o = new THREE.Group();
    put(box(2.6, 0.1, 2, '#8f98a6', 0.02), 0, 1.5, 0, o).rotation.x = 0.1;
    for (const a of [-1.2, 1.2])
      for (const b of [-0.85, 0.85]) put(box(0.12, 1.5, 0.12, '#5d6676', 0.01), a, 0.75, b, o);
    put(box(2.4, 1.2, 0.08, '#b8653f', 0.02), 0, 0.7, -0.85, o);
    c.por(o, 4.6, 2.8);
    c.carro('motorizada', 4.6, 2.9, 0.3, OURO, false, 1.9);
  }
  if (n > 2) {
    c.carro('blindada', 7.2, 3.3, 0.2, OURO);
    c.carro('mecanizada', 7.2, 0.9, 0.2, OURO);
    c.casa('posto_saude', -6.9, 2.4, 0, 1.25);
    c.casa('quartel', 0.2, -4.6, 0, 1.15);
    c.antena(7.7, -4.6, 3.6);
  } else c.barraca(0.6, n === 1 ? -3 : -4.4, 0, 1.5, '#b98d2c');
  if (n > 1) c.carro('mecanizada', 2.5, 3.8, 0.2, OURO, false, 1.8);
  if (emPe) olha(s, [-3, 17, 21], [0, 0, 2.4], 56);
  else olha(s, [-5, 11.5, 16], [0, 0, 0], n === 1 ? 32 : 36);
  if (nomes)
    selos = [
      { p: [-3.4, 1.5, 3.4], t: 'Campo de treino', i: 'Dumbbell', g: true },
      { p: [-5.6, 2, -3.4], t: 'Alojamento', i: 'Tent', g: true },
      { p: [0.2, 3, -5], t: 'Sala de comando', i: 'Map', g: true },
      { p: [4.8, 2, -2.6], t: 'Depósito', i: 'Package', g: true },
      { p: [4.9, 2.1, 2.8], t: 'Oficina', i: 'Wrench', g: true },
      { p: [-7, 1.6, 2.2], t: 'Enfermaria', i: 'HeartPulse', g: true },
    ];
}

/** O mapa de guerra de verdade, do próprio jogo; `novo` soma a coluna em marcha e a frente. */
async function guerra(m: 'hoje' | 'novo' | 'celular' | 'frente') {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:100vw;height:100vh;display:block';
  palco.append(canvas);
  const get = HTMLCanvasElement.prototype.getContext;
  // A foto lê o canvas depois do desenho.
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, o?: object) {
    return get.call(
      this,
      t as '2d',
      (/webgl/.test(t) ? { ...o, preserveDrawingBuffer: true } : o) as undefined,
    );
  } as typeof get;
  const v = new WarView(canvas, { onTap: () => {} });
  const cfg = { rules: DEFAULT_WAR_RULES, specs: DEFAULT_DIVISION_SPECS, botAggression: 0 };
  const agora = Date.now();
  const e = initialWarState(cfg, agora);
  const dg = e.divisions.filter((d) => d.nation === 'dg');
  const val = e.divisions.filter((d) => d.nation === 'valoria');
  dg[1]!.at = 'D';
  dg[2]!.at = 'E';
  val[1]!.at = 'P';
  const war = {
    cycle: 1,
    now: new Date(agora).toISOString(),
    nextCycleAt: new Date(agora + 9e5).toISOString(),
    config: cfg,
    relations: [
      { a: 'dg', b: 'valoria', status: 'guerra', until: null, aggressor: 'valoria', exhaustion: 10 },
    ],
    provinces: Object.entries(e.provinces).map(([id, p]) => ({
      id,
      owner: p.owner,
      supplied: true,
      details: { garrison: 100, fort: 0, fortReadyAt: null, defense: 9 },
    })),
    divisions: e.divisions.map((d) => ({ ...d, mine: false, commanded: false, attack: 6 })),
    battles: [],
    season: null,
  } as unknown as War;
  v.setWar(war);
  await new Promise((ok) => setTimeout(ok, 2500));
  ponto = (p) => {
    const w = v as unknown as { camera: THREE.OrthographicCamera };
    const k = new THREE.Vector3(...p).project(w.camera);
    return { x: ((k.x + 1) / 2) * innerWidth, y: ((1 - k.y) / 2) * innerHeight };
  };
  v.focus('C', m === 'celular' || m === 'frente' ? 1.35 : 2.1);
  if (m === 'celular' || m === 'frente') (v as unknown as { target: THREE.Vector3 }).target.set(18.6, 0, 8.4);
  await new Promise((ok) => setTimeout(ok, 1200));
  if (m === 'hoje') return;
  const cena3 = (v as unknown as { scene: THREE.Scene }).scene;
  const c = new Campo(cena3);
  c.alt = () => 0.3;
  // Do centro da província C até a fronteira de Valória (N), nas casas do próprio mapa.
  const rota: P[] = [
    [15.6, 7.6],
    [17, 6.95],
    [18.3, 6.5],
    [19.7, 6.7],
    [21, 6.9],
  ];
  const curva = new THREE.CatmullRomCurve3(rota.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  c.seta(rota, '#ffffff', 0.13);
  const ate = m === 'frente' ? 0.9 : 0.6;
  const fila: Parameters<Campo['tropa']>[0] = [];
  for (let i = 0; i < 9; i++) {
    const u = ate - i * 0.058;
    const [p, t] = [curva.getPointAt(u), curva.getTangentAt(u)];
    const r = Math.atan2(t.x, t.z);
    if (i === 3 || i === 6)
      fila.push({ k: i === 3 ? 'mecanizada' : 'motorizada', x: p.x, z: p.z, r, cor: OURO, s: 0.85 });
    else
      for (const k of [-0.17, 0.17])
        fila.push({
          k: i ? 'recruta-marcha' : 'comandante-marcha',
          x: p.x + t.z * k,
          z: p.z - t.x * k,
          r,
          cor: OURO,
          s: 0.78,
        });
  }
  c.tropa(fila);
  for (let i = 0; i < 5; i++) {
    const p = curva.getPointAt(Math.max(0.02, ate - 0.42 - i * 0.03));
    c.fumo(p.x, 0.02, p.z, 2, '#efe6cf', 0.09, 0.14);
  }
  const p = curva.getPointAt(ate);
  c.anel(21, 6.9, 0.55, '#ff6b5e', 0.3);
  selos =
    m === 'celular'
      ? [{ p: [p.x, 1.35, p.z], t: 'Chega em 6 min', i: 'Clock', c: 'dg' }]
      : [
          { p: [p.x, 1.35, p.z], t: 'Sua tropa: chega em 6 min', i: 'Clock', c: 'dg', g: true },
          { p: [21.4, 0.2, 8.2], t: 'Frente: 64% enfraquecida', i: 'Swords', c: 'ini', g: true },
          { p: [15.8, 0.3, 9], t: 'Ponte caída no caminho', i: 'TriangleAlert', c: 'alvo', g: true },
        ];
  if (m === 'frente') selos = [];
  (v as unknown as { invalidate(): void }).invalidate();
  await new Promise((ok) => setTimeout(ok, 800));
  if (q.has('video')) {
    const w = v as unknown as { camera: THREE.Camera; renderer: THREE.WebGLRenderer; raf: number };
    w.camera.updateMatrixWorld();
    Object.assign(window, { arcadeStage: { scene: cena3, cam: w.camera, renderer: w.renderer } });
    cancelAnimationFrame(w.raf);
    (v as unknown as { loop(): void }).loop = () => {};
  }
}

const Rotulos = () => (
  <>
    {selos.map((x, i) => {
      const { x: l, y } = ponto(x.p);
      const I = x.i ? (Icones as unknown as Record<string, LucideIcon>)[x.i] : null;
      return (
        <div
          key={i}
          className={`selo ${x.c ?? ''} ${x.g ? 'g' : ''} ${x.t ? '' : 'so'}`}
          style={{ left: l, top: y }}
        >
          {I ? <I strokeWidth={2.4} /> : null}
          {x.t}
          {x.hp ? <i style={{ ['--v' as string]: `${x.hp}%` }} /> : null}
        </div>
      );
    })}
  </>
);
await carrega();
await CENAS[cena]!();
await document.fonts.ready;
await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 50)));
const st = (
  window as unknown as {
    arcadeStage?: { draw?: () => void; scene: THREE.Scene; cam: THREE.Camera; renderer: THREE.WebGLRenderer };
  }
).arcadeStage;
if (st) st.renderer.render(st.scene, st.cam);
flushSync(() => createRoot(document.getElementById('rotulos')!).render(<Rotulos />));
Object.assign(window, { palcoVideo: { MEXE, alvo } });
document.title = 'pronto';
