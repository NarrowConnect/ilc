import { arcade } from '@nd/shared';
import { Check, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { hit, miss } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import {
  bake,
  box,
  C,
  ease,
  flat,
  HAIRS,
  person,
  put,
  Scene3D,
  SKINS,
  THREE,
  town,
  type Person,
} from './kit';
import { Chip, Clock, Gap, Hud, Pop } from './Shell';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const { TROCO, trocoBest, trocoDue, trocoHas, trocoSum } = arcade;
const EMPTY = TROCO.cash.map(() => 0);
const SHIRTS = [C.orange, C.purple, C.roofTeal, C.roofBlue, C.pink, C.leafDark];
const money = (c: number) => `Đ ${(c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
const short = (c: number) => (c < 100 ? (c / 100).toFixed(2).replace('.', ',') : String(c / 100));

/** O banco de trás do táxi, visto do volante: um passageiro por corrida. */
class Cab implements Stage {
  private s: Scene3D;
  private seats: Person[];
  private at = 0;
  private t = 0;
  private nod = 0;
  constructor(host: HTMLElement) {
    const s = (this.s = new Scene3D(host, { sky: ['#8fd0ee', '#dff0f2'], shadow: 5, amb: 1.8 }));
    s.light([-3, 6, 7], [0, 1, 0]);
    s.onSize = () =>
      s.fit(
        [0, 0.16, 1],
        [
          [-1.75, 0.55, 0],
          [1.75, 0.55, 0],
          [-1.75, 2.75, 0],
          [1.75, 2.75, 0],
        ],
        66,
        s.scene.userData.foot as number,
        34,
      );
    s.scene.userData.foot = Math.max(330, host.clientHeight * 0.54);
    s.onSize();
    s.scene.add(
      town(
        ['casa', 'sobrado', 'loja', 'arvore', 'casa_grande', 'casa'].map((kind, i) => ({
          kind,
          x: (i - 2.5) * 2.1,
          z: -5.4,
          y: -0.1,
          s: 1.8,
        })),
      ),
    );
    const g = new THREE.Group();
    put(box(14, 0.2, 9, C.asphalt), 0, -0.2, -3.4, g);
    // Vidro de trás aberto para a rua, colunas, teto e banco.
    put(box(9, 0.5, 0.5, '#2b3444', 0.1), 0, 3.05, -1.4, g);
    for (const x of [-2.55, 2.55]) put(box(0.55, 3.4, 0.6, '#2b3444', 0.1), x, 1.5, -1.3, g);
    put(box(5.2, 1.5, 0.55, '#8a5f3d', 0.16), 0, 0.75, -0.95, g);
    put(box(5.2, 0.6, 1.2, '#9b6d48', 0.16), 0, 0.2, -0.35, g);
    for (const x of [-1.35, 1.35]) put(box(0.75, 0.5, 0.35, '#8a5f3d', 0.14), x, 1.72, -0.98, g);
    put(box(9, 1.2, 0.4, '#1d2430', 0.1), 0, -0.45, 1.1, g);
    s.scene.add(bake(g));
    this.seats = Array.from({ length: 6 }, (_, i) => {
      const o = person({
        skin: SKINS[(i * 3 + 1) % SKINS.length]!,
        hair: HAIRS[(i * 2) % HAIRS.length]!,
        shirt: SHIRTS[i]!,
        pants: '#3b4a66',
        style: i % 4,
        glasses: i === 3,
      });
      for (const l of o.joints.legs) l.rotation.x = -1.45;
      const [a, b] = o.joints.arms;
      a.rotation.x = -0.6;
      b.rotation.x = -1.25;
      // A nota na mão, estendida.
      put(box(0.34, 0.02, 0.18, flat('#4f8a5b'), 0.005), 0, -0.5, 0.05, b).castShadow = false;
      put(o, i ? 6 : 0, 0.05, -0.35, s.scene);
      o.scale.setScalar(1.32);
      return o;
    });
    s.run((dt) => {
      this.t += dt;
      this.nod = Math.max(0, this.nod - dt / 500);
      const n = this.at % this.seats.length;
      this.seats.forEach((o, i) => {
        o.position.x = ease(o.position.x, i === n ? 0 : i === (n + 5) % 6 ? -6 : 6, dt, 120);
        o.visible = Math.abs(o.position.x) < 5;
        o.joints.body.scale.y = 1 + Math.sin(this.t / 420) * 0.012;
        o.joints.head.rotation.x = i === n ? Math.sin(this.nod * Math.PI * 2) * 0.18 : 0;
      });
      if (this.seats[(n + 1) % 6]!.position.x < -5) this.seats[(n + 1) % 6]!.position.x = 6;
    });
  }
  yes() {
    this.nod = 1;
  }
  next() {
    this.at++;
    const o = this.seats[this.at % this.seats.length]!;
    o.position.x = 6;
  }
  resize = () => {
    this.s.scene.userData.foot = Math.max(330, this.s.cam.aspect ? innerHeight * 0.54 : 0);
    this.s.resize();
  };
  dispose = () => this.s.dispose();
}

const Cash = ({ i, n }: { i: number; n?: number }) => (
  <span className={`tc-cash ${TROCO.cash[i]! < 200 ? 'coin' : ''} v${i}`}>
    {TROCO.cash[i]! < 100 ? null : <small>Đ</small>}
    {short(TROCO.cash[i]!)}
    {n && n > 1 ? <em>×{n}</em> : null}
  </span>
);

/** A conta de cabeça de quem dá troco: parte do preço e vai somando até chegar no que recebeu. */
function Sum({ q, tray }: { q: arcade.TrocoRound; tray: number }) {
  const now = q.fare + tray;
  const over = now > q.paid;
  return (
    <div className={`tc-sum ${now === q.paid ? 'ok' : over ? 'over' : ''}`} role="status">
      <span>
        <i style={{ width: `${(q.fare / q.paid) * 100}%` }} />
        <i className="add" style={{ width: `${(Math.min(tray, trocoDue(q)) / q.paid) * 100}%` }} />
      </span>
      <b>
        {money(q.fare)} + {money(tray)} = {money(now)}
      </b>
      <small>
        {now === q.paid ? 'Bateu! Pode entregar' : over ? 'Passou: tire um pouco' : `até ${money(q.paid)}`}
      </small>
    </div>
  );
}

export function Troco({ board }: GameProps<arcade.TrocoPublic>) {
  const shell = useShell();
  const [host, cab] = useStage((el) => new Cab(el));
  const [at, setAt] = useState(0);
  const [tray, setTray] = useState(EMPTY);
  const [hits, setHits] = useState(0);
  const [done, setDone] = useState<boolean | null>(null);
  const moves = useRef<number[][]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const q = board.rounds[at]!;
  const due = trocoDue(q);
  const count = tray.reduce((a, b) => a + b, 0);
  // Nível sem centavos não mostra as moedas que não servem.
  const least = Math.min(...board.rounds.map((r) => [100, 50, 25].find((u) => trocoDue(r) % u === 0)!));
  const move = (i: number, by: 1 | -1) => {
    if (!shell.live || done !== null || (by > 0 && count >= TROCO.tray)) return;
    play('tecla');
    setTray(tray.map((n, k) => (k === i ? n + by : n)));
  };
  const give = () => {
    if (!shell.live || done !== null || !count) return;
    const ok = trocoSum(tray) === due;
    moves.current.push(tray);
    setDone(ok);
    if (ok) hit();
    else miss();
    if (ok) {
      setHits(hits + 1);
      cab.current?.yes();
    } else {
      buzz(60);
      const best = trocoBest(due, board.out);
      setTray(TROCO.cash.map((_, i) => best.filter((b) => b === i).length));
    }
    timer.current = setTimeout(
      () => {
        if (at + 1 >= board.rounds.length) return shell.finish(moves.current);
        cab.current?.next();
        setTray(EMPTY);
        setDone(null);
        setAt(at + 1);
      },
      ok ? 550 : 1900,
    );
  };
  return (
    <>
      <div className="ca-host" ref={host} />
      <Hud>
        <Clock seconds={TROCO.time} always onEnd={() => shell.finish(moves.current)} />
        <Gap />
        <Chip icon={<Check size={20} />} note={`de ${board.goal}`}>
          {hits}
        </Chip>
      </Hud>
      <Pop
        top="30cqh"
        note={
          done === null
            ? null
            : { id: at, text: done ? 'Troco certo!' : `Era ${money(due)}`, tone: done ? 'ok' : 'bad' }
        }
      />
      <div className="tc-foot">
        <div className="tc-ask">
          <span>
            <small>Corrida</small>
            <b>{money(q.fare)}</b>
          </span>
          <span>
            <small>O passageiro deu</small>
            <b>{money(q.paid)}</b>
          </span>
        </div>
        <div className={`tc-tray ${done === null ? '' : done ? 'ok' : 'bad'}`}>
          <small>{done === false ? `O troco era ${money(due)}` : 'Sua bandeja'}</small>
          <div>
            {tray.map((n, i) =>
              n ? (
                <button key={i} aria-label={`Tirar ${money(TROCO.cash[i]!)}`} {...tap(() => move(i, -1))}>
                  <Cash i={i} n={n} />
                </button>
              ) : null,
            )}
            {count ? null : <span className="tc-none">Toque no dinheiro para montar o troco.</span>}
          </div>
          <b>{money(trocoSum(tray))}</b>
        </div>
        {board.guide ? <Sum q={q} tray={trocoSum(tray)} /> : null}
        <div className="tc-draw">
          {TROCO.cash.map((v, i) =>
            v < least ? null : (
              <button
                key={i}
                className={trocoHas(board, i) ? '' : 'gone'}
                disabled={!trocoHas(board, i)}
                aria-label={trocoHas(board, i) ? `Pôr ${money(v)}` : `${money(v)}, acabou`}
                {...tap(() => move(i, 1))}
              >
                <Cash i={i} />
                {trocoHas(board, i) ? null : <small>acabou</small>}
              </button>
            ),
          )}
        </div>
        <div className="tc-act">
          <button
            className="ca-btn"
            aria-label="Esvaziar a bandeja"
            disabled={!count || done !== null}
            {...tap(() => setTray(EMPTY))}
          >
            <Undo2 size={21} />
          </button>
          <button className="ca-btn main" disabled={!count || done !== null} {...tap(give)}>
            Entregar o troco
          </button>
        </div>
      </div>
    </>
  );
}
