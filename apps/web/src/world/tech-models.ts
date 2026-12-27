import * as THREE from 'three';
import { jet } from './city-models';
import { C, Mb } from './models';
import * as P from './tech-parts';

/**
 * O que cada pesquisa põe no bairro (doc 53, etapa 4). Cada peça ocupa [0, w] × [0, h] do seu lugar
 * (`TECH_PROPS`). O que gira, voa ou anda vem separado do que fica parado.
 */

/** Parte que se mexe: a geometria fica na origem; `move` parte de `at` a cada quadro e recebe os segundos. */
export interface TechMover {
  geo: THREE.BufferGeometry;
  at: [number, number, number];
  move: (o: THREE.Object3D, t: number) => void;
}
export interface TechModel {
  still: THREE.BufferGeometry;
  movers: TechMover[];
}

interface Put {
  r?: number;
  s?: number;
  y?: number;
}
/** Altura do piso das peças. */
const FLOOR = 0.045;

function centered(g: THREE.BufferGeometry) {
  const c = g.clone();
  c.computeBoundingBox();
  const b = c.boundingBox!;
  return c.translate(-(b.min.x + b.max.x) / 2, 0, -(b.min.z + b.max.z) / 2);
}

class Piece {
  private m = new Mb();
  readonly movers: TechMover[] = [];
  /** Põe uma peça pelo centro dela. */
  put(g: THREE.BufferGeometry, x: number, z: number, { r = 0, s = 1, y = FLOOR }: Put = {}) {
    const c = centered(g).scale(s, s, s);
    if (r) c.rotateY(r);
    this.m.piece(c.translate(x, y, z));
    return this;
  }
  base(w: number, h: number, color: string = C.sidewalk) {
    this.m.box(w - 0.1, FLOOR, h - 0.1, color, w / 2, 0, h / 2);
    return this;
  }
  draw(f: (m: Mb) => void) {
    f(this.m);
    return this;
  }
  move(geo: THREE.BufferGeometry, at: [number, number, number], move: TechMover['move']) {
    this.movers.push({ geo, at, move });
    return this;
  }
  people(list: [number, number][]) {
    const shirts = [C.red, C.gold, C.roofBlue, C.pink, C.roofTeal];
    list.forEach(([x, z], i) => this.put(person(shirts[i % shirts.length]!), x, z, { r: i }));
    return this;
  }
  done(): TechModel {
    return { still: this.m.build(), movers: this.movers };
  }
}
const S = () => new Piece();
const ARMY = '#6f8455';
const ARMY_DARK = '#55683f';
const SCREEN = '#5fe0c0';

function person(shirt: string, hat?: string) {
  const m = new Mb()
    .box(0.055, 0.075, 0.04, '#33415c', 0, 0, 0)
    .cyl(0.03, 0.042, 0.085, shirt, 0, 0.07, 0, 7)
    .ball(0.036, '#c98d5f', 0, 0.19, 0, 1);
  if (hat) m.cyl(0.03, 0.046, 0.028, hat, 0, 0.205, 0, 8);
  return m.build();
}
/** Vai e volta entre 0 e 1. */
const swing = (t: number, period: number) => {
  const u = (t / period) % 2;
  return u < 1 ? u : 2 - u;
};

function windmill(s: Piece, x: number, z: number, k: number, phase: number) {
  s.put(
    new Mb().cyl(0.05, 0.1, 2.3, C.white, 0, 0, 0, 10).box(0.16, 0.16, 0.36, C.white, 0, 2.24, 0).build(),
    x,
    z,
    { s: k },
  );
  const blades = new Mb().ball(0.1, C.stoneDark, 0, 0, 0);
  for (let i = 0; i < 3; i++)
    blades.add(
      new THREE.BoxGeometry(0.12, 1, 0.03).translate(0, 0.52, 0).rotateZ((i * Math.PI * 2) / 3),
      C.white,
      0,
      0,
      0,
    );
  s.move(blades.build().scale(k, k, k), [x, FLOOR + 2.32 * k, z + 0.22 * k], (o, t) => {
    o.rotation.z = phase + t * 1.1;
  });
}
/** Grade baixa em volta das peças da Defesa. */
function fence(m: Mb, w: number, h: number) {
  for (const z of [0.1, h - 0.1]) m.box(w - 0.2, 0.16, 0.03, ARMY_DARK, w / 2, FLOOR, z);
  for (const x of [0.1, w - 0.1]) m.box(0.03, 0.16, h - 0.2, ARMY_DARK, x, FLOOR, h / 2);
}

const BUILD: Record<string, () => TechModel> = {
  // ───────────── Agricultura ─────────────
  mecanizacao_agricola: () => {
    const s = S().put(P.campo(3.8), 2, 1, { y: 0 });
    const tractor = (z: number, color: string, start: number) =>
      s.move(centered(P.trator(color)).scale(1.25, 1.25, 1.25), [0.5, 0.05, z], (o, t) => {
        const u = ((t + start) / 22) % 2;
        o.position.x += 3 * (u < 1 ? u : 2 - u);
        o.rotation.y = u < 1 ? 0 : Math.PI;
      });
    tractor(0.55, C.leafDark, 0);
    tractor(1.45, C.red, 14);
    return s.done();
  },
  irrigacao: () => {
    const arm = new Mb().box(0.05, 0.05, 1.7, C.white, 0, 0.6, 0);
    for (const z of [-0.75, 0.75])
      arm
        .box(0.04, 0.58, 0.04, C.white, -0.1, 0.04, z)
        .box(0.04, 0.58, 0.04, C.white, 0.1, 0.04, z)
        .add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10).rotateX(Math.PI / 2), C.dark, 0, 0.08, z);
    for (let i = 0; i < 7; i++) arm.cone(0.075, 0.4, '#8fdcf5', 0, 0.18, -0.6 + i * 0.2, 6);
    return S()
      .put(P.campo(3.8), 2, 1, { y: 0 })
      .move(arm.build(), [0.4, 0.03, 1], (o, t) => {
        o.position.x += 3.2 * swing(t, 26);
      })
      .done();
  },
  agricultura_precisao: () => {
    const s = S().put(P.campo(3.8), 2, 1, { y: 0 });
    for (const [x, z] of [
      [0.15, 0.2],
      [3.85, 1.8],
    ] as const)
      s.draw((m) => m.cyl(0.025, 0.03, 0.5, C.white, x, 0.03, z, 6).ball(0.06, SCREEN, x, 0.53, z, 1));
    for (const i of [0, 1, 2])
      s.move(centered(P.drone()), [0.8 + i * 1.2, 0.9 + (i % 2) * 0.25, 1], (o, t) => {
        o.position.x += 0.35 * Math.sin(t * 0.5 + i * 2);
        o.position.z += 0.55 * Math.cos(t * 0.38 + i);
        o.position.y += 0.05 * Math.sin(t * 2 + i);
      });
    return s.done();
  },
  manejo_florestal: () =>
    S()
      .base(4, 2, C.dirt)
      .draw((m) => {
        for (let i = 0; i < 18; i++)
          m.pine(0.4 + (i % 6) * 0.64, 0.45 + Math.floor(i / 6) * 0.55, 0.55 + (i % 6) * 0.14);
      })
      .done(),

  // ───────────── Educação ─────────────
  educacao_basica: () =>
    S()
      .base(2, 1)
      .put(P.onibus(), 1, 0.68, { s: 1.5 })
      .people([
        [0.35, 0.28],
        [0.65, 0.22],
        [0.95, 0.3],
        [1.3, 0.22],
        [1.6, 0.3],
      ])
      .done(),
  formacao_tecnica: () =>
    S()
      .base(2, 2)
      .draw((m) => {
        m.box(1.5, 0.7, 0.9, C.orange, 1, FLOOR, 0.65).windows(1, 0.65, 1.5, 0.9, 0.12, 1, 0.5);
        for (let i = 0; i < 3; i++)
          m.gable(0.5, 0.26, 0.9, i % 2 ? C.white : C.glass, 0.5 + i * 0.5, 0.745, 0.65, true);
        m.box(0.5, 0.5, 0.03, C.stoneDark, 1, FLOOR, 1.11);
        m.add(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 18).rotateX(Math.PI / 2), C.gold, 1, 0.66, 1.13);
        m.add(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12).rotateX(Math.PI / 2), C.cream, 1, 0.66, 1.14);
        m.box(0.6, 0.18, 0.24, C.wood, 0.5, FLOOR, 1.55).box(0.2, 0.1, 0.12, C.metal, 0.45, 0.225, 1.55);
      })
      .put(P.trator(C.gold), 1.5, 1.55, { s: 1.1 })
      .people([
        [0.95, 1.6],
        [0.28, 1.78],
      ])
      .done(),
  universidades_avancadas: () =>
    S()
      .put(P.predio(1.3, C.wallYellow), 1, 1, { y: 0 })
      .draw((m) => m.tree(0.22, 1.78, 0.6).flag(1.75, 1.78, 0.05, 1))
      .done(),
  pos_graduacao: () =>
    S()
      .put(P.predio(2.3, C.wallBlue), 1, 1, { y: 0 })
      .draw((m) => m.dome(0.34, C.metal, 1, 2.42, 1, 16).tree(1.8, 1.8, 0.6))
      .done(),

  // ───────────── Energia ─────────────
  rede_eletrica: () =>
    S()
      .base(2, 2, C.stoneDark)
      .draw((m) => {
        for (const x of [0.45, 1.05])
          m.box(0.4, 0.42, 0.5, C.metal, x, FLOOR, 0.6)
            .cyl(0.035, 0.05, 0.22, '#c98a5a', x - 0.1, 0.465, 0.6, 8)
            .cyl(0.035, 0.05, 0.22, '#c98a5a', x + 0.1, 0.465, 0.6, 8);
        m.box(0.44, 0.44, 0.44, C.wallYellow, 1.6, FLOOR, 0.55);
        m.box(0.5, 0.06, 0.5, C.roofBlue, 1.6, 0.485, 0.55).box(0.2, 0.2, 0.02, C.gold, 1.6, 0.18, 0.78);
        // Duas torres e os fios entre elas.
        for (const x of [0.35, 1.65]) {
          m.cyl(0.03, 0.12, 1.7, C.metal, x, FLOOR, 1.45, 4);
          for (const y of [1.2, 1.5]) m.box(0.05, 0.04, 0.6, C.metal, x, y, 1.45);
        }
        for (const y of [1.2, 1.5]) for (const z of [1.18, 1.72]) m.box(1.3, 0.014, 0.014, C.dark, 1, y, z);
        for (let i = 0; i < 10; i++) m.box(0.02, 0.18, 0.02, C.white, 0.12 + i * 0.195, FLOOR, 1.9);
        m.box(1.8, 0.015, 0.015, C.white, 1, 0.19, 1.9);
      })
      .done(),
  energia_renovavel: () => {
    const s = S().put(P.solar(), 1, 1, { y: 0 }).put(P.solar(), 2.95, 1, { y: 0 });
    windmill(s, 4.1, 0.6, 0.8, 0.2);
    windmill(s, 4.6, 1.4, 0.62, 1.1);
    return s.done();
  },
  hidreletrica: () => {
    const s = S().put(P.represa(), 2, 1.5, { s: 1.12, y: 0 });
    // A espuma corre pelas três comportas.
    [-0.95, 0, 0.95].forEach((x, i) =>
      s.move(new Mb().box(0.36, 0.07, 0.1, C.white, 0, 0, 0).build(), [2 + x * 1.12, 0.66, 1.78], (o, t) => {
        o.position.y -= ((t * 0.55 + i * 0.3) % 1) * 0.58;
      }),
    );
    return s.done();
  },
  rede_inteligente: () =>
    S()
      .base(2, 1)
      .draw((m) => {
        for (let i = 0; i < 3; i++)
          m.box(0.26, 0.5, 0.34, C.white, 0.3 + i * 0.32, FLOOR, 0.45)
            .box(0.16, 0.05, 0.01, SCREEN, 0.3 + i * 0.32, 0.42, 0.625)
            .box(0.16, 0.05, 0.01, i === 2 ? C.gold : SCREEN, 0.3 + i * 0.32, 0.32, 0.625);
      })
      .put(P.painel(), 1.48, 0.45, { s: 0.8 })
      .done(),

  // ───────────── Indústria ─────────────
  automacao_industrial: () => {
    const s = S().base(3, 2, C.stoneDark).put(P.esteira(2.6), 1.5, 1.3);
    [0.85, 2.15].forEach((x, i) =>
      s.move(
        new Mb()
          .cyl(0.14, 0.18, 0.12, C.dark, 0, 0, 0, 12)
          .box(0.12, 0.62, 0.12, C.orange, 0, 0.1, 0)
          .box(0.1, 0.1, 0.62, C.orange, 0, 0.68, 0.24)
          .box(0.05, 0.24, 0.05, C.metal, 0, 0.46, 0.5)
          .box(0.16, 0.04, 0.1, C.dark, 0, 0.44, 0.5)
          .build(),
        [x, FLOOR, 0.75],
        (o, t) => {
          o.rotation.y = 0.75 * Math.sin(t * 0.8 + i * 2);
        },
      ),
    );
    return s.done();
  },
  logistica_industrial: () =>
    S()
      .base(3, 2, C.asphalt)
      .draw((m) => {
        m.box(2.4, 0.55, 0.6, C.wallBlue, 1.5, FLOOR, 0.42).box(2.5, 0.07, 0.7, C.roofBlue, 1.5, 0.59, 0.42);
        for (const x of [0.7, 1.5, 2.3]) m.box(0.5, 0.36, 0.03, C.stoneDark, x, FLOOR, 0.73);
        for (const x of [0.3, 1.1, 1.9, 2.7]) m.box(0.03, 0.006, 0.9, C.line, x, FLOOR, 1.35);
      })
      .put(P.caminhao(C.red, C.metal), 0.7, 1.35, { s: 1.35, r: Math.PI / 2 })
      .put(P.caminhao(), 1.5, 1.35, { s: 1.35, r: Math.PI / 2 })
      .put(P.caminhao(C.gold, C.cream), 2.3, 1.35, { s: 1.35, r: -Math.PI / 2 })
      .done(),
  metalurgia_avancada: () =>
    S()
      .base(2, 2, C.stoneDark)
      .put(P.forno(), 1, 0.85, { s: 1.25, y: 0.02 })
      .draw((m) => {
        for (let i = 0; i < 4; i++) m.box(0.5, 0.05, 0.12, C.metal, 1.6, FLOOR + i * 0.07, 1.65);
        m.cyl(0.13, 0.16, 0.24, C.dark, 0.35, FLOOR, 1.6, 12);
        m.cyl(0.11, 0.11, 0.02, C.orange, 0.35, 0.285, 1.6, 12);
      })
      .done(),
  industria_integrada: () =>
    S()
      .base(3, 2, C.stoneDark)
      .draw((m) => {
        for (const [x, color] of [
          [0.55, C.wallPink],
          [2.45, C.wallGreen],
        ] as const)
          m.box(0.85, 1.15, 1.3, color, x, FLOOR, 0.95)
            .windows(x, 0.95, 0.85, 1.3, 0.12, 2, 0.46)
            .box(0.92, 0.07, 1.37, C.roofDark, x, 1.195, 0.95);
        m.cyl(0.1, 0.13, 0.55, C.metal, 0.5, 1.26, 0.6, 10);
      })
      .put(P.passarela(1.2), 1.5, 0.95, { y: 0.02 })
      .put(P.caminhao(C.roofTeal), 1.5, 1.55, { s: 1.1 })
      .done(),

  // ───────────── Infraestrutura ─────────────
  rodovias_modernas: () =>
    S()
      .base(3, 2, C.asphalt)
      .draw((m) => {
        for (const x of [0.35, 1.75])
          for (const z of [0.75, 1.55]) m.box(0.06, 0.72, 0.06, C.white, x, FLOOR, z);
        m.box(1.75, 0.12, 1.15, C.white, 1.05, 0.76, 1.15).box(1.77, 0.05, 1.17, C.red, 1.05, 0.79, 1.15);
        for (const x of [0.7, 1.4])
          m.box(0.3, 0.05, 0.6, C.sidewalk, x, FLOOR, 1.15)
            .box(0.13, 0.3, 0.1, C.red, x, 0.095, 1)
            .box(0.13, 0.3, 0.1, C.red, x, 0.095, 1.3);
        m.box(0.8, 0.5, 0.9, C.cream, 2.45, FLOOR, 0.6).box(0.86, 0.07, 0.96, C.red, 2.45, 0.545, 0.6);
        m.box(0.5, 0.26, 0.03, C.glass, 2.45, 0.12, 1.06);
        m.cyl(0.03, 0.03, 1.2, C.metal, 2.75, FLOOR, 1.75, 6).box(
          0.36,
          0.3,
          0.05,
          C.roofBlue,
          2.7,
          1.15,
          1.75,
        );
      })
      .done(),
  ferrovias_modernas: () => {
    const s = S();
    for (let i = 0; i < 8; i++) s.put(P.trilho(false), 1.3, i + 0.5, { y: 0 });
    return (
      s
        .draw((m) => {
          m.box(0.5, 0.14, 3.4, C.sidewalk, 0.5, 0, 4).box(0.05, 0.015, 3.4, C.gold, 0.72, 0.14, 4);
          for (const z of [2.7, 4, 5.3]) m.box(0.04, 0.5, 0.04, C.dark, 0.4, 0.14, z);
          m.box(0.42, 0.05, 3.1, C.roofTeal, 0.48, 0.64, 4);
          m.box(0.5, 0.26, 0.1, C.red, 1.3, 0.05, 0.12);
        })
        .move(centered(P.trem(['trigo', C.roofTeal])).rotateY(-Math.PI / 2), [1.3, 0.03, 2.35], (o, t) => {
          const u = swing(t, 30);
          o.position.z += 3.3 * (u * u * (3 - 2 * u));
        })
        // Fim da linha. Some junto com o trem pequeno quando os trilhos seguem até o porto (`harbor.ts`).
        .move(new Mb().box(0.5, 0.26, 0.1, C.red, 0, 0, 0).build(), [1.3, 0.05, 7.88], () => undefined)
        .done()
    );
  },
  portos_modernos: () =>
    S()
      .base(4, 4, C.stoneDark)
      .put(P.patio(2, 6, 1), 1.2, 1.95)
      .put(P.guindaste(), 2.4, 2, { s: 0.8, r: Math.PI })
      .put(P.caminhao(C.red, C.roofBlue), 3.3, 0.6, { s: 1.3 })
      .draw((m) => {
        for (let i = 0; i < 5; i++) m.box(0.5, 0.006, 0.06, C.gold, 3.3, FLOOR, 1.2 + i * 0.6);
      })
      .done(),
  cidades_inteligentes: () =>
    S()
      .base(2, 1)
      .put(P.painel(), 1, 0.4, { s: 1.15 })
      .people([
        [0.4, 0.75],
        [1.5, 0.8],
      ])
      .done(),

  // ───────────── Saúde ─────────────
  saneamento: () => {
    const s = S().put(P.trataEsgoto(), 2, 1.5, { y: 0 });
    // Pás girando devagar sobre os três tanques.
    [
      [0.85, 0.8],
      [0.85, 2.05],
      [2.15, 1.4],
    ].forEach(([x, z], i) =>
      s.move(new Mb().box(0.9, 0.03, 0.05, C.white, 0, 0, 0).build(), [x!, 0.4, z!], (o, t) => {
        o.rotation.y = t * 0.5 + i;
      }),
    );
    return s.done();
  },
  vacinacao_em_massa: () =>
    S()
      .base(3, 2)
      .put(P.tenda(), 0.65, 0.6, { s: 1.15 })
      .put(P.tenda('#cfeedd'), 1.8, 0.6, { s: 1.15 })
      .put(P.ambulancia(), 2.45, 1.5, { s: 1.3 })
      .people([
        [0.4, 1.25],
        [0.75, 1.35],
        [1.1, 1.25],
        [1.45, 1.4],
        [1.8, 1.25],
      ])
      .done(),
  medicina_avancada: () =>
    S().base(2, 2).put(P.helicoptero(), 1, 0.85, { s: 1.15 }).put(P.ambulancia(), 0.6, 1.72).done(),
  biotecnologia: () => S().put(P.estufa(), 1, 1, { y: 0 }).put(P.estufa(), 3, 1, { y: 0 }).done(),

  // ───────────── Computação ─────────────
  computacao_basica: () =>
    S()
      .base(1, 1)
      .draw((m) =>
        m
          .box(0.12, 0.42, 0.12, C.dark, 0.5, FLOOR, 0.4)
          .box(0.52, 0.36, 0.08, C.dark, 0.5, 0.42, 0.4)
          .add(new THREE.BoxGeometry(0.44, 0.28, 0.01), SCREEN, 0.5, 0.6, 0.445, 0, { glow: 0.9 })
          .box(0.56, 0.04, 0.3, C.white, 0.5, 0.34, 0.5),
      )
      .people([[0.5, 0.78]])
      .done(),
  redes_de_dados: () =>
    S()
      .base(2, 2)
      .put(P.antena(), 0.6, 0.65, { s: 1.1, y: 0 })
      .put(P.antena(), 1.45, 1.35, { s: 0.8, y: 0 })
      .draw((m) =>
        m.box(0.5, 0.36, 0.4, C.cream, 1.5, FLOOR, 0.5).box(0.56, 0.05, 0.46, C.roofBlue, 1.5, 0.4, 0.5),
      )
      .done(),
  inteligencia_artificial: () =>
    S()
      .base(2, 2)
      .put(P.dados(), 1, 0.85, { y: 0.01 })
      .draw((m) => {
        for (const x of [0.6, 1.4]) m.box(0.3, 0.2, 0.3, C.metal, x, 0.82, 0.7);
        m.tree(0.25, 1.78, 0.55);
      })
      .done(),
  criptografia: () => S().base(1, 1).put(P.cofre(), 0.5, 0.5, { s: 0.85 }).done(),

  // ───────────── Defesa ─────────────
  comunicacoes_seguras: () =>
    S()
      .base(2, 2, C.sand)
      .put(P.antena(), 1.3, 0.8, { s: 1.3, y: 0.01 })
      .draw((m) => {
        m.box(0.6, 0.4, 0.6, '#dfe3cf', 0.5, FLOOR, 1.2).box(0.66, 0.06, 0.66, ARMY, 0.5, 0.44, 1.2);
        fence(m, 2, 2);
      })
      .done(),
  doutrina_defesa: () => {
    const s = S()
      .base(3, 2, C.sand)
      .draw((m) => {
        m.flag(0.35, 0.4, FLOOR, 1.1);
        for (let i = 0; i < 3; i++) m.box(0.06, 0.24, 0.5, C.wood, 0.9 + i * 0.35, FLOOR, 0.45);
        m.box(0.5, 0.36, 0.05, C.wood, 2.4, FLOOR, 0.4);
      });
    // A tropa marca passo no lugar.
    for (let i = 0; i < 8; i++)
      s.move(
        person(ARMY, ARMY_DARK).scale(1.35, 1.35, 1.35),
        [0.75 + (i % 4) * 0.5, FLOOR, 1.1 + Math.floor(i / 4) * 0.5],
        (o, t) => {
          o.position.y += 0.03 * Math.abs(Math.sin(t * 3.2));
        },
      );
    return s.done();
  },
  ciberdefesa: () =>
    S()
      .base(2, 2, C.sand)
      .put(P.dados(), 1, 0.75, { s: 0.88, y: 0.01 })
      .draw((m) => {
        const shield = new THREE.Shape();
        shield.moveTo(0, 0.24);
        shield.lineTo(0.2, 0.16);
        shield.quadraticCurveTo(0.2, -0.1, 0, -0.24);
        shield.quadraticCurveTo(-0.2, -0.1, -0.2, 0.16);
        m.box(0.06, 0.3, 0.06, C.dark, 1, FLOOR, 1.55);
        m.add(new THREE.ExtrudeGeometry(shield, { depth: 0.06, bevelEnabled: false }), C.gold, 1, 0.56, 1.52);
        fence(m, 2, 2);
      })
      .done(),
  logistica_militar: () =>
    S()
      .base(3, 2, C.sand)
      .put(P.caminhao(ARMY, ARMY_DARK), 0.75, 0.55, { s: 1.6 })
      .put(P.caminhao(ARMY, ARMY_DARK), 2, 0.55, { s: 1.6 })
      .put(P.jipe(), 0.7, 1.35, { s: 1.6 })
      .draw((m) => {
        for (let i = 0; i < 5; i++)
          m.box(
            0.26,
            0.2,
            0.22,
            i % 2 ? ARMY : C.wood,
            1.6 + (i % 3) * 0.32,
            FLOOR + Math.floor(i / 3) * 0.2,
            1.45,
          );
      })
      .done(),
  inteligencia_estrategica: () =>
    S()
      .base(2, 2)
      .draw((m) =>
        m
          .box(0.8, 0.6, 0.8, ARMY, 1, FLOOR, 1)
          .box(0.88, 0.07, 0.88, C.dark, 1, 0.64, 1)
          .cyl(0.06, 0.09, 0.4, C.metal, 1, 0.7, 1, 8),
      )
      .move(
        new Mb()
          .add(new THREE.CylinderGeometry(0.72, 0.16, 0.26, 20).rotateX(0.95), C.white, 0, 0.12, 0.1)
          .add(new THREE.CylinderGeometry(0.58, 0.58, 0.01, 20).rotateX(0.95), C.stoneDark, 0, 0.205, 0.22)
          .add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6).rotateX(0.95), C.red, 0, 0.3, 0.38)
          .build(),
        [1, 1.15, 1],
        (o, t) => {
          o.rotation.y = 0.5 + t * 0.6;
        },
      )
      .done(),

  // ───────────── Espaço ─────────────
  astronomia: () => S().put(P.observatorio(), 1, 1, { y: 0 }).done(),
  satelites: () => S().base(2, 2).put(P.parabolica(), 0.95, 0.95, { s: 1.35, r: -0.9, y: 0.01 }).done(),
  lancadores_orbitais: () =>
    S()
      .base(3, 3)
      .put(P.foguete(), 1.4, 1.4, { s: 1.35, y: 0.01 })
      .draw((m) =>
        m.box(0.5, 0.4, 0.4, C.white, 2.6, FLOOR, 2.6).box(0.56, 0.06, 0.46, C.roofBlue, 2.6, 0.44, 2.6),
      )
      .done(),
  estacao_orbital: () =>
    S()
      .base(2, 2)
      .draw((m) =>
        m
          .cyl(0.7, 0.75, 0.5, C.white, 1, FLOOR, 0.95, 20)
          .cyl(0.735, 0.735, 0.14, C.glass, 1, 0.25, 0.95, 20)
          .dome(0.7, C.roofBlue, 1, 0.545, 0.95, 20)
          .box(0.3, 0.34, 0.1, C.door, 1, FLOOR, 1.66)
          .cyl(0.02, 0.02, 0.6, C.red, 1, 1.2, 0.95, 6),
      )
      .done(),

  // ───────────── Transporte do bairro (etapa 7) ─────────────
  aviacao_civil: () =>
    S()
      .base(3, 2, C.asphalt)
      .draw((m) => {
        // Hangar redondo, com a boca para a frente.
        const arch = new THREE.CylinderGeometry(0.72, 0.72, 1.2, 20, 1, false, 0, Math.PI);
        m.add(arch.rotateZ(Math.PI / 2).rotateY(Math.PI / 2), C.roofBlue, 0.95, FLOOR, 0.8)
          .box(1.1, 0.5, 0.03, C.dark, 0.95, FLOOR, 1.41)
          .box(0.5, 0.012, 0.05, C.line, 2.2, FLOOR, 1.75)
          .cyl(0.02, 0.02, 0.7, C.metal, 2.75, FLOOR, 0.3, 6)
          .cyl(0.04, 0.09, 0.02, C.orange, 2.75, 0.74, 0.3, 8);
      })
      .put(jet(C.red).build(), 2.05, 1.05, { s: 0.42, r: -0.5, y: FLOOR })
      .people([[1.6, 1.7]])
      .done(),
  carga_aerea: () =>
    S()
      .base(3, 2)
      .draw((m) => {
        for (let i = 0; i < 9; i++)
          m.box(
            0.34,
            0.28,
            0.34,
            [C.gold, C.roofTeal, C.red, C.roofBlue][(i * 3) % 4]!,
            0.5 + (i % 3) * 0.42,
            0.09 + Math.floor(i / 6) * 0.28,
            0.5 + (Math.floor(i / 3) % 2) * 0.46,
          );
        m.box(1.4, 0.04, 1.05, C.wood, 0.92, FLOOR, 0.73);
      })
      .put(P.esteira(1.3), 2.2, 0.6)
      .put(P.caminhao(C.navy, C.white), 1.9, 1.5, { s: 1.4 })
      .done(),
  aeroporto_internacional: () =>
    S()
      .base(2, 2)
      .draw((m) => {
        m.cyl(0.5, 0.6, 0.16, C.stone, 1, FLOOR, 1, 20).cyl(0.05, 0.07, 0.3, C.metal, 1, 0.2, 1, 8);
      })
      .move(
        (() => {
          const m = new Mb().add(new THREE.IcosahedronGeometry(0.52, 2), C.roofBlue, 0, 0, 0);
          for (const [a, b, r] of [
            [0.3, 0.2, 0.26],
            [1.6, -0.3, 0.3],
            [2.7, 0.5, 0.2],
            [3.9, 0, 0.32],
            [5.2, -0.1, 0.22],
          ] as const) {
            const p = new THREE.Vector3().setFromSphericalCoords(0.36, Math.PI / 2 - b, a);
            m.ball(r * 0.85, C.leaf, p.x, p.y, p.z, 1);
          }
          m.add(new THREE.TorusGeometry(0.62, 0.015, 5, 36).rotateX(1.2), C.gold, 0, 0, 0);
          return m.build();
        })(),
        [1, 1, 1],
        (o, t) => {
          o.rotation.y = t * 0.35;
        },
      )
      .done(),
  terminal_conteineres: () =>
    S()
      .base(3, 3, C.stoneDark)
      .put(P.patio(2, 4, 5), 1.5, 1.5, { s: 0.92 })
      .draw((m) => {
        // Pórtico sobre as pilhas.
        for (const x of [0.3, 2.7]) for (const z of [1, 1.6]) m.box(0.1, 1.9, 0.1, C.roofBlue, x, FLOOR, z);
        for (const z of [1, 1.6]) m.box(2.5, 0.12, 0.1, C.roofBlue, 1.5, 1.9, z);
      })
      .move(
        new Mb()
          .box(0.4, 0.16, 0.74, C.white, 0, 0.7, 0)
          .box(0.02, 0.5, 0.02, C.dark, -0.1, 0.22, 0)
          .box(0.02, 0.5, 0.02, C.dark, 0.1, 0.22, 0)
          .box(0.7, 0.24, 0.34, C.gold, 0, 0, 0)
          .build(),
        [0.8, 1.26, 1.3],
        (o, t) => {
          const u = swing(t, 16);
          o.position.x += 1.4 * (u * u * (3 - 2 * u));
        },
      )
      .done(),
  porto_automatico: () => {
    const cart = (c: string) =>
      new Mb()
        .box(0.5, 0.09, 0.3, C.white, 0, 0.05, 0)
        .box(0.44, 0.2, 0.26, c, 0, 0.14, 0)
        .add(new THREE.BoxGeometry(0.06, 0.04, 0.3), C.glass, 0.25, 0.08, 0, 0, { glow: 1.5 })
        .build();
    const s = S()
      .base(2, 2, C.stoneDark)
      .draw((m) => {
        for (const z of [0.55, 1.45])
          m.add(new THREE.BoxGeometry(1.7, 0.01, 0.04), C.glass, 1, FLOOR + 0.005, z, 0, { glow: 1.2 });
        m.box(0.3, 0.5, 0.3, C.navy, 1, FLOOR, 1).box(0.24, 0.16, 0.31, SCREEN, 1, 0.32, 1);
      });
    [C.red, C.roofTeal].forEach((c, i) =>
      s.move(cart(c), [0.4, FLOOR, i ? 1.45 : 0.55], (o, t) => {
        const u = swing(t + i * 6, 12);
        o.position.x += 1.2 * (u * u * (3 - 2 * u));
      }),
    );
    return s.done();
  },
};

const cache = new Map<string, TechModel>();
export function techModel(id: string): TechModel | null {
  const make = BUILD[id];
  if (!make) return null;
  let t = cache.get(id);
  if (!t) cache.set(id, (t = make()));
  return t;
}

/** Lugar de uma pesquisa em andamento: cerca de obra e placa com o frasco de laboratório. */
export function techSign(w: number, h: number): THREE.BufferGeometry {
  const m = new Mb();
  const [x, z] = [w / 2, h / 2];
  for (const a of [0.12, w - 0.12]) {
    for (const b of [0.12, h - 0.12]) m.box(0.05, 0.2, 0.05, C.gold, a, 0, b);
    m.box(0.02, 0.02, h - 0.24, C.cream, a, 0.15, z);
  }
  for (const b of [0.12, h - 0.12]) m.box(w - 0.24, 0.02, 0.02, C.cream, x, 0.15, b);
  for (const s of [-0.2, 0.2]) m.box(0.05, 0.4, 0.05, C.dark, x + s, 0, z);
  return m
    .box(0.62, 0.44, 0.05, C.roofBlue, x, 0.34, z)
    .add(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 8), C.white, x, 0.67, z + 0.045)
    .add(new THREE.CylinderGeometry(0.035, 0.13, 0.15, 10), C.white, x, 0.54, z + 0.045)
    .add(new THREE.CylinderGeometry(0.09, 0.125, 0.07, 10), SCREEN, x, 0.485, z + 0.05)
    .build();
}
