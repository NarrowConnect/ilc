import { arcade } from '@nd/shared';
import { Package, PackageCheck } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { bake, box, C, cyl, ease, flat, put, Scene3D, sign, THREE, town } from './kit';
import { Chip, Clock, Gap, Hud, Tip } from './Shell';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const COLORS = ['#c08850', C.roofBlue, '#e58a3c', C.purple, C.roofTeal];
const SMALL = 0.56;
/** Traseira aberta do caminhão, com as próximas três caixas na calçada. */
class Truck implements Stage {
  private s: Scene3D;
  private boxes: { g: THREE.Group; x: number; y: number; k: number; r: number; z: number; shake: number }[];
  private ghost: THREE.Mesh;
  held = -1;
  constructor(
    host: HTMLElement,
    private p: arcade.BauPublic,
  ) {
    const { w, h } = p;
    const s = (this.s = new Scene3D(host, { sky: ['#7fc3ea', '#e3f0ee'], shadow: 8 }));
    s.light([-4, 9, 12], [w / 2, 1, 0]);
    s.onSize = () =>
      s.fit(
        [0, 0.06, 1],
        [
          [-0.75, -3.7, 0.5],
          [w + 0.75, h + 0.35, 0.5],
        ],
        72,
        84,
      );
    s.onSize();
    const g = new THREE.Group();
    put(box(60, 0.2, 60, C.grass), 0, -2.2, -34, g);
    put(box(60, 0.2, 8, C.asphalt), 0, -2.15, -1, g);
    put(box(60, 14, 0.2, '#c3b28f'), 0, -9.15, 3.05, g);
    put(box(60, 0.2, 3, '#e3d6b8'), 0, -2.15, 1.6, g);
    put(box(w + 0.4, h + 0.4, 0.2, '#5a6780', 0.05), w / 2, h / 2, -0.8, g);
    for (const d of [-1, 1]) {
      const x = d < 0 ? 0 : w;
      put(box(0.2, h + 0.4, 1.4, '#dfe5ee', 0.04), x + d * 0.1, h / 2, -0.1, g);
      put(box(0.5, h + 0.4, 0.12, C.red, 0.04), x + d * 0.46, h / 2, 0.55, g).rotation.y = d * 0.5;
      for (const k of [0.5, 1.05])
        put(cyl(0.55, 0.55, 0.4, '#232935'), x - d * k, -1.35, -0.3, g).rotation.z = Math.PI / 2;
    }
    put(box(w + 0.4, 0.2, 1.4, '#dfe5ee', 0.04), w / 2, -0.1, -0.1, g);
    put(box(w + 0.4, 0.2, 1.4, '#dfe5ee', 0.04), w / 2, h + 0.2, -0.1, g);
    put(box(w + 0.2, 0.36, 1.2, '#2c3442', 0.04), w / 2, -0.4, -0.2, g);
    s.scene.add(bake(g));
    s.scene.add(
      town([
        { kind: 'fabrica', x: -2, z: -14, y: -2, s: 3.4 },
        { kind: 'arvore', x: w + 2, z: -11, y: -2, s: 2.8 },
      ]),
    );
    this.ghost = put(
      new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.7), flat('#ffffff', 0.45)),
      0,
      0,
      0,
      s.scene,
    );
    this.ghost.castShadow = false;
    this.ghost.visible = false;
    this.boxes = p.boxes.map((b) => {
      const g = new THREE.Group();
      put(box(b.w - 0.06, b.h - 0.06, 1, b.fragile ? '#8fc7e0' : COLORS[b.color]!, 0.06), 0, 0, 0, g);
      if (b.fragile) {
        const wide = b.w > 1 || b.h === 1;
        const t = put(sign('FRÁGIL', 0.92, 0.34, { color: '#b5323a', size: 62 }), 0, 0, 0.53, g);
        const back = put(box(0.94, 0.36, 0.02, '#fff', 0.01), 0, 0, 0.51, g);
        t.castShadow = back.castShadow = false;
        if (!wide) t.rotation.z = back.rotation.z = Math.PI / 2;
      } else put(box(0.16, b.h - 0.04, 1.02, '#f3e3bf', 0.02), 0, 0, 0, g);
      s.scene.add(g);
      g.position.set(w + 6, -3, 1.6);
      return { g, x: w + 6, y: -3, k: SMALL, r: 0, z: 1.6, shake: 0 };
    });
    s.run((dt, now) => {
      this.boxes.forEach((b, i) => {
        const fast = i === this.held ? 25 : 75;
        const o = b.g;
        o.position.set(
          ease(o.position.x, b.x, dt, fast) + (b.shake > 0 ? Math.sin(now / 18) * 0.03 : 0),
          ease(o.position.y, b.y, dt, fast),
          ease(o.position.z, b.z, dt, fast),
        );
        b.shake -= dt;
        o.rotation.z = ease(o.rotation.z, b.r, dt, 60);
        o.scale.setScalar(ease(o.scale.x, b.k, dt, 70));
      });
    });
  }
  private slot(i: number) {
    return { x: this.p.w / 2 + (i - 1) * 2.05, y: -2.85 };
  }
  /** Coloca tudo no lugar conforme o estado da partida. */
  set(st: arcade.BauState, turns: number[]) {
    this.boxes.forEach((b, i) => {
      const q = st.left.indexOf(i);
      if (i === this.held) return;
      if (q >= 0) {
        const at = this.slot(q);
        Object.assign(b, q < arcade.BAU_VIEW ? at : { x: this.p.w + 6 + q, y: -3 }, { k: SMALL, z: 3.5 });
        b.r = (turns[i]! * Math.PI) / 2;
        return;
      }
      const o = st.placed.find((x) => x.box === i)!;
      Object.assign(b, { x: o.x + o.w / 2, y: o.y + o.h / 2, k: 1, z: 0 });
      if (o.broken && !b.g.userData.broken) {
        b.g.userData.broken = true;
        b.shake = 400;
        (b.g.children[0] as THREE.Mesh).material = new THREE.MeshLambertMaterial({ color: '#77818f' });
      }
    });
  }
  turn(i: number, k: number) {
    this.boxes[i]!.r = (k * Math.PI) / 2;
  }
  point = (e: { clientX: number; clientY: number }) => this.s.touch(e, [0, 0, 1], 0.5);
  /** Caixa da calçada sob o dedo, com folga. */
  pick(e: { clientX: number; clientY: number }): number {
    const q = this.s.touch(e, [0, 0, 1], 3.5);
    if (!q || q.y > -1.5) return -1;
    const i = Math.round((q.x - this.p.w / 2) / 2.05) + 1;
    return i >= 0 && i < arcade.BAU_VIEW ? i : -1;
  }
  hold(i: number, x: number, y: number) {
    this.held = i;
    Object.assign(this.boxes[i]!, { x, y, k: 1, z: 1.1 });
  }
  shade(at: arcade.BauPlaced | null) {
    this.ghost.visible = !!at;
    if (!at) return;
    this.ghost.position.set(at.x + at.w / 2, at.y + at.h / 2, 0);
    this.ghost.scale.set(at.w - 0.06, at.h - 0.06, 1);
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Bau({ board }: GameProps<arcade.BauPublic>) {
  const shell = useShell();
  const [st, setSt] = useState(() => arcade.bauStart(board));
  const now = useRef(st);
  const turns = useRef(board.boxes.map(() => 0));
  const moves = useRef<number[][]>([]);
  const over = useRef(false);
  const [host, truck] = useStage((el) => {
    const t = new Truck(el, board);
    t.set(now.current, turns.current);
    return t;
  });
  const drag = useRef<{
    slot: number;
    box: number;
    x: number;
    y: number;
    moved: boolean;
    to: arcade.BauPlaced | null;
  }>(null);
  const end = (wait = 0) => {
    if (over.current) return;
    over.current = true;
    setTimeout(() => shell.finish(moves.current), wait);
  };
  const down = (e: PointerEvent) => {
    if (!shell.live || over.current || drag.current) return;
    const slot = truck.current?.pick(e) ?? -1;
    const id = now.current.left[slot];
    if (id === undefined) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { slot, box: id, x: e.clientX, y: e.clientY, moved: false, to: null };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12) return;
    d.moved = true;
    const q = truck.current?.point(e);
    if (!q) return;
    const b = board.boxes[d.box]!;
    const turn = turns.current[d.box]! % 2;
    const [w, h] = turn ? [b.h, b.w] : [b.w, b.h];
    // A caixa fica acima do dedo, para dar para ver onde ela vai.
    truck.current!.hold(d.box, q.x, q.y + h / 2 + 0.5);
    const x = Math.max(0, Math.min(board.w - w, Math.round(q.x - w / 2)));
    const near = q.y > -1.6 && q.x > -1 && q.x < board.w + 1;
    d.to = near ? arcade.bauLand(board, now.current, d.slot, turn, x) : null;
    truck.current!.shade(d.to);
  };
  const up = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const t = truck.current!;
    t.held = -1;
    t.shade(null);
    if (!d.moved) {
      turns.current[d.box]!++;
      t.turn(d.box, turns.current[d.box]!);
      play('chave');
    } else if (d.to && shell.live) {
      const turn = turns.current[d.box]! % 2;
      const was = now.current.placed.filter((o) => o.broken).length;
      now.current = arcade.bauDrop(board, now.current, d.slot, turn, d.to.x)!;
      moves.current.push([d.slot, turn, d.to.x]);
      const bad = now.current.placed.filter((o) => o.broken).length > was;
      play(bad ? 'erro' : 'carimbo');
      buzz(bad ? 80 : 15);
      setSt(now.current);
      if (!now.current.left.length || arcade.bauStuck(board, now.current)) {
        if (arcade.bauFill(board, now.current) > 0.8) play('venceu');
        end(1300);
      }
    } else if (d.moved) play('erro');
    t.set(now.current, turns.current);
  };
  const fill = Math.round(arcade.bauFill(board, st) * 100);
  const broken = st.placed.some((o) => o.broken);
  return (
    <>
      <div
        className="ca-host"
        ref={host}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <Hud>
        <Clock seconds={90} always onEnd={() => end()} />
        <Gap />
        <Chip icon={<Package size={20} />} note="cheio">
          {fill}%
        </Chip>
      </Hud>
      {over.current ? (
        <div className="arc-shout">
          {fill === 100 ? 'Baú cheio!' : 'Baú fechado'}
          <small>{broken ? 'Uma caixa frágil amassou' : `${fill}% ocupado`}</small>
        </div>
      ) : fill >= 80 ? (
        <button className="arc-end" {...tap(() => end())}>
          <PackageCheck size={20} /> Fechar o baú
        </button>
      ) : (
        <Tip>Toque para girar, arraste para encaixar</Tip>
      )}
    </>
  );
}
