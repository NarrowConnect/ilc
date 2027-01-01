import { arcade } from '@nd/shared';
import { BusFront, Check, Eraser, Route } from 'lucide-react';
import { useState, type PointerEvent } from 'react';
import { motor, hit } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { onibusNovo } from '../world/service-models';
import { at, blocks, cornerAt, frameBlocks, STEP, straight } from './bairro';
import { bake, C, city, cyl, flat, HAIRS, person, put, Scene3D, SKINS, THREE } from './kit';
import { Chip, Clock, Gap, Hud } from './Shell';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';

const { coletaNext, trajetoState } = arcade;
/** Tempo do ônibus em cada quadra, na viagem de estreia. */
const PACE = 110;
const SHIRTS = [C.orange, C.purple, C.roofTeal, C.red, C.pink];

/** O mapa em que a pessoa desenha a linha. Nada anda antes de ela abrir a linha. */
class Lines implements Stage {
  private s: Scene3D;
  private bus: THREE.Mesh;
  private stops = new Map<number, { folk: THREE.Object3D; plate: THREE.Mesh }>();
  private trail: THREE.InstancedMesh;
  private joint: THREE.InstancedMesh;
  private tip: THREE.Mesh;
  private ride = -1;
  private t = 0;
  moves: number[] = [];
  constructor(
    host: HTMLElement,
    private p: arcade.TrajetoPublic,
    private shell: () => Shell,
    private tell: (moves: number[]) => void,
  ) {
    const s = (this.s = new Scene3D(host, { sky: ['#a9dcf2', '#dff2f7'], shadow: 13, amb: 1.75 }));
    s.light([-7, 16, 8]);
    s.onSize = () => frameBlocks(s, 96);
    s.onSize();
    s.scene.add(...blocks(p));
    p.stops.forEach((c, i) => {
      const [x, z] = at(c);
      put(cyl(0.8, 0.8, 0.05, C.dark, 32), x, 0.05, z, s.scene).castShadow = false;
      const plate = put(
        new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.06, 32), flat('#ffffff')),
        x,
        0.06,
        z,
        s.scene,
      );
      plate.castShadow = false;
      const g = new THREE.Group();
      for (let k = 0; k < 2; k++) {
        const o = person({
          skin: SKINS[(i + k * 2) % SKINS.length]!,
          hair: HAIRS[(i * 2 + k) % HAIRS.length]!,
          shirt: SHIRTS[(i + k * 3) % SHIRTS.length]!,
          pants: '#3b4a66',
        });
        put(o, k ? 0.26 : -0.26, 0, 0, g).scale.setScalar(0.62);
      }
      this.stops.set(c, { folk: put(bake(g), x, 0.09, z, s.scene), plate });
    });
    const [x, z] = at(p.start);
    put(cyl(0.98, 0.98, 0.08, C.gold, 36), x, 0.06, z, s.scene).castShadow = false;
    this.bus = new THREE.Mesh(onibusNovo().build(), city);
    this.bus.castShadow = true;
    this.bus.scale.setScalar(1.45);
    s.scene.add(put(this.bus, x, 0.1, z));
    const blue = flat('#2f74e0');
    this.trail = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.03, 1), blue, 80);
    this.joint = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 20), blue, 81);
    this.trail.frustumCulled = this.joint.frustumCulled = false;
    this.tip = put(
      new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 28), flat('#2f74e0')),
      x,
      0.14,
      z,
    );
    this.tip.castShadow = false;
    s.scene.add(this.trail, this.joint, this.tip);
    this.draw();
    s.run((dt) => this.frame(dt));
  }
  /** Esquinas por onde a linha passa. */
  private get path() {
    const out = [this.p.start];
    for (const d of this.moves) out.push(coletaNext(this.p, out.at(-1)!, d));
    return out;
  }
  private draw() {
    const m = new THREE.Matrix4();
    const path = this.path;
    path.forEach((c, i) => {
      const [x, z] = at(c);
      this.joint.setMatrixAt(i, m.makeTranslation(x, 0.1, z));
      if (!i) return;
      const [a, b] = at(path[i - 1]!);
      m.makeScale(x === a ? 0.38 : STEP, 1, x === a ? STEP : 0.38).setPosition((x + a) / 2, 0.1, (z + b) / 2);
      this.trail.setMatrixAt(i - 1, m);
    });
    this.joint.count = path.length;
    this.trail.count = path.length - 1;
    this.joint.instanceMatrix.needsUpdate = this.trail.instanceMatrix.needsUpdate = true;
    const [x, z] = at(path.at(-1)!);
    this.tip.position.set(x, 0.14, z);
    this.tip.visible = path.length > 1;
    const on = new Set(path);
    for (const [c, o] of this.stops)
      (o.plate.material as THREE.MeshBasicMaterial).color.set(on.has(c) ? '#8fd6a8' : '#ffffff');
  }
  private engine = motor();
  private frame(dt: number) {
    this.t += dt;
    let i = 0;
    for (const [, o] of this.stops) o.folk.scale.y = 1 + Math.sin(this.t / 300 + i++) * 0.03;
    if (this.ride < 0) return;
    const was = Math.floor(this.ride);
    this.ride += dt / PACE;
    this.engine.set(this.ride < this.path.length ? 0.45 : null);
    const path = this.path;
    const k = Math.min(path.length - 1, this.ride);
    const n = Math.min(path.length - 2, Math.floor(k));
    const [a, b] = [at(path[n]!), at(path[n + 1]!)];
    const f = k - n;
    this.bus.position.set(a[0] + (b[0] - a[0]) * f, 0.1, a[1] + (b[1] - a[1]) * f);
    this.bus.rotation.y = Math.atan2(a[1] - b[1], b[0] - a[0]);
    if (Math.floor(k) !== was) {
      const stop = this.stops.get(path[Math.floor(k)]!);
      if (stop?.folk.visible) {
        stop.folk.visible = false;
        hit();
      }
    }
    if (this.ride > path.length + 3) this.shell().finish(this.moves);
  }
  /** O dedo encostou (`down`) ou passou por uma esquina. */
  reach(e: { clientX: number; clientY: number }, down: boolean) {
    const to = cornerAt(this.s, e);
    if (to < 0 || this.ride >= 0) return;
    const path = this.path;
    const head = path.at(-1)!;
    if (to === head) return;
    // Tocar num ponto da linha, ou voltar o dedo por ela, apaga dali em diante.
    const cut =
      down && to !== this.p.start ? path.lastIndexOf(to) : path.at(-2) === to ? path.length - 2 : -1;
    if (cut >= 0) {
      this.moves = this.moves.slice(0, cut);
      play('tecla');
      return this.changed();
    }
    const way = straight(this.p, head, to);
    if (!way) return;
    const [dir, steps] = way;
    if (!steps || this.moves.length + steps > this.p.most) return void buzz(40);
    for (let i = 0; i < steps; i++) this.moves.push(dir);
    play('tecla');
    this.changed();
  }
  private changed() {
    this.draw();
    this.tell([...this.moves]);
  }
  clear() {
    if (this.ride >= 0) return;
    this.moves = [];
    this.changed();
  }
  /** Abre a linha: o ônibus faz a primeira viagem, e a partida acaba na volta. */
  open() {
    if (this.ride < 0) this.ride = 0;
    this.tip.visible = false;
  }
  resize = () => this.s.resize();
  dispose = () => {
    this.engine.stop();
    this.s.dispose();
  };
}

export function Trajeto({ board }: GameProps<arcade.TrajetoPublic>) {
  const shell = useShell();
  const [moves, setMoves] = useState<number[]>([]);
  const [open, setOpen] = useState(false);
  const [host, stage] = useStage((el, sh) => new Lines(el, board, sh, setMoves));
  const st = trajetoState(board, moves)!;
  const left = board.most - moves.length;
  const go = (down: boolean) => (e: PointerEvent) =>
    shell.live && !open && e.buttons && stage.current?.reach(e, down);
  return (
    <>
      <div className="ca-host" ref={host} onPointerDown={go(true)} onPointerMove={go(false)} />
      <Hud>
        <Clock seconds={90} always onEnd={() => shell.finish(stage.current?.moves ?? [])} />
        <Gap />
        <div className={`arc-chip ${left < 3 ? 'low' : ''}`} role="img" aria-label={`Restam ${left} quadras`}>
          <Route size={20} />
          <b>{left}</b>
        </div>
        <Chip icon={<BusFront size={20} />} note={`de ${board.stops.length}`}>
          {st.served}
        </Chip>
      </Hud>
      <div className="ca-foot wide">
        {moves.length ? (
          <div className="li-act">
            <button className="ca-btn" disabled={open} {...tap(() => stage.current?.clear())}>
              <Eraser size={19} /> Apagar
            </button>
            <button
              className="ca-btn main"
              disabled={!st.closed || open}
              {...tap(() => {
                if (!shell.live) return;
                setOpen(true);
                stage.current?.open();
              })}
            >
              {st.closed ? (
                <>
                  <Check size={20} /> Abrir a linha
                </>
              ) : (
                'Volte ao terminal'
              )}
            </button>
          </div>
        ) : (
          <div className="ca-ask">Arraste do círculo dourado, passe por todos os pontos e volte.</div>
        )}
      </div>
    </>
  );
}
