import { arcade } from '@nd/shared';
import { Check, CheckCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { bake, box, C, cyl, ease, put, Scene3D, sign, THREE, town } from './kit';
import { Chip, Clock, Gap, Hud } from './Shell';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const H = 3.4;
const W = 4;
/** Gráfico em 3D numa bancada de laboratório. */
class Chart implements Stage {
  private s: Scene3D;
  private g = new THREE.Group();
  private bars: { m: THREE.Mesh; day: THREE.Mesh; tag: THREE.Mesh; h: number; at: number }[] = [];
  private t = 0;
  constructor(host: HTMLElement) {
    const s = (this.s = new Scene3D(host, { sky: ['#7fc3ea', '#e9f4ee'], shadow: 5 }));
    s.light([-4, 7, 9], [0, 1, 0]);
    s.onSize = () =>
      s.fit(
        [0, 0.34, 1],
        [
          [-W / 2 - 0.15, -0.7, 0.3],
          [W / 2 + 0.15, H + 0.35, 0],
        ],
        178,
        112,
      );
    s.onSize();
    const g = new THREE.Group();
    put(box(30, 5, 0.3, '#cfe0e6'), 0, -2.2, -4, g);
    for (const x of [-2.5, 2.5]) put(box(0.2, 9, 0.3, '#fbfaf6'), x, 4, -3.95, g);
    put(box(30, 0.2, 0.6, '#fbfaf6'), 0, 0.3, -3.85, g);
    put(box(9, 0.24, 4, '#f3f1ea', 0.06), 0, -0.13, 0.8, g);
    put(box(8.6, 5, 0.2, '#b9c7cf'), 0, -2.8, 2.5, g);
    put(box(W + 0.5, H + 0.5, 0.12, '#fbfaf6', 0.05), 0, H / 2 + 0.05, -0.55, g);
    ['#4f7fc4', C.red, C.gold].forEach(
      (c, i) => (put(box(0.95, 0.12, 0.6, c, 0.03), 1.8, 0.06 + i * 0.125, 1.75, g).rotation.y = i * 0.12),
    );
    put(cyl(0.09, 0.28, 0.6, C.roofTeal), -1.95, 0.3, 1.75, g);
    put(cyl(0.07, 0.2, 0.42, C.orange), -1.4, 0.21, 1.85, g);
    s.scene.add(bake(g));
    s.scene.add(
      town([
        { kind: 'laboratorio', x: -1.8, z: -12, y: -1, s: 2.6 },
        { kind: 'arvore', x: 2.6, z: -10, y: -0.6, s: 2.4 },
      ]),
    );
    s.scene.add(this.g);
    s.run((dt) => {
      this.t += dt;
      this.bars.forEach((b, i) => {
        const k = Math.min(1, Math.max(0, (this.t - i * 60) / 380));
        b.m.scale.y = Math.max(0.01, b.h * (1 - (1 - k) ** 3));
        b.m.position.y = b.m.scale.y / 2;
        b.m.position.z = ease(b.m.position.z, b.at, dt, 90);
        b.day.position.z = b.tag.position.z = b.m.position.z + 0.27;
      });
    });
  }
  show(q: arcade.DadosRound) {
    this.g.traverse((o) => {
      if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
    });
    this.g.clear();
    this.t = 0;
    const top = Math.max(...q.bars, ...(q.table ?? []));
    const tick = top > 60 ? 20 : top > 24 ? 10 : 5;
    const max = Math.ceil((top + 1) / tick) * tick;
    const k = H / max;
    for (let v = tick; v <= max; v += tick) {
      const l = put(box(W - 0.35, 0.022, 0.02, '#c5ccd6', 0.005), 0.18, v * k, -0.47, this.g);
      l.castShadow = false;
      put(
        sign(String(v), 0.42, 0.26, { color: '#566174', size: 104 }),
        -W / 2 + 0.02,
        v * k,
        -0.46,
        this.g,
      ).castShadow = false;
    }
    const step = (W - 0.45) / q.bars.length;
    this.bars = q.bars.map((v, i) => {
      const x = this.x(i, q.bars.length);
      const m = put(box(step * 0.74, 1, 0.5, C.roofBlue, 0.02), x, 0, 0, this.g);
      const day = put(sign(q.labels[i]!, step * 0.74, 0.22, { size: 82 }), x, 0.17, 0.27, this.g);
      day.castShadow = false;
      // O número fica logo acima do dia: ninguém precisa medir a barra com os olhos.
      const tag = put(
        sign(String(v), Math.min(step * 0.9, 0.62), 0.34, { size: 170, bg: '#1b2f52' }),
        x,
        0.47,
        0.27,
        this.g,
      );
      tag.castShadow = false;
      return { m, day, tag, h: v * k, at: 0 };
    });
  }
  private x(i: number, n: number) {
    const step = (W - 0.45) / n;
    return -W / 2 + 0.45 + step * (i + 0.5);
  }
  /** Coluna tocada: vale a faixa inteira, da base ao alto. */
  at(e: { clientX: number; clientY: number }): number {
    const p = this.s.touch(e, [0, 0, 1], 0.25);
    if (!p || p.y < -0.5 || p.y > H + 0.3) return -1;
    const n = this.bars.length;
    const i = Math.floor((p.x + W / 2 - 0.45) / ((W - 0.45) / n));
    return i >= 0 && i < n ? i : -1;
  }
  mark(i: number, ok: boolean) {
    const b = this.bars[i];
    if (!b) return;
    b.m.material = new THREE.MeshLambertMaterial({ color: ok ? '#3fae6a' : '#d9534b' });
    b.at = 0.28;
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Dados({ board }: GameProps<arcade.DadosPublic>) {
  const shell = useShell();
  const [host, chart] = useStage((el) => new Chart(el));
  const [at, setAt] = useState(0);
  const [hits, setHits] = useState(0);
  const [said, setSaid] = useState<string | null>(null);
  const moves = useRef<(number | null)[]>(board.rounds.map(() => null));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const q = board.rounds[at]!;
  useEffect(() => chart.current?.show(q), [chart, q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const answer = (i: number) => {
    if (!shell.live || said || i < 0) return;
    const want = arcade.dadosAnswer(q);
    const ok = i === want;
    moves.current[at] = i;
    chart.current?.mark(want, true);
    if (!ok) chart.current?.mark(i, false);
    play(ok ? 'certo' : 'erro');
    buzz(ok ? 12 : 60);
    if (ok) setHits(hits + 1);
    const l = q.labels[want];
    setSaid(
      want === q.bars.length
        ? 'Aqui tudo batia com a tabela'
        : q.kind === 'difere'
          ? `${l}: o gráfico mostra ${q.bars[want]}, a tabela diz ${q.table![want]}`
          : q.kind === 'queda' || q.kind === 'subida'
            ? `De ${q.labels[want - 1]} para ${l} ${q.kind === 'queda' ? 'caiu' : 'subiu'} ${Math.abs(q.bars[want - 1]! - q.bars[want]!)}`
            : `${l} foge do ritmo dos outros dias`,
    );
    timer.current = setTimeout(
      () => {
        if (at + 1 >= board.rounds.length) return shell.finish(moves.current);
        setSaid(null);
        setAt(at + 1);
      },
      ok ? 1300 : 2300,
    );
  };
  return (
    <>
      <div className="ca-host" ref={host} onPointerDown={(e) => answer(chart.current?.at(e) ?? -1)} />
      <Hud>
        <Clock seconds={90} always onEnd={() => shell.finish(moves.current)} />
        <Gap />
        <Chip icon={<Check size={20} />} note={`de ${board.rounds.length}`}>
          {hits}
        </Chip>
      </Hud>
      <div className="fr-rule">
        <b>{q.unit ? `${q.title}, em ${q.unit}` : q.title}</b>
        {q.table ? (
          <div className="ca-table">
            {q.table.map((v, i) => (
              <span key={i}>
                {q.labels[i]}
                <strong>{v}</strong>
              </span>
            ))}
          </div>
        ) : (
          'Sem tabela: compare as barras entre si.'
        )}
      </div>
      <div className="ca-foot">
        <div className="ca-ask" role="status">
          {said ?? arcade.DADOS_KINDS[q.kind]}
        </div>
        {q.none ? (
          <button className="ca-btn" disabled={!!said} {...tap(() => answer(q.bars.length))}>
            <CheckCheck size={20} /> Tudo confere
          </button>
        ) : null}
      </div>
    </>
  );
}
