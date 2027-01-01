import { arcade } from '@nd/shared';
import { Check, CircleHelp, KeyRound, Plane, Shield } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { hit, miss } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { bake, ball, box, C, cyl, drawn, ease, flat, mesh, put, Scene3D, sign, THREE } from './kit';
import { Chip, Clock, Gap, Hud } from './Shell';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';

const { RADAR, RADAR_KINDS, radarAnswer, radarCode, radarWhy } = arcade;
const R = 1.8;
const TONES = ['#7df0b0', '#9ad4ff', '#ffb0a6'];

/** Mesa de radar inclinada: corredor, varredura e contatos. */
class Scope implements Stage {
  private s: Scene3D;
  private dots: { at: THREE.Group; from: number | null; kind: number | null }[];
  private ring: THREE.Mesh;
  private label: ReturnType<typeof sign>;
  private at = 0;
  constructor(
    host: HTMLElement,
    private p: arcade.RadarPublic,
    private shell: () => Shell,
  ) {
    const s = (this.s = new Scene3D(host, { sky: ['#16233a', '#3a5a78'], shadow: 5, amb: 1.3 }));
    s.light([-4, 9, 7]);
    s.onSize = () =>
      s.fit(
        [0, 1, 0.72],
        [
          [-2.15, 0, -2],
          [2.15, 0, -2],
          [-2.15, 0, 2.2],
          [2.15, 0, 2.2],
        ],
        128,
        222,
        36,
      );
    s.onSize();
    const g = new THREE.Group();
    put(box(40, 0.2, 30, '#253247'), 0, -1.6, 0, g);
    put(box(40, 9, 0.3, '#32445f'), 0, 1, -5, g);
    put(box(5.6, 1.2, 12, '#46597a', 0.2), 0, -0.75, 3.4, g);
    put(cyl(1.95, 2.03, 0.24, '#aab6c6', 64), 0, -0.08, 0, g);
    for (let i = 0; i < 4; i++) put(cyl(0.15, 0.17, 0.16, '#222c3d'), -1.6 + i * 0.4, -0.06, 2.4, g);
    s.scene.add(bake(g));
    [C.leaf, C.gold, C.red].forEach((c, i) => put(ball(0.11, flat(c)), 0.9 + i * 0.32, -0.1, 2.4, s.scene));
    const { ux, uy, off, half } = p.lane;
    const face = drawn(1024, 1024, (x) => {
      x.beginPath();
      x.arc(512, 512, 511, 0, 7);
      x.clip();
      x.fillStyle = '#0c2b24';
      x.fillRect(0, 0, 1024, 1024);
      x.save();
      x.translate(512, 512);
      x.rotate(Math.atan2(uy, ux));
      x.fillStyle = 'rgba(96,176,255,.3)';
      x.fillRect(-620, (off - half) * 0.512, 1240, half * 1.024);
      x.strokeStyle = 'rgba(154,212,255,.85)';
      x.lineWidth = 4;
      x.setLineDash([22, 14]);
      for (const k of [-1, 1]) {
        x.beginPath();
        x.moveTo(-620, (off + k * half) * 0.512);
        x.lineTo(620, (off + k * half) * 0.512);
        x.stroke();
      }
      x.restore();
      x.strokeStyle = 'rgba(120,240,175,.45)';
      x.lineWidth = 4;
      for (const r of [165, 330, 500]) {
        x.beginPath();
        x.arc(512, 512, r, 0, 7);
        x.stroke();
      }
      x.beginPath();
      x.moveTo(12, 512);
      x.lineTo(1012, 512);
      x.moveTo(512, 12);
      x.lineTo(512, 1012);
      x.stroke();
    });
    const disc = (m: THREE.Material, y: number) => {
      const d = put(mesh(new THREE.CircleGeometry(R, 72), m), 0, y, 0, s.scene);
      d.rotation.x = -Math.PI / 2;
      d.castShadow = d.receiveShadow = false;
      return d;
    };
    disc(face, 0.05);
    const sweep = disc(
      drawn(256, 256, (x) => {
        const c = x.createConicGradient(0, 128, 128);
        c.addColorStop(0, 'rgba(88,232,150,0)');
        c.addColorStop(0.8, 'rgba(88,232,150,0)');
        c.addColorStop(1, 'rgba(88,232,150,.5)');
        x.fillStyle = c;
        x.beginPath();
        x.arc(128, 128, 128, 0, 7);
        x.fill();
      }),
      0.06,
    );
    this.dots = p.contacts.map((c) => {
      const at = new THREE.Group();
      const arrow = mesh(new THREE.ConeGeometry(0.13, 0.32, 3), flat(C.gold));
      const way = Math.atan2(c.dx, c.dy);
      arrow.rotation.set(Math.PI / 2, 0, -way);
      put(arrow, 0, 0, 0, at).castShadow = false;
      // Rastro de onde veio: mais comprido, mais rápido.
      const n = Math.hypot(c.dx, c.dy);
      const len = 0.15 + n * 0.018;
      const tail = mesh(new THREE.PlaneGeometry(0.05, len), flat('#ffffff', 0.45));
      tail.rotation.set(-Math.PI / 2, 0, way);
      put(tail, (-c.dx / n) * (len / 2 + 0.12), -0.01, (-c.dy / n) * (len / 2 + 0.12), at).castShadow = false;
      at.visible = false;
      put(at, 0, 0.1, 0, s.scene);
      return { at, from: null, kind: null };
    });
    this.ring = put(mesh(new THREE.TorusGeometry(0.29, 0.022, 8, 40), flat('#ffffff')), 0, 0.1, 0, s.scene);
    this.ring.rotation.x = Math.PI / 2;
    this.label = put(sign('1', 0.5, 0.42, { color: '#ffd45e', size: 190 }), 0, 0.12, 0, s.scene);
    this.label.rotation.x = -Math.PI / 2;
    this.ring.castShadow = this.label.castShadow = false;
    s.run((dt, now) => {
      sweep.rotation.z -= dt / 700;
      const t = this.shell().clock() / 1000;
      this.dots.forEach((d, i) => {
        if (i > this.at) return;
        d.from ??= t;
        const c = p.contacts[i]!;
        const k = R / 1000;
        d.at.position.x = (c.x + c.dx * (t - d.from)) * k;
        d.at.position.z = (c.y + c.dy * (t - d.from)) * k;
        // Já identificado: continua pequeno até sair da tela.
        d.at.scale.setScalar(ease(d.at.scale.x, d.kind === null ? 1 : 0.6, dt, 120));
        d.at.visible = Math.hypot(d.at.position.x, d.at.position.z) < R - 0.08;
      });
      const me = this.dots[this.at]!.at;
      this.ring.position.set(me.position.x, 0.1, me.position.z);
      this.ring.scale.setScalar(1 + Math.sin(now / 200) * 0.07);
      this.label.position.set(me.position.x, 0.12, me.position.z + (me.position.z > 0.6 ? -0.47 : 0.47));
    });
  }
  /** Mostra a resposta certa no contato e, depois, o próximo. */
  mark(i: number, kind: number) {
    const d = this.dots[i]!;
    d.kind = kind;
    for (const m of d.at.children.slice(0, 1)) (m as THREE.Mesh).material = flat(TONES[kind]!);
  }
  next(i: number) {
    this.at = i;
    this.label.set(String(i + 1));
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

const ICONS = [Shield, Plane, CircleHelp];
export function Radar({ board }: GameProps<arcade.RadarPublic>) {
  const shell = useShell();
  const [host, scope] = useStage((el, sh) => new Scope(el, board, sh));
  const [at, setAt] = useState(0);
  const [hits, setHits] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const moves = useRef<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const c = board.contacts[at]!;
  const want = radarAnswer(board, c);
  // A senha acabou de trocar.
  const turned = at > 0 && radarCode(board, c) !== radarCode(board, board.contacts[at - 1]!);
  const answer = (k: number) => {
    if (!shell.live || picked !== null) return;
    const ok = k === want;
    moves.current.push(k);
    setPicked(k);
    scope.current?.mark(at, want);
    if (ok) hit();
    else miss();
    if (ok) setHits(hits + 1);
    else buzz(60);
    timer.current = setTimeout(
      () => {
        if (at + 1 >= board.contacts.length) return shell.finish(moves.current);
        setPicked(null);
        setAt(at + 1);
        scope.current?.next(at + 1);
        const [a, b] = [board.contacts[at]!, board.contacts[at + 1]!];
        const swap = radarCode(board, a) !== radarCode(board, b);
        play(swap ? 'sirene' : 'sonar');
        if (swap) buzz(140);
      },
      ok ? 800 : 2100,
    );
  };
  const facts: [string, string][] = [
    ['Sinal', c.says === 0 ? `Amigo, senha ${c.code}` : c.says === 1 ? 'Civil' : 'Não responde'],
    ['Velocidade', `${c.speed} km/h`],
    ...(board.heights ? ([['Altura', `${c.height.toLocaleString('pt-BR')} m`]] as [string, string][]) : []),
  ];
  return (
    <>
      <div className="ca-host" ref={host} />
      <Hud>
        <Clock seconds={65} always onEnd={() => shell.finish(moves.current)} />
        <Gap />
        <Chip icon={<Check size={20} />} note={`de ${board.contacts.length}`}>
          {hits}
        </Chip>
      </Hud>
      {turned && picked === null ? (
        <div className="ra-alert" key={at} role="alert">
          <KeyRound size={34} />
          <small>A senha mudou!</small>
          <b>
            <s>{radarCode(board, board.contacts[at - 1]!)}</s> {radarCode(board, c)}
          </b>
        </div>
      ) : null}
      <div className={`fr-rule ra-rule ${turned ? 'new' : ''}`}>
        <span>
          <b>Amigo</b>
          {turned ? 'nova senha' : 'senha'} {radarCode(board, c)}
        </span>
        <span>
          <b>Civil</b>no corredor azul, até {RADAR.speed} km/h
          {board.heights ? `, acima de ${RADAR.height.toLocaleString('pt-BR')} m` : ''}
        </span>
      </div>
      <div className="ca-foot wide">
        <div className="ca-card ra-card" key={at}>
          <h3>Contato {at + 1}</h3>
          {picked === null ? (
            <dl>
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p role="status">
              <b>{RADAR_KINDS[want]}</b>. {radarWhy(board, c)}.
            </p>
          )}
        </div>
        <div className="ra-kinds">
          {RADAR_KINDS.map((n, k) => {
            const Icon = ICONS[k]!;
            return (
              <button
                key={n}
                disabled={picked !== null}
                className={picked === null ? '' : k === want ? 'ok' : k === picked ? 'bad' : 'dim'}
                {...tap(() => answer(k))}
              >
                <Icon size={24} />
                {n}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
