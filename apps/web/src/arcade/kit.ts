import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { C, modelGeometry } from '../world/models';

/** Peças 3D dos mini jogos (doc 42): palco, luz, formas e pessoas, no estilo do Mundo. */
export { C, THREE };

const mats = new Map<string, THREE.MeshLambertMaterial>();
export const mat = (c: string, o: THREE.MeshLambertMaterialParameters = {}) => {
  const k = c + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshLambertMaterial({ color: c, ...o }));
  return mats.get(k)!;
};
export const flat = (c: string, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color: c, transparent: opacity < 1, opacity });

export function put<T extends THREE.Object3D>(
  o: T,
  x: number,
  y: number,
  z: number,
  parent?: THREE.Object3D,
): T {
  o.position.set(x, y, z);
  o.traverse((m) => ((m.castShadow = true), (m.receiveShadow = true)));
  parent?.add(o);
  return o;
}
type Paint = string | THREE.Material;
export const mesh = (g: THREE.BufferGeometry, c: Paint) =>
  new THREE.Mesh(g, typeof c === 'string' ? mat(c) : c);
export const box = (w: number, h: number, d: number, c: Paint, r = 0.03) =>
  mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), c);
export const cyl = (a: number, b: number, h: number, c: Paint, seg = 20) =>
  mesh(new THREE.CylinderGeometry(a, b, h, seg), c);
export const ball = (r: number, c: Paint) => mesh(new THREE.SphereGeometry(r, 20, 14), c);
export const cap = (r: number, l: number, c: Paint) => mesh(new THREE.CapsuleGeometry(r, l, 5, 14), c);

/** Barra entre dois pontos. */
export function rod(a: [number, number, number], b: [number, number, number], r: number, c: Paint) {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const m = cyl(r, r, p.distanceTo(q), c, 12);
  m.position.copy(p).add(q).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize());
  return m;
}
/** Barra entre dois pontos, já presa a um grupo. */
export const beam = (
  a: [number, number, number],
  b: [number, number, number],
  r: number,
  c: Paint,
  parent: THREE.Object3D,
) => {
  const m = rod(a, b, r, c);
  parent.add(m);
  return m;
};
/** Imagem desenhada na hora, para telas, mostradores e símbolos. */
export function drawn(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true });
}

export const city = new THREE.MeshLambertMaterial({ vertexColors: true });
const cityGeo = (kind: string, mask = 0) => {
  const g = modelGeometry(kind, mask).clone();
  g.computeBoundingBox();
  const b = g.boundingBox!;
  if (kind !== 'rua') g.translate(-(b.min.x + b.max.x) / 2, 0, -(b.min.z + b.max.z) / 2);
  return g;
};
export interface Placed {
  kind: string;
  x: number;
  z: number;
  y?: number;
  s?: number;
  r?: number;
}
/** Prédios e árvores do Mundo, juntos numa peça só: o celular desenha tudo de uma vez. */
export function town(list: Placed[]) {
  const parts = list.map((p) => {
    const g = cityGeo(p.kind);
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, p.y ?? 0, p.z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.r ?? 0),
        new THREE.Vector3().setScalar(p.s ?? 1),
      ),
    );
    for (const k of Object.keys(g.attributes))
      if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    return g.index ? g.toNonIndexed() : g;
  });
  const m = new THREE.Mesh(mergeGeometries(parts), city);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Junta as peças de um grupo numa só, com a cor em cada ponto: um desenho em vez de vinte. */
export function bake(g: THREE.Object3D): THREE.Mesh {
  g.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const from = o.geometry as THREE.BufferGeometry;
    const p = from.index ? from.toNonIndexed() : from.clone();
    p.applyMatrix4(o.matrixWorld);
    if (!p.attributes.color) {
      const c = (o.material as THREE.MeshLambertMaterial).color;
      const n = p.attributes.position!.count;
      const a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      p.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    for (const k of Object.keys(p.attributes))
      if (!['position', 'normal', 'color'].includes(k)) p.deleteAttribute(k);
    parts.push(p);
    from.dispose();
  });
  const m = new THREE.Mesh(mergeGeometries(parts), city);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Um palco: cena, câmera, luz, e o laço que para quando o jogo pausa. */
export class Scene3D {
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
  sun = new THREE.DirectionalLight('#fff1d6', 2.4);
  private renderer: THREE.WebGLRenderer;
  private raf = 0;
  private last = 0;
  private slow = 0;
  private ratio = Math.min(devicePixelRatio, 2);
  /** Largura dividida pela altura. */
  aspect = 1;
  onSize: () => void = () => {};

  private canvas = document.createElement('canvas');

  constructor(
    host: HTMLElement,
    o: { sky: [string, string]; shadow?: number; amb?: number; fog?: [number, number]; horizon?: number },
  ) {
    // Um canvas novo a cada montagem: o que perdeu o contexto não volta.
    this.canvas.className = 'arc-canvas';
    host.prepend(this.canvas);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: import.meta.env.DEV,
    });
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.shadowMap.enabled = !!o.shadow;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const c = document.createElement('canvas');
    c.width = 2;
    c.height = 256;
    const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, o.sky[0]);
    g.addColorStop(o.horizon ?? 1, o.sky[1]);
    x.fillStyle = g;
    x.fillRect(0, 0, 2, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = t;
    if (o.fog) this.scene.fog = new THREE.Fog(o.sky[1], ...o.fog);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#9aa58a', o.amb ?? 1.9));
    if (o.shadow) {
      const s = o.shadow;
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(1024, 1024);
      Object.assign(this.sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.1, far: 90 });
      this.sun.shadow.bias = -0.0006;
      this.sun.shadow.normalBias = 0.04;
    }
    this.scene.add(this.sun, this.sun.target);
    // Só no desenvolvimento: a conferência no navegador sabe onde está cada peça.
    if (import.meta.env.DEV) Object.assign(window, { arcadeStage: this });
    this.resize();
  }
  look(p: [number, number, number], t: [number, number, number], fov = this.cam.fov) {
    this.cam.position.set(...p);
    this.cam.lookAt(...t);
    if (fov !== this.cam.fov) {
      this.cam.fov = fov;
      this.cam.updateProjectionMatrix();
    }
  }
  /**
   * Enquadra os pontos no espaço livre entre o que está no alto e embaixo da tela (em pixels),
   * em qualquer formato de celular. `dir` é de onde a câmera olha.
   */
  fit(dir: [number, number, number], pts: [number, number, number][], top: number, bottom: number, fov = 34) {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    const at = pts.map((p) => new THREE.Vector3(...p));
    const mid = new THREE.Box3().setFromPoints(at).getCenter(new THREE.Vector3());
    const d = new THREE.Vector3(...dir).normalize();
    const view = new THREE.Box2();
    this.cam.clearViewOffset();
    this.cam.fov = fov;
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    const free = Math.max(120, h - top - bottom);
    for (let far = 3; far < 90; far *= 1.03) {
      this.cam.position.copy(mid).addScaledVector(d, far);
      this.cam.lookAt(mid);
      this.cam.updateMatrixWorld();
      view.setFromPoints(
        at.map((p) => {
          const q = p.clone().project(this.cam);
          return new THREE.Vector2(q.x, q.y);
        }),
      );
      if (view.max.x - view.min.x < (2 * (w - 20)) / w && view.max.y - view.min.y < (2 * free) / h) break;
    }
    const c = view.getCenter(new THREE.Vector2());
    this.cam.setViewOffset(w, h, (c.x * w) / 2, (((bottom - top) / h - c.y) * h) / 2, w, h);
  }
  /** Onde o dedo toca um plano da cena (jogos em pé). */
  touch(e: { clientX: number; clientY: number }, normal: [number, number, number], shift: number) {
    const r = this.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(
      new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2),
      this.cam,
    );
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(...normal), -shift), new THREE.Vector3());
  }
  /** Onde um ponto da cena aparece na tela, em pixels: para prender botões às peças. */
  spot(p: [number, number, number]): { x: number; y: number } {
    this.cam.updateMatrixWorld();
    const v = new THREE.Vector3(...p).project(this.cam);
    const { clientWidth: w, clientHeight: h } = this.canvas;
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  }
  light(from: [number, number, number], to: [number, number, number] = [0, 0, 0]) {
    this.sun.position.set(...from);
    this.sun.target.position.set(...to);
  }
  resize = () => {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.aspect = this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.onSize();
  };
  run(frame: (dt: number, now: number) => void) {
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(100, now - (this.last || now));
      this.last = now;
      frame(dt, now);
      this.renderer.render(this.scene, this.cam);
      this.ease(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }
  /** Celular sem fôlego: primeiro menos nitidez, depois sem sombra. */
  private ease(dt: number) {
    this.slow = dt > 27 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow < 45) return;
    this.slow = 0;
    if (this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.5);
      this.renderer.setPixelRatio(this.ratio);
      this.resize();
    } else if (this.sun.castShadow) this.sun.castShadow = false;
  }
  /** Um quadro só, sem o laço. */
  render() {
    this.renderer.render(this.scene, this.cam);
  }
  dispose() {
    cancelAnimationFrame(this.raf);
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}

/** Fotografa peças 3D em imagens sem fundo, para os jogos de tabuleiro. */
export function sprites(items: THREE.Object3D[], size = 160, half = 0.36): string[] {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(size, size, false);
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 20);
  cam.position.set(0, 0.35, 6);
  cam.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight('#ffffff', '#b0a58a', 2.1));
  const sun = new THREE.DirectionalLight('#fff1d6', 2.4);
  sun.position.set(-3, 5, 6);
  scene.add(sun);
  const out = items.map((o) => {
    scene.add(o);
    r.render(scene, cam);
    const url = r.domElement.toDataURL('image/png');
    scene.remove(o);
    return url;
  });
  r.dispose();
  r.forceContextLoss();
  return out;
}

/** Placa com texto, que pode mudar. A imagem é refeita só quando o texto muda. */
export function sign(
  text: string,
  w: number,
  h: number,
  o: { color?: string; size?: number; bg?: string } = {},
) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = Math.round((256 * h) / w);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  // Texto por último: outra peça transparente atrás dele não abre um buraco no fundo.
  m.renderOrder = 3;
  const set = (t: string, color = o.color ?? '#fff') => {
    const x = c.getContext('2d')!;
    x.clearRect(0, 0, c.width, c.height);
    if (o.bg) {
      x.fillStyle = o.bg;
      x.beginPath();
      x.roundRect(2, 2, c.width - 4, c.height - 4, 34);
      x.fill();
    }
    x.fillStyle = color;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `800 ${o.size ?? 110}px ${getComputedStyle(document.body).fontFamily}`;
    x.fillText(t, c.width / 2, c.height * 0.54, c.width * 0.96);
    map.needsUpdate = true;
  };
  set(text);
  return Object.assign(m, { set });
}

export const SKINS = ['#f0c39c', '#c98d62', '#9c6440', '#7d4f34'];
export const HAIRS = ['#2a2023', '#6b4128', '#b5652f', '#e0b35a', '#9aa0aa'];
export interface Person extends THREE.Group {
  joints: {
    arms: [THREE.Group, THREE.Group];
    legs: [THREE.Group, THREE.Group];
    body: THREE.Group;
    head: THREE.Group;
  };
}
/** Pessoa simples, de frente para +Z. `style`: 0 curto, 1 comprido, 2 coque, 3 topete. */
export function person(o: {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  style?: number;
  glasses?: boolean;
  hat?: string;
}): Person {
  const g = new THREE.Group() as Person;
  const leg = (x: number) => {
    const j = new THREE.Group();
    put(cap(0.105, 0.34, o.pants), 0, -0.24, 0, j);
    put(box(0.2, 0.12, 0.32, '#2c3442', 0.05), 0, -0.5, 0.05, j);
    return put(j, x, 0.56, 0, g);
  };
  const legs: [THREE.Group, THREE.Group] = [leg(-0.13), leg(0.13)];
  const body = new THREE.Group();
  put(cap(0.255, 0.34, o.shirt), 0, 0.3, 0, body).scale.z = 0.78;
  const arm = (x: number) => {
    const j = new THREE.Group();
    put(cap(0.082, 0.3, o.shirt), 0, -0.17, 0, j);
    put(ball(0.092, o.skin), 0, -0.41, 0, j);
    j.rotation.z = x * 0.35;
    return put(j, x, 0.52, 0, body);
  };
  const arms: [THREE.Group, THREE.Group] = [arm(-0.31), arm(0.31)];
  const h = new THREE.Group();
  put(cyl(0.09, 0.1, 0.14, o.skin), 0, -0.24, 0, h);
  put(ball(0.27, o.skin), 0, 0, 0, h).scale.set(0.95, 1.05, 0.95);
  const top = mesh(
    new THREE.SphereGeometry(0.292, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    o.hat ?? o.hair,
  );
  put(top, 0, 0.035, -0.02, h).rotation.x = -0.32;
  if (o.hat) put(cyl(0.2, 0.2, 0.03, o.hat), 0, 0.07, 0.2, h).scale.z = 0.8;
  if (o.style === 1) {
    put(cap(0.25, 0.3, o.hair), 0, -0.14, -0.12, h).scale.z = 0.6;
    for (const s of [-1, 1]) put(cap(0.075, 0.34, o.hair), s * 0.25, -0.12, 0.02, h);
  }
  if (o.style === 2) put(ball(0.15, o.hair), 0, 0.37, -0.03, h);
  if (o.style === 3)
    for (const [x, y, r] of [
      [-0.13, 0.27, 0.13],
      [0.02, 0.32, 0.15],
      [0.15, 0.27, 0.12],
    ] as const)
      put(ball(r, o.hair), x, y, 0.13, h);
  for (const s of [-1, 1]) {
    put(ball(0.034, '#20242e'), s * 0.095, 0, 0.242, h).scale.y = 1.25;
    put(box(0.09, 0.018, 0.02, o.hair, 0.008), s * 0.095, 0.085, 0.247, h);
    if (o.glasses) {
      put(mesh(new THREE.TorusGeometry(0.075, 0.015, 8, 20), '#1b2230'), s * 0.097, 0, 0.272, h);
      put(box(0.02, 0.02, 0.2, '#1b2230', 0.005), s * 0.2, 0.01, 0.17, h).rotation.y = s * 0.35;
    }
  }
  if (o.glasses) put(box(0.05, 0.016, 0.02, '#1b2230', 0.005), 0, 0.01, 0.28, h);
  put(ball(0.03, o.skin), 0, -0.045, 0.268, h);
  put(mesh(new THREE.TorusGeometry(0.055, 0.01, 6, 16, Math.PI), '#8a3b34'), 0, -0.085, 0.247, h).rotation.z =
    Math.PI;
  put(h, 0, 0.98, 0, body);
  put(body, 0, 0.62, 0, g);
  g.joints = { arms, legs, body, head: h };
  return g;
}
/** Passo da caminhada: `t` em radianos, `k` a força. */
export function walk(p: Person, t: number, k = 1) {
  const s = Math.sin(t) * 0.75 * k;
  p.joints.legs[0].rotation.x = s;
  p.joints.legs[1].rotation.x = -s;
  p.joints.arms[0].rotation.x = -s;
  p.joints.arms[1].rotation.x = s;
}
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Aproxima de `b` no mesmo ritmo em qualquer taxa de quadros. */
export const ease = (a: number, b: number, dt: number, ms: number) => b + (a - b) * Math.exp(-dt / ms);

/** Faíscas coloridas de comemoração: saltam de um ponto, caem e somem. Quem pediu menos movimento não vê. */
export class Sparks {
  private mesh: THREE.InstancedMesh;
  private bits: { p: THREE.Vector3; v: THREE.Vector3; life: number; size: number }[] = [];
  private next = 0;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(
    scene: THREE.Scene,
    private size = 0.09,
    private most = 90,
  ) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      most,
    );
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    for (let i = 0; i < most; i++) {
      this.mesh.setColorAt(i, new THREE.Color('#ffffff'));
      this.bits.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, size: 0 });
    }
    scene.add(this.mesh);
  }
  burst(at: THREE.Vector3 | [number, number, number], colors: string[], n = 24, force = 4) {
    if (this.calm) return;
    const from = Array.isArray(at) ? new THREE.Vector3(...at) : at;
    for (let i = 0; i < n; i++) {
      const b = this.bits[this.next]!;
      const a = Math.random() * Math.PI * 2;
      const out = (0.35 + Math.random() * 0.65) * force;
      b.p.copy(from);
      b.v.set(Math.cos(a) * out * 0.7, (0.5 + Math.random() * 0.8) * force, Math.sin(a) * out * 0.7);
      b.life = 1;
      b.size = this.size * (0.7 + Math.random() * 0.8);
      this.mesh.setColorAt(this.next, new THREE.Color(colors[i % colors.length]!));
      this.next = (this.next + 1) % this.most;
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }
  /** A cada quadro. `fall` é o peso: mais alto em cena pequena. */
  step(dt: number, fall = 9) {
    if (!this.bits.some((b) => b.life > 0)) {
      this.mesh.count = 0;
      return;
    }
    this.mesh.count = this.most;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = dt / 1000;
    this.bits.forEach((b, i) => {
      b.life = Math.max(0, b.life - s / 0.95);
      b.v.y -= fall * s;
      b.p.addScaledVector(b.v, s);
      const k = b.size * Math.min(1, b.life * 2.2);
      q.setFromEuler(new THREE.Euler(b.life * 9 + i, b.life * 7, i));
      this.mesh.setMatrixAt(i, m.compose(b.p, q, new THREE.Vector3(k, k, k)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
/** Cores de festa, para as faíscas. */
export const PARTY = ['#f1bf3b', '#e2654c', '#4f9fe0', '#5dbb57', '#ffffff'];
