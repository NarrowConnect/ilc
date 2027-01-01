import { arcade } from '@nd/shared';
import { Check, House } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { hit } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { bake, ball, box, C, cyl, ease, flat, mesh, put, Scene3D, THREE, town } from './kit';
import { Chip, Clock, Gap, Hud, Tip } from './Shell';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const PIPE = { dry: ['#a7b1c0', '#8390a6'], wet: ['#35a8e6', '#1f7fb8'] } as const;
function pipe(mask: number, wet: boolean): THREE.BufferGeometry {
  const [c, ring] = PIPE[wet ? 'wet' : 'dry'];
  const g = new THREE.Group();
  put(ball(0.17, c), 0, 0, 0, g);
  for (const [bit, dx, dy] of arcade.REDE_SIDES) {
    if (!(mask & bit)) continue;
    const arm = (r: number, len: number, at: number, color: string) => {
      const a = put(cyl(r, r, len, color, 14), dx * at, 0, dy * at, g);
      if (dx) a.rotation.z = Math.PI / 2;
      else a.rotation.x = Math.PI / 2;
    };
    arm(0.13, 0.5, 0.25, c);
    arm(0.17, 0.12, 0.43, ring);
  }
  return bake(g).geometry;
}

class Board implements Stage {
  private s: Scene3D;
  private cells: { m: THREE.Mesh; tile: THREE.Mesh; mask: number; turns: number }[] = [];
  private drops: THREE.Group[] = [];
  private shapes = new Map<string, THREE.BufferGeometry>();
  private t = 0;
  private lit: boolean[] = [];
  constructor(
    host: HTMLElement,
    private p: arcade.RedePublic,
  ) {
    const s = (this.s = new Scene3D(host, { sky: ['#8ecdf0', '#dff0f2'], shadow: 6 }));
    s.light([-5, 12, 6], [0, 0, 0]);
    const [hw, hh] = [p.w / 2, p.h / 2];
    s.onSize = () =>
      s.fit(
        [0, 1, 0.62],
        [
          [-hw - 0.05, 0, hh],
          [hw + 0.05, 0, hh],
          [-hw, 1.9, -hh - 1.1],
          [hw, 1.9, -hh - 1.1],
          [0, 0.4, hh + 1.5],
        ],
        72,
        84,
      );
    s.onSize();
    const g = new THREE.Group();
    put(box(60, 0.2, 60, C.grass), 0, -0.2, 0, g);
    const sx = this.x(p.source);
    put(cyl(0.6, 0.6, 0.6, '#e8edf3', 28), sx, 0.3, hh + 0.85, g);
    put(cyl(0.62, 0.62, 0.12, '#35a8e6', 28), sx, 0.46, hh + 0.85, g);
    put(mesh(new THREE.ConeGeometry(0.7, 0.32, 28), C.roofBlue), sx, 0.78, hh + 0.85, g);
    put(cyl(0.13, 0.13, 0.4, '#35a8e6'), sx, 0.18, hh + 0.12, g).rotation.x = Math.PI / 2;
    for (const c of p.homes)
      put(cyl(0.13, 0.13, 0.36, '#8390a6'), this.x(c), 0.18, -hh - 0.1, g).rotation.x = Math.PI / 2;
    s.scene.add(bake(g));
    const kinds = ['sobrado', 'casa', 'loja'];
    s.scene.add(
      town([
        ...p.homes.map((c, i) => ({ kind: kinds[i]!, x: this.x(c), z: -hh - 0.85, s: 1.3 })),
        { kind: 'arvore', x: sx > 0 ? -1.6 : 1.7, z: hh + 0.9, s: 1 },
        { kind: 'arvore', x: sx > 0 ? -2.3 : 2.4, z: hh + 1.3, s: 1.15 },
        { kind: 'arvore', x: (this.x(p.homes[0]!) + this.x(p.homes[1]!)) / 2, z: -hh - 1.2, s: 0.9 },
        { kind: 'pinheiro', x: (this.x(p.homes[1]!) + this.x(p.homes[2]!)) / 2, z: -hh - 1.2, s: 0.95 },
      ]),
    );
    p.homes.forEach((c) => {
      const d = new THREE.Group();
      put(ball(0.19, '#8390a6'), 0, 0, 0, d);
      put(mesh(new THREE.ConeGeometry(0.165, 0.32, 18), '#8390a6'), 0, 0.23, 0, d);
      this.drops.push(put(d, this.x(c), 1.85, -hh - 0.75, s.scene));
    });
    p.pipes.forEach((mask, i) => {
      const [x, z] = [this.x(i % p.w), Math.floor(i / p.w) - hh + 0.5];
      const tile = put(box(0.94, 0.12, 0.94, '#d9c79a', 0.05), x, 0, z, s.scene);
      const m = put(new THREE.Mesh(this.shape(mask, false), bakedMat), x, 0.2, z, s.scene);
      this.cells.push({ m, tile, mask, turns: 0 });
    });
    s.run((dt) => {
      this.t += dt;
      for (const c of this.cells) {
        c.m.rotation.y = ease(c.m.rotation.y, (-c.turns * Math.PI) / 2, dt, 55);
        c.tile.scale.y = ease(c.tile.scale.y, 1, dt, 90);
      }
      this.drops.forEach((d, i) => {
        d.position.y = 1.85 + (this.lit[i] ? Math.sin(this.t / 260 + i) * 0.07 : 0);
        d.scale.setScalar(ease(d.scale.x, this.lit[i] ? 1.25 : 1, dt, 120));
      });
    });
  }
  private x = (c: number) => c - this.p.w / 2 + 0.5;
  private shape(mask: number, wet: boolean) {
    const k = `${mask}${wet}`;
    if (!this.shapes.has(k)) this.shapes.set(k, pipe(mask, wet));
    return this.shapes.get(k)!;
  }
  at(e: { clientX: number; clientY: number }): number {
    const q = this.s.touch(e, [0, 1, 0], 0.15);
    if (!q) return -1;
    const [x, y] = [Math.floor(q.x + this.p.w / 2), Math.floor(q.z + this.p.h / 2)];
    return x < 0 || y < 0 || x >= this.p.w || y >= this.p.h ? -1 : y * this.p.w + x;
  }
  turn(i: number) {
    this.cells[i]!.turns++;
    this.cells[i]!.tile.scale.y = 0.3;
  }
  water(f: arcade.RedeFlow) {
    this.cells.forEach((c, i) => {
      // O desenho gira junto com a peça: a forma é sempre a do começo.
      c.m.geometry = this.shape(c.mask, f.wet[i]!);
      c.tile.material = f.wet[i] ? tiles.wet : tiles.dry;
    });
    f.homes.forEach((ok, i) => {
      this.lit[i] = ok;
      this.drops[i]!.children.forEach((m) => ((m as THREE.Mesh).material = ok ? tiles.drop : tiles.off));
    });
  }
  resize = () => this.s.resize();
  dispose = () => {
    this.shapes.forEach((g) => g.dispose());
    this.s.dispose();
  };
}
const bakedMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const tiles = {
  dry: new THREE.MeshLambertMaterial({ color: '#d9c79a' }),
  wet: new THREE.MeshLambertMaterial({ color: '#f1e3bd' }),
  drop: flat('#2f9fe0'),
  off: new THREE.MeshLambertMaterial({ color: '#8390a6' }),
};

export function Rede({ board }: GameProps<arcade.RedePublic>) {
  const shell = useShell();
  const pipes = useRef([...board.pipes]);
  const moves = useRef<number[]>([]);
  const [flow, setFlow] = useState(() => arcade.redeFlow(board, board.pipes));
  const [host, scene] = useStage((el) => new Board(el, board));
  const over = useRef(false);
  useEffect(() => scene.current?.water(flow), [scene, flow]);
  const homes = flow.homes.filter(Boolean).length;

  const turn = (i: number) => {
    if (!shell.live || over.current || i < 0 || moves.current.length >= arcade.REDE_TAPS) return;
    pipes.current[i] = arcade.redeTurn(pipes.current[i]!);
    moves.current.push(i);
    scene.current?.turn(i);
    play('chave');
    buzz(8);
    const f = arcade.redeFlow(board, pipes.current);
    if (f.homes.filter(Boolean).length > homes) hit();
    setFlow(f);
    if (arcade.redeDone(f)) {
      over.current = true;
      play('venceu');
      setTimeout(() => shell.finish(moves.current), 1500);
    }
  };
  return (
    <>
      <div className="ca-host" ref={host} onPointerDown={(e) => turn(scene.current?.at(e) ?? -1)} />
      <Hud>
        <Clock
          seconds={90}
          always
          onEnd={() => {
            if (!over.current) shell.finish(moves.current);
          }}
        />
        <Gap />
        <Chip icon={<House size={20} />} note="de 3">
          {homes}
        </Chip>
      </Hud>
      {over.current ? (
        <div className="arc-shout">Rede pronta!</div>
      ) : homes === 3 ? (
        <div className="ca-foot">
          <div className="ca-ask">
            {flow.leaks === 1 ? 'Falta fechar 1 vazamento' : `Falta fechar ${flow.leaks} vazamentos`}
          </div>
          <button className="ca-btn" {...tap(() => shell.finish(moves.current))}>
            <Check size={20} /> Entregar assim
          </button>
        </div>
      ) : (
        <Tip>Toque na peça para girar</Tip>
      )}
    </>
  );
}
