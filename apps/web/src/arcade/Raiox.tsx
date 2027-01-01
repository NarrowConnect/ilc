import { arcade } from '@nd/shared';
import { Bone, CheckCheck, Star } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { hit, miss } from '../sound';
import { buzz, tap } from '../spy/tap';
import { ball, box, cap, ease, flat, put, Scene3D, THREE } from './kit';
import { Chip, Clock, Gap, Hud, Pop } from './Shell';
import { PRAISE_TOP, praiseTry, usePraise } from './praise';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const { RAIOX_FINE, RAIOX_PARTS, raioxTries } = arcade;
/** O quadro de 100 por 150 das regras vira 4,7 por 7 na cena. */
const K = 0.047;
const FILM = '#0d1a2b';
const FLESH = flat('#24405f');
const BONE = flat('#d6ecf8');
const CORE = flat('#a9cbdf');
const SOFT = flat('#7fa5bf');
const CRACK = flat(FILM);
type P2 = [number, number];
const lerp2 = (a: P2, b: P2, k: number): P2 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** Risco grosso entre dois pontos do quadro, com as pontas redondas. */
function stroke(a: P2, b: P2, r: number, m: THREE.Material, z: number, g: THREE.Object3D) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const o = put(cap(r * K, len * K, m), ((a[0] + b[0]) / 2) * K, ((a[1] + b[1]) / 2) * K, z, g);
  o.rotation.z = Math.atan2(a[0] - b[0], b[1] - a[1]);
  o.scale.z = 0.05;
  o.castShadow = o.receiveShadow = false;
  return o;
}
const dot = (p: P2, r: number, m: THREE.Material, z: number, g: THREE.Object3D) => {
  const o = put(ball(r * K, m), p[0] * K, p[1] * K, z, g);
  o.scale.z = 0.05;
  o.castShadow = o.receiveShadow = false;
  return o;
};
/** Um osso: o tubo claro, o miolo mais escuro e as cabeças nas pontas dos retos. */
function drawBone(line: P2[], r: number, g: THREE.Object3D) {
  line.slice(1).forEach((b, i) => {
    stroke(line[i]!, b, r, BONE, 0, g);
    stroke(line[i]!, b, r * 0.45, CORE, 0.03, g);
  });
  if (line.length > 2) return;
  const [a, b] = [line[0]!, line[1]!];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nx, ny] = [(b[1] - a[1]) / len, (a[0] - b[0]) / len];
  for (const p of [a, b])
    for (const k of [-1, 1])
      dot([p[0] + nx * r * 0.62 * k, p[1] + ny * r * 0.62 * k], r * 0.95, BONE, 0.005, g);
}
/** Ponto no caminho do osso e a direção ali. */
function along(line: readonly P2[], k: number) {
  const parts = line.slice(1).map((b, i) => Math.hypot(b[0] - line[i]![0], b[1] - line[i]![1]));
  let left = parts.reduce((a, b) => a + b, 0) * k;
  let i = 0;
  while (i < parts.length - 1 && left > parts[i]!) left -= parts[i++]!;
  const p = lerp2(line[i]!, line[i + 1]!, left / parts[i]!);
  const [a, b] = [line[i]!, line[i + 1]!];
  return { i, p, dir: [(b[0] - a[0]) / parts[i]!, (b[1] - a[1]) / parts[i]!] as P2 };
}

/** O negatoscópio, com uma chapa por paciente. */
class Lightbox implements Stage {
  private s: Scene3D;
  private films: THREE.Group[] = [];
  private at = 0;
  private ring: THREE.Mesh;
  private t = 0;
  constructor(
    host: HTMLElement,
    private p: arcade.RaioxPublic,
  ) {
    const s = (this.s = new Scene3D(host, { sky: ['#122036', '#20344f'], amb: 2 }));
    s.light([-3, 6, 9]);
    s.onSize = () =>
      s.fit(
        [0, 0, 1],
        [
          [-2.75, -4, 0],
          [2.75, -4, 0],
          [-2.75, 4, 0],
          [2.75, 4, 0],
        ],
        72,
        132,
        26,
      );
    s.onSize();
    put(box(5.6, 8.1, 0.3, '#c9d1dc', 0.14), 0, 0, -0.5, s.scene);
    p.images.forEach((m, k) => {
      const film = new THREE.Group();
      put(box(5.2, 7.7, 0.1, flat(FILM), 0.05), 0, 0, -0.3, film);
      const g = new THREE.Group();
      this.draw(m, g);
      g.scale.x = m.flip ? -1 : 1;
      film.add(g);
      film.position.x = k ? 9 : 0;
      s.scene.add(film);
      this.films.push(film);
    });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 40), flat('#f1bf3b'));
    this.ring.position.z = 0.4;
    this.ring.visible = false;
    s.scene.add(this.ring);
    s.run((dt) => {
      this.t += dt;
      this.films.forEach((f, i) => {
        f.position.x = ease(f.position.x, i < this.at ? -9 : i > this.at ? 9 : 0, dt, 120);
        f.visible = Math.abs(f.position.x) < 8.5;
      });
      this.ring.scale.setScalar(1 + Math.sin(this.t / 160) * 0.07);
    });
  }
  private draw(m: arcade.RaioxImage, g: THREE.Group) {
    const bones = RAIOX_PARTS[m.part].bones as readonly arcade.RaioxBone[];
    // O corpo em volta, mais escuro.
    if (m.part === 'costelas') {
      const body = dot([0, 2], 44, FLESH, -0.2, g);
      body.scale.y = 1.42;
      for (let i = 0; i < 12; i++) {
        const y = 62 - i * 11.5;
        stroke([-3.4, y], [3.4, y], 3.4, SOFT, -0.05, g);
      }
      stroke([0, 46], [0, 6], 2.6, CORE, 0.05, g);
    } else {
      for (const b of bones)
        b.line
          .slice(1)
          .forEach((q, i) => stroke(b.line[i]!, q, b.r + (m.part === 'mao' ? 4 : 6.5), FLESH, -0.2, g));
      if (m.part === 'mao') {
        stroke([-9, -16], [9, -16], 16, FLESH, -0.2, g);
        for (const [x, y] of [
          [-11, -27],
          [-4, -28],
          [3, -28],
          [10, -26],
          [-7, -21],
          [1, -20],
          [8, -20],
        ] as P2[])
          dot([x, y], 3.6, SOFT, -0.02, g);
      }
      if (m.part === 'pe') {
        stroke([-6, -26], [8, -62], 14, FLESH, -0.2, g);
        dot([2, -60], 9.5, SOFT, -0.04, g);
        for (const [x, y, r] of [
          [-9, -22, 6],
          [3, -22, 5.5],
          [14, -28, 5],
          [-3, -36, 7.5],
          [9, -40, 7],
          [2, -48, 7],
        ] as const)
          dot([x, y], r, SOFT, -0.03, g);
      }
      if (m.part === 'perna') dot([1, 5], 5.4, CORE, 0.06, g);
      if (m.part === 'braco')
        for (const x of [-12, -7, -2, 3, 8]) stroke([x, -70], [x * 1.05, -74], 2.4, SOFT, -0.02, g);
    }
    bones.forEach((b, i) => {
      if (i !== m.broken) return drawBone(b.line, b.r, g);
      const { i: seg, p, dir } = along(b.line, m.at / 100);
      const n: P2 = [-dir[1], dir[0]];
      if (m.thin) {
        drawBone(b.line, b.r, g);
        // Risco torto de um lado ao outro.
        const w = b.r * 1.12;
        const pts = [-1, -0.35, 0.3, 1].map((k, j): P2 => {
          const s = [0.55, -0.45, 0.5, -0.4][j]! * Math.min(b.r, 4) * 0.8;
          return [p[0] + n[0] * w * k + dir[0] * s, p[1] + n[1] * w * k + dir[1] * s];
        });
        pts.slice(1).forEach((q, j) => stroke(pts[j]!, q, Math.max(0.42, b.r * 0.13), CRACK, 0.09, g));
        return;
      }
      // Quebra: as duas pontas saem do lugar, com um vão no meio.
      const gap = Math.max(1.3, b.r * 0.42);
      const off = b.r * 0.55;
      const end = (s: number): P2 => [
        p[0] + dir[0] * gap * s + n[0] * off * s,
        p[1] + dir[1] * gap * s + n[1] * off * s,
      ];
      const half = (line: P2[]) =>
        line.slice(1).forEach((q, j) => {
          stroke(line[j]!, q, b.r, BONE, 0, g);
          stroke(line[j]!, q, b.r * 0.45, CORE, 0.03, g);
        });
      half([...b.line.slice(0, seg + 1), end(-1)]);
      half([end(1), ...b.line.slice(seg + 1)]);
      stroke(
        [p[0] - n[0] * b.r * 1.5 - dir[0] * gap * 0.5, p[1] - n[1] * b.r * 1.5 - dir[1] * gap * 0.5],
        [p[0] + n[0] * b.r * 1.5 + dir[0] * gap * 0.5, p[1] + n[1] * b.r * 1.5 + dir[1] * gap * 0.5],
        gap * 0.4,
        flat('#24405f'),
        0.08,
        g,
      );
    });
  }
  /** Osso sob o dedo: o mais perto, com folga. */
  pick(e: { clientX: number; clientY: number }) {
    const q = this.s.touch(e, [0, 0, 1], 0);
    const m = this.p.images[this.at]!;
    if (!q) return -1;
    const [x, y] = [(q.x / K) * (m.flip ? -1 : 1), q.y / K];
    let [best, near] = [-1, 9];
    (RAIOX_PARTS[m.part].bones as readonly arcade.RaioxBone[]).forEach((b, i) =>
      b.line.slice(1).forEach((to, j) => {
        const [a, d] = [b.line[j]!, [to[0] - b.line[j]![0], to[1] - b.line[j]![1]]];
        const k = Math.max(
          0,
          Math.min(1, ((x - a[0]) * d[0]! + (y - a[1]) * d[1]!) / (d[0]! ** 2 + d[1]! ** 2)),
        );
        const far = Math.hypot(x - a[0] - d[0]! * k, y - a[1] - d[1]! * k) - b.r;
        if (far < near) [best, near] = [i, far];
      }),
    );
    return best;
  }
  mark(bone: number, ok: boolean) {
    if (bone === RAIOX_FINE) return;
    const m = this.p.images[this.at]!;
    const b = RAIOX_PARTS[m.part].bones[bone] as arcade.RaioxBone;
    const { p } = along(b.line, ok ? m.at / 100 : 0.5);
    this.ring.position.set(p[0] * K * (m.flip ? -1 : 1), p[1] * K, 0.4);
    (this.ring.material as THREE.MeshBasicMaterial).color.set(ok ? '#f1bf3b' : '#ff6a5e');
    this.ring.visible = true;
  }
  next(at: number) {
    this.at = at;
    this.ring.visible = false;
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Raiox({ board, level }: GameProps<arcade.RaioxPublic>) {
  const shell = useShell();
  const [praise, say] = usePraise();
  const [host, box3d] = useStage((el) => new Lightbox(el, board));
  const [at, setAt] = useState(0);
  const [tried, setTried] = useState<number[]>([]);
  const [hits, setHits] = useState(0);
  const [over, setOver] = useState(false);
  const moves = useRef<number[][]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const m = board.images[at]!;
  const part = RAIOX_PARTS[m.part];
  const tries = raioxTries(board);
  const fine = m.broken === RAIOX_FINE;
  const name = fine ? '' : part.bones[m.broken]!.name;
  const touch = (e: PointerEvent) => {
    const i = box3d.current?.pick(e) ?? -1;
    if (i >= 0) answer(i);
  };
  const answer = (i: number) => {
    if (!shell.live || over || tried.includes(i)) return;
    const list = [...tried, i];
    const ok = i === m.broken;
    moves.current[at] = list;
    setTried(list);
    box3d.current?.mark(i, ok);
    if (!ok) miss();
    else hit(praiseTry(list.length));
    if (ok) {
      setHits(hits + 1);
      say(praiseTry(list.length), list.length > 1 ? `Na ${list.length}ª tentativa` : 'De primeira');
    } else buzz(60);
    if (!ok && list.length < tries) return;
    if (!ok) box3d.current?.mark(m.broken, true);
    setOver(true);
    timer.current = setTimeout(
      () => {
        if (at + 1 >= board.images.length) return shell.finish(moves.current);
        setOver(false);
        setTried([]);
        setAt(at + 1);
        box3d.current?.next(at + 1);
      },
      ok ? 1200 : 2200,
    );
  };
  const left = tries - tried.length;
  return (
    <>
      <div className="ca-host" ref={host} onPointerDown={touch} />
      <Hud>
        <Clock seconds={60} always onEnd={() => shell.finish(moves.current)} />
        <Chip icon={<Bone size={20} />} note={`de ${board.images.length}`}>
          {at + 1}
        </Chip>
        <Gap />
        <Chip icon={<Star size={20} />}>{hits}</Chip>
      </Hud>
      <Pop note={praise} top={PRAISE_TOP} />
      <div className="ca-foot wide">
        <div className="ca-card rx-card" key={at}>
          <h3>
            {part.name}: {part.story.toLowerCase()}
          </h3>
          <p role="status">
            {over
              ? tried.at(-1) === m.broken
                ? fine
                  ? 'Isso mesmo: não há fratura aqui.'
                  : `Achou! A fratura está aqui: ${name}.`
                : fine
                  ? 'Aqui estava tudo inteiro.'
                  : `Era aqui, no anel dourado: ${name}.`
              : tried.length
                ? `${tried.at(-1) === RAIOX_FINE ? 'Há uma fratura, sim.' : 'Esse osso está inteiro.'} ${left === 1 ? 'Resta 1 tentativa.' : `Restam ${left} tentativas.`}`
                : m.thin
                  ? 'Procure um risco fino atravessando o osso e toque nele.'
                  : 'Toque no osso quebrado.'}
          </p>
        </div>
        {level > 3 ? (
          <button
            className="ca-btn"
            disabled={over || tried.includes(RAIOX_FINE)}
            {...tap(() => answer(RAIOX_FINE))}
          >
            <CheckCheck size={20} /> Está tudo inteiro
          </button>
        ) : null}
      </div>
    </>
  );
}
