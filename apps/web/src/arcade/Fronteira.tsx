import { arcade } from '@nd/shared';
import { Check, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import {
  bake,
  box,
  C,
  ease,
  HAIRS,
  mesh,
  person,
  put,
  Scene3D,
  SKINS,
  sprites,
  THREE,
  town,
  walk,
} from './kit';
import type { Person } from './kit';
import { Chip, Clock, Gap, Hud } from './Shell';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

type Traveler = arcade.Traveler;
/** As datas da partida são dias contados a partir daqui. */
const DAY_ZERO = Date.UTC(2025, 0, 1);
const day = (n: number) =>
  new Date(DAY_ZERO + n * 86_400_000).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
const RULE: Record<string, (t: Traveler) => string> = {
  validade: () => 'validade',
  nome: () => 'nome',
  numero: () => 'número',
  foto: () => 'foto',
  prazo: (t) => `permanência até ${t.maxDays} dias`,
};
const WHY: Record<string, string> = {
  validade: 'Passaporte vencido',
  nome: 'Nomes diferentes',
  numero: 'Números diferentes',
  foto: 'Não é a pessoa da foto',
  prazo: 'Passou do prazo',
};
const SHIRTS = ['#3aa39a', '#f08a3c', '#9a7ad6', '#4f7fc4', '#5dbb57', '#e0524a', '#c9952a'];
const body = (l: Traveler['look'], i: number) =>
  person({
    skin: SKINS[l.skin]!,
    hair: HAIRS[l.hair]!,
    style: l.style,
    glasses: l.glasses,
    shirt: SHIRTS[i % SHIRTS.length]!,
    pants: '#3b4a66',
  });

/** Fila, cancela e a pessoa no balcão. */
class Queue implements Stage {
  private s: Scene3D;
  private folk: Person[] = [];
  private bar = new THREE.Group();
  private at = 0;
  private gone: { p: Person; ok: boolean; t: number }[] = [];
  private t = 0;
  constructor(host: HTMLElement, list: Traveler[]) {
    const s = (this.s = new Scene3D(host, { sky: ['#7fc3ea', '#e9f4ee'], shadow: 6 }));
    s.light([-4, 9, 7], [0, 1, 0]);
    s.onSize = () => {
      // O rosto fica sempre abaixo da regra do dia: em tela baixa, o balcão esconde as pernas.
      const free = 1 - 290 / Math.max(290, host.clientHeight);
      const y = Math.max(1.85, 2.9 - 2.98 * free);
      s.look([0, y + 1.25, 8.2], [0, y, 0], 40);
    };
    s.onSize();
    const g = new THREE.Group();
    put(box(40, 0.2, 40, C.grass), 0, -0.1, -14, g);
    put(box(4.4, 0.04, 30, C.asphalt), 0, 0.02, -12, g);
    for (let i = 0; i < 7; i++) put(box(0.12, 0.02, 1, C.line), 0, 0.05, -3 - i * 2.2, g);
    for (const [x, z, r, c] of [
      [-9, -24, 9, '#7fa9b8'],
      [2, -28, 11, '#8fb6c2'],
      [11, -25, 9, '#7fa9b8'],
    ] as const)
      put(mesh(new THREE.ConeGeometry(r, r * 0.85, 7), c), x, r * 0.3, z, g);
    put(box(0.34, 1.5, 0.34, C.navy), -2.15, 0.75, -3.4, g);
    s.scene.add(bake(g));
    s.scene.add(
      town([
        { kind: 'arvore', x: -3.7, z: -4.5, s: 1.5 },
        { kind: 'pinheiro', x: 3.9, z: -5.5, s: 1.7 },
        { kind: 'pinheiro', x: -4.5, z: -9, s: 1.8 },
        { kind: 'arvore', x: 4.8, z: -10, s: 1.6 },
      ]),
    );
    const arm = new THREE.Group();
    for (let i = 0; i < 8; i++)
      put(box(0.52, 0.16, 0.12, i % 2 ? '#fbfaf6' : C.red, 0.02), 0.4 + i * 0.52, 0, 0, arm);
    this.bar.add(bake(arm));
    put(this.bar, -2.15, 1.32, -3.4, s.scene);
    list.forEach((t, i) => {
      const p = body(t.look, i);
      p.scale.setScalar(1.3);
      [p.position.x, p.position.z] = this.spot(i);
      s.scene.add(p);
      this.folk.push(p);
    });
    s.run((dt) => this.frame(dt));
  }
  private spot(i: number): [number, number] {
    return i === 0 ? [0, 0.6] : [1.15 + (i % 2) * 0.45, -0.9 - i * 1.15];
  }
  decide(ok: boolean) {
    const p = this.folk[this.at++];
    if (p) this.gone.push({ p, ok, t: 0 });
  }
  private frame(dt: number) {
    this.t += dt;
    this.folk.forEach((p, i) => {
      if (i < this.at) return;
      const [x, z] = this.spot(i - this.at);
      const far = Math.hypot(x - p.position.x, z - p.position.z);
      p.position.x = ease(p.position.x, x, dt, 130);
      p.position.z = ease(p.position.z, z, dt, 130);
      walk(p, this.t / 75 + i, Math.min(1, far * 1.4));
      p.joints.head.rotation.y = i === this.at ? Math.sin(this.t / 900) * 0.12 : 0;
      p.joints.body.position.y = 0.62 + Math.sin(this.t / 420 + i) * 0.008;
    });
    let open = 0;
    for (const g of this.gone) {
      g.t += dt;
      walk(g.p, this.t / 70);
      if (g.ok) open = g.t < 1700 ? 1 : open;
      const turn = g.ok ? Math.PI + 0.25 : -Math.PI / 2;
      g.p.rotation.y = ease(g.p.rotation.y, turn, dt, 110);
      g.p.position.x += (g.ok ? -0.0007 : -0.0042) * dt;
      if (g.ok) g.p.position.z -= 0.0042 * dt;
      g.p.visible = g.t < 2600;
    }
    this.bar.rotation.z = ease(this.bar.rotation.z, open * 1.25, dt, 150);
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Fronteira({ board }: GameProps<arcade.FronteiraPublic>) {
  const shell = useShell();
  const [host, queue] = useStage((el) => new Queue(el, board.travelers));
  const photos = useMemo(() => {
    try {
      return sprites(
        board.travelers.map((t, i) => {
          const g = new THREE.Group();
          const p = body(t.passport.photo, i + 3);
          p.position.y = -1.62;
          g.add(p);
          return g;
        }),
        160,
        0.42,
      );
    } catch {
      return [];
    }
  }, [board]);
  const [at, setAt] = useState(0);
  const [mark, setMark] = useState<{ yes: boolean; right: boolean; why: string | null } | null>(null);
  const [right, setRight] = useState(0);
  const moves = useRef<(0 | 1 | null)[]>(board.travelers.map(() => null));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const t = board.travelers[at]!;
  const before = board.travelers[at - 1];
  const changed = !!before && before.maxDays !== t.maxDays && t.rules.includes('prazo');

  const decide = (yes: boolean) => {
    if (!shell.live || mark) return;
    const broken = arcade.fronteiraCheck(t, board.today);
    const ok = yes === !broken;
    moves.current[at] = yes ? 1 : 0;
    setMark({ yes, right: ok, why: broken });
    if (ok) setRight(right + 1);
    play('carimbo');
    setTimeout(() => play(ok ? 'certo' : 'erro'), 140);
    if (!ok) buzz(60);
    queue.current?.decide(yes);
    timer.current = setTimeout(
      () => {
        if (at + 1 >= board.travelers.length) return shell.finish(moves.current);
        setAt(at + 1);
        setMark(null);
      },
      ok ? 850 : 1500,
    );
  };

  return (
    <>
      <div className="fr-queue" ref={host} />
      <Hud>
        <Clock seconds={90} always onEnd={() => shell.finish(moves.current)} />
        <Gap />
        <Chip icon={<Check size={20} />} note={`de ${board.travelers.length}`}>
          {right}
        </Chip>
      </Hud>
      <div className={`fr-rule ${changed ? 'new' : ''}`}>
        <b>{changed ? 'A regra mudou agora' : `Hoje é ${day(board.today)}`}</b>
        Confira: {t.rules.map((r) => RULE[r]!(t)).join(', ')}
        {changed ? `. Hoje é ${day(board.today)}` : ''}
      </div>
      <div className="fr-desk">
        <div className={`fr-docs ${mark ? 'out' : ''}`} key={at}>
          <section className="fr-doc">
            <h3>Passaporte</h3>
            <div className="fr-id">
              <img src={photos[at]} alt="Foto do passaporte" />
              <dl style={{ padding: 0 }}>
                <dt>País</dt>
                <dd style={{ fontSize: 14 }}>{t.passport.country}</dd>
              </dl>
            </div>
            <dl>
              <dt>Nome</dt>
              <dd>{t.passport.name}</dd>
              <dt>Número</dt>
              <dd>{t.passport.number}</dd>
              <dt>Válido até</dt>
              <dd>{day(t.passport.validUntil)}</dd>
            </dl>
          </section>
          <section className="fr-doc req">
            <h3>Pedido de entrada</h3>
            <dl>
              <dt>Nome</dt>
              <dd>{t.request.name}</dd>
              <dt>Passaporte</dt>
              <dd>{t.request.number}</dd>
              <dt>Motivo</dt>
              <dd>{t.request.reason}</dd>
              <dt>Permanência</dt>
              <dd>{t.request.days} dias</dd>
            </dl>
          </section>
          {mark ? (
            <div className={`fr-stamp ${mark.yes ? 'yes' : 'no'}`} role="status">
              {mark.yes ? 'APROVADO' : 'RECUSADO'}
              <small>
                {mark.right
                  ? mark.why
                    ? WHY[mark.why]
                    : 'Tudo certo'
                  : mark.why
                    ? `Errou: ${WHY[mark.why]!.toLowerCase()}`
                    : 'Errou: estava tudo certo'}
              </small>
            </div>
          ) : null}
        </div>
        <div className="fr-act">
          <button className="no" disabled={!!mark} {...tap(() => decide(false))}>
            <X size={24} /> Recusar
          </button>
          <button className="yes" disabled={!!mark} {...tap(() => decide(true))}>
            <Check size={24} /> Aprovar
          </button>
        </div>
      </div>
    </>
  );
}
