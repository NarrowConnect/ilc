// Cenas animadas do vídeo que explica o bairro (doc 58). Cada uma devolve o quadro de um momento, de 0 a 1.
import * as THREE from 'three';
import { C, Mb } from '../../apps/web/src/world/models';
import { taxi } from './cidade-pecas';
import * as E from './evolucao-pecas';
import type { Estilo } from './blocos-pecas';
import type { Pecas } from './blocos-3d';
import { cam, F, H, ico, look, person, put, renderer, scene, W } from './kit';

export type Quadro = (u: number, s: number) => void;
declare global {
  interface Window {
    /** Desenha o momento `s` (em segundos) de uma cena que dura `dur`. */
    quadro: (s: number, dur: number) => void;
  }
}
export const lim = (x: number) => Math.max(0, Math.min(1, x));
/** Quanto de `a` a `b` já passou, com começo e fim suaves. */
export const passo = (u: number, a: number, b: number) => {
  const x = lim((u - a) / (b - a));
  return x * x * (3 - 2 * x);
};
/** Aparece com um pulinho. */
export const pulo = (u: number, a: number, d = 0.07) => {
  const x = lim((u - a) / d) - 1;
  return Math.max(0.0001, 1 + 2.4 * x * x * x + 1.4 * x * x);
};
export const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i]! - v) * k);
export const voa = (u: number, de: number[], ate: number[], t0: number[], t1: number[], fov: number) =>
  look(mix(de, ate, u), mix(t0, t1, u), fov);

const bolhas: { s: THREE.Sprite; prop: number; k: number }[] = [];
/** Mesmo tamanho em qualquer distância, sem sair da tela nem entrar na legenda. */
function acomoda() {
  cam.updateMatrixWorld();
  const alvo = new THREE.Vector3();
  for (const { s, prop, k } of bolhas) {
    if (!s.visible) continue;
    alvo.copy(s.position).applyMatrix4(cam.matrixWorldInverse);
    const meia = Math.tan((cam.fov * Math.PI) / 360) * -alvo.z;
    const alt = meia * 2 * 0.05 * k;
    s.scale.set(alt * prop, alt, 1);
    const larg = (meia * W) / H;
    const folga = Math.max(0, larg * 0.95 - (alt * prop) / 2);
    alvo.x = Math.max(-folga, Math.min(folga, alvo.x));
    // A imagem está 10% mais alta que o centro da câmera.
    alvo.y = Math.max(-meia * 0.5, Math.min(meia * 0.66, alvo.y));
    s.position.copy(alvo.applyMatrix4(cam.matrixWorld));
  }
}
/** Etiqueta que sempre olha para a câmera: ícone e texto numa pílula. */
export async function bolha(icone: string, texto: string, fundo = '#ffffff', tinta = '#1b2230', tam = 1) {
  const c = document.createElement('canvas');
  const x = c.getContext('2d')!;
  x.font = F(62, 800);
  const larg = x.measureText(texto).width;
  const ic = icone ? 76 : 0;
  c.width = Math.ceil(larg + ic + (icone && texto ? 16 : 0) + 76);
  c.height = 120;
  x.fillStyle = fundo;
  x.beginPath();
  x.roundRect(2, 2, c.width - 4, 116, 58);
  x.fill();
  if (icone) {
    const i = new Image();
    i.src = `data:image/svg+xml;utf8,${encodeURIComponent(ico(icone, 70, { color: tinta, strokeWidth: 2.4 }))}`;
    await i.decode();
    x.drawImage(i, 36, 25, 70, 70);
  }
  x.font = F(62, 800);
  x.fillStyle = tinta;
  x.textBaseline = 'middle';
  x.fillText(texto, 38 + ic + (icone ? 12 : 0), 63);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.renderOrder = 9;
  const prop = c.width / c.height;
  scene.add(s);
  const eu = { s, prop, k: 0 };
  bolhas.push(eu);
  return {
    s,
    /** Tamanho de 0 a 1 e opacidade. */
    em(x: number, y: number, z: number, k = 1, op = 1) {
      s.position.set(x, y, z);
      eu.k = k * tam;
      s.material.opacity = op;
      s.visible = k > 0.01 && op > 0.01;
    },
  };
}

/** Quem se move: vai e volta entre dois pontos, sem parar. */
export const gente: ((s: number) => void)[] = [];
const PELE = ['#c98d5f', '#8a5a3c', '#e8b98f'];
export function pessoa(
  a: [number, number],
  b: [number, number],
  camisa: string,
  fase = 0,
  tam = 0.36,
  vel = 0.55,
) {
  const p = person({ skin: PELE[gente.length % 3]!, hair: '#33241c', shirt: camisa, pants: '#33415c' });
  p.scale.setScalar(tam);
  p.traverse((m) => (m.castShadow = false));
  put(p, a[0], 0.03, a[1]);
  p.traverse((m) => (m.castShadow = false));
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const rumo = Math.atan2(b[0] - a[0], b[1] - a[1]);
  gente.push((s) => {
    const k = ((((s * vel) / d + fase) % 2) + 2) % 2;
    const volta = k > 1;
    const t = volta ? 2 - k : k;
    const ang = Math.sin(s * 9 + fase * 7);
    p.position.set(a[0] + (b[0] - a[0]) * t, 0.03 + Math.abs(ang) * 0.02, a[1] + (b[1] - a[1]) * t);
    p.rotation.y = rumo + (volta ? Math.PI : 0);
    p.children[0]!.rotation.x = ang * 0.55;
    p.children[1]!.rotation.x = -ang * 0.55;
  });
  return p;
}
/** Carro que segue em linha reta e recomeça do outro lado. */
export function carro(
  P: Pecas,
  cor: string | null,
  eixo: 'x' | 'z',
  fixo: number,
  de: number,
  ate: number,
  fase: number,
  tam = 2.5,
  vel = 3.2,
) {
  const m = P.malha(() => P.g0(cor ? E.carro(cor) : taxi().build(), 0, 0, { s: tam }));
  m.castShadow = false;
  const sen = Math.sign(ate - de);
  m.rotation.y = eixo === 'x' ? (sen > 0 ? 0 : Math.PI) : sen > 0 ? -Math.PI / 2 : Math.PI / 2;
  gente.push((s) => {
    const v = de + (((s * vel + fase) % Math.abs(ate - de)) + 0) * sen;
    m.position.set(eixo === 'x' ? v : fixo, 0.02, eixo === 'x' ? fixo : v);
  });
}

/** Ruas e vizinhos em volta do bloco médio, que fica de 1 a 10. */
export function vizinhanca(P: Pecas, extra: 'silhueta' | 'blocos' = 'blocos') {
  P.campoAberto();
  const ESTILOS: Estilo[] = ['classico', 'campo', 'moderno', 'praia', 'colonial'];
  P.malha(() => {
    const r = new Set<string>();
    for (let i = -13; i <= 15; i++) for (const j of [-8, 3]) r.add(`${i},${j}`);
    for (let j = -14; j <= 14; j++) for (const i of [-9, -5, -1, 3, 7, 11]) r.add(`${i},${j}`);
    P.ruasDe(r, 3, 1, 1);
    let n = 0;
    for (const a of [0, -1, 1, -2, 2])
      for (const z of [-3, 0, -7, 4, 7, -12]) {
        if (!a && !z) continue;
        const i = n++;
        if (extra === 'silhueta') P.silhueta(1 + a * 12, 1 + z * 3, i, 7);
        else
          P.bloco(1 + a * 12, 1 + z * 3, {
            nivel: [5, 8, 6, 9, 7, 4, 7, 6][i % 8]!,
            seed: i + 1,
            estilo: ESTILOS[i % 5],
            simples: true,
          });
      }
  });
  for (const [c, e, f, a, b, t] of [
    [C.red, 'x', 12.15, -36, 48, 41],
    [C.white, 'x', 12.15, -36, 48, 62],
    [C.gold, 'x', 10.9, 48, -36, 38],
    [null, 'x', 10.9, 48, -36, 60],
    [C.roofTeal, 'z', 12.1, 40, -30, 20],
    [C.roofBlue, 'z', 10.9, -30, 40, 35],
    [C.red, 'z', 0.1, 40, -30, 33],
  ] as const)
    carro(P, c, e, f, a, b, t);
}
export const luz = (P: Pecas, tam = 30, at = [18, 34, 26], t = [5, 0, 5]) => {
  P.dia();
  P.sol(at, t, tam);
};
/** Centros das nove parcelas do bloco médio, na ordem em que abrem. */
export const centroDe = (P: Pecas, i: number) => {
  const [c, l] = P.ORDEM[i]!;
  return [1 + c * 3 + 1.5, 1 + l * 3 + 1.5] as [number, number];
};
export const moradores = () => {
  for (const [a, b, c, f] of [
    [[0.75, 10.15], [10.2, 10.15], C.red, 0.2],
    [[10.2, 9.75], [0.8, 9.75], C.gold, 0.7],
    [[4, 3.9], [4, 9.4], C.purple, 0.4],
    [[7, 9.3], [7, 2.2], C.roofBlue, 0.1],
    [[10.25, 9], [10.25, 1.5], C.pink, 0.6],
    [[-3, 13.5], [14, 13.5], C.white, 0.3],
    [[13, 13.8], [2, 13.8], C.roofTeal, 0.5],
    [[13.3, 9.5], [13.3, 1], C.red, 0.8],
  ] as [[number, number], [number, number], string, number][])
    pessoa(a, b, c, f);
};

const CENAS: Record<string, (P: Pecas) => Promise<Quadro>> = {
  // Voo sobre a cidade: o centro de todos e os blocos em volta.
  async cidade(P) {
    luz(P, 62, [60, 85, 65], [24, 0, 6]);
    montaCidade(P, 1);
    const [a, b] = [
      await bolha('Landmark', 'De todos', '#1f3a68', '#ffffff'),
      await bolha('House', 'Dos cidadãos', '#f1bf3b', '#1b2230'),
    ];
    return (u) => {
      const k = passo(u, -0.25, 1.1);
      voa(k, [92, 62, 84], [40, 80, 78], [24, 0, 16], [24, 0, 8], 33);
      a.em(24, 5, 11, pulo(u, 0.42));
      b.em(25, 4, -5.5, pulo(u, 0.64));
    };
  },
  // Os três tamanhos, um de cada vez.
  async tamanhos(P) {
    luz(P, 60, [30, 60, 50], [26, 0, 4]);
    P.campoAberto();
    const T = [
      P.malha(() => P.pequeno(7, 35, { nivel: 6, seed: 0 }), 10, 36.5),
      P.malha(() => P.bloco(22, 31, { nivel: 9 }), 26.5, 35.5),
      P.malha(() => P.grande(0, -6, { nivel: 9 }), 22.5, 9),
    ];
    P.malha(() => {
      P.contorno(6.6, 34.6, 6.8, 3.8, 0.3);
      P.contorno(21.6, 30.6, 9.8, 9.8, 0.3);
      P.contorno(-0.5, -6.5, 46, 31, 0.4);
    });
    mata(P, 420, -40, -66, 126, 150, (x, z) => x < -3 || x > 49 || z < -10 || z > 45);
    const B = [
      await bolha('', '1 × 2', '#ffffff', '#1b2230'),
      await bolha('', '3 × 3', '#ffffff', '#1b2230'),
      await bolha('', '10 × 15', '#ffffff', '#1b2230'),
    ];
    const Q = [0.27, 0.43, 0.58];
    return (u) => {
      const k = passo(u, 0.5, 0.72);
      voa(k, [18, 50, 88], [22.5, 112, 106], [18.5, 0, 34], [22.5, 0, 17], 36);
      T.forEach((m, i) => m.scale.setScalar(pulo(u, Q[i]!, 0.06)));
      B[0]!.em(10, 4.6, 35, pulo(u, Q[0]! + 0.04));
      B[1]!.em(26.5, 5.4, 33, pulo(u, Q[1]! + 0.04));
      B[2]!.em(22.5, 8, 4, pulo(u, Q[2]! + 0.05));
    };
  },
  // O bloco abre e ganha construções, uma por uma.
  async construir(P) {
    luz(P);
    vizinhanca(P);
    P.malha(() => P.plano(1, 1, 9, 9, C.grass, 0.004));
    const nove = P.RECEITA.map((r, i) => {
      const [x, z] = centroDe(P, i);
      return P.malha(() => P.parcela(r, x - 1.5, z - 1.5, { nivel: 9 }), x, z);
    });
    return (u) => {
      const a = -0.35 + u * 0.55;
      look([5.5 + Math.sin(a + 0.6) * 33, 27, 5.5 + Math.cos(a + 0.6) * 33], [5.5, 0, 6.3], 27);
      nove.forEach((m, i) => m.scale.setScalar(pulo(u, 0.1 + i * 0.085, 0.07)));
    };
  },
  // As construções rendem e a pessoa coleta.
  async coleta(P) {
    luz(P);
    vizinhanca(P);
    P.malha(() => P.bloco(1, 1, { nivel: 9 }));
    moradores();
    const ponto = (nome: string) =>
      centroDe(
        P,
        P.RECEITA.findIndex((r) => r.startsWith(nome)),
      );
    const L = await Promise.all(
      (
        [
          ['olaria', 'BrickWall', '+6'],
          ['horta', 'Sprout', '+2'],
          ['atelie', 'PaintBucket', '+2'],
          ['casa', '', '+Đ30'],
          ['lojinha', '', '+Đ20'],
        ] as const
      ).map(async ([n, i, t]) => {
        const p = ponto(n);
        return { p, b: await bolha(i, t, i ? '#ffffff' : '#f1bf3b', '#1b2230') };
      }),
    );
    return (u) => {
      voa(passo(u, -0.1, 1.1), [21, 28, 37], [14, 27, 38], [6, 0, 5.8], [6, 0, 5.6], 28);
      L.forEach(({ p, b }, i) => {
        const nasce = 0.08 + i * 0.05;
        const pega = passo(u, 0.5 + i * 0.07, 0.6 + i * 0.07);
        b.em(
          p[0],
          2.7 + Math.sin(u * 40 + i) * 0.07 + pega * 3.4,
          p[1],
          pulo(u, nasce) * (1 + pega * 0.25),
          1 - pega * pega,
        );
      });
    };
  },
  // O mesmo bloco largado e cuidado.
  async cuidado(P) {
    luz(P);
    vizinhanca(P);
    const bom = P.malha(() => P.bloco(1, 1, { nivel: 9 }));
    const feio = P.malha(() => P.bloco(1, 1, { nivel: 9, feio: true }));
    const chuva = await Promise.all(
      [0, 1, 2, 3, 4, 5].map((i) =>
        bolha(['Droplets', 'Sparkles', 'Hammer'][i % 3]!, '', '#ffffff', '#257de0'),
      ),
    );
    const mais = await bolha('TrendingUp', '+5% na empresa', '#2f7d3b', '#ffffff');
    const menos = await bolha('TrendingDown', '−5% na empresa', '#c0262d', '#ffffff');
    return (u) => {
      look([16 - u * 5, 22, 32], [5.5, 0, 5.9], 26);
      // Começa bonito, fica largado quando a voz fala do abandono e volta no fim.
      const largado = u > 0.42 && u < 0.8;
      bom.visible = !largado;
      feio.visible = largado;
      const pisca = Math.min(Math.abs(u - 0.42), Math.abs(u - 0.8));
      bom.scale.y = feio.scale.y = 1 - 0.3 * Math.max(0, 1 - pisca / 0.025);
      mais.em(5.5, 5.4, 4, u < 0.5 ? pulo(u, 0.2) * (1 - passo(u, 0.38, 0.42)) : pulo(u, 0.86));
      menos.em(5.5, 5.4, 4, pulo(u, 0.5) * (1 - passo(u, 0.76, 0.8)));
      chuva.forEach((b, i) => {
        const t = ((u < 0.4 ? u / 0.1 : (u - 0.76) / 0.1) + i * 0.37) % 1;
        const vivo = u < 0.3 || (u > 0.76 && u < 0.92);
        const [x, z] = centroDe(P, (i * 2 + 1) % 9);
        b.em(x, 3.4 - t * 1.7, z, vivo ? 0.9 : 0, t < 0.8 ? 1 : 0);
      });
    };
  },
  // Moradores, carros e uma visita.
  async visita(P) {
    luz(P);
    vizinhanca(P);
    P.malha(() => P.bloco(1, 1, { nivel: 9, estilo: 'praia', seed: 4 }));
    moradores();
    const amigo = pessoa([-6, 10.5], [-5.9, 10.5], '#f1bf3b', 0, 0.55);
    gente.pop();
    const nome = await bolha('UserRound', 'Visita', '#f1bf3b', '#1b2230');
    const A = await Promise.all([
      bolha('Heart', 'Curtiu', '#ffffff', '#c0262d'),
      bolha('Droplets', 'Regou', '#ffffff', '#257de0'),
      bolha('HandHeart', 'Ajudou', '#ffffff', '#2f7d3b'),
    ]);
    return (u, s) => {
      voa(passo(u, 0, 1), [20, 19, 34], [12, 18, 32], [6, 0, 7], [5.2, 0.4, 7.2], 27);
      const k = passo(u, 0.34, 0.66);
      const ang = k < 1 && k > 0 ? Math.sin(s * 10) : 0;
      amigo.position.set(-6 + 11.5 * k, 0.03 + Math.abs(ang) * 0.04, 10.45);
      amigo.rotation.y = k >= 1 ? Math.PI * 0.95 : Math.PI / 2;
      amigo.children[0]!.rotation.x = ang * 0.6;
      amigo.children[1]!.rotation.x = -ang * 0.6;
      nome.em(amigo.position.x, 1.75, 10.45, pulo(u, 0.47));
      A.forEach((b, i) => {
        const q = 0.66 + i * 0.09;
        b.em([3.4, 6.9, 5.2][i]!, 2.9 + [0, 0.1, 1.7][i]! + passo(u, q, q + 0.3) * 0.5, 7, pulo(u, q));
      });
    };
  },
  // O bloco troca de estilo, e depois cada prédio com o seu.
  async estilos(P) {
    luz(P);
    vizinhanca(P);
    const E6: [Estilo, string][] = [
      ['classico', 'Clássico'],
      ['campo', 'Campo'],
      ['praia', 'Praia'],
      ['moderno', 'Moderno'],
      ['futuro', 'Futuro'],
    ];
    const M = E6.map(([e]) =>
      P.RECEITA.map((r, i) => {
        const [x, z] = centroDe(P, i);
        return P.malha(() => P.parcela(r, x - 1.5, z - 1.5, { nivel: 9, estilo: e }), x, z);
      }),
    );
    P.malha(() => P.plano(1, 1, 9, 9, C.grass, 0.004));
    const N = await Promise.all(E6.map(([, n]) => bolha('Paintbrush', n, '#ffffff', '#1b2230')));
    const misto = await bolha('Shuffle', 'Misture os estilos', '#f1bf3b', '#1b2230');
    return (u) => {
      look([5.5 + Math.sin(0.25 + u * 0.5) * 32, 20, 5.5 + Math.cos(0.25 + u * 0.5) * 32], [5.5, 0, 6], 25);
      const T = [0, 0.16, 0.3, 0.44, 0.58, 0.76];
      const k = T.findLastIndex((t) => u >= t);
      M.forEach((l, e) =>
        l.forEach((m, i) => {
          const eu = k < 5 ? k : (i * 2 + 1) % 5;
          const antes = k < 5 ? k - 1 : 4;
          const troca = T[k]! + i * 0.008;
          m.visible = u >= troca ? e === eu : e === antes;
          const d = (u - troca) / 0.05;
          m.scale.setScalar(k && d >= 0 && d < 1 ? pulo(d, 0, 1) * 0.4 + 0.6 : 1);
        }),
      );
      N.forEach((b, i) => b.em(5.5, 5.6, 4, i === k ? pulo(u, T[i]! + 0.01, 0.04) : 0));
      misto.em(5.5, 5.6, 4, pulo(u, T[5]! + 0.02, 0.05));
    };
  },
  // Vende o médio, compra o grande, e tudo vai junto.
  async troca(P) {
    luz(P, 58, [50, 70, 60], [22, 0, 8]);
    P.campoAberto();
    P.malha(() => {
      const r = new Set<string>();
      for (let x = -8; x <= 24; x++) for (const j of [-1, 10, 15]) r.add(`${x},${j}`);
      for (let j = -12; j <= 24; j++) for (const x of [-1, 15]) r.add(`${x},${j}`);
      P.ruasDe(r, 3);
      const ST: Estilo[] = ['campo', 'moderno', 'praia', 'colonial', 'classico'];
      [-36, -18, 0, 18, 36, 54].forEach((x, i) => {
        if (x !== 18) P.bloco(x, 36, { nivel: 7 + (i % 3), seed: i, simples: true, estilo: ST[i % 5] });
        P.bloco(x, 48, { nivel: 6 + (i % 4), seed: i + 4, simples: true, estilo: ST[(i + 2) % 5] });
        P.bloco(x, 57, { nivel: 6 + (i % 3), seed: i + 9, simples: true, estilo: ST[(i + 3) % 5] });
      });
      P.grande(0, -33, { nivel: 9, simples: true, estilo: 'colonial' });
    });
    // O lote antigo, que volta a ser gramado, e o terreno novo.
    P.malha(() => P.plano(18, 36, 9, 9, C.grassDark, 0.004));
    const partes = [1, 4, 7, 10].map((n) => P.malha(() => P.grande(0, 0, { nivel: 9, partes: n })));
    const mato = P.malha(() => P.grande(0, 0, { nivel: 9, partes: 0 }));
    const mudanca = P.malha(() => P.bloco(18, 36, { nivel: 9 }), 22.5, 40.5);
    const vende = await bolha('Tag', 'Vendido', '#c0262d', '#ffffff');
    const compra = await bolha('MapPinned', 'Bloco novo', '#f1bf3b', '#1b2230');
    const junto = await bolha('PackageCheck', 'Tudo vai junto', '#ffffff', '#1b2230');
    return (u) => {
      const z = passo(u, 0.16, 0.36);
      voa(z, [34, 34, 80], [22.5, 106, 108], [22, 0, 39], [22.5, 0, 21], 36);
      vende.em(22.5, 6.5, 39, pulo(u, 0.17) * (1 - passo(u, 0.32, 0.36)));
      compra.em(22.5, 5, 12, pulo(u, 0.34) * (1 - passo(u, 0.5, 0.54)));
      const v = passo(u, 0.48, 0.66);
      mudanca.position.set(22.5, Math.sin(v * Math.PI) * 13, 40.5 - 16.5 * v);
      mudanca.scale.setScalar(Math.max(0.0001, 1 - passo(u, 0.64, 0.68)));
      junto.em(
        22.5,
        mudanca.position.y + 5.5,
        mudanca.position.z,
        pulo(u, 0.48) * (1 - passo(u, 0.64, 0.68)),
      );
      const n = u < 0.66 ? -1 : u < 0.76 ? 0 : u < 0.83 ? 1 : u < 0.9 ? 2 : 3;
      mato.visible = n < 0;
      partes.forEach((m, i) => {
        m.visible = i === n;
        const t = [0.66, 0.76, 0.83, 0.9][i]!;
        m.scale.y = Math.max(0.3, pulo(u, t, 0.05));
      });
    };
  },
  // A cidade ganha quadras, e o porto e o aeroporto aumentam.
  async cresce(P) {
    luz(P, 78, [70, 110, 80], [24, 0, 2]);
    const { anel, costas } = montaCidade(P, 2);
    const gente = await bolha('Users', 'Chegou gente', '#ffffff', '#1b2230');
    const porto = await bolha('Ship', 'Porto maior', '#1f3a68', '#ffffff');
    const aero = await bolha('Plane', 'Aeroporto maior', '#1f3a68', '#ffffff');
    return (u) => {
      voa(passo(u, 0.05, 1), [150, 105, 62], [168, 150, 92], [24, 0, 12], [24, 0, 6], 35);
      anel.forEach((m, i) => {
        m.scale.setScalar(pulo(u, 0.1 + (i / anel.length) * 0.42, 0.06));
      });
      gente.em(24.5, 12, -14, pulo(u, 0.08) * (1 - passo(u, 0.5, 0.55)));
      costas[0]!.visible = u < 0.62;
      costas[1]!.visible = u >= 0.62;
      costas[1]!.scale.y = Math.max(0.2, pulo(u, 0.62, 0.06));
      porto.em(46, 9, 30, pulo(u, 0.64));
      aero.em(4, 9, 27, pulo(u, 0.72));
    };
  },
  // O fecho: a câmera sobe do bloco da pessoa.
  async fim(P) {
    luz(P, 46, [26, 46, 34], [5, 0, 3]);
    vizinhanca(P);
    P.malha(() => P.bloco(1, 1, { nivel: 9 }));
    moradores();
    return (u) => voa(passo(u, -0.1, 1.15), [13, 13, 25], [30, 54, 62], [5.5, 0, 6.5], [5.5, 0, 1], 28);
  },
};

/** Água até o horizonte, por baixo da terra. */
export const mar = (P: Pecas) => (P.campoAberto('#4db9e0').position.y = -0.95);
/** Árvores soltas onde `livre` deixar. */
export const mata = (
  P: Pecas,
  n: number,
  x0: number,
  z0: number,
  w: number,
  d: number,
  livre: (x: number, z: number) => boolean,
) =>
  P.malha(() => {
    for (let k = 0; k < n; k++) {
      const [x, z] = [P.at(k, w) + x0, P.at(k + 300, d) + z0];
      if (livre(x, z)) P.g0(k % 3 ? new Mb().tree(0, 0, 3).build() : new Mb().pine(0, 0, 3.4).build(), x, z);
    }
  });
/** Centro, ruas e `n` faixas de quadras. A última faixa vem em peças soltas, para entrar animada. */
export function montaCidade(P: Pecas, n: 1 | 2, semChao = false) {
  const [a, b] = [-n, 2 + n];
  // A terra segue até longe: só a frente é mar, para a cidade não parecer uma ilha.
  if (!semChao) {
    P.chaoCidade(-330, -330, 380, 36);
    const [x0, z0, x1] = [a * 16 - 6, -n * 11 - 5, b * 16 + 23];
    mata(P, 900, -130, -150, 320, 182, (x, z) => x < x0 || x > x1 || z < z0);
  }
  mar(P);
  const costas = (n === 1 ? [1] : [1, 2]).map((t) =>
    P.malha(() => P.costa(...(P.LADOS[t - 1] as [number, number]), t)),
  );
  costas.forEach((m) => m.position.set(4, 0, 2));
  const TIPOS = ['g', 'm', 'p', 'm', 'g'] as const;
  const anel: THREE.Mesh[] = [];
  const umaQuadra = (bx: number, by: number, comRua: Set<string> | null) => {
    const [x, z] = [bx * 16, by * 11];
    const seed = Math.abs(bx * 13 + by * 29 + 3);
    const q = TIPOS[seed % 5]!;
    if (comRua) P.ruasQuadra(comRua, x, z, q);
    P.quadra(x, z, q, seed, q === 'g' ? 1 : 0.9);
    return q;
  };
  P.malha(() => {
    P.centro();
    const r = new Set<string>();
    P.ruasCentro(r);
    for (let by = -1; by <= 1; by++)
      for (let bx = -1; bx <= 3; bx++) if (by < 0 || bx < 0 || bx > 2) umaQuadra(bx, by, r);
    P.ruasDe(r);
  });
  if (n === 2)
    for (let by = -2; by <= 1; by++)
      for (let bx = -2; bx <= 4; bx++) {
        if (bx > -2 && bx < 4 && by > -2) continue;
        anel.push(
          P.malha(
            () => {
              const r = new Set<string>();
              umaQuadra(bx, by, r);
              P.ruasDe(r);
            },
            bx * 16 + 8,
            by * 11 + 6,
          ),
        );
      }
  for (const [c, e, f, d, g, t] of [
    [C.red, 'x', 0.68, -15, 64, 30],
    [C.white, 'x', 11.68, -15, 64, 12],
    [C.gold, 'x', 11.35, 64, -15, 40],
    [null, 'x', 22.68, -15, 64, 44],
    [C.roofTeal, 'x', 22.35, 64, -15, 25],
    [C.red, 'z', 12.35, 22, 0, 5],
    [C.roofBlue, 'z', 24.35, 0, 22, 12],
    [C.white, 'z', 36.35, 22, 0, 16],
  ] as const)
    carro(P, c, e, f, d, g, t, 1.25, 2.6);
  return { anel, costas };
}

export async function filma(nome: string, P: Pecas) {
  const { CONCEITO } = await import('./conceito-video');
  const q = await { ...CENAS, ...CONCEITO }[nome]!(P);
  // A legenda ocupa a parte de baixo: a cena sobe um pouco na tela.
  cam.setViewOffset(W, H, 0, H * 0.1, W, H);
  renderer.shadowMap.autoUpdate = false;
  let n = 0;
  window.quadro = (s, dur) => {
    gente.forEach((f) => f(s));
    q(s / dur, s);
    cam.updateProjectionMatrix();
    acomoda();
    // A sombra é a parte mais lenta: refaz a cada três quadros.
    renderer.shadowMap.needsUpdate = n++ % 3 === 0;
    renderer.render(scene, cam);
  };
  window.quadro(0.4, 1);
}
