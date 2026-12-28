import { arcade } from '@nd/shared';
import { Fuel, Trash2 } from 'lucide-react';
import { useState, type PointerEvent } from 'react';
import { play } from '../spy/sound';
import { buzz } from '../spy/tap';
import { coletor } from '../world/service-models';
import { bake, ball, box, C, city, cyl, flat, put, Scene3D, THREE, town, type Placed } from './kit';
import { Chip, Clock, Gap, Hud, Tip } from './Shell';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';

const { COLETA, COLETA_DIRS, coletaNext } = arcade;
const STEP = 3;
/** Tempo de cada quadra, em ms. */
const PACE = 230;
const at = (c: number): [number, number] => [
  ((c % COLETA.cols) - (COLETA.cols - 1) / 2) * STEP,
  (Math.floor(c / COLETA.cols) - (COLETA.rows - 1) / 2) * STEP,
];
const HOUSES = ['casa', 'sobrado', 'loja', 'casa', 'casa_grande', 'sobrado'];

function sack() {
  const g = new THREE.Group();
  put(ball(0.42, '#2b3242'), 0, 0.36, 0, g).scale.y = 0.9;
  put(cyl(0.07, 0.19, 0.22, '#2b3242'), 0, 0.79, 0, g);
  put(cyl(0.2, 0.2, 0.1, C.gold), 0, 0.73, 0, g);
  // Roda clara embaixo: de cima, o saco escuro não some no asfalto.
  put(cyl(0.58, 0.58, 0.03, '#fff', 32), 0, 0.02, 0, g);
  return bake(g);
}

/** O bairro visto de cima: o dedo desenha o caminho e o caminhão segue. */
class Streets implements Stage {
  private s: Scene3D;
  private truck: THREE.Mesh;
  private bags = new Map<number, THREE.Mesh>();
  private trail: THREE.InstancedMesh;
  private goal: THREE.Mesh;
  /** Onde o caminhão está, para onde vai e o que já foi pedido. */
  private here: number;
  private from: number;
  private k = 1;
  private queue: number[] = [];
  private head: number;
  private t = 0;
  private end = 0;
  readonly moves: number[] = [];
  constructor(
    host: HTMLElement,
    private p: arcade.ColetaPublic,
    private shell: () => Shell,
    private tell: (bags: number, fuel: number) => void,
  ) {
    const s = (this.s = new Scene3D(host, { sky: ['#a9dcf2', '#dff2f7'], shadow: 13, amb: 1.75 }));
    s.light([-7, 16, 8]);
    const [ex, ez] = [((COLETA.cols - 1) / 2) * STEP + 0.8, ((COLETA.rows - 1) / 2) * STEP + 0.8];
    s.onSize = () =>
      s.fit(
        [0, 1, 0.3],
        [
          [-ex, 0, -ez],
          [ex, 0, -ez],
          [-ex, 0, ez],
          [ex, 0, ez],
        ],
        72,
        22,
        32,
      );
    s.onSize();
    this.here = this.from = this.head = p.start;
    const g = new THREE.Group();
    put(box(80, 0.3, 80, C.grass), 0, -0.17, 0, g);
    for (let i = 0; i < COLETA.cols; i++) put(box(0.98, 0.05, ez * 2, C.asphalt, 0.02), at(i)[0], 0, 0, g);
    for (let i = 0; i < COLETA.rows; i++)
      put(box(ex * 2, 0.052, 0.98, C.asphalt, 0.02), 0, 0, at(i * COLETA.cols)[1], g);
    const houses: Placed[] = [];
    let n = p.start;
    for (let c = 0; c < COLETA.cols * COLETA.rows; c++) {
      const [x, z] = at(c);
      const [right, down] = [c % COLETA.cols < COLETA.cols - 1, c < COLETA.cols * (COLETA.rows - 1)];
      for (const k of [-0.5, 0, 0.5]) {
        if (right) put(box(0.34, 0.01, 0.07, C.line, 0.004), x + STEP / 2 + k, 0.034, z, g);
        if (down) put(box(0.07, 0.01, 0.34, C.line, 0.004), x, 0.034, z + STEP / 2 + k, g);
      }
      if (!right || !down) continue;
      put(box(STEP - 0.98, 0.1, STEP - 0.98, C.sidewalk, 0.03), x + STEP / 2, 0.02, z + STEP / 2, g);
      put(box(STEP - 1.2, 0.11, STEP - 1.2, C.grassDark, 0.03), x + STEP / 2, 0.02, z + STEP / 2, g);
      for (const [a, b] of [
        [-0.45, -0.45],
        [0.45, -0.45],
        [-0.45, 0.45],
        [0.45, 0.45],
      ] as const) {
        n = (n * 7 + 3) % 97;
        const kind = n % 4 ? HOUSES[n % HOUSES.length]! : 'arvore';
        houses.push({ kind, x: x + STEP / 2 + a, z: z + STEP / 2 + b, y: 0.06, s: 0.98 });
      }
    }
    for (const [c, d] of p.shut) {
      const [x, z] = at(c);
      const o = new THREE.Group();
      put(box(1.25, 0.3, 0.12, C.orange), 0, 0.5, 0, o);
      for (const k of [-0.4, 0, 0.4]) put(box(0.17, 0.31, 0.13, '#fff', 0.01), k, 0.5, 0, o);
      for (const k of [-0.45, 0.45]) put(box(0.12, 0.5, 0.3, C.dark), k, 0.25, 0, o);
      put(box(0.8, 0.02, 0.8, C.dirt), 0, 0.03, 0, o);
      o.position.set(x + (d === 1 ? STEP / 2 : 0), 0, z + (d === 2 ? STEP / 2 : 0));
      // De frente para quem olha, em qualquer rua.
      if (d === 1) o.rotation.y = Math.PI / 3;
      g.add(o);
    }
    // Mata em volta do bairro.
    for (let i = 0; i < 26; i++) {
      const [x, z] = [((i * 5.3) % 17) - 8.5, ez + 1.6 + (i % 3) * 1.3];
      houses.push({ kind: i % 3 ? 'pinheiro' : 'arvore', x, z: i % 2 ? z : -z - 0.4, s: 1.5 });
    }
    s.scene.add(bake(g), town(houses));
    const one = sack();
    one.scale.setScalar(1.25);
    for (const b of p.bags) {
      const [x, z] = at(b);
      this.bags.set(b, put(one.clone(), x, 0.03, z, s.scene));
    }
    this.truck = new THREE.Mesh(coletor().build(), city);
    this.truck.castShadow = true;
    this.truck.scale.setScalar(1.75);
    s.scene.add(this.truck);
    this.goal = put(
      new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 32).rotateX(Math.PI / 2), flat('#f1bf3b')),
      0,
      0.09,
      0,
      s.scene,
    );
    this.goal.castShadow = false;
    this.trail = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.03, 1).translate(0, 0.055, 0),
      flat('#f1bf3b'),
      60,
    );
    this.trail.frustumCulled = false;
    s.scene.add(this.trail);
    this.place();
    s.run((dt) => this.frame(dt));
  }
  /** Quadras que ainda cabem, contando o que já foi pedido. */
  private get fuel() {
    return this.p.fuel - this.moves.length - this.queue.length;
  }
  private place() {
    const [a, b] = [at(this.from), at(this.here)];
    this.truck.position.set(a[0] + (b[0] - a[0]) * this.k, 0.05, a[1] + (b[1] - a[1]) * this.k);
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    if (dx || dz) {
      const want = Math.atan2(-dz, dx);
      const turn = ((want - this.truck.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.truck.rotation.y += turn * 0.35;
    }
    const m = new THREE.Matrix4();
    let c = this.here;
    this.queue.forEach((d, i) => {
      const to = coletaNext(this.p, c, d);
      const [p, q] = [at(c), at(to)];
      m.makeScale(d % 2 ? STEP : 0.24, 1, d % 2 ? 0.24 : STEP);
      m.setPosition((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2);
      this.trail.setMatrixAt(i, m);
      c = to;
    });
    this.trail.count = this.queue.length;
    this.trail.instanceMatrix.needsUpdate = true;
    this.goal.visible = this.queue.length > 0;
    this.goal.position.set(at(c)[0], 0.09, at(c)[1]);
  }
  private frame(dt: number) {
    this.t += dt;
    for (const [c, b] of this.bags) b.scale.y = 1.25 + Math.sin(this.t / 260 + c) * 0.07;
    if (!this.shell().live) return;
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt / PACE);
      if (this.k === 1) this.arrive();
    }
    if (this.k === 1 && this.queue.length) {
      const d = this.queue.shift()!;
      this.from = this.here;
      this.here = coletaNext(this.p, this.here, d);
      this.k = 0;
      this.moves.push(d);
      this.tell(this.bags.size, this.p.fuel - this.moves.length);
    }
    this.place();
    if (this.k === 1 && !this.end && (!this.bags.size || this.moves.length >= this.p.fuel)) this.end = this.t;
    if (this.end && this.t - this.end > 800) this.shell().finish(this.moves);
  }
  private arrive() {
    const b = this.bags.get(this.here);
    if (!b) return;
    this.s.scene.remove(b);
    this.bags.delete(this.here);
    play('certo');
    if (!this.bags.size) this.queue = [];
    this.tell(this.bags.size, this.p.fuel - this.moves.length);
  }
  /** Leva o caminho até a esquina sob o dedo, em linha reta a partir de onde ele parou. */
  reach(e: { clientX: number; clientY: number }) {
    const q = this.s.touch(e, [0, 1, 0], 0);
    if (!q || this.end || !this.bags.size) return;
    const x = Math.round(q.x / STEP + (COLETA.cols - 1) / 2);
    const y = Math.round(q.z / STEP + (COLETA.rows - 1) / 2);
    if (x < 0 || y < 0 || x >= COLETA.cols || y >= COLETA.rows) return;
    const to = y * COLETA.cols + x;
    // No meio da quadra o dedo ainda não escolheu a esquina.
    if (Math.hypot(q.x - at(to)[0], q.z - at(to)[1]) > STEP * 0.42) return;
    if (!this.queue.length) this.head = this.here;
    const [hx, hy] = [this.head % COLETA.cols, Math.floor(this.head / COLETA.cols)];
    if ((hx !== x) === (hy !== y)) return;
    const dir = COLETA_DIRS.findIndex(([a, b]) => a === Math.sign(x - hx) && b === Math.sign(y - hy));
    const steps = Math.abs(x - hx) + Math.abs(y - hy);
    let c = this.head;
    for (let i = 0; i < steps; i++) {
      c = coletaNext(this.p, c, dir);
      if (c < 0) return void buzz(40);
    }
    if (steps > this.fuel) return void buzz(40);
    for (let i = 0; i < steps; i++) this.queue.push(dir);
    this.head = to;
    play('tecla');
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Coleta({ board }: GameProps<arcade.ColetaPublic>) {
  const shell = useShell();
  const total = board.bags.length;
  const [bags, setBags] = useState(total);
  const [fuel, setFuel] = useState(board.fuel);
  const [host, stage] = useStage(
    (el, sh) =>
      new Streets(el, board, sh, (b, f) => {
        setBags(b);
        setFuel(f);
      }),
  );
  const go = (e: PointerEvent) => shell.live && e.buttons && stage.current?.reach(e);
  return (
    <>
      <div className="ca-host" ref={host} onPointerDown={go} onPointerMove={go} />
      <Hud>
        <Clock seconds={90} always onEnd={() => shell.finish(stage.current?.moves ?? [])} />
        <Gap />
        <div
          className={`arc-chip ${fuel <= 4 ? 'low' : ''}`}
          role="img"
          aria-label={`Combustível para ${fuel} quadras`}
        >
          <Fuel size={20} />
          <b>{fuel}</b>
        </div>
        <Chip icon={<Trash2 size={20} />} note={`de ${total}`}>
          {total - bags}
        </Chip>
      </Hud>
      <Tip>Arraste o dedo pelas ruas para levar o caminhão até os sacos.</Tip>
    </>
  );
}
