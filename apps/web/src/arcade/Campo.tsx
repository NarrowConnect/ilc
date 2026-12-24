import { arcade } from '@nd/shared';
import { Flag, Heart } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';
import { play } from '../spy/sound';
import { buzz } from '../spy/tap';
import {
  bake,
  ball,
  box,
  C,
  cyl,
  ease,
  HAIRS,
  mesh,
  person,
  put,
  Scene3D,
  sign,
  SKINS,
  THREE,
  town,
  walk,
} from './kit';
import type { Person } from './kit';
import { Clock, Gap, Hud, Chip, Tip } from './Shell';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const NUMBER = ['', '#1f5fa8', '#2d7a3e', '#c0392b', '#6b3fa0', '#8a4b12', '#0f6b73', '#1b2230', '#1b2230'];
class Field implements Stage {
  private s: Scene3D;
  private tiles: { m: THREE.Mesh; flag: THREE.Group | null; down: number }[] = [];
  private folk: Person[] = [];
  private path: THREE.Vector3[] = [];
  private gone = 0;
  private t = 0;
  private no = { at: -1, t: 0 };
  constructor(
    host: HTMLElement,
    private p: arcade.CampoPublic,
    st: arcade.CampoState,
  ) {
    const s = (this.s = new Scene3D(host, { sky: ['#8ecdf0', '#e6efdc'], shadow: 7 }));
    s.light([-6, 13, 6], [0, 0, 0]);
    const [hw, hh] = [p.w / 2, p.h / 2];
    s.onSize = () =>
      s.fit(
        [0, 1, 0.55],
        [
          [-hw, 0, hh],
          [hw, 0, hh],
          [-hw, 0, -hh],
          [hw, 0.2, -hh],
          [0, 0.2, -hh - 1.4],
          [0, 0, hh + 1.1],
        ],
        72,
        70,
      );
    s.onSize();
    const g = new THREE.Group();
    put(box(60, 0.2, 60, '#c9b27c'), 0, -0.22, 0, g);
    const lona = new THREE.Shape([
      new THREE.Vector2(-1.1, 0),
      new THREE.Vector2(1.1, 0),
      new THREE.Vector2(0, 1.1),
    ]);
    put(
      mesh(new THREE.ExtrudeGeometry(lona, { depth: 1, bevelEnabled: false }), '#f3f1ea'),
      0,
      -0.1,
      -hh - 1.6,
      g,
    );
    put(box(0.5, 0.14, 0.03, C.roofTeal, 0.01), 0, 0.42, -hh - 0.58, g);
    put(box(0.14, 0.5, 0.03, C.roofTeal, 0.01), 0, 0.42, -hh - 0.58, g);
    s.scene.add(bake(g));
    s.scene.add(
      town([
        { kind: 'pinheiro', x: -2, z: -hh - 1, s: 1.1 },
        { kind: 'pinheiro', x: 2.1, z: -hh - 0.9, s: 1.2 },
        { kind: 'pinheiro', x: -1.6, z: -hh - 2.2, s: 1.2 },
        { kind: 'pinheiro', x: 1.6, z: -hh - 2.3, s: 1.3 },
      ]),
    );
    for (let c = 0; c < p.w * p.h; c++) {
      const v = this.spot(c);
      const odd = ((c % p.w) + Math.floor(c / p.w)) % 2;
      const m = put(box(0.95, 0.4, 0.95, odd ? C.grass : C.grassDark, 0.08), v.x, 0.08, v.z, s.scene);
      this.tiles.push({ m, flag: null, down: 0 });
    }
    [C.orange, C.pink, C.gold, '#5c7048'].forEach((shirt, i) => {
      const q = put(
        person({
          skin: SKINS[(i + 1) % 4]!,
          hair: HAIRS[i]!,
          style: i % 3,
          shirt,
          pants: '#3b4a66',
          hat: i === 3 ? '#48583a' : undefined,
        }),
        -1.2 + i * 0.8,
        -0.1,
        hh + 0.75,
        s.scene,
      );
      q.rotation.y = Math.PI;
      q.scale.setScalar(0.8);
      this.folk.push(q);
    });
    this.set(st);
    s.run((dt) => this.frame(dt));
  }
  private spot(c: number) {
    const { w, h } = this.p;
    return new THREE.Vector3((c % w) - w / 2 + 0.5, 0, Math.floor(c / w) - h / 2 + 0.5);
  }
  private frame(dt: number) {
    this.t += dt;
    this.no.t -= dt;
    this.tiles.forEach((t, i) => {
      if (t.down) t.m.position.y = ease(t.m.position.y, -0.19, dt, 70);
      t.m.rotation.z = i === this.no.at && this.no.t > 0 ? Math.sin(this.no.t / 18) * 0.07 : 0;
    });
    if (!this.path.length) {
      this.folk.forEach((p, i) => (p.joints.body.position.y = 0.62 + Math.sin(this.t / 380 + i) * 0.01));
      return;
    }
    this.gone += dt * 0.0045;
    this.folk.forEach((p, i) => {
      const k = Math.max(0, Math.min(this.path.length - 1.001, this.gone - i * 0.75));
      const [a, b] = [this.path[Math.floor(k)]!, this.path[Math.floor(k) + 1]!];
      if (!k) return;
      p.position.lerpVectors(a, b, k % 1).setY(0);
      p.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      walk(p, this.t / 70);
      p.visible = k < this.path.length - 1.01;
    });
  }
  /** Mostra as casas abertas: número, mina neutralizada ou chão livre. */
  set(st: arcade.CampoState) {
    st.open.forEach((o, c) => {
      const t = this.tiles[c]!;
      if (!o || t.down) return;
      t.down = 1;
      this.flag(c, false);
      const mine = this.p.mines.includes(c);
      t.m.material = new THREE.MeshLambertMaterial({ color: mine ? '#d9a79a' : '#ead9ae' });
      const v = this.spot(c);
      if (mine) {
        put(cyl(0.26, 0.3, 0.14, '#3a4354'), v.x, 0.08, v.z, this.s.scene);
        put(ball(0.09, '#58d08a'), v.x, 0.18, v.z, this.s.scene);
        return;
      }
      const n = arcade.campoCount(this.p, c);
      if (!n) return;
      const q = put(
        sign(String(n), 0.7, 0.7, { color: NUMBER[n]!, size: 210 }),
        v.x,
        0.03,
        v.z,
        this.s.scene,
      );
      q.rotation.x = -Math.PI / 2;
      q.castShadow = false;
    });
  }
  flag(c: number, on: boolean) {
    const t = this.tiles[c]!;
    if (t.flag) this.s.scene.remove(t.flag);
    t.flag = null;
    if (!on) return;
    const v = this.spot(c);
    const g = new THREE.Group();
    put(cyl(0.03, 0.03, 0.8, '#f3f1ea'), 0, 0.62, 0, g);
    put(box(0.4, 0.27, 0.05, C.red, 0.02), 0.21, 0.88, 0, g);
    t.flag = put(g, v.x, 0, v.z, this.s.scene);
  }
  deny(c: number) {
    this.no = { at: c, t: 260 };
  }
  /** Os civis atravessam pelo caminho aberto. */
  cross(st: arcade.CampoState) {
    const { w, h } = this.p;
    const from = new Map<number, number>();
    const line: number[] = [];
    for (let c = 0; c < w; c++) if (st.open[c]) line.push(c);
    line.forEach((c) => from.set(c, -1));
    let end = -1;
    while (line.length && end < 0) {
      const c = line.shift()!;
      if (c >= (h - 1) * w) end = c;
      const x = c % w;
      for (const n of [x ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w])
        if (n >= 0 && n < w * h && st.open[n] && !from.has(n)) {
          from.set(n, c);
          line.push(n);
        }
    }
    const path: THREE.Vector3[] = [new THREE.Vector3(0, 0, h / 2 + 0.75)];
    for (let c = end; c >= 0; c = from.get(c)!) path.push(this.spot(c));
    path.push(new THREE.Vector3(0, 0, -h / 2 - 0.9));
    this.path = path;
  }
  at(e: { clientX: number; clientY: number }): number {
    const q = this.s.touch(e, [0, 1, 0], 0.15);
    if (!q) return -1;
    const [x, y] = [Math.floor(q.x + this.p.w / 2), Math.floor(q.z + this.p.h / 2)];
    return x < 0 || y < 0 || x >= this.p.w || y >= this.p.h ? -1 : y * this.p.w + x;
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

/** Segurar por este tempo marca, em milissegundos. */
const HOLD = 380;

export function Campo({ board }: GameProps<arcade.CampoPublic>) {
  const shell = useShell();
  const [st, setSt] = useState(() => arcade.campoStart(board));
  const now = useRef(st);
  const [flags, setFlags] = useState<number[]>([]);
  const [say, setSay] = useState<{ n: number; text: string } | null>(null);
  const moves = useRef<number[]>([]);
  const over = useRef(false);
  const [host, field] = useStage((el) => new Field(el, board, now.current));
  const press = useRef<{ c: number; x: number; y: number; at: number; t: ReturnType<typeof setTimeout> }>(
    null,
  );

  const flag = (c: number) => {
    if (now.current.open[c]) return;
    const on = !flags.includes(c);
    setFlags(on ? [...flags, c] : flags.filter((f) => f !== c));
    field.current?.flag(c, on);
    play('tecla');
    buzz(30);
  };
  const open = (c: number) => {
    if (over.current || now.current.open[c] || flags.includes(c)) return;
    if (!arcade.campoCan(board, now.current, c)) {
      field.current?.deny(c);
      return setSay({ n: Date.now(), text: 'Avance a partir do caminho' });
    }
    const was = now.current;
    now.current = arcade.campoOpen(board, was, c);
    moves.current.push(c);
    field.current?.set(now.current);
    setSt(now.current);
    setFlags((l) => l.filter((f) => !now.current.open[f]));
    const hit = now.current.hits > was.hits;
    play(hit ? 'erro' : 'pasta');
    if (hit) {
      buzz(90);
      setSay({ n: Date.now(), text: 'Mina neutralizada' });
    }
    if (!now.current.over) return;
    over.current = true;
    if (now.current.through) {
      field.current?.cross(now.current);
      play('venceu');
      setSay({ n: Date.now(), text: 'Caminho aberto!' });
    } else setSay({ n: Date.now(), text: 'Operação suspensa' });
    setTimeout(() => shell.finish(moves.current), now.current.through ? 3200 : 1500);
  };
  const down = (e: PointerEvent) => {
    if (!shell.live || over.current) return;
    const c = field.current?.at(e) ?? -1;
    if (c < 0) return;
    // Segurar marca; soltar antes disso abre.
    const t = setTimeout(() => {
      press.current = null;
      flag(c);
    }, HOLD);
    press.current = { c, x: e.clientX, y: e.clientY, t, at: e.timeStamp };
  };
  const up = (e: PointerEvent) => {
    const q = press.current;
    if (!q) return;
    clearTimeout(q.t);
    press.current = null;
    if (e.type !== 'pointerup' || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 22) return;
    // Aparelho lento atrasa o temporizador: vale o tempo que o dedo ficou de verdade.
    if (e.timeStamp - q.at >= HOLD) flag(q.c);
    else open(q.c);
  };
  return (
    <>
      <div className="ca-host" ref={host} onPointerDown={down} onPointerUp={up} onPointerCancel={up} />
      <Hud>
        <Clock
          seconds={120}
          always
          onEnd={() => {
            if (!over.current) shell.finish(moves.current);
          }}
        />
        <Chip icon={<Flag size={19} />} note={`de ${board.mines.length}`}>
          {flags.length}
        </Chip>
        <Gap />
        <div className="arc-chip" aria-label={`${arcade.CAMPO_LIVES - st.hits} chances`}>
          {Array.from({ length: arcade.CAMPO_LIVES }, (_, i) => (
            <Heart
              key={i}
              size={19}
              fill={i < arcade.CAMPO_LIVES - st.hits ? 'var(--danger)' : 'none'}
              color={i < arcade.CAMPO_LIVES - st.hits ? 'var(--danger)' : '#66728a'}
            />
          ))}
        </div>
      </Hud>
      {say ? (
        <div className="arc-shout ca-say" key={say.n} role="status">
          {say.text}
        </div>
      ) : null}
      <Tip>Toque para abrir, segure para marcar</Tip>
    </>
  );
}
