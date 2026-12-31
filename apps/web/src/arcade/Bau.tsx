import { arcade } from '@nd/shared';
import { Package, PackageCheck, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { bake, box, C, cyl, ease, flat, put, Scene3D, sign, THREE, town } from './kit';
import { Chip, Clock, Gap, Hud, Tip } from './Shell';
import { PRAISE, praiseOf } from './praise';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const COLORS = ['#c08850', C.roofBlue, '#e58a3c', C.purple, C.roofTeal];
const SMALL = 0.56;
/** Traseira aberta do caminhão, com as próximas três caixas na calçada. */
class Truck implements Stage {
  private s: Scene3D;
  private boxes: { g: THREE.Group; x: number; y: number; k: number; r: number; z: number; shake: number }[];
  private ghost: THREE.Mesh;
  /** Faixa do alto do baú até o lugar da caixa. */
  private drop: THREE.Mesh;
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
      new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.7), flat('#6bea9c', 0.6)),
      0,
      0,
      0,
      s.scene,
    );
    this.ghost.castShadow = false;
    this.drop = put(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flat('#6bea9c', 0.2)), 0, 0, 0, s.scene);
    this.drop.castShadow = this.drop.receiveShadow = false;
    this.ghost.visible = this.drop.visible = false;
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
      if (o.broken === !!b.g.userData.broken) return;
      b.g.userData.broken = o.broken;
      if (o.broken) b.shake = 400;
      (b.g.children[0] as THREE.Mesh).material = new THREE.MeshLambertMaterial({
        color: o.broken ? '#77818f' : '#8fc7e0',
      });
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
  /** Mostra onde a caixa vai parar: verde quando está bom, vermelho quando amassa uma frágil. */
  shade(at: arcade.BauPlaced | null, crush = false) {
    this.ghost.visible = this.drop.visible = !!at;
    if (!at) return;
    for (const m of [this.ghost, this.drop])
      (m.material as THREE.MeshBasicMaterial).color.set(crush ? '#ff5a4f' : '#6bea9c');
    const y = at.y + at.h;
    this.drop.position.set(at.x + at.w / 2, (y + this.p.h) / 2, -0.35);
    this.drop.scale.set(at.w - 0.06, Math.max(0.01, this.p.h - y), 1);
    this.ghost.position.set(at.x + at.w / 2, at.y + at.h / 2, 0);
    this.ghost.scale.set(at.w - 0.06, at.h - 0.06, 1);
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

const SEEN = 'nd.bau.fragil';
const seen = () => {
  try {
    return !!localStorage.getItem(SEEN);
  } catch {
    return false;
  }
};
const learned = () => {
  try {
    localStorage.setItem(SEEN, '1');
  } catch {
    // Sem memória no aparelho, a explicação volta na próxima vez.
  }
};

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
    /** Coluna atual, que só troca quando o dedo passa bem da divisa. */
    col: number;
  }>(null);
  const [warn, setWarn] = useState(false);
  const past = useRef<arcade.BauState[]>([]);
  // Na primeira caixa frágil da vida, uma explicação curta com o relógio parado.
  const [teach, setTeach] = useState(false);
  const softNow = st.left.slice(0, arcade.BAU_VIEW).some((i) => board.boxes[i]!.fragile);
  useEffect(() => {
    if (!shell.live || !softNow || seen()) return;
    learned();
    shell.hold(true);
    setTeach(true);
  }, [shell, softNow]);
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
    drag.current = { slot, box: id, x: e.clientX, y: e.clientY, moved: false, to: null, col: -9 };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 9) return;
    d.moved = true;
    const q = truck.current?.point(e);
    if (!q) return;
    const b = board.boxes[d.box]!;
    const turn = turns.current[d.box]! % 2;
    const [w, h] = turn ? [b.h, b.w] : [b.w, b.h];
    // A caixa fica acima do dedo, para dar para ver onde ela vai.
    truck.current!.hold(d.box, q.x, q.y + h / 2 + 0.5);
    const raw = q.x - w / 2;
    if (Math.abs(raw - d.col) > 0.68) d.col = Math.round(raw);
    d.col = Math.max(0, Math.min(board.w - w, d.col));
    const near = q.y > -1.9 && q.x > -1.6 && q.x < board.w + 1.6;
    d.to = near ? arcade.bauLand(board, now.current, d.slot, turn, d.col) : null;
    const crush = !!d.to && arcade.bauCrush(board, now.current, d.to).length > 0;
    truck.current!.shade(d.to, crush);
    setWarn(crush);
  };
  const up = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const t = truck.current!;
    t.held = -1;
    setWarn(false);
    t.shade(null);
    if (!d.moved) {
      turns.current[d.box]!++;
      t.turn(d.box, turns.current[d.box]!);
      play('chave');
    } else if (d.to && shell.live) {
      const turn = turns.current[d.box]! % 2;
      const was = now.current.placed.filter((o) => o.broken).length;
      past.current.push(now.current);
      now.current = arcade.bauDrop(board, now.current, d.slot, turn, d.to.x)!;
      moves.current.push([d.slot, turn, d.to.x]);
      const bad = now.current.placed.filter((o) => o.broken).length > was;
      play(bad ? 'erro' : 'carimbo');
      buzz(bad ? 80 : 15);
      setSt(now.current);
      if (!now.current.left.length) {
        if (arcade.bauFill(board, now.current) > 0.8) play('venceu');
        end(1300);
      }
    } else if (d.moved) play('erro');
    t.set(now.current, turns.current);
  };
  /** Tira a última caixa: errar o encaixe não estraga a partida. */
  const undo = () => {
    const last = past.current.pop();
    if (!last || !shell.live || over.current) return;
    moves.current.pop();
    now.current = last;
    play('chave');
    setSt(last);
    truck.current!.set(last, turns.current);
  };
  const stuck = !over.current && arcade.bauStuck(board, st);
  const how = praiseOf(arcade.bauScore(arcade.bauFill(board, st)));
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
          {how ? PRAISE[how].text : 'Baú fechado'}
          <small>{broken ? 'Uma caixa frágil amassou' : `${fill}% ocupado`}</small>
        </div>
      ) : (
        <>
          {warn ? (
            <div className="bau-warn">Aí a caixa frágil amassa</div>
          ) : stuck ? (
            <div className="bau-warn calm">Não cabe mais nada. Desfaça ou feche o baú</div>
          ) : null}
          {st.placed.length ? (
            <div className="bau-act">
              <button className="ca-btn" {...tap(undo)}>
                <Undo2 size={20} /> Desfazer
              </button>
              {fill >= 60 || stuck ? (
                <button className="ca-btn main" {...tap(() => end())}>
                  <PackageCheck size={20} /> Fechar o baú
                </button>
              ) : null}
            </div>
          ) : (
            <Tip top>Toque na caixa para girar. Arraste para o baú</Tip>
          )}
        </>
      )}
      {teach ? (
        <div className="bau-teach" role="dialog" aria-label="Caixa frágil">
          <div>
            <h3>Chegou uma caixa frágil</h3>
            <div className="pair">
              <figure className="yes">
                <i className="soft">FRÁGIL</i>
                <i className="hard" />
                <figcaption>Certo: a frágil por cima</figcaption>
              </figure>
              <figure className="no">
                <i className="hard" />
                <i className="soft">FRÁGIL</i>
                <figcaption>Errado: peso em cima amassa</figcaption>
              </figure>
            </div>
            <p>
              Deixe a frágil para o fim ou perto do teto. Se a sombra ficar vermelha, escolha outro lugar.
            </p>
            <button
              className="ca-btn main"
              {...tap(() => {
                setTeach(false);
                shell.hold(false);
              })}
            >
              Entendi
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
