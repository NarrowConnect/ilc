import { arcade } from '@nd/shared';
import { Clock3, HeartPulse } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { hit, miss } from '../sound';
import { buzz, tap } from '../spy/tap';
import {
  bake,
  ball,
  box,
  C,
  cyl,
  ease,
  HAIRS,
  person,
  put,
  Scene3D,
  sign,
  SKINS,
  THREE,
  type Person,
} from './kit';
import { Chip, Clock, Gap, Hud, Pop } from './Shell';
import { PRAISE_TOP, usePraise } from './praise';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const { PLANTAO_CASES, PLANTAO_FIRST, PLANTAO_NAMES, PLANTAO_RUSH, plantaoAnswer, plantaoRush } = arcade;
const SHIRTS = [C.orange, C.purple, C.roofTeal, C.roofBlue, C.pink, C.leafDark, C.gold];
/** Braços de cada queixa: esquerdo e direito, para a frente. */
const ARMS: Record<number, [number, number]> = {
  0: [-1.3, -1.3],
  1: [-0.5, -1.35],
  2: [-2.3, -2.3],
  3: [-1.2, -1.45],
  4: [-1.5, -0.6],
  5: [-2.35, -0.5],
  9: [-1, -1],
  10: [-0.8, -0.8],
  14: [-0.5, -1.6],
};

function patient(p: arcade.PlantaoPatient): Person {
  const o = person({
    skin: SKINS[p.look % SKINS.length]!,
    hair: p.first === 'idoso' ? '#eceae6' : HAIRS[Math.floor(p.look / 4) % HAIRS.length]!,
    shirt: SHIRTS[Math.floor(p.look / 7) % SHIRTS.length]!,
    pants: '#3b4a66',
    style: Math.floor(p.look / 9) % 4,
  });
  const { arms, legs, head, body } = o.joints;
  if (p.first === 'gestante') put(ball(0.24, SHIRTS[Math.floor(p.look / 7) % SHIRTS.length]!), 0, 1, 0.2, o);
  for (const l of legs) l.rotation.x = -1.45;
  const [a, b] = ARMS[p.case] ?? [-0.6, -0.6];
  arms[0].rotation.x = a;
  arms[1].rotation.x = b;
  const kind = PLANTAO_CASES[p.case]![0];
  if (kind === 'Febre alta') {
    put(cyl(0.025, 0.025, 0.26, C.white), 0.1, -0.1, 0.36, head).rotation.set(1.3, 0, -0.3);
    put(ball(0.04, C.red), 0.14, -0.13, 0.48, head);
  }
  if (kind === 'Desmaiou agora há pouco') {
    head.rotation.z = 0.35;
    body.rotation.z = 0.12;
  }
  if (kind === 'Joelho ralado') put(box(0.16, 0.05, 0.12, '#f7d9c0', 0.02), 0.13, 0.68, 0.32, o);
  if (kind === 'Braço inchado depois da queda')
    put(cyl(0.12, 0.12, 0.28, C.white), 0, -0.22, 0, arms[0]).rotation.x = 0;
  return o;
}

/** Sala de espera do Pronto-socorro: uma fileira de pacientes por rodada. */
class Room implements Stage {
  private s: Scene3D;
  private rows: THREE.Group[] = [];
  private folk: Person[][] = [];
  private ring: THREE.Mesh;
  private at = 0;
  private t = 0;
  private called = -1;
  constructor(host: HTMLElement, p: arcade.PlantaoPublic) {
    const s = (this.s = new Scene3D(host, { sky: ['#cfe9ea', '#eef7f4'], shadow: 7, amb: 1.8 }));
    s.light([-4, 9, 8], [0, 1, 0]);
    const n = p.rounds[0]!.length;
    const wide = Math.max(...p.rounds.map((l) => l.length)) * 0.74;
    s.onSize = () =>
      s.fit(
        [0, 0.32, 1],
        [
          [-wide, 0, 0.5],
          [wide, 0, 0.5],
          [-wide, 3.3, -1.4],
          [wide, 3.3, -1.4],
        ],
        74,
        n > 3 ? 330 : 270,
        34,
      );
    s.onSize();
    const g = new THREE.Group();
    put(box(40, 0.3, 30, '#dfe9e6'), 0, -0.15, 0, g);
    for (let i = -8; i < 9; i++) put(box(0.03, 0.01, 30, '#c7d6d1', 0.002), i * 1.2, 0.005, 0, g);
    put(box(40, 14, 0.3, '#d3ebe4'), 0, 6, -1.75, g);
    put(box(40, 0.9, 0.36, '#3aa39a'), 0, 0.45, -1.72, g);
    put(box(3.3, 0.95, 0.12, C.white), 0, 2.95, -1.55, g);
    s.scene.add(bake(g));
    const cross = '#2f9e5b';
    put(box(0.5, 0.16, 0.06, cross, 0.01), -1.25, 2.95, -1.47, s.scene);
    put(box(0.16, 0.5, 0.06, cross, 0.01), -1.25, 2.95, -1.46, s.scene);
    const name = put(
      sign('SALA DE ESPERA', 2.2, 0.42, { color: '#1f7a48', size: 27 }),
      0.35,
      2.95,
      -1.47,
      s.scene,
    );
    name.castShadow = false;
    p.rounds.forEach((l, k) => {
      const row = new THREE.Group();
      const base = new THREE.Group();
      this.folk.push(
        l.map((who, i) => {
          const x = (i - (l.length - 1) / 2) * 1.55;
          put(box(1.15, 0.14, 0.9, '#4f7fc4', 0.05), x, 0.55, -0.6, base);
          put(box(1.15, 1, 0.13, '#4f7fc4', 0.05), x, 1.1, -1.05, base);
          for (const a of [-0.45, 0.45]) put(box(0.08, 0.55, 0.7, C.metal), x + a, 0.27, -0.6, base);
          const o = put(patient(who), x, 0.02, -0.5, row);
          o.scale.setScalar(who.first === 'crianca' ? 0.86 : 1.12);
          return o;
        }),
      );
      row.add(bake(base));
      row.position.x = k ? 14 : 0;
      s.scene.add(row);
      this.rows.push(row);
    });
    this.ring = put(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.72, 0.06, 8, 36).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: C.gold }),
      ),
      0,
      0.05,
      0,
      s.scene,
    );
    this.ring.visible = this.ring.castShadow = false;
    s.run((dt) => {
      this.t += dt;
      this.rows.forEach((r, i) => {
        r.position.x = ease(r.position.x, i < this.at ? -14 : i > this.at ? 14 : 0, dt, 130);
        r.visible = Math.abs(r.position.x) < 13;
      });
      this.folk[this.at]!.forEach((o, i) => {
        // Respira; quem foi chamado levanta e vem para a frente.
        o.joints.body.scale.y = 1 + Math.sin(this.t / 420 + i * 2) * 0.012;
        const up = i === this.called;
        for (const l of o.joints.legs) l.rotation.x = ease(l.rotation.x, up ? 0 : -1.45, dt, 110);
        o.position.z = ease(o.position.z, up ? 0.35 : -0.5, dt, 140);
      });
    });
  }
  call(i: number) {
    this.called = i;
    this.ring.visible = true;
    this.ring.position.set(this.folk[this.at]![i]!.position.x, 0.05, 0.35);
  }
  next(at: number) {
    this.at = at;
    this.called = -1;
    this.ring.visible = false;
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Plantao({ board }: GameProps<arcade.PlantaoPublic>) {
  const shell = useShell();
  const [praise, say] = usePraise();
  const [host, room] = useStage((el) => new Room(el, board));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [hits, setHits] = useState(0);
  const moves = useRef<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const list = board.rounds[at]!;
  const want = plantaoAnswer(list);
  const best = list[want]!;
  const same = list.filter((p) => plantaoRush(p) === plantaoRush(best));
  const why =
    same.length < 2
      ? PLANTAO_RUSH[plantaoRush(best)].toLowerCase()
      : best.first && same.some((p) => !p.first)
        ? `mesma pressa, e ${PLANTAO_FIRST[best.first].toLowerCase()} passa na frente`
        : 'mesma pressa, mas espera há mais tempo';
  const pick = (i: number) => {
    if (!shell.live || picked !== null) return;
    const ok = i === want;
    moves.current.push(i);
    setPicked(i);
    room.current?.call(want);
    const near = !ok && plantaoRush(list[i]!) === plantaoRush(best);
    if (ok) hit();
    else miss(near);
    if (ok) setHits(hits + 1);
    else buzz(60);
    if (near) say('pouco', 'A pressa era a mesma', 'Quase!');
    timer.current = setTimeout(
      () => {
        if (at + 1 >= board.rounds.length) return shell.finish(moves.current);
        room.current?.next(at + 1);
        setPicked(null);
        setAt(at + 1);
      },
      ok ? 950 : 2600,
    );
  };
  return (
    <>
      <div className="ca-host" ref={host} />
      <Hud>
        <Clock seconds={90} always onEnd={() => shell.finish(moves.current)} />
        <Chip note={`de ${board.rounds.length}`}>{at + 1}</Chip>
        <Gap />
        <Chip icon={<HeartPulse size={20} />}>{hits}</Chip>
      </Hud>
      <Pop note={praise} top={PRAISE_TOP} />
      <div className="ca-foot wide">
        <div className="pl-ask" role="status">
          {picked === null
            ? 'Quem precisa ser atendido primeiro?'
            : picked === want
              ? `Certo. ${PLANTAO_RUSH[plantaoRush(best)]}.`
              : `${PLANTAO_NAMES[best.name]} primeiro: ${why}.`}
        </div>
        <div className={`pl-list n${list.length}`} key={at}>
          {list.map((p, i) => (
            <button
              key={i}
              className={`pl-card ${picked === null ? '' : i === want ? 'ok' : i === picked ? 'bad' : 'dim'}`}
              disabled={picked !== null}
              {...tap(() => pick(i))}
            >
              <b>
                {PLANTAO_NAMES[p.name]}
                {p.first ? <em>{PLANTAO_FIRST[p.first]}</em> : null}
              </b>
              <span>{PLANTAO_CASES[p.case]![0]}</span>
              <small>
                <Clock3 size={14} aria-label="Espera há" /> {p.wait} min
              </small>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
