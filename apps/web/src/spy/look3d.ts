import { LOOK_PART_IDS, SEAT_COLORS, type LookPart, type SpyLook, type SpyPaint } from '@nd/shared';
import * as THREE from 'three';
import { loadSoldiers } from '../conflict/soldier';
import { Mb } from '../world/models';

/** Topo da cabeça do boneco de `tropas.glb`, na medida do modelo. */
const HEAD = { y: 0.6, z: 0 };
/** Altura do visor e a frente dele, onde se apoiam os óculos. */
const EYES = 0.635;
const FACE = 0.125;
/** Caixa inclinada: `rx`, `ry` e `rz` em radianos, girando no próprio centro. */
function tilt(
  m: Mb,
  size: [number, number, number],
  color: string,
  at: [number, number, number],
  turn: [number, number, number],
) {
  const g = new THREE.BoxGeometry(...size);
  g.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]);
  m.add(g, color, ...at);
}
/** Aro em pé, de frente para +Z (óculos). */
const ring = (m: Mb, r: number, tube: number, color: string, x: number, y: number, z: number) =>
  m.add(new THREE.TorusGeometry(r, tube, 5, 14), color, x, y, z);
/** Bicho de quatro patas, ao lado do pé direito, olhando para a frente. */
function beast(m: Mb, c: { fur: string; belly: string; long: number; fat: number; head: number }) {
  const x = 0.27;
  m.box(c.fat, c.fat * 0.95, c.long, c.fur, x, 0.06, -0.02);
  m.box(c.fat * 0.8, 0.02, c.long * 0.8, c.belly, x, 0.05, -0.02);
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    m.box(0.03, 0.07, 0.03, c.fur, x + dx * c.fat * 0.32, 0, -0.02 + dz * c.long * 0.36);
  return { x, y: 0.06 + c.fat * 0.62, z: -0.02 + c.long / 2 + c.head * 0.3 };
}
/** Pássaro no ombro esquerdo. */
function bird(m: Mb, body: string, chest: string, r: number, eyes: string) {
  const [x, y, z] = [0.15, 0.47 + r, -0.03] as const;
  m.ball(r, body, x, y, z, 1);
  m.ball(r * 0.72, chest, x, y - r * 0.12, z + r * 0.42, 1);
  m.ball(r * 0.72, body, x, y + r * 1.1, z + r * 0.15, 1);
  for (const s of [-1, 1]) m.ball(r * 0.2, eyes, x + s * r * 0.32, y + r * 1.25, z + r * 0.72);
  tilt(m, [r * 0.24, r * 0.2, r * 0.5], '#e8a33d', [x, y + r * 1.0, z + r * 0.95], [0.3, 0, 0]);
  tilt(m, [r * 0.8, r * 0.16, r * 1.1], body, [x, y - r * 0.3, z - r * 1.05], [0.5, 0, 0]);
}

type Maker = (m: Mb) => void;
type Made = Exclude<LookPart, 'uniform' | 'paint'>;
/** Itens feitos em código (arte original), na medida do boneco: origem nos pés e frente para +Z. */
const MAKE: { [K in Made]: Record<Exclude<SpyLook[K], 'nenhum'>, Maker> } = {
  head: {
    bone(m) {
      m.dome(0.135, '#2f6f9f', 0, HEAD.y + 0.07, HEAD.z, 12);
      m.box(0.2, 0.022, 0.13, '#23567c', 0, HEAD.y + 0.075, HEAD.z + 0.16);
      m.ball(0.02, '#f2f4f7', 0, HEAD.y + 0.205, HEAD.z);
    },
    gorro(m) {
      m.dome(0.14, '#a8483f', 0, HEAD.y + 0.085, HEAD.z, 12);
      m.cyl(0.146, 0.146, 0.05, '#efe6d6', 0, HEAD.y + 0.05, HEAD.z, 12);
      m.ball(0.04, '#efe6d6', 0, HEAD.y + 0.235, HEAD.z, 1);
    },
    capacete(m) {
      m.dome(0.148, '#f0b429', 0, HEAD.y + 0.07, HEAD.z, 12);
      m.cyl(0.168, 0.172, 0.02, '#e09f12', 0, HEAD.y + 0.06, HEAD.z + 0.015, 14);
      m.box(0.035, 0.03, 0.24, '#ffd166', 0, HEAD.y + 0.195, HEAD.z);
    },
    capelo(m) {
      m.cyl(0.125, 0.135, 0.07, '#20283a', 0, HEAD.y + 0.09, HEAD.z, 12);
      m.box(0.36, 0.025, 0.36, '#2b3550', 0, HEAD.y + 0.16, HEAD.z, Math.PI / 4);
      m.ball(0.022, '#e5bc4b', 0, HEAD.y + 0.19, HEAD.z);
      m.box(0.016, 0.12, 0.016, '#e5bc4b', 0.19, HEAD.y + 0.06, HEAD.z + 0.02);
    },
    cartola(m) {
      m.cyl(0.215, 0.215, 0.02, '#2a3042', 0, HEAD.y + 0.08, HEAD.z, 18);
      m.cyl(0.14, 0.125, 0.2, '#343c52', 0, HEAD.y + 0.095, HEAD.z, 14);
      m.cyl(0.131, 0.129, 0.04, '#e5bc4b', 0, HEAD.y + 0.1, HEAD.z, 14);
    },
    chapeu(m) {
      m.cyl(0.25, 0.25, 0.022, '#4a3b2f', 0, HEAD.y + 0.085, HEAD.z, 18);
      m.cyl(0.115, 0.145, 0.13, '#5c4a3a', 0, HEAD.y + 0.1, HEAD.z, 14);
      m.cyl(0.149, 0.152, 0.035, '#b5523f', 0, HEAD.y + 0.105, HEAD.z, 14);
    },
    quepe(m) {
      m.cyl(0.135, 0.13, 0.055, '#26324a', 0, HEAD.y + 0.07, HEAD.z, 14);
      m.cyl(0.18, 0.14, 0.055, '#3a4b6d', 0, HEAD.y + 0.12, HEAD.z, 14);
      tilt(m, [0.19, 0.016, 0.1], '#141a28', [0, HEAD.y + 0.072, HEAD.z + 0.16], [0.25, 0, 0]);
      m.ball(0.026, '#e5bc4b', 0, HEAD.y + 0.13, HEAD.z + 0.15, 1);
    },
    fones(m) {
      m.add(new THREE.TorusGeometry(0.155, 0.015, 5, 16, Math.PI), '#e9edf3', 0, HEAD.y + 0.02, HEAD.z);
      for (const s of [-1, 1]) {
        const cup = new THREE.CylinderGeometry(0.052, 0.052, 0.045, 12).rotateZ(Math.PI / 2);
        m.add(cup, '#d9574a', s * 0.15, HEAD.y, HEAD.z);
      }
    },
    louros(m) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.26;
        // Abre na frente, como uma coroa de louros.
        if (Math.cos(a) > 0.93) continue;
        m.ball(0.03, i % 2 ? '#e5bc4b' : '#f3d27a', Math.sin(a) * 0.128, HEAD.y + 0.08, Math.cos(a) * 0.128);
      }
    },
  },
  face: {
    oculos(m) {
      for (const s of [-1, 1]) ring(m, 0.034, 0.008, '#f1f4f8', s * 0.043, EYES, FACE);
      m.box(0.022, 0.012, 0.012, '#f1f4f8', 0, EYES - 0.004, FACE);
      for (const s of [-1, 1]) m.box(0.01, 0.012, 0.13, '#f1f4f8', s * 0.082, EYES, FACE - 0.065);
    },
    bigode(m) {
      for (const s of [-1, 1])
        tilt(m, [0.07, 0.026, 0.03], '#4b3222', [s * 0.03, 0.578, 0.138], [0, s * 0.35, s * -0.35]);
    },
    lenco(m) {
      const band = (rTop: number, r: number, h: number, c: string, y: number) =>
        m.add(new THREE.CylinderGeometry(rTop, r, h, 12).scale(1, 1, 1.3), c, 0, y, 0.012);
      band(0.114, 0.092, 0.085, '#b8433a', 0.533);
      band(0.117, 0.117, 0.014, '#f1e7d8', 0.578);
      for (const s of [-1, 1])
        tilt(m, [0.04, 0.1, 0.018], '#b8433a', [s * 0.025, 0.48, -0.135], [0.4, 0, s * 0.3]);
    },
    festa(m) {
      for (const s of [-1, 1]) m.box(0.08, 0.05, 0.018, '#e0508a', s * 0.044, EYES - 0.028, FACE);
      m.box(0.185, 0.013, 0.022, '#f7d154', 0, EYES + 0.018, FACE);
      for (const s of [-1, 1]) m.box(0.01, 0.014, 0.13, '#f7d154', s * 0.09, EYES + 0.012, FACE - 0.065);
    },
    monoculo(m) {
      ring(m, 0.036, 0.009, '#e5bc4b', 0.045, EYES, FACE);
      m.box(0.007, 0.13, 0.007, '#e5bc4b', 0.084, EYES - 0.13, FACE - 0.005);
    },
    visor(m) {
      m.box(0.205, 0.055, 0.04, '#26303f', 0, EYES - 0.028, FACE - 0.015);
      for (const s of [-1, 1]) {
        const eye = new THREE.CylinderGeometry(0.028, 0.032, 0.05, 10).rotateX(Math.PI / 2);
        m.add(eye, '#5fe0a0', s * 0.044, EYES, FACE + 0.022, 0, { glow: 1 });
      }
    },
  },
  back: {
    mochila(m) {
      m.box(0.22, 0.25, 0.11, '#7a5a38', 0, 0.27, -0.135);
      m.box(0.16, 0.1, 0.04, '#96724a', 0, 0.29, -0.21);
      m.box(0.24, 0.05, 0.12, '#c79a3d', 0, 0.52, -0.135);
    },
    mapas(m) {
      const tube = (r: number, h: number, c: string, up: number) => {
        const g = new THREE.CylinderGeometry(r, r, h, 10).translate(0, up, 0).rotateZ(0.6);
        m.add(g, c, 0, 0.4, -0.14);
      };
      tube(0.042, 0.4, '#8a5f3a', 0);
      tube(0.047, 0.04, '#e0b65a', 0.19);
      tube(0.047, 0.04, '#e0b65a', -0.19);
    },
    radio(m) {
      m.box(0.2, 0.22, 0.1, '#4d5a48', 0, 0.28, -0.135);
      m.box(0.12, 0.07, 0.02, '#a9b89c', 0, 0.38, -0.195);
      m.cyl(0.006, 0.01, 0.42, '#c9d1dc', 0.075, 0.5, -0.14, 6);
      m.ball(0.018, '#ff6b57', 0.075, 0.93, -0.14, 1);
    },
    capa(m) {
      m.box(0.24, 0.05, 0.06, '#ffffff', 0, 0.47, -0.085);
      tilt(m, [0.3, 0.42, 0.02], '#ffffff', [0, 0.28, -0.155], [0.2, 0, 0]);
      tilt(m, [0.32, 0.04, 0.024], '#d8dde6', [0, 0.09, -0.195], [0.2, 0, 0]);
    },
    bandeira(m) {
      m.cyl(0.014, 0.014, 0.66, '#c9d1dc', 0.1, 0.22, -0.13, 6);
      m.ball(0.026, '#e5bc4b', 0.1, 0.89, -0.13);
      m.box(0.02, 0.24, 0.32, '#ffffff', 0.1, 0.62, -0.3);
      m.box(0.024, 0.07, 0.32, '#5b6577', 0.1, 0.7, -0.3);
    },
    asas(m) {
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++)
          tilt(
            m,
            [0.055, 0.3 - i * 0.04, 0.018],
            i % 2 ? '#dfe7f2' : '#ffffff',
            [s * (0.09 + i * 0.055), 0.47 - i * 0.05, -0.13 - i * 0.012],
            [0, 0, s * -(0.35 + i * 0.28)],
          );
    },
    jato(m) {
      for (const s of [-1, 1]) {
        m.cyl(0.055, 0.055, 0.22, '#aab4c4', s * 0.07, 0.28, -0.14, 10);
        m.dome(0.055, '#d9574a', s * 0.07, 0.5, -0.14, 10);
        m.cyl(0.03, 0.05, 0.04, '#4a5366', s * 0.07, 0.24, -0.14, 10);
        m.add(new THREE.ConeGeometry(0.034, 0.12, 8).rotateX(Math.PI), '#ffb347', s * 0.07, 0.18, -0.14, 0, {
          glow: 1,
        });
      }
      m.box(0.1, 0.06, 0.04, '#4a5366', 0, 0.36, -0.12);
    },
  },
  buddy: {
    passarinho: (m) => bird(m, '#3f9bd8', '#f5d66b', 0.042, '#10141f'),
    coruja(m) {
      bird(m, '#8a6a4a', '#d9c3a0', 0.055, '#ffd34d');
      for (const s of [-1, 1])
        tilt(m, [0.018, 0.045, 0.018], '#6d5239', [0.15 + s * 0.026, 0.632, -0.02], [0, 0, s * -0.4]);
    },
    cachorro(m) {
      const h = beast(m, { fur: '#b9824f', belly: '#e9d2b2', long: 0.2, fat: 0.1, head: 0.09 });
      m.box(0.09, 0.085, 0.085, '#b9824f', h.x, h.y, h.z);
      m.box(0.045, 0.04, 0.05, '#e9d2b2', h.x, h.y + 0.005, h.z + 0.06);
      m.ball(0.012, '#1c1410', h.x, h.y + 0.045, h.z + 0.088);
      for (const s of [-1, 1]) m.box(0.022, 0.065, 0.04, '#7d5230', h.x + s * 0.055, h.y + 0.015, h.z);
      tilt(m, [0.02, 0.09, 0.02], '#b9824f', [h.x, 0.17, -0.14], [-0.6, 0, 0]);
    },
    gato(m) {
      const h = beast(m, { fur: '#5b6070', belly: '#e6e9ef', long: 0.17, fat: 0.08, head: 0.08 });
      m.box(0.085, 0.075, 0.07, '#5b6070', h.x, h.y, h.z);
      for (const s of [-1, 1]) {
        m.cone(0.02, 0.04, '#5b6070', h.x + s * 0.026, h.y + 0.073, h.z, 4);
        m.ball(0.01, '#9be36a', h.x + s * 0.02, h.y + 0.045, h.z + 0.036);
      }
      tilt(m, [0.018, 0.15, 0.018], '#5b6070', [h.x, 0.19, -0.13], [-0.25, 0, 0]);
    },
    raposa(m) {
      const h = beast(m, { fur: '#d9742b', belly: '#fff1df', long: 0.19, fat: 0.085, head: 0.08 });
      m.box(0.09, 0.075, 0.07, '#d9742b', h.x, h.y, h.z);
      m.box(0.035, 0.03, 0.055, '#fff1df', h.x, h.y + 0.005, h.z + 0.055);
      m.ball(0.01, '#1c1410', h.x, h.y + 0.03, h.z + 0.085);
      for (const s of [-1, 1]) m.cone(0.024, 0.055, '#3a2418', h.x + s * 0.03, h.y + 0.073, h.z, 4);
      tilt(m, [0.05, 0.05, 0.13], '#d9742b', [h.x, 0.13, -0.18], [0.35, 0, 0]);
      tilt(m, [0.04, 0.04, 0.05], '#fff1df', [h.x, 0.165, -0.26], [0.35, 0, 0]);
    },
    capivara(m) {
      const h = beast(m, { fur: '#8d6238', belly: '#a87a4c', long: 0.25, fat: 0.135, head: 0.1 });
      m.box(0.095, 0.095, 0.13, '#8d6238', h.x, h.y, h.z + 0.02);
      m.box(0.08, 0.06, 0.03, '#6b4726', h.x, h.y + 0.01, h.z + 0.09);
      for (const s of [-1, 1]) {
        m.box(0.02, 0.025, 0.02, '#6b4726', h.x + s * 0.035, h.y + 0.092, h.z - 0.025);
        m.ball(0.009, '#1c1410', h.x + s * 0.049, h.y + 0.07, h.z + 0.03);
      }
      // A laranja na cabeça é tradição.
      m.ball(0.032, '#f39a2d', h.x, h.y + 0.125, h.z + 0.005, 1);
    },
    drone(m) {
      const [x, y] = [0.26, 0.72] as const;
      m.box(0.09, 0.04, 0.1, '#3b4559', x, y, 0);
      m.ball(0.02, '#5fe0ff', x, y + 0.012, 0.055, 1);
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        m.box(0.012, 0.012, 0.012, '#59657d', x + sx * 0.055, y + 0.025, sz * 0.06);
        m.cyl(0.045, 0.045, 0.006, '#c9d1dc', x + sx * 0.075, y + 0.04, sz * 0.08, 10);
      }
    },
  },
};
function maker(part: Made, id: string): Maker {
  return (MAKE[part] as Record<string, Maker>)[id]!;
}
export interface LookPiece {
  key: string;
  /** Usa a cor da pessoa; o resto tem cor própria. */
  tinted: boolean;
  geometry: () => THREE.BufferGeometry;
}
const TINTED = new Set(['back:bandeira', 'back:capa']);
const pieces = new Map<string, LookPiece>();
/** As peças por cima do boneco. A lista é a mesma na prévia e na partida. */
export function lookPieces(look: SpyLook): LookPiece[] {
  const out: LookPiece[] = [];
  for (const part of LOOK_PART_IDS) {
    if (part === 'uniform' || part === 'paint' || look[part] === 'nenhum') continue;
    const key = `${part}:${look[part]}`;
    let p = pieces.get(key);
    if (!p) {
      const make = maker(part, look[part]);
      pieces.set(
        key,
        (p = {
          key,
          tinted: TINTED.has(key),
          geometry: () => {
            const m = new Mb();
            make(m);
            return m.build();
          },
        }),
      );
    }
    out.push(p);
  }
  return out;
}

const PAINT: Record<Exclude<SpyPaint, 'padrao'>, string> = {
  areia: '#e6cfa0',
  floresta: '#7fa36a',
  gelo: '#dff1ff',
  grafite: '#77808f',
  terra: '#b98a66',
  cobre: '#e39a6a',
  esmeralda: '#5fd1a0',
  noite: '#6a70b8',
  rubi: '#e0647a',
  prata: '#f4f7fb',
  ouro: '#ffd45e',
};
const WHITE = new THREE.Color('#fff');
/** Cor da armadura: sem pintura puxa para a cor da pessoa; com pintura, um pouco dela continua. */
export const armor = (look: SpyLook, seat: THREE.Color, out: THREE.Color) =>
  look.paint === 'padrao' ? out.copy(seat).lerp(WHITE, 0.45) : out.set(PAINT[look.paint]).lerp(seat, 0.12);

/** Boneco girando na tela de aparência. */
export class LookPreview {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private doll = new THREE.Group();
  private raf = 0;
  private want: { look: SpyLook; seat: number } | null = null;
  private soldiers: Awaited<ReturnType<typeof loadSoldiers>>['soldiers'] | null = null;
  private made = new Map<string, THREE.BufferGeometry>();
  private disposed = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1, false);
    this.camera.aspect = (canvas.clientWidth || 1) / (canvas.clientHeight || 1);
    this.camera.updateProjectionMatrix();
    this.camera.position.set(0, 0.75, 2.3);
    this.camera.lookAt(0, 0.4, 0);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#4a5a78', 1.9));
    const sun = new THREE.DirectionalLight('#fff0d0', 1.8);
    sun.position.set(-2, 4, 3);
    this.scene.add(sun, this.doll);
    void loadSoldiers()
      .then((s) => {
        if (this.disposed) return;
        this.soldiers = s.soldiers;
        this.build();
      })
      .catch(() => {});
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = (now: number) => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(loop);
      this.doll.rotation.y = still ? 0.5 : now / 1600;
      this.renderer.render(this.scene, this.camera);
    };
    this.raf = requestAnimationFrame(loop);
  }

  set(look: SpyLook, seat: number) {
    this.want = { look, seat };
    this.build();
  }

  private build() {
    if (!this.want || !this.soldiers) return;
    this.clear();
    const { look, seat } = this.want;
    const color = new THREE.Color(SEAT_COLORS[seat - 1]!);
    const add = (g: THREE.BufferGeometry, c?: THREE.Color) => {
      const m = this.mat.clone();
      if (c) m.color.copy(c);
      this.doll.add(new THREE.Mesh(g, m));
    };
    const s = this.soldiers[`${look.uniform}-parado`];
    add(s.body, armor(look, color, new THREE.Color()));
    add(s.team, color);
    for (const p of lookPieces(look)) {
      let g = this.made.get(p.key);
      if (!g) this.made.set(p.key, (g = p.geometry()));
      add(g, p.tinted ? color : undefined);
    }
  }
  private clear() {
    for (const o of [...this.doll.children] as THREE.Mesh[]) {
      (o.material as THREE.Material).dispose();
      this.doll.remove(o);
    }
  }
  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.clear();
    for (const g of this.made.values()) g.dispose();
    this.renderer.dispose();
  }
}
