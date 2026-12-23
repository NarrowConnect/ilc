import { SEAT_COLORS, type SpyAccessory, type SpyLook } from '@nd/shared';
import * as THREE from 'three';
import { loadSoldiers } from '../conflict/soldier';
import { Mb } from '../world/models';

/** Topo da cabeça e meio do tronco do boneco de `tropas.glb`, na medida do modelo. */
const HEAD = { y: 0.6, z: 0 };
/** Acessórios feitos em código (arte original), na medida do boneco: origem nos pés e frente para +Z. */
const MAKE: Record<Exclude<SpyAccessory, 'nenhum'>, (m: Mb) => void> = {
  bone(m) {
    m.dome(0.135, '#2f6f9f', 0, HEAD.y + 0.07, HEAD.z, 12);
    m.box(0.2, 0.022, 0.13, '#23567c', 0, HEAD.y + 0.075, HEAD.z + 0.16);
    m.ball(0.02, '#f2f4f7', 0, HEAD.y + 0.205, HEAD.z);
  },
  mochila(m) {
    m.box(0.22, 0.25, 0.11, '#7a5a38', 0, 0.27, -0.135);
    m.box(0.16, 0.1, 0.04, '#96724a', 0, 0.29, -0.21);
    m.box(0.24, 0.05, 0.12, '#c79a3d', 0, 0.52, -0.135);
  },
  capelo(m) {
    m.cyl(0.125, 0.135, 0.07, '#20283a', 0, HEAD.y + 0.09, HEAD.z, 12);
    m.box(0.36, 0.025, 0.36, '#2b3550', 0, HEAD.y + 0.16, HEAD.z, Math.PI / 4);
    m.ball(0.022, '#e5bc4b', 0, HEAD.y + 0.19, HEAD.z);
    m.box(0.016, 0.12, 0.016, '#e5bc4b', 0.19, HEAD.y + 0.06, HEAD.z + 0.02);
  },
  chapeu(m) {
    m.cyl(0.25, 0.25, 0.022, '#4a3b2f', 0, HEAD.y + 0.085, HEAD.z, 18);
    m.cyl(0.115, 0.145, 0.13, '#5c4a3a', 0, HEAD.y + 0.1, HEAD.z, 14);
    m.cyl(0.149, 0.152, 0.035, '#b5523f', 0, HEAD.y + 0.105, HEAD.z, 14);
  },
  bandeira(m) {
    m.cyl(0.014, 0.014, 0.66, '#c9d1dc', 0.1, 0.22, -0.13, 6);
    m.ball(0.026, '#e5bc4b', 0.1, 0.89, -0.13);
    m.box(0.02, 0.24, 0.32, '#ffffff', 0.1, 0.62, -0.3);
    m.box(0.024, 0.07, 0.32, '#5b6577', 0.1, 0.7, -0.3);
  },
  louros(m) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26;
      // Abre na frente, como uma coroa de louros.
      if (Math.cos(a) > 0.93) continue;
      m.ball(0.03, i % 2 ? '#e5bc4b' : '#f3d27a', Math.sin(a) * 0.128, HEAD.y + 0.08, Math.cos(a) * 0.128);
    }
  },
};
export const accessoryGeometry = (id: Exclude<SpyAccessory, 'nenhum'>) => {
  const m = new Mb();
  MAKE[id](m);
  return m.build();
};
/** A bandeira leva a cor da pessoa; o resto tem cor própria. */
export const tinted = (id: SpyAccessory) => id === 'bandeira';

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
    add(s.body, color.clone().lerp(new THREE.Color('#fff'), 0.45));
    add(s.team, color);
    if (look.accessory !== 'nenhum')
      add(accessoryGeometry(look.accessory), tinted(look.accessory) ? color : undefined);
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
    this.renderer.dispose();
  }
}
