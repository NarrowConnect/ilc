// Cenas do vídeo do novo conceito de jogo (doc 65): a nação, as cidades e o bairro novo dentro delas.
import * as THREE from 'three';
import { C, Mb } from '../../apps/web/src/world/models';
import type { Pecas } from './blocos-3d';
import {
  bolha,
  carro,
  centroDe,
  gente,
  luz,
  mar,
  mix,
  montaCidade,
  moradores,
  passo,
  pessoa,
  pulo,
  type Quadro,
  vizinhanca,
  voa,
} from './blocos-video';
import { apartamentos } from './cidades-pecas';
import * as E from './evolucao-pecas';
import { look, scene } from './kit';

const AZUL = '#1f3a68';
const OURO = '#f1bf3b';
const PRETO = '#1b2230';
/** Câmera em volta de um ponto: ângulo a partir do sul, altura em graus e distância. */
const gira = (t: number[], ang: number, alt: number, d: number, fov: number) =>
  look(
    [
      t[0]! + Math.sin(ang) * Math.cos(alt) * d,
      t[1]! + Math.sin(alt) * d,
      t[2]! + Math.cos(ang) * Math.cos(alt) * d,
    ],
    t,
    fov,
  );
/** Luz do dia, para a noite voltar ao ponto certo. */
const DIA = { ceu: new THREE.Color('#8fcff0'), amb: 1.7, sol: 2.3 };

export const CONCEITO: Record<string, (P: Pecas) => Promise<Quadro>> = {
  // As sete cidades da nação.
  async 'c-nacao'(P) {
    luz(P, 130, [60, 110, 80], [20, 0, -30]);
    P.nacao();
    P.chaoCidade(-400, -420, 440, 42);
    mar(P);
    const L = await Promise.all(
      (
        [
          [20, 24, 'Capital Democrática', OURO],
          [-47, 28, 'Costa do Poente', '#ffffff'],
          [95, 2, 'Campos do Leste', '#ffffff'],
          [-17, -52, 'Vale Cívico', '#ffffff'],
          [43, -58, 'Passo do Norte', '#ffffff'],
          [98, -50, 'Bosque da União', '#ffffff'],
          [-82, -54, 'Serra da Aliança', '#ffffff'],
        ] as const
      ).map(async ([x, z, t, c]) => ({ x, z, b: await bolha('', t, c, PRETO) })),
    );
    return (u) => {
      const k = passo(u, -0.1, 1.1);
      gira([mix([12], [8], k)[0]!, 0, -16], 1.25 - k * 0.3, 0.72 + k * 0.1, 455 - k * 15, 36);
      L.forEach(({ x, z, b }, i) => b.em(x, 11, z, pulo(u, 0.34 + i * 0.075)));
    };
  },
  // Quatro caminhos: uma pessoa na frente do lugar de cada um.
  async 'c-areas'(P) {
    luz(P, 20, [14, 26, 20], [0, 0, 0]);
    P.campoAberto();
    const LUG = [
      ['universidade', -3.1, -4.6, C.roofTeal, 'GraduationCap', 'Civil'],
      ['fabrica', 3.1, -4.6, C.gold, 'Factory', 'Empresarial'],
      ['quartel', -3.1, 4, '#5d6b3c', 'Shield', 'Militar'],
      ['congresso', 3.1, 4, C.navy, 'Landmark', 'Administração'],
    ] as const;
    P.malha(() => {
      P.plano(-0.55, -11, 1.1, 30, '#e6d3a8', 0.02);
      P.plano(-12, -0.9, 24, 1.1, '#e6d3a8', 0.021);
      for (let k = 0; k < 60; k++) {
        const [x, z] = [P.at(k, 26) - 13, P.at(k + 70, 30) - 16];
        if (Math.abs(x) < 6.2 && z > -8 && z < 8.4) continue;
        P.g0(k % 3 ? new Mb().tree(0, 0, 1.6).build() : new Mb().pine(0, 0, 1.8).build(), x, z);
      }
    });
    const M = await Promise.all(
      LUG.map(async ([k, x, z, cor, ic, n], i) => {
        const casa = P.malha(() => P.kind(k, x - 2, z - 1.6, { s: k === 'fabrica' ? 1.35 : 1 }), x, z);
        const p = pessoa([x, z + 2.2], [x + 0.01, z + 2.2], cor, 0, 1.05);
        gente.pop();
        p.rotation.y = 0;
        return { casa, p, x, z, b: await bolha(ic, n, i === 3 ? '#dfe4ec' : '#ffffff', PRETO) };
      }),
    );
    return (u, s) => {
      voa(passo(u, 0, 1), [1.5, 23, 25], [-1.5, 21, 24], [0, 0, 0.8], [0, 0, 0.8], 37);
      M.forEach(({ casa, p, x, z, b }, i) => {
        const t = [0.24, 0.35, 0.46, 0.62][i]!;
        casa.scale.setScalar(pulo(u, t));
        p.scale.setScalar(1.05 * pulo(u, 0.02 + i * 0.03));
        // Acena para quem olha.
        p.position.y = 0.03 + Math.abs(Math.sin(s * 5 + i)) * 0.09;
        p.children[2]?.children[1]?.rotation.set(0, 0, -0.35);
        b.em(x, 3.7, z - 1.2, pulo(u, t + 0.07));
      });
    };
  },
  // A mesma cidade nas quatro fases.
  async 'c-fases'(P) {
    luz(P, 58, [40, 60, 44], [8, 0, 6]);
    P.campoAberto();
    const F4 = [0, 1, 2, 3].map((f) => P.malha(() => P.urbana(f)));
    const N = await Promise.all(
      [
        ['Povoado: 800', 'House'],
        ['Vila: 5 mil', 'Trees'],
        ['Cidade: 20 mil', 'Building2'],
        ['Metrópole: 60 mil', 'Building'],
      ].map(([t, i], k) => bolha(i!, t!, k === 3 ? OURO : '#ffffff', PRETO, 1.3)),
    );
    const T = [0, 0.36, 0.52, 0.68];
    return (u) => {
      const f = T.findLastIndex((t) => u >= t);
      gira([8.5, 2, 6], 0.55 + u * 0.55, 0.66, 78 + passo(u, 0.3, 0.9) * 8, 36);
      F4.forEach((m, i) => {
        m.visible = i === f;
        m.scale.y = i ? 0.35 + 0.65 * pulo(u, T[i]!, 0.06) : 1;
      });
      N.forEach((b, i) => b.em(8.5, [9, 10, 14, 19][f]!, 6, i === f ? pulo(u, T[i]! + 0.02, 0.05) : 0));
    };
  },
  // Moradores criados pelo sistema: moram, trabalham, compram e pagam imposto.
  async 'c-moradores'(P) {
    luz(P, 26, [18, 34, 26], [5, 0, 5]);
    vizinhanca(P);
    P.malha(() => P.bloco(1, 1, { nivel: 9 }));
    moradores();
    for (const [a, b, c, f] of [
      [[-3, 13.9], [15, 13.9], C.purple, 0.05],
      [[1, 10.4], [10.3, 10.4], C.white, 0.9],
      [[13.6, 1], [13.6, 9.7], C.navy, 0.25],
      [[5.5, 9.9], [5.5, 4.4], C.roofTeal, 0.35],
      [[8.6, 9.7], [8.6, 7.4], C.red, 0.15],
      [[1.2, 7], [9.8, 7], C.gold, 0.55],
    ] as [[number, number], [number, number], string, number][])
      pessoa(a, b, c, f);
    const A = await Promise.all([
      bolha('House', 'Moram', '#ffffff', PRETO),
      bolha('Hammer', 'Trabalham', '#ffffff', PRETO),
      bolha('ShoppingBag', 'Compram', '#ffffff', PRETO),
      bolha('Landmark', 'Pagam imposto', OURO, PRETO),
    ]);
    const onde = ['casa', 'olaria', 'atelie'].map((n) =>
      centroDe(
        P,
        P.RECEITA.findIndex((r) => r.startsWith(n)),
      ),
    );
    onde.push([5.5, 2.4]);
    return (u) => {
      voa(passo(u, 0, 1), [21, 23, 36], [13, 26, 37], [5.6, 0, 7], [5.6, 0, 5.6], 28);
      A.forEach((b, i) => b.em(onde[i]![0], [3, 2.9, 2.9, 4.9][i]!, onde[i]![1], pulo(u, 0.4 + i * 0.12)));
    };
  },
  // O bairro dos jogadores no meio da cidade: sai do próprio bloco e sobe.
  async 'c-bairro'(P) {
    luz(P, 72, [60, 95, 70], [24, 0, 2]);
    P.chaoCidade(-70, -70, 120, 36);
    montaCidade(P, 1, true);
    P.malha(() => P.contorno(48.95, 11.95, 3.1, 3.1, 0.12));
    P.malha(() => {
      const r = new Set<string>();
      for (let by = -3; by <= 1; by++)
        for (let bx = -2; bx <= 4; bx++) {
          if (bx > -2 && bx < 4 && by > -2) continue;
          P.ruasQuadra(r, bx * 16, by * 11, 'n');
          P.quadraViva(bx * 16, by * 11, by < -2 ? 3 : 2, Math.abs(bx * 7 + by * 13 + 5));
        }
      P.ruasDe(r);
    });
    const meu = await bolha('House', 'Seu bloco', OURO, PRETO);
    const viz = await bolha('Users', 'Moradores', '#ffffff', PRETO);
    const cen = await bolha('Landmark', 'Centro', AZUL, '#ffffff');
    return (u) => {
      const k = passo(u, 0.22, 0.85);
      const alvo = mix([50.5, 0, 13.5], [25, 0, 2], k);
      gira(alvo, 0.5 + k * 0.45, 0.62 + k * 0.16, 16 * Math.pow(11.5, k), 34);
      meu.em(50.5, 1.9 + k * 6, 13, pulo(u, 0.06));
      cen.em(24, 9, 11, pulo(u, 0.72));
      viz.em(12, 11, -24, pulo(u, 0.82));
    };
  },
  // O que se faz no bloco soma nos fatores da cidade.
  async 'c-ajuda'(P) {
    luz(P);
    vizinhanca(P);
    P.malha(() => P.bloco(1, 1, { nivel: 9 }));
    moradores();
    const L = await Promise.all(
      (
        [
          ['casa', 'House', '+Moradia'],
          ['empresa', 'Factory', '+Empregos'],
          ['postinho', 'HeartPulse', '+Saúde'],
          ['pracinha', 'Trees', '+Bem-estar'],
          ['olaria', 'TrendingUp', '+Economia'],
        ] as const
      ).map(async ([n, i, t]) => ({
        p: centroDe(
          P,
          P.RECEITA.findIndex((r) => r.startsWith(n)),
        ),
        b: await bolha(i, t, '#ffffff', '#2f7d3b'),
      })),
    );
    return (u) => {
      voa(passo(u, 0, 1), [14, 27, 37], [22, 28, 36], [5.6, 0, 5.8], [5.6, 0, 5.8], 29);
      L.forEach(({ p, b }, i) => {
        const t = [0.12, 0.33, 0.47, 0.62, 0.76][i]!;
        const sobe = passo(u, t, t + 0.24);
        b.em(p[0], 2.4 + sobe * 2.6, p[1], pulo(u, t), 1 - passo(u, t + 0.17, t + 0.24));
      });
    };
  },
  // O dinheiro dá a volta: governo, empresas, população, impostos.
  async 'c-ciclo'(P) {
    luz(P, 24, [16, 30, 22], [0, 0, 0]);
    P.campoAberto();
    const R = 5.6;
    const em = (k: number): [number, number] => [
      Math.sin(Math.PI - k * Math.PI * 2) * R * 0.86,
      Math.cos(Math.PI - k * Math.PI * 2) * R,
    ];
    P.malha(() => {
      const m = new Mb();
      for (let i = 0; i < 72; i++) {
        const [x, z] = em(i / 72);
        m.box(0.62, 0.03, 0.62, '#e6d3a8', x, 0, z);
      }
      P.g0(m.build(), 0, 0);
      for (let k = 0; k < 70; k++) {
        const [x, z] = [P.at(k, 30) - 15, P.at(k + 90, 36) - 20];
        if (Math.hypot(x, z * 0.9) < 9.6) continue;
        P.g0(k % 3 ? new Mb().tree(0, 0, 1.7).build() : new Mb().pine(0, 0, 1.9).build(), x, z);
      }
      P.kind('praca', -1.5, -1.5);
    });
    const LUG = [
      ['congresso', 'Landmark', 'Governo', 4.4],
      ['fabrica', 'Factory', 'Empresas', 3],
      ['', 'Users', 'População', 3],
      ['banco_central', 'Coins', 'Impostos', 3.6],
    ] as const;
    const M = await Promise.all(
      LUG.map(async ([k, ic, t], i) => {
        const [x, z] = em(i / 4);
        const casa = P.malha(
          () => {
            if (k) P.kind(k, x - (i === 1 ? 1.6 : 2), z - 1.5, { s: i === 1 ? 1.2 : 1 });
            else
              for (const [a, e] of [
                [-1.9, 0],
                [1.9, 1],
              ] as const)
                P.g0(apartamentos(3 + e * 2, 1 + e * 3), x + a, z, { s: 1.15 });
          },
          x,
          z,
        );
        return { casa, x, z, b: await bolha(ic, t, '#ffffff', PRETO) };
      }),
    );
    const moedas = await Promise.all([0, 1, 2, 3, 4, 5].map(() => bolha('', 'Đ', OURO, PRETO, 0.85)));
    return (u) => {
      voa(passo(u, 0, 1), [3, 26, 23], [-3, 26, 23], [0, 0, 0.4], [0, 0, 0.4], 39);
      M.forEach(({ casa, x, z, b }, i) => {
        const t = 0.08 + i * 0.16;
        casa.scale.setScalar(pulo(u, t));
        b.em(x * (i % 2 ? 0.72 : 1), LUG[i]![3] + 0.3, z, pulo(u, t + 0.05));
      });
      // As moedas andam pela roda no ritmo em que os lugares aparecem, e depois dão voltas.
      const frente = u < 0.7 ? Math.max(0, (u - 0.1) / 0.62) : 1 + (u - 0.7) * 2.2;
      moedas.forEach((b, i) => {
        const k = frente - i * (0.05 + passo(u, 0.62, 0.8) * 0.117);
        const [x, z] = em(((k % 1) + 1) % 1);
        b.em(x, 0.75 + Math.abs(Math.sin(k * 40)) * 0.3, z, k > 0 ? 1 : 0);
      });
    };
  },
  // Cai a noite, ninguém conectado, e a cidade continua.
  async 'c-auto'(P) {
    luz(P, 52, [40, 60, 44], [8, 0, 6]);
    P.campoAberto();
    P.malha(() => P.urbana(2));
    for (const [c, e, f, a, b, t] of [
      [C.red, 'x', 11.68, -33, 48, 5],
      [C.gold, 'x', 0.35, 48, -33, 30],
      [C.white, 'x', 11.35, 48, -33, 55],
      [C.roofBlue, 'z', 16.35, 33, -22, 8],
      [C.white, 'z', 0.68, -22, 33, 30],
    ] as const)
      carro(P, c, e, f, a, b, t, 1.3, 2.4);
    const ambiente = scene.children.find((o) => o instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
    const solar = scene.children.find((o) => o instanceof THREE.DirectionalLight) as THREE.DirectionalLight;
    // Janelas e postes que acendem.
    const pontos: number[] = [];
    for (let k = 0; k < 420; k++) {
      const [x, z] = [P.at(k, 82) - 33, P.at(k + 500, 56) - 23];
      const rua = k % 3 === 0;
      const noCentro = x > 0 && x < 17 && z > 0 && z < 12;
      pontos.push(x, rua || noCentro ? 0.9 : 1.2 + P.at(k + 9, 3.6), z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3));
    const brilho = new THREE.PointsMaterial({ color: '#ffd873', size: 0.5, transparent: true, opacity: 0 });
    scene.add(new THREE.Points(g, brilho));
    const ceu = scene.background;
    const B = await Promise.all([
      bolha('GraduationCap', 'Escola', '#ffffff', PRETO),
      bolha('HeartPulse', 'Saúde', '#ffffff', PRETO),
      bolha('Trash2', 'Coleta', '#ffffff', PRETO),
      bolha('Factory', 'Empresas', '#ffffff', PRETO),
    ]);
    const ONDE = [
      [-12, 12, -8],
      [20, 9, -6],
      [0, 7, 15],
      [26, 7, 14],
    ] as const;
    return (u) => {
      gira([8.5, 2, 6], 0.9 - u * 0.5, 0.64, 76, 35);
      const noite = passo(u, 0.04, 0.24) * (1 - passo(u, 0.84, 1));
      ambiente.intensity = DIA.amb * (1 - noite * 0.66);
      ambiente.color.set('#ffffff').lerp(new THREE.Color('#7f9be0'), noite);
      solar.intensity = DIA.sol * (1 - noite * 0.8);
      brilho.opacity = noite;
      scene.background = noite > 0.02 ? DIA.ceu.clone().lerp(new THREE.Color('#0d1730'), noite) : ceu;
      B.forEach((b, i) =>
        b.em(ONDE[i]![0], ONDE[i]![1], ONDE[i]![2], pulo(u, 0.42 + i * 0.1) * (1 - passo(u, 0.93, 0.98))),
      );
    };
  },
  // Porto, aeroporto e bases: a economia sustenta a ciência e a defesa.
  async 'c-defesa'(P) {
    luz(P, 62, [60, 80, 75], [26, 0, 18]);
    montaCidade(P, 1);
    const [l0, l1] = P.LADOS[0]!;
    const naval = P.malha(() => P.base(l1 + 7, 25.5, true), l1 + 13, 30);
    const aerea = P.malha(() => P.base(l0 - 12, 25.5, false), l0 - 6, 30);
    const avioes = [0, 1, 2].map((i) => {
      const m = P.malha(() => P.g0(E.aviao([C.navy, '#6f7d8a', C.navy][i]), 0, 0, { s: 1.6 }));
      m.castShadow = false;
      return m;
    });
    const B = await Promise.all([
      bolha('FlaskConical', 'Ciência', '#ffffff', PRETO),
      bolha('Anchor', 'Marinha', AZUL, '#ffffff'),
      bolha('Plane', 'Força Aérea', AZUL, '#ffffff'),
      bolha('Shield', 'Exército', AZUL, '#ffffff'),
    ]);
    return (u) => {
      const k = passo(u, 0, 1);
      gira([22, 0, 22], 1.15 - k * 0.25, 0.55 + k * 0.06, 178, 34);
      naval.scale.setScalar(pulo(u, 0.34));
      aerea.scale.setScalar(pulo(u, 0.5));
      B[0]!.em(40, 7, 4, pulo(u, 0.2));
      B[1]!.em(l1 + 13, 9, 29, pulo(u, 0.4));
      B[2]!.em(l0 - 6, 8, 29, pulo(u, 0.54));
      B[3]!.em(19, 11, 15, pulo(u, 0.66));
      avioes.forEach((m, i) => {
        m.position.set(-62 + (u - 0.45) * 260 - Math.abs(i - 1) * 6, 17, 20 + (i - 1) * 5);
        m.rotation.y = 0;
      });
    };
  },
  // O fecho: a cidade grande vista do alto.
  async 'c-fim'(P) {
    luz(P, 62, [40, 60, 44], [8, 0, 6]);
    P.campoAberto();
    P.malha(() => P.urbana(3));
    for (const [c, e, f, a, b, t] of [
      [C.red, 'x', 11.68, -33, 48, 5],
      [C.gold, 'x', 0.35, 48, -33, 30],
      [C.roofBlue, 'z', 16.35, 33, -22, 8],
      [C.white, 'z', 0.68, -22, 33, 30],
    ] as const)
      carro(P, c, e, f, a, b, t, 1.3, 2.4);
    return (u) =>
      gira([8.5, 1, 6], 0.15 + u * 0.55, 0.5 + passo(u, 0, 1) * 0.3, 52 + passo(u, 0, 1) * 44, 36);
  },
};
