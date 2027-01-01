import { arcade } from '@nd/shared';
import { Droplets, Flame, Waves } from 'lucide-react';
import { useState } from 'react';
import { hit } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { bake, box, C, cyl, ease, flat, mesh, put, Scene3D, sign, Sparks, THREE, town } from './kit';
import { Chip, Gap, Hud, Tip } from './Shell';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';
import { firefighter } from './team';

const { FUMACA_BLAST, fumacaBlast, fumacaReady, FUMACA, fumacaStart, fumacaTarget, fumacaTick } = arcade;
const N = FUMACA.cols * FUMACA.rows;
const DROPS = 46;
const at = (c: number): [number, number, number] => [
  ((c % FUMACA.cols) - 1) * 1.55,
  5.25 - Math.floor(c / FUMACA.cols) * 1.62,
  0.1,
];

/** Fachada da casa de treino, com nove janelas, e o bombeiro na calçada. */
class House implements Stage {
  private s: Scene3D;
  readonly state = fumacaStart();
  readonly moves: [number, number][] = [];
  private fires: { group: THREE.Group; tongues: THREE.Mesh[]; puffs: THREE.Mesh[] }[] = [];
  private hero = firefighter();
  private hose = new THREE.Vector3(0.1, 0.95, 4.2);
  private drops: THREE.InstancedMesh;
  private aim = new THREE.Vector3(0, 3, 0.1);
  private t = 0;
  private ended = false;
  private sparks: Sparks;
  /** Até quando a água sai aberta, depois do jato forte. */
  private burst = 0;
  private m4 = new THREE.Matrix4();
  constructor(
    host: HTMLElement,
    private p: arcade.FumacaPublic,
    private shell: () => Shell,
    private tell: { spots: (s: { x: number; y: number }[]) => void; tick: () => void },
  ) {
    const s = (this.s = new Scene3D(host, { sky: ['#8fc3e6', '#dcedf3'], shadow: 8, amb: 1.6 }));
    s.light([-5, 9, 10], [0, 2.5, 0]);
    s.onSize = () => {
      s.fit(
        [0, 0.2, 1],
        [
          [-2.6, 0, 0],
          [2.6, 0, 0],
          [-2.6, 7.1, 0],
          [2.6, 7.1, 0],
          [0, 0, 4.4],
        ],
        76,
        30,
        34,
      );
      this.tell.spots(Array.from({ length: N }, (_, c) => s.spot(at(c))));
    };
    const g = new THREE.Group();
    put(box(60, 0.2, 40, C.grass), 0, -0.12, -16, g);
    put(box(60, 0.2, 14, C.sidewalk), 0, -0.1, 8, g);
    put(box(5.1, 6.5, 2.4, '#e7c9a0', 0.05), 0, 3.25, -1.25, g);
    put(box(5.5, 0.24, 2.8, C.roofRed), 0, 6.6, -1.25, g);
    put(box(5.2, 0.16, 0.16, C.white), 0, 1.1, 0, g);
    put(box(5.2, 0.12, 0.1, '#d5b185'), 0, 2.75, 0, g);
    put(box(5.2, 0.12, 0.1, '#d5b185'), 0, 4.38, 0, g);
    put(box(0.9, 1, 0.1, C.door, 0.03), 0, 0.5, 0, g);
    for (const x of [-1.6, 1.6]) put(box(1.2, 0.5, 0.1, C.stoneDark, 0.03), x, 0.55, 0, g);
    for (let c = 0; c < N; c++) {
      const [x, y] = at(c);
      put(box(1.12, 1.18, 0.12, C.white, 0.04), x, y, 0, g);
      put(box(0.92, 0.98, 0.06, '#2f3a4d', 0.02), x, y, 0.06, g);
      put(box(1.24, 0.1, 0.26, C.white, 0.03), x, y - 0.62, 0.08, g);
    }
    // Hidrante e mangueira.
    put(cyl(0.14, 0.17, 0.5, C.red), -1.7, 0.25, 4, g);
    put(cyl(0.06, 0.17, 0.14, C.gold), -1.7, 0.55, 4, g);
    const curve = new THREE.CatmullRomCurve3(
      [
        [-1.6, 0.25, 4],
        [-1.1, 0.05, 4.3],
        [-0.7, 0.05, 4.7],
        [-0.3, 0.35, 4.4],
        [0.05, 0.93, 4.15],
      ].map((q) => new THREE.Vector3(...(q as [number, number, number]))),
    );
    put(mesh(new THREE.TubeGeometry(curve, 28, 0.055, 8), '#e8d9b0'), 0, 0, 0, g);
    s.scene.add(bake(g));
    s.scene.add(
      town([
        { kind: 'arvore', x: -4.2, z: -0.6, s: 2.6 },
        { kind: 'arvore', x: 4.3, z: -0.9, s: 2.9 },
        { kind: 'pinheiro', x: -5.4, z: -2.6, s: 3.4 },
        { kind: 'pinheiro', x: 5.6, z: -3, s: 3.2 },
      ]),
    );
    const plate = put(sign('CASA DE TREINO', 2.2, 0.3, { size: 24, bg: '#1f3a68' }), 0, 6.27, 0.06, s.scene);
    plate.castShadow = false;
    put(this.hero, 0.25, 0.02, 4.1, s.scene).scale.setScalar(1.05);
    this.hero.rotation.y = Math.PI;
    const tongue = new THREE.ConeGeometry(0.2, 0.72, 7).translate(0, 0.36, 0);
    const puff = new THREE.IcosahedronGeometry(0.2, 1);
    for (let c = 0; c < N; c++) {
      const group = new THREE.Group();
      const tongues = [C.red, C.orange, C.gold, C.orange, C.red].map((k, i) => {
        const m = new THREE.Mesh(tongue, flat(k));
        m.position.set((i - 2) * 0.18, -0.5, 0.12 + (i % 2) * 0.05);
        group.add(m);
        return m;
      });
      const puffs = Array.from({ length: 4 }, () => {
        const m = new THREE.Mesh(
          puff,
          new THREE.MeshLambertMaterial({ color: '#4a4f5c', transparent: true, depthWrite: false }),
        );
        group.add(m);
        return m;
      });
      group.position.set(...at(c));
      group.visible = false;
      s.scene.add(group);
      this.fires.push({ group, tongues, puffs });
    }
    this.drops = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.075, 0),
      flat('#bfe9fb', 0.92),
      DROPS,
    );
    this.drops.frustumCulled = false;
    s.scene.add(this.drops);
    this.sparks = new Sparks(s.scene, 0.17);
    s.onSize();
    s.run((dt) => this.frame(dt));
  }
  private frame(dt: number) {
    const st = this.state;
    this.t += dt;
    this.sparks.step(dt, 7);
    if (this.shell().live) {
      const want = Math.floor(this.shell().clock() / FUMACA.tick);
      let changed = false;
      while (st.tick < want && !st.done) {
        const [out, spread] = [st.out, st.spread];
        const lit = [...st.heat];
        fumacaTick(this.p, st);
        if (st.out > out) {
          hit();
          lit.forEach((h, i) => h && !st.heat[i] && this.steam(i));
        }
        if (st.spread > spread) {
          buzz(60);
          play('racha');
        }
        changed = true;
      }
      if (changed) this.tell.tick();
      if (st.done && !this.ended) {
        this.ended = true;
        this.shell().finish(this.moves);
      }
    }
    this.fires.forEach((f, c) => {
      const h = st.heat[c]! / 10_000;
      f.group.visible = h > 0;
      if (!h) return;
      f.tongues.forEach((m, i) => {
        const k =
          (0.45 + h * 1.15) * (0.8 + Math.sin(this.t / 90 + i * 1.9 + c) * 0.22) * (i === 2 ? 1.25 : 1);
        m.scale.set(0.7 + h * 0.6, k, 0.7 + h * 0.4);
      });
      f.puffs.forEach((m, i) => {
        const k = (this.t / 1500 + i / 4 + c * 0.13) % 1;
        m.position.set(Math.sin(k * 5 + i) * 0.16, 0.3 + k * (0.8 + h * 0.9), 0.3 + k * 0.25);
        m.scale.setScalar((0.5 + k * 1.4) * (0.5 + h * 0.7));
        (m.material as THREE.MeshLambertMaterial).opacity = 0.62 * (1 - k);
      });
    });
    const on = (st.aim >= 0 || this.t < this.burst) && !st.done;
    if (st.aim >= 0 && on) {
      const [x, y, z] = at(st.aim);
      this.aim.x = ease(this.aim.x, x, dt, 60);
      this.aim.y = ease(this.aim.y, y, dt, 60);
      this.aim.z = z;
    }
    this.hero.rotation.y = Math.PI - Math.atan2(this.aim.x - this.hero.position.x, 4.1) * 0.9;
    for (const a of this.hero.joints.arms) a.rotation.x = ease(a.rotation.x, on ? -1.35 : -0.5, dt, 90);
    this.drops.count = on ? DROPS : 0;
    for (let i = 0; i < this.drops.count; i++) {
      const k = (this.t / 520 + i / DROPS) % 1;
      const wide = this.t < this.burst ? 5 : 1;
      const j = Math.sin(i * 12.9) * 0.05 * (1 + k * 2.4 * wide * wide);
      const x = this.hose.x + (this.aim.x - this.hose.x) * k + j;
      const y =
        this.hose.y +
        (this.aim.y - this.hose.y) * k +
        Math.sin(k * Math.PI) * 0.7 +
        Math.cos(i * 7.7) * 0.05 * (wide > 1 ? 1 + k * 22 : 1);
      const z = this.hose.z + (this.aim.z + 0.15 - this.hose.z) * k;
      const big = (0.75 + k * 0.9) * (wide > 1 ? 1.7 : 1);
      this.drops.setMatrixAt(i, this.m4.makeScale(big, big, big).setPosition(x, y, z));
    }
    this.drops.instanceMatrix.needsUpdate = true;
  }
  /** Nuvem de vapor na janela que apagou. */
  private steam(c: number) {
    this.sparks.burst(at(c), ['#ffffff', '#d9f1fb', '#9fdcf6'], 18, 3);
  }
  point(c: number) {
    const st = this.state;
    if (st.done || st.aim === c) return;
    st.aim = c;
    this.moves.push([st.tick, c]);
    this.tell.tick();
  }
  /** Jato forte: a janela mirada e as vizinhas. */
  blast() {
    const st = this.state;
    if (st.done || !fumacaReady(st)) return;
    const out = st.out;
    const lit = [...st.heat];
    const [x, y, z] = at(fumacaTarget(st));
    this.aim.set(x, y, z);
    fumacaBlast(st);
    lit.forEach((h, i) => h && !st.heat[i] && this.steam(i));
    this.moves.push([st.tick, FUMACA_BLAST]);
    this.burst = this.t + 650;
    play('jato');
    if (st.out > out) hit();
    buzz(40);
    this.tell.tick();
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Fumaca({ board }: GameProps<arcade.FumacaPublic>) {
  const shell = useShell();
  const [spots, setSpots] = useState<{ x: number; y: number }[]>([]);
  const [, redraw] = useState(0);
  const [host, stage] = useStage(
    (el, sh) => new House(el, board, sh, { spots: setSpots, tick: () => redraw((n) => n + 1) }),
  );
  const st = stage.current?.state;
  const ready = !!st && !st.done && fumacaReady(st);
  const left = Math.ceil(((FUMACA.ticks - (st?.tick ?? 0)) * FUMACA.tick) / 1000);
  return (
    <>
      <div className="ca-host" ref={host} />
      {spots.map((s, i) => {
        const heat = Math.round((st?.heat[i] ?? 0) / 100);
        return (
          <button
            key={i}
            className={`fu-win ${st?.aim === i ? 'on' : ''} ${heat > 70 ? 'hot' : ''}`}
            style={{ left: s.x, top: s.y }}
            aria-label={`Janela ${i + 1}, ${heat ? `fogo em ${heat} por cento` : 'sem fogo'}`}
            {...tap(() => shell.live && stage.current?.point(i))}
          >
            {heat ? (
              <span>
                <i style={{ width: `${heat}%` }} />
              </span>
            ) : null}
          </button>
        );
      })}
      <Hud>
        <div className={`arc-chip ${left <= 10 ? 'low' : ''}`} role="timer">
          <b>{left}s</b>
        </div>
        <Gap />
        <Chip icon={<Flame size={20} />}>{st?.heat.filter((h) => h > 0).length ?? 0}</Chip>
        <Chip icon={<Droplets size={20} />}>{st?.out ?? 0}</Chip>
      </Hud>
      {st && !st.done && st.heat.filter((h) => h > 7000).length > 1 ? (
        <div className="fu-warn">O fogo está se espalhando!</div>
      ) : null}
      {st?.out ? (
        <div className="ca-foot">
          <button
            className={`ca-btn ${ready ? 'main' : ''}`}
            disabled={!ready}
            {...tap(() => shell.live && stage.current?.blast())}
          >
            <Waves size={20} />
            {ready ? 'Jato forte' : `Jato forte: ${st.charge} de ${FUMACA.charge}`}
          </button>
        </div>
      ) : (
        <Tip>Toque na janela com fogo. Quando ela apaga, a mangueira desliga.</Tip>
      )}
    </>
  );
}
