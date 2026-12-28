import * as THREE from 'three';
import { bimotor, jatao } from './aircraft';
import { C, Mb } from './models';

export interface PlaneMessage {
  id: string;
  text: string;
  route: string | null;
}

/** Quanto dura a travessia da tela, em segundos. */
const CROSS = 26;
/** Primeiro avião: um pouco depois de o mapa abrir. */
const FIRST = 20;

/** Texto comprido vai em duas linhas parecidas: a letra fica maior na tela. */
function split(text: string): string[] {
  if (text.length <= 16) return [text];
  const cuts = [...text.matchAll(/ /g)].map((m) => m.index);
  if (!cuts.length) return [text];
  const cut = cuts.reduce((a, b) => (Math.abs(b - text.length / 2) < Math.abs(a - text.length / 2) ? b : a));
  return [text.slice(0, cut), text.slice(cut + 1)];
}

/** Teco-teco de asa alta, de frente para +X. */
function plane() {
  const long = (r0: number, r1: number, l: number) =>
    new THREE.CylinderGeometry(r0, r1, l, 12).rotateZ(Math.PI / 2);
  return new Mb()
    .add(long(0.26, 0.24, 1), C.red, 0.1, 0, 0)
    .add(long(0.24, 0.08, 1), C.red, -0.9, 0.04, 0)
    .add(long(0.2, 0.26, 0.2), C.white, 0.7, 0, 0)
    .box(0.42, 0.22, 0.34, C.glass, 0.12, 0.18, 0)
    .box(0.56, 0.06, 2.5, C.white, 0.12, 0.42, 0)
    .box(0.57, 0.062, 0.3, C.red, 0.12, 0.42, 1.05)
    .box(0.57, 0.062, 0.3, C.red, 0.12, 0.42, -1.05)
    .box(0.34, 0.05, 0.95, C.white, -1.28, 0.06, 0)
    .box(0.34, 0.46, 0.05, C.white, -1.3, 0.08, 0)
    .build();
}

/** Quem puxa a faixa em cada nível do aeroporto. `props`: hélices [x, y, z, raio]. `gap`: até a faixa. */
const TUGS: { build: () => THREE.BufferGeometry; props: [number, number, number, number][]; gap: number }[] =
  [
    { build: plane, props: [[0.84, 0, 0, 0.46]], gap: 2.3 },
    {
      build: () => bimotor().build(),
      props: [
        [0.76, 0.2, -0.68, 0.38],
        [0.76, 0.2, 0.68, 0.38],
      ],
      gap: 2.9,
    },
    { build: () => jatao().build(), props: [], gap: 3.4 },
  ];

/**
 * Avião com faixa (doc 53, etapa 4). Voa em relação à câmera: a faixa cruza a vista de lado a lado, sempre
 * de frente e do mesmo tamanho na tela, em qualquer giro ou zoom.
 */
export class Banner {
  readonly group = new THREE.Group();
  private body: THREE.Mesh;
  private props = new THREE.Group();
  private propMaterial = new THREE.MeshBasicMaterial({
    color: '#dfe8f2',
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private tug = 0;
  /** Nível novo no meio da travessia espera o próximo voo. */
  private wanted = 0;
  private cloth: THREE.Mesh | null = null;
  private rope: THREE.Mesh;
  private messages: PlaneMessage[] = [];
  private every = 0;
  private next = FIRST;
  private clock = 0;
  private index = 0;
  private start = 0;
  private now: PlaneMessage | null = null;
  /** Comprimento da faixa, em unidades do avião. */
  private len = 0;

  constructor(material: THREE.Material) {
    this.body = new THREE.Mesh(new THREE.BufferGeometry(), material);
    this.rope = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.03, 0.03),
      new THREE.MeshBasicMaterial({ color: '#f7f3e6' }),
    );
    this.group.add(this.body, this.props, this.rope);
    this.group.visible = false;
    this.suit(0);
  }

  /** `level`: do aeroporto; 0 antes dele. O teco-teco segue até o nível I. */
  setLevel(level: number) {
    this.wanted = Math.min(Math.max(level - 1, 0), TUGS.length - 1);
  }
  private suit(tug: number) {
    this.tug = tug;
    this.body.geometry.dispose();
    this.body.geometry = TUGS[tug]!.build();
    this.clearProps();
    for (const [x, y, z, r] of TUGS[tug]!.props) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 16).rotateY(Math.PI / 2), this.propMaterial);
      disc.position.set(x, y, z);
      this.props.add(disc);
    }
  }
  private clearProps() {
    for (const o of this.props.children) (o as THREE.Mesh).geometry.dispose();
    this.props.clear();
  }

  set(minutes: number, messages: PlaneMessage[]) {
    this.every = minutes * 60;
    this.messages = messages;
    if (!minutes || !messages.length) this.end();
  }
  get flying() {
    return this.now;
  }
  /** Solta já o próximo avião (conferência de tela e recado recém-criado). */
  launch() {
    this.next = this.clock;
  }

  private end() {
    this.now = null;
    this.group.visible = false;
  }

  /** `half`: meia largura da vista, em unidades do mapa. `on`: nada aberto por cima do mapa. */
  update(t: number, dt: number, camera: THREE.OrthographicCamera, target: THREE.Vector3, on: boolean) {
    this.clock += dt;
    if (!this.now) {
      if (!on || !this.every || !this.messages.length || this.clock < this.next) return;
      this.now = this.messages[this.index++ % this.messages.length]!;
      this.start = this.clock;
      this.next = this.clock + this.every;
      if (this.tug !== this.wanted) this.suit(this.wanted);
      this.dress(this.now.text);
      this.group.visible = true;
    }
    const u = (this.clock - this.start) / CROSS;
    if (u >= 1) {
      this.end();
      return;
    }
    const half = (camera.right - camera.left) / 2;
    const tall = (camera.top - camera.bottom) / 2;
    // A faixa ocupa no máximo 86% da largura da tela; em tela larga, tem altura fixa.
    const s = Math.min((half * 1.72) / this.len, tall * 0.075);
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const back = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2);
    // Devagar no meio da tela, para dar tempo de ler: rápido, lento, rápido.
    const e = u - 0.5;
    const ease = 0.35 * e + 2.6 * e * e * e;
    const span = half + this.len * s * 0.5 + 1.6 * s;
    this.group.position
      .copy(target)
      .addScaledVector(back, 60)
      .addScaledVector(up, tall * 0.56 + Math.sin(t * 0.9) * s * 0.12)
      .addScaledVector(right, (ease / 0.5) * span + this.len * s * 0.5);
    this.group.quaternion.copy(camera.quaternion);
    this.group.scale.setScalar(s);
    this.body.rotation.set(0.32 + Math.sin(t * 0.8) * 0.06, -0.12, 0);
    this.props.rotation.copy(this.body.rotation);
    for (const o of this.props.children) o.scale.setScalar(0.94 + 0.06 * Math.sin(t * 40));
    this.wave(t);
  }

  /** Se o toque (−1 a 1) caiu no avião ou na faixa, devolve o recado. */
  hit(ray: THREE.Raycaster): PlaneMessage | null {
    if (!this.now || !this.cloth) return null;
    this.group.updateMatrixWorld(true);
    return ray.intersectObjects([this.cloth, this.body], false).length ? this.now : null;
  }

  private dress(text: string) {
    this.strip();
    const px = 72;
    const cv = document.createElement('canvas');
    const g = cv.getContext('2d')!;
    const font = `800 ${px}px 'Archivo Variable', system-ui, sans-serif`;
    g.font = font;
    const lines = split(text);
    cv.width = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + px * 1.4;
    cv.height = Math.round(px * (0.7 + lines.length * 1.05));
    g.fillStyle = '#fbfaf6';
    g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#e0524a';
    g.fillRect(0, 0, cv.width, 9);
    g.fillRect(0, cv.height - 9, cv.width, 9);
    g.font = font;
    g.fillStyle = '#1b2a4a';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    lines.forEach((l, i) =>
      g.fillText(l, cv.width / 2, cv.height / 2 + 4 + (i - (lines.length - 1) / 2) * px * 1.05),
    );
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const h = 0.6 + lines.length * 0.9;
    const w = (h * cv.width) / cv.height;
    const geo = new THREE.PlaneGeometry(w, h, 36, 1);
    geo.userData.x = Float32Array.from(geo.getAttribute('position').array);
    this.cloth = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false }),
    );
    // Avião na frente (à direita), corda e faixa atrás.
    const gap = TUGS[this.tug]!.gap;
    this.cloth.position.set(-gap - w / 2, 0, 0);
    this.rope.position.set(-gap + 0.42, 0.02, 0);
    this.rope.scale.x = 0.95;
    this.len = w + gap + 1;
    this.group.add(this.cloth);
  }
  private wave(t: number) {
    if (!this.cloth) return;
    const p = this.cloth.geometry.getAttribute('position');
    const base = this.cloth.geometry.userData.x as Float32Array;
    const w = (this.cloth.geometry as THREE.PlaneGeometry).parameters.width;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3]!;
      // Presa na corda, solta na ponta.
      const loose = (w / 2 - x) / w;
      p.setY(i, base[i * 3 + 1]! + Math.sin(x * 0.9 + t * 3.4) * 0.1 * loose);
    }
    p.needsUpdate = true;
  }
  private strip() {
    if (!this.cloth) return;
    this.group.remove(this.cloth);
    this.cloth.geometry.dispose();
    const m = this.cloth.material as THREE.MeshBasicMaterial;
    m.map?.dispose();
    m.dispose();
    this.cloth = null;
  }
  dispose() {
    this.strip();
    this.clearProps();
    for (const o of [this.body, this.rope]) o.geometry.dispose();
    this.propMaterial.dispose();
    (this.rope.material as THREE.Material).dispose();
  }
}
