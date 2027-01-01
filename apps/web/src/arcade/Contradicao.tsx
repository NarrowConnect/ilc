import { arcade } from '@nd/shared';
import { CheckCheck, Gavel, Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { hit, miss } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { bake, box, C, ease, HAIRS, person, put, Scene3D, SKINS, THREE } from './kit';
import type { Person } from './kit';
import { Chip, Clock, Gap, Hud } from './Shell';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const SHIRTS = [C.roofTeal, C.orange, C.purple, '#4f7fc4', C.pink];
/** Sala do tribunal: juiz ao fundo e a testemunha na frente. */
class Court implements Stage {
  private s: Scene3D;
  private folk: Person[];
  private at = 0;
  private t = 0;
  private shock = 0;
  constructor(host: HTMLElement, cases: arcade.ContradicaoCase[]) {
    const s = (this.s = new Scene3D(host, { sky: ['#7a5638', '#4d3524'], shadow: 5 }));
    s.light([-4, 8, 9], [0, 1, 0]);
    s.onSize = () =>
      s.fit(
        [0, 0.16, 1],
        [
          [-1.5, 0.55, 0],
          [1.5, 2.6, 0],
          [0, 3.55, -3.6],
        ],
        66,
        14,
      );
    s.onSize();
    const g = new THREE.Group();
    put(box(30, 16, 0.3, '#a37550'), 0, 3, -4, g);
    for (let i = -6; i < 7; i++) put(box(0.12, 16, 0.12, '#8a5f3d', 0.02), i * 1.1, 3, -3.8, g);
    put(box(30, 0.2, 14, '#7b2f38'), 0, -1.1, 0, g);
    put(box(3.6, 3, 0.9, '#6d4a31', 0.08), 0, 0.9, -3.1, g);
    put(box(3.9, 0.16, 1.1, '#8a5f3d', 0.04), 0, 2.4, -3.1, g);
    put(box(0.5, 0.12, 0.22, C.wood, 0.05), 1.1, 2.55, -2.8, g);
    put(box(2.3, 1.7, 0.2, '#8a5f3d', 0.05), 0, 0, 0.35, g);
    put(box(2.5, 0.14, 0.44, '#a8764c', 0.04), 0, 0.92, 0.35, g);
    s.scene.add(bake(g));
    put(
      person({ skin: SKINS[3]!, hair: HAIRS[4]!, style: 1, shirt: '#22262f', pants: '#22262f' }),
      0,
      1.8,
      -3.6,
      s.scene,
    );
    this.folk = cases.map((c, i) => {
      const p = put(
        person({
          skin: SKINS[c.look.skin]!,
          hair: HAIRS[c.look.hair]!,
          style: c.look.style,
          glasses: c.look.glasses,
          shirt: SHIRTS[i % SHIRTS.length]!,
          pants: '#3b4a66',
        }),
        i ? 5 : 0,
        0,
        -0.5,
        s.scene,
      );
      p.scale.setScalar(1.25);
      p.position.y = 0.05;
      return p;
    });
    s.run((dt) => {
      this.t += dt;
      this.shock -= dt;
      this.folk.forEach((p, i) => {
        p.position.x = ease(p.position.x, i < this.at ? -5 : i > this.at ? 5 : 0, dt, 170);
        p.visible = Math.abs(p.position.x) < 4.6;
        const on = this.shock > 0 && i === this.at;
        p.joints.arms[0].rotation.x = ease(p.joints.arms[0].rotation.x, on ? -2.5 : -0.4, dt, 80);
        p.joints.arms[1].rotation.x = ease(p.joints.arms[1].rotation.x, on ? -2.5 : -0.2, dt, 80);
        p.joints.head.rotation.y = Math.sin(this.t / 800) * 0.14;
        p.joints.body.position.y = 0.62 + Math.sin(this.t / 400) * 0.008 + (on ? 0.05 : 0);
      });
    });
  }
  next(i: number) {
    this.at = i;
  }
  caught() {
    this.shock = 1300;
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Contradicao({ board }: GameProps<arcade.ContradicaoPublic>) {
  const shell = useShell();
  const [host, court] = useStage((el) => new Court(el, board.cases));
  const [at, setAt] = useState(0);
  const [hits, setHits] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const moves = useRef<(number | null)[]>(board.cases.map(() => null));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const c = board.cases[at]!;
  const want = arcade.contradicaoAnswer(c);
  const answer = (i: number) => {
    if (!shell.live || picked !== null) return;
    const ok = i === want;
    moves.current[at] = i;
    setPicked(i);
    play('carimbo');
    setTimeout(() => (ok ? hit() : miss()), 140);
    if (ok) {
      setHits(hits + 1);
      if (i < c.lines.length) court.current?.caught();
    } else buzz(60);
    timer.current = setTimeout(
      () => {
        if (at + 1 >= board.cases.length) return shell.finish(moves.current);
        setPicked(null);
        setAt(at + 1);
        court.current?.next(at + 1);
      },
      ok ? 1500 : 2600,
    );
  };
  return (
    <>
      <div className="ca-half" ref={host} />
      <Hud>
        <Clock seconds={120} always onEnd={() => shell.finish(moves.current)} />
        <Chip icon={<Gavel size={20} />} note={`de ${board.cases.length}`}>
          {at + 1}
        </Chip>
        <Gap />
        <Chip icon={<Star size={20} />}>{hits}</Chip>
      </Hud>
      <div className={`ct-desk ${c.proofs.length > 3 ? 'four' : ''}`} key={at}>
        <div
          className="ct-proofs"
          style={{ gridTemplateColumns: `repeat(${c.proofs.length > 3 ? 2 : c.proofs.length}, 1fr)` }}
        >
          {c.proofs.map((p) => {
            const [title, what, value] = arcade.contradicaoProof(p);
            const key = picked !== null && c.lines[want]?.fact === p.fact;
            return (
              <section key={p.fact} className={key ? 'key' : ''}>
                <h3>{title}</h3>
                <small>{what}</small>
                <b>{value}</b>
              </section>
            );
          })}
        </div>
        <p className="ct-who">
          Que frase de <b>{c.name}</b> não bate com as provas?
        </p>
        <div className="ct-lines">
          {c.lines.map((l, i) => (
            <button
              key={i}
              disabled={picked !== null}
              className={picked === null ? '' : i === want ? 'ok' : i === picked ? 'bad' : 'dim'}
              {...tap(() => answer(i))}
            >
              “{arcade.contradicaoLine(l)}”
            </button>
          ))}
          {c.none ? (
            <button
              disabled={picked !== null}
              className={`all ${picked === null ? '' : want === c.lines.length ? 'ok' : picked === c.lines.length ? 'bad' : 'dim'}`}
              {...tap(() => answer(c.lines.length))}
            >
              <CheckCheck size={18} /> Tudo bate
            </button>
          ) : null}
        </div>
      </div>
    </>
  );
}
