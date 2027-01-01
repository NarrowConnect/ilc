import { arcade } from '@nd/shared';
import { Check, ShieldAlert, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { hit, miss } from '../sound';
import { buzz, tap } from '../spy/tap';
import { bake, ball, beam, box, C, cap, cyl, flat, mesh, put, Scene3D, sign, THREE } from './kit';
import { Chip, Clock, Gap, Hud } from './Shell';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const { VISTORIA_ITEMS, vistoriaRisks } = arcade;
type Item = arcade.VistoriaItemId;
type P3 = [number, number, number];
const DARK = '#2c3442';
const CARD = '#c99a63';

/** Lugar de cada objeto na sala. Cada um tem sempre o seu. */
const PLACE: Partial<Record<Item, P3>> = {
  lampada: [-1.65, 5.75, 0.7],
  alarme: [0.05, 5.7, 0.1],
  painel: [1.75, 5.1, 0.1],
  extintor: [-1.95, 3.7, 0.1],
  tomada: [-0.55, 3.85, 0.1],
  fio: [0.8, 3.75, 0.1],
  saida: [1.95, 1.45, 0.1],
  prateleira: [-1.75, 0, 0.7],
  aquecedor: [0.05, 0, 0.6],
  lixeira: [1.1, 0, 2.5],
  galao: [-1.6, 0, 3.1],
  tapete: [-0.1, 0, 4.4],
};
/** Os objetos são maiores que na vida real: precisam caber no dedo. */
const BIG = 1.35;
const cardboard = (g: THREE.Object3D, x: number, y: number, z: number, w = 0.55) => {
  put(box(w, w * 0.85, w, CARD), x, y + w * 0.425, z, g);
  put(box(w * 0.2, w * 0.86, w * 1.02, '#e2c08f', 0.01), x, y + w * 0.425, z, g);
};
/** Objetos da sala: `risk` mostra o problema, sem ele tudo está em ordem. */
const DRAW: Partial<Record<Item, (g: THREE.Group, risk: boolean) => void>> = {
  extintor(g, risk) {
    put(box(0.62, 1, 0.05, C.white), 0, 0, -0.02, g);
    put(cyl(0.17, 0.17, 0.58, C.red), 0, -0.1, 0.18, g);
    put(ball(0.17, C.red), 0, 0.19, 0.18, g);
    put(cyl(0.06, 0.06, 0.14, DARK), 0, 0.37, 0.18, g);
    beam([0.05, 0.42, 0.18], [0.24, 0.2, 0.2], 0.03, DARK, g);
    if (!risk) return;
    cardboard(g, -0.2, -0.75, 0.6, 0.66);
    cardboard(g, 0.28, -0.75, 0.55, 0.5);
    cardboard(g, -0.02, -0.2, 0.62, 0.58);
  },
  saida(g, risk) {
    put(box(1.06, 2.15, 0.08, C.white), 0, 0, -0.02, g);
    put(box(0.88, 2, 0.08, '#3a9c63'), 0, -0.04, 0.03, g);
    put(box(0.6, 0.09, 0.09, C.metal), 0, 0, 0.12, g);
    put(sign('SAÍDA', 0.86, 0.28, { bg: '#1f7a4a', size: 62 }), 0, 1.32, 0.06, g);
    if (!risk) return;
    cardboard(g, -0.22, -1.05, 0.55, 0.74);
    cardboard(g, 0.32, -1.05, 0.6, 0.6);
    cardboard(g, 0.05, -0.42, 0.55, 0.62);
  },
  tomada(g, risk) {
    put(box(0.5, 0.62, 0.06, C.white), 0, 0, 0, g);
    const plug = (x: number, y: number, c: string) => put(box(0.17, 0.17, 0.2, c, 0.04), x, y, 0.13, g);
    plug(0, 0.13, DARK);
    beam([0, 0.05, 0.2], [0.05, -0.75, 0.15], 0.025, DARK, g);
    if (!risk) return void put(ball(0.035, DARK), 0, -0.14, 0.03, g);
    put(box(0.72, 0.3, 0.2, '#e8e2d4', 0.05), 0, -0.14, 0.16, g);
    [C.roofBlue, C.orange, C.leafDark, C.purple].forEach((c, i) => {
      const x = -0.27 + i * 0.18;
      put(box(0.14, 0.15, 0.2, c, 0.03), x, -0.12, 0.33, g);
      beam([x, -0.18, 0.4], [x * 1.9, -0.95 + (i % 2) * 0.16, 0.3], 0.025, c, g);
    });
    put(ball(0.09, flat('#ff8a3c', 0.85)), 0.3, 0.12, 0.3, g).castShadow = false;
  },
  fio(g, risk) {
    if (!risk) {
      put(box(0.16, 1.1, 0.12, C.white), 0, 0, 0.04, g);
      put(box(0.34, 0.34, 0.14, C.white), 0, 0.5, 0.05, g);
      put(cyl(0.07, 0.07, 0.03, C.stoneDark), 0, 0.5, 0.13, g).rotation.x = Math.PI / 2;
      return;
    }
    put(box(0.34, 0.34, 0.14, C.white), 0, 0.5, 0.05, g);
    beam([0, 0.35, 0.1], [-0.12, 0.05, 0.2], 0.05, DARK, g);
    beam([0.18, -0.52, 0.1], [0.12, -0.25, 0.2], 0.05, DARK, g);
    for (const k of [-0.05, 0, 0.05]) {
      beam([-0.12 + k, 0.05, 0.2], [-0.16 + k * 3, -0.14, 0.3], 0.017, '#e88a3a', g);
      beam([0.12 + k, -0.25, 0.2], [0.1 + k * 3, -0.08, 0.3], 0.017, '#e88a3a', g);
    }
    const spark = mesh(new THREE.OctahedronGeometry(0.11), flat('#ffd94a'));
    put(spark, -0.02, -0.1, 0.34, g).scale.y = 1.7;
  },
  galao(g, risk) {
    const can = new THREE.Group();
    put(box(0.56, 0.66, 0.34, '#d9473f', 0.06), 0, 0.33, 0, can);
    put(box(0.3, 0.07, 0.1, '#a8352f'), -0.05, 0.76, 0, can);
    for (const x of [-0.17, 0.07]) put(box(0.05, 0.12, 0.08, '#a8352f', 0.01), x, 0.69, 0, can);
    put(cyl(0.07, 0.07, 0.13, risk ? DARK : C.gold), 0.2, 0.71, 0, can);
    put(box(0.3, 0.2, 0.02, C.gold), 0, 0.34, 0.175, can);
    g.add(can);
    if (!risk) return;
    can.rotation.z = -1.35;
    can.position.set(-0.3, 0.27, 0);
    const pool = put(cyl(0.62, 0.62, 0.02, '#b07ad0', 28), 0.55, 0.02, 0.12, g);
    pool.scale.z = 0.55;
    put(cyl(0.3, 0.3, 0.022, '#d2a7ea', 24), 0.48, 0.022, 0.12, g).scale.z = 0.5;
  },
  lixeira(g, risk) {
    put(cyl(0.34, 0.27, 0.72, C.roofBlue, 24), 0, 0.36, 0, g);
    if (!risk) {
      put(cyl(0.38, 0.38, 0.09, C.navy, 24), 0, 0.77, 0, g);
      put(ball(0.07, C.navy), 0, 0.85, 0, g);
      return;
    }
    const wad = (x: number, y: number, z: number, r = 0.15) =>
      put(mesh(new THREE.IcosahedronGeometry(r, 0), '#fbf8ee'), x, y, z, g);
    for (let i = 0; i < 6; i++) wad(Math.cos(i) * 0.2, 0.8, Math.sin(i) * 0.18);
    wad(0, 1, 0.02, 0.18);
    wad(0.1, 1.2, 0.05, 0.13);
    wad(-0.5, 0.12, 0.25);
    wad(0.52, 0.11, 0.2, 0.13);
    wad(0.35, 0.1, 0.5, 0.12);
  },
  prateleira(g, risk) {
    const stack = [0.78, 0.7, 0.62];
    let y = 0;
    stack.forEach((w, i) => {
      const c = new THREE.Group();
      cardboard(c, 0, 0, 0, w);
      c.position.set(risk ? [0, 0.17, 0.46][i]! : 0, y, 0);
      c.rotation.z = risk ? [0, -0.1, -0.3][i]! : 0;
      if (risk && i === 2) c.position.y += 0.06;
      g.add(c);
      y += w * 0.85;
    });
  },
  alarme(g, risk) {
    const a = new THREE.Group();
    put(cyl(0.3, 0.33, 0.14, risk ? '#8b93a1' : C.white, 28), 0, 0, 0.06, a).rotation.x = Math.PI / 2;
    put(cyl(0.18, 0.18, 0.05, risk ? '#5d6675' : C.red, 24), 0, 0, 0.15, a).rotation.x = Math.PI / 2;
    put(ball(0.055, risk ? '#3a4150' : flat('#43e07a')), 0.2, 0.13, 0.15, a);
    g.add(a);
    if (!risk) return;
    a.rotation.z = -0.5;
    a.position.set(0.05, -0.16, 0.04);
    beam([-0.12, 0.26, 0], [-0.05, 0.02, 0.06], 0.02, C.red, g);
    beam([0.05, 0.28, 0], [0.08, 0.02, 0.06], 0.02, C.roofBlue, g);
  },
  painel(g, risk) {
    put(box(0.86, 1.05, 0.1, '#7b8798'), 0, 0, 0, g);
    if (!risk) {
      put(box(0.76, 0.95, 0.08, '#aab4c2'), 0, 0, 0.07, g);
      put(sign('⚡', 0.4, 0.4, { color: '#1b2230', bg: '#f1bf3b', size: 170 }), 0, 0.1, 0.13, g);
      put(box(0.05, 0.2, 0.05, DARK), 0.3, -0.25, 0.13, g);
      return;
    }
    put(box(0.74, 0.93, 0.04, '#2c3442'), 0, 0, 0.05, g);
    for (let i = 0; i < 6; i++)
      put(
        box(0.16, 0.2, 0.08, i % 2 ? '#e8e2d4' : '#98a4b5'),
        -0.22 + (i % 3) * 0.22,
        i < 3 ? 0.24 : -0.04,
        0.1,
        g,
      );
    [C.red, C.gold, C.roofBlue].forEach((c, i) =>
      beam([-0.2 + i * 0.2, -0.15, 0.1], [-0.05 + i * 0.12, -0.72, 0.28], 0.024, c, g),
    );
    const door = put(box(0.76, 0.95, 0.05, '#aab4c2'), -0.62, 0, 0.36, g);
    door.rotation.y = 1.1;
  },
  lampada(g, risk) {
    const l = new THREE.Group();
    put(cyl(0.14, 0.44, 0.26, risk ? '#9aa5b5' : C.gold, 24), 0, 0, 0, l);
    put(ball(0.15, flat(risk ? '#d9d4c7' : '#fff3c4')), 0, -0.12, 0, l);
    g.add(l);
    if (!risk) return void put(cyl(0.05, 0.05, 0.6, DARK), 0, 0.4, 0, g);
    l.rotation.z = 0.75;
    l.position.set(0.2, -0.42, 0);
    beam([0, 0.7, 0], [-0.06, 0.2, 0], 0.02, DARK, g);
    beam([-0.06, 0.2, 0], [0.12, -0.3, 0], 0.02, C.red, g);
  },
  aquecedor(g, risk) {
    for (let i = 0; i < 6; i++) put(cap(0.075, 0.5, C.white), -0.4 + i * 0.16, 0.42, 0, g);
    put(box(1, 0.08, 0.2, C.stoneDark), 0, 0.12, 0, g);
    put(box(0.18, 0.2, 0.14, DARK), 0.52, 0.3, 0.02, g);
    put(ball(0.035, flat('#ff6a4a')), 0.52, 0.34, 0.1, g);
    if (!risk) return;
    put(box(0.74, 0.06, 0.42, C.pink, 0.03), -0.06, 0.8, 0, g);
    put(box(0.74, 0.5, 0.05, C.pink, 0.02), -0.06, 0.56, 0.2, g).rotation.x = -0.06;
    put(box(0.74, 0.07, 0.052, '#fbd3df', 0.01), -0.06, 0.42, 0.215, g);
    put(ball(0.1, flat('#ff8a3c', 0.6)), 0.24, 0.98, 0.05, g).castShadow = false;
  },
  tapete(g, risk) {
    const pool = put(cyl(0.72, 0.72, 0.02, '#8fd4ee', 30), 0, 0.02, 0, g);
    pool.scale.z = 0.5;
    put(cyl(0.34, 0.34, 0.022, '#c9ecf8', 24), 0.16, 0.022, -0.04, g).scale.z = 0.45;
    if (risk) return;
    // Com o aviso no lugar, está certo.
    for (const s of [-1, 1]) {
      const b = put(box(0.5, 0.72, 0.04, C.gold), 0, 0.36, 0.06 + s * 0.12, g);
      b.rotation.x = s * -0.32;
    }
    put(sign('!', 0.4, 0.4, { color: '#1b2230', size: 210 }), 0, 0.36, 0.22, g).rotation.x = -0.32;
  },
};

/** A empresa vistoriada ou a árvore do gato. */
class Site implements Stage {
  private s: Scene3D;
  private at: P3[] = [];
  private cat: THREE.Group | null = null;
  constructor(host: HTMLElement, p: arcade.VistoriaPublic, tell: (s: { x: number; y: number }[]) => void) {
    const tree = p.theme === 'gato';
    const s = (this.s = new Scene3D(host, {
      sky: tree ? ['#8fc3e6', '#dcedf3'] : ['#e9dcc2', '#cdbb98'],
      shadow: 8,
      amb: 1.7,
    }));
    s.light([-4, 9, 9], [0, 2, 0]);
    s.onSize = () => {
      s.fit(
        tree ? [0, 0.1, 1] : [0, 0.3, 1],
        tree
          ? [
              [-2.7, -0.3, 0],
              [2.7, -0.3, 0],
              [-2.7, 7.6, 0],
              [2.7, 7.6, 0],
            ]
          : [
              [-2.3, 0, 4.9],
              [2.3, 0, 4.9],
              [-2.6, 6.4, 0],
              [2.6, 6.4, 0],
            ],
        76,
        150,
        34,
      );
      tell(this.at.map((q) => s.spot(q)));
    };
    if (tree) this.tree(p.items);
    else this.room(p.items);
    s.onSize();
    s.run((_, now) => {
      if (!this.cat) return;
      this.cat.rotation.z = Math.sin(now / 700) * 0.04;
      this.cat.children[0]!.rotation.z = Math.sin(now / 260) * 0.35;
    });
  }
  private room(items: arcade.VistoriaItem[]) {
    const g = new THREE.Group();
    put(box(30, 0.2, 14, '#b98a62'), 0, -0.1, 5, g);
    for (let i = -7; i < 8; i++) put(box(0.03, 0.01, 14, '#a3764f', 0.002), i * 0.7, 0.005, 5, g);
    put(box(30, 16, 0.2, '#f1e4c6'), 0, 6, -0.12, g);
    put(box(30, 2.7, 0.06, '#d8c39a'), 0, 1.35, 0, g);
    put(box(30, 0.1, 0.12, '#b79c6c'), 0, 2.7, 0.02, g);
    put(box(30, 0.2, 0.1, '#b79c6c'), 0, 0.1, 0.02, g);
    this.s.scene.add(bake(g));
    for (const it of items) {
      const o = new THREE.Group();
      DRAW[it.id]!(o, it.risk);
      const q = PLACE[it.id]!;
      put(o, ...q, this.s.scene).scale.setScalar(BIG);
      this.at.push([q[0], q[1] + (q[1] ? 0 : 0.55), q[2] + 0.1]);
    }
  }
  private tree(items: arcade.VistoriaItem[]) {
    const BARK = '#8a5f3d';
    const g = new THREE.Group();
    put(box(60, 0.2, 40, C.grass), 0, -0.4, -8, g);
    put(cyl(0.3, 0.52, 7, BARK, 14), 0, 3.1, 0, g);
    for (const [x, z] of [
      [-0.5, 0.2],
      [0.5, 0.15],
      [0, 0.5],
    ])
      put(ball(0.26, BARK), x!, -0.25, z!, g).scale.y = 0.6;
    const n = items.length;
    items.forEach((it, i) => {
      const side = i % 2 ? 1 : -1;
      const y = 0.75 + (i / (n - 1)) * 5.1;
      const len = 1.95 - (i / n) * 0.35;
      const root: P3 = [side * 0.28, y, 0.1];
      const tip: P3 = [side * (0.28 + len), y + 0.5, 0.25];
      const mid: P3 = [(root[0] + tip[0]) / 2, y + 0.25, 0.18];
      const leaf = (x: number, yy: number, r: number, c = C.leaf) =>
        put(mesh(new THREE.IcosahedronGeometry(r, 1), c), x, yy, 0.2, g);
      const kind = it.risk ? it.id : '';
      if (kind === 'galho_seco') {
        const c = '#b9ad9a';
        beam(root, tip, 0.13, c, g);
        beam(mid, [mid[0] + side * 0.35, mid[1] + 0.5, 0.2], 0.06, c, g);
        beam(
          [mid[0] + side * 0.5, mid[1] + 0.13, 0.2],
          [mid[0] + side * 0.75, mid[1] - 0.22, 0.25],
          0.045,
          c,
          g,
        );
      } else if (kind === 'galho_rachado') {
        // Quebrado perto do tronco: a ponta cai um pouco e aparece a madeira clara.
        const a: P3 = [side * 0.72, y + 0.1, 0.14];
        beam(root, a, 0.15, BARK, g);
        beam([side * 0.8, y + 0.02, 0.14], [tip[0], y + 0.06, 0.25], 0.13, BARK, g);
        for (const k of [-0.09, 0, 0.09])
          beam([side * 0.62, y + 0.1 + k, 0.24], [side * 0.92, y + 0.05 - k * 1.5, 0.26], 0.05, '#f3dcae', g);
        leaf(tip[0], y + 0.14, 0.36);
      } else if (kind === 'galho_fino') {
        beam(root, tip, 0.045, BARK, g);
        leaf(tip[0], tip[1], 0.22, C.leafLight);
        leaf(mid[0], mid[1] + 0.1, 0.15);
      } else {
        beam(root, tip, 0.15, BARK, g);
        leaf(tip[0], tip[1] + 0.05, 0.44);
        leaf(tip[0] - side * 0.42, tip[1] + 0.12, 0.34, C.leafLight);
      }
      this.at.push([mid[0] + side * 0.12, mid[1], 0.3]);
    });
    for (const [x, y, r, c] of [
      [0, 7, 1.05, C.leaf],
      [-0.85, 6.6, 0.75, C.leafDark],
      [0.9, 6.65, 0.8, C.leafLight],
    ] as const)
      put(mesh(new THREE.IcosahedronGeometry(r, 1), c), x, y, -0.35, g);
    this.s.scene.add(bake(g));
    const cat = (this.cat = new THREE.Group());
    const FUR = '#f08a3c';
    const tail = new THREE.Group();
    beam([0, 0, 0], [0.42, 0.34, 0], 0.055, FUR, tail);
    put(tail, 0.22, 0.12, -0.1, cat);
    put(ball(0.27, FUR), 0, 0.18, 0, cat).scale.set(1, 0.95, 0.8);
    put(ball(0.2, FUR), -0.02, 0.52, 0.12, cat);
    for (const k of [-1, 1]) {
      put(mesh(new THREE.ConeGeometry(0.075, 0.16, 4), FUR), k * 0.12 - 0.02, 0.71, 0.1, cat);
      put(ball(0.032, DARK), k * 0.075 - 0.02, 0.55, 0.3, cat);
      put(ball(0.07, C.white), k * 0.11, 0, 0.18, cat);
    }
    put(ball(0.028, C.pink), -0.02, 0.48, 0.32, cat);
    put(cat, 0, 6.15, 0.75, this.s.scene).scale.setScalar(1.25);
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Vistoria({ board }: GameProps<arcade.VistoriaPublic>) {
  const shell = useShell();
  const [spots, setSpots] = useState<{ x: number; y: number }[]>([]);
  const [host] = useStage((el) => new Site(el, board, setSpots));
  const [marked, setMarked] = useState<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const tree = board.theme === 'gato';
  const total = vistoriaRisks(board);
  const word = ['quatro', 'cinco', 'seis'][total - 4]!;
  const hits = marked.filter((i) => board.items[i]!.risk).length;
  const over = hits >= total;
  const pick = (i: number) => {
    if (!shell.live || over || marked.includes(i)) return;
    const list = [...marked, i];
    const ok = board.items[i]!.risk;
    setMarked(list);
    if (ok) hit();
    else miss();
    if (!ok) buzz(60);
    if (ok && hits + 1 >= total) timer.current = setTimeout(() => shell.finish(list), 1900);
  };
  const last = marked[marked.length - 1];
  const it = last === undefined ? null : board.items[last]!;
  return (
    <>
      <div className="ca-host" ref={host} />
      {spots.map((s, i) => {
        const on = marked.includes(i);
        const risk = board.items[i]!.risk;
        return (
          <button
            key={i}
            className={`arc-spot ${on ? (risk ? 'ok' : 'bad') : ''}`}
            style={{ left: s.x, top: s.y }}
            aria-label={`${VISTORIA_ITEMS[board.items[i]!.id][0]} ${i + 1}`}
            disabled={on || over}
            {...tap(() => pick(i))}
          >
            {on ? risk ? <Check size={26} strokeWidth={3.4} /> : <X size={26} strokeWidth={3.4} /> : null}
          </button>
        );
      })}
      <Hud>
        <Clock seconds={60} always onEnd={() => shell.finish(marked)} />
        <Gap />
        <Chip icon={<ShieldAlert size={20} />} note={`de ${total}`}>
          {hits}
        </Chip>
      </Hud>
      <div className="ca-foot wide">
        <div className="ca-card vi-card" key={last ?? -1}>
          <h3>
            {over
              ? tree
                ? 'Agora a escada pode subir'
                : 'Vistoria feita'
              : it
                ? it.risk
                  ? 'Achou um risco'
                  : 'Este está em ordem'
                : tree
                  ? 'Que galhos não aguentam a escada?'
                  : 'O que está perigoso nesta empresa?'}
          </h3>
          <p role="status">
            {it?.risk
              ? `${VISTORIA_ITEMS[it.id][1]}.`
              : it
                ? tree
                  ? 'Galho grosso, inteiro e com folhas aguenta a escada.'
                  : 'Procure o que está quebrado, bloqueado, vazando ou solto.'
                : tree
                  ? `Marque os ${word}: seco, rachado ou fino demais.`
                  : `São ${word} riscos. Toque em cada um.`}
          </p>
        </div>
      </div>
    </>
  );
}
