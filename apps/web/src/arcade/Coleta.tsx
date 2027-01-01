import { arcade } from '@nd/shared';
import { Fuel, Trash2 } from 'lucide-react';
import { useState, type PointerEvent } from 'react';
import { motor, hit } from '../sound';
import { play } from '../spy/sound';
import { buzz } from '../spy/tap';
import { coletor } from '../world/service-models';
import { at, blocks, cornerAt, frameBlocks, STEP, straight } from './bairro';
import { bake, ball, C, city, cyl, flat, PARTY, put, Scene3D, Sparks, THREE } from './kit';
import { Chip, Clock, Gap, Hud, Pop, Tip } from './Shell';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';

const { coletaNext } = arcade;
/** Tempo de cada quadra, em ms. */
const PACE = 230;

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
  private sparks: Sparks;
  /** Onde o caminhão está, para onde vai e o que já foi pedido. */
  private here: number;
  private from: number;
  private engine = motor();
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
    s.onSize = () => frameBlocks(s);
    s.onSize();
    this.here = this.from = this.head = p.start;
    s.scene.add(...blocks(p));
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
    this.sparks = new Sparks(s.scene, 0.2);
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
    this.engine.set(this.shell().live && !this.end ? (this.k < 1 ? 0.5 : 0.1) : null);
    this.sparks.step(dt);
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
    hit();
    const [x, z] = at(this.here);
    this.sparks.burst([x, 0.6, z], PARTY, 20, 5);
    if (!this.bags.size) this.queue = [];
    this.tell(this.bags.size, this.p.fuel - this.moves.length);
  }
  /** Leva o caminho até a esquina sob o dedo, em linha reta a partir de onde ele parou. */
  reach(e: { clientX: number; clientY: number }) {
    const to = cornerAt(this.s, e);
    if (to < 0 || this.end || !this.bags.size) return;
    if (!this.queue.length) this.head = this.here;
    if (to === this.head) return;
    const way = straight(this.p, this.head, to);
    if (!way) return;
    const [dir, steps] = way;
    if (!steps) return void buzz(40);
    if (steps > this.fuel) return void buzz(40);
    for (let i = 0; i < steps; i++) this.queue.push(dir);
    this.head = to;
    play('tecla');
  }
  resize = () => this.s.resize();
  dispose = () => {
    this.engine.stop();
    this.s.dispose();
  };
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
  // A dica sai assim que a pessoa começa: nada fica por cima do caminhão.
  const [moved, setMoved] = useState(false);
  const go = (e: PointerEvent) => {
    if (!shell.live || !e.buttons) return;
    setMoved(true);
    stage.current?.reach(e);
  };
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
      <Pop
        top="calc(var(--t) + 92px)"
        note={
          total - bags
            ? {
                id: bags,
                text: bags ? 'Recolhido!' : 'Bairro limpo!',
                small: bags ? (bags === 1 ? 'Falta 1 saco' : `Faltam ${bags} sacos`) : undefined,
                tone: bags ? 'ok' : 'gold',
              }
            : null
        }
      />
      {moved ? null : <Tip top>Arraste o dedo pelas ruas. O caminhão vai atrás.</Tip>}
    </>
  );
}
