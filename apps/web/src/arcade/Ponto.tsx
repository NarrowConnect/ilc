import { arcade } from '@nd/shared';
import { ChevronsRight, MapPin, OctagonMinus, Users } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { motor, hit, miss } from '../sound';
import { play } from '../spy/sound';
import { buzz } from '../spy/tap';
import { onibusNovo } from '../world/service-models';
import {
  bake,
  box,
  C,
  city,
  ease,
  flat,
  HAIRS,
  mat,
  person,
  put,
  Scene3D,
  sign,
  SKINS,
  THREE,
  town,
  type Person,
  type Placed,
} from './kit';
import { Chip, Clock, Gap, Hud } from './Shell';
import { PRAISE, praiseStop } from './praise';
import { useShell, useStage, type GameProps, type Shell, type Stage } from './shell-context';

const { PONTO, pontoOver, pontoStart, pontoTick } = arcade;
/** Metros da rua em unidades da cena. */
const U = 0.32;
/** Da porta até o meio do ônibus. */
const DOOR = 0.72;
const HOUSES = ['casa', 'loja', 'sobrado', 'casa', 'casa_grande', 'loja', 'casa', 'residencial'];
const SHIRTS = [C.orange, C.roofTeal, C.gold, C.red, C.purple];
/** Altura da chuva, em unidades da cena. */
const RAIN = 7;
type Note = { mark: number; at: number; text: string } | null;

/** A rua vista de lado: o ônibus fica quase parado na tela, e o bairro passa. */
class Street implements Stage {
  private s: Scene3D;
  private bus = new THREE.Group();
  private folk: Person[][] = [];
  private zones: THREE.Mesh[] = [];
  readonly state = pontoStart();
  readonly moves: [number, arcade.PontoPedal][] = [];
  private pedal: arcade.PontoPedal = 0;
  private lean = 0;
  private rain: THREE.InstancedMesh | null = null;
  private wasV = 0;
  private end = 0;
  constructor(
    host: HTMLElement,
    private p: arcade.PontoPublic,
    level: number,
    private shell: () => Shell,
    private tell: (n: Note) => void,
  ) {
    const s = (this.s = new Scene3D(host, {
      sky: p.rain ? ['#7e93a6', '#c3ced4'] : ['#8fd0ee', '#e4f3ee'],
      shadow: 9,
      amb: p.rain ? 1.45 : 1.75,
    }));
    s.onSize = () =>
      s.fit(
        [0.1, 0.42, 1],
        [
          [-2.3, 0, 1.6],
          [5.3, 0, 1.6],
          [-2.3, 3.1, -3],
          [5.3, 3.1, -3],
        ],
        120,
        120,
        32,
      );
    s.onSize();
    const last = p.stops.at(-1)!.at * U;
    const g = new THREE.Group();
    put(box(last + 60, 0.2, 30, C.grass), last / 2, -0.14, -2, g);
    put(box(last + 60, 0.08, 2.5, C.asphalt, 0.01), last / 2, -0.02, 0.55, g);
    put(box(last + 60, 0.14, 1.3, C.sidewalk, 0.02), last / 2, 0, -1.35, g);
    put(box(last + 60, 0.14, 0.8, C.sidewalk, 0.02), last / 2, 0, 2.2, g);
    for (let x = -12; x < last + 14; x += 1.7) put(box(0.8, 0.01, 0.08, C.line, 0.004), x, 0.025, 0.65, g);
    const homes: Placed[] = [];
    for (let i = 0, x = -10; x < last + 16; i++, x += 2.35) {
      homes.push({ kind: HOUSES[(i * 5) % HOUSES.length]!, x, z: -3.6, s: 1.75 });
      // Do lado de cá da rua só há copas baixas, que não escondem o ônibus.
      homes.push({ kind: 'arvore', x: x + 0.4, z: 3.6 + (i % 3) * 0.5, y: -0.1, s: 1.1 });
      homes.push({ kind: i % 3 ? 'arvore' : 'pinheiro', x: x + 1.1, z: -5.4 - (i % 2), s: 1.7 });
    }
    p.stops.forEach((q, i) => {
      const x = q.at * U;
      put(box(1.9, 0.08, 0.7, C.roofBlue), x, 1.42, -1.6, g);
      for (const k of [-0.8, 0.8]) put(box(0.06, 1.35, 0.06, C.dark), x + k, 0.74, -1.85, g);
      put(box(1.65, 0.85, 0.05, C.window), x, 0.8, -1.88, g);
      put(box(1, 0.07, 0.26, C.wood), x, 0.4, -1.72, g);
      const z = put(box(p.zone * U * 2, 0.02, 1.02, flat(C.gold), 0.005), x, 0.03, -0.16, s.scene);
      const hole = put(
        box(p.zone * U * 2 - 0.14, 0.022, 0.88, flat('#5d6878'), 0.005),
        x,
        0.031,
        -0.16,
        s.scene,
      );
      z.castShadow = hole.castShadow = false;
      this.zones.push(z);
      if (level === 1) {
        // Só no primeiro nível: onde começar a frear quem vem na velocidade máxima.
        const from = x - ((PONTO.max * PONTO.max) / 2 / p.soft) * U * 0.96;
        put(box(0.1, 0.012, 1.02, C.white, 0.004), from, 0.027, -0.16, g);
        put(box(0.05, 0.9, 0.05, C.dark), from, 0.45, -1, g);
        const sg = put(sign('FREIE', 0.92, 0.36, { bg: '#b9343b', size: 62 }), from, 1.05, -0.96, s.scene);
        sg.castShadow = false;
      }
      this.folk.push(
        Array.from({ length: q.people }, (_, k) => {
          const o = person({
            skin: SKINS[(i + k * 2) % SKINS.length]!,
            hair: HAIRS[(i * 3 + k) % HAIRS.length]!,
            shirt: SHIRTS[(i + k) % SHIRTS.length]!,
            pants: '#3b4a66',
            style: (i + k) % 4,
          });
          put(o, x + (k - (q.people - 1) / 2) * 0.36, 0.07, -1.25 - (k % 2) * 0.15, s.scene);
          o.scale.setScalar(0.62);
          return o;
        }),
      );
    });
    s.scene.add(bake(g), town(homes));
    const body = new THREE.Mesh(onibusNovo().build(), city);
    body.castShadow = true;
    body.scale.setScalar(2.1);
    // A porta fica na frente do ônibus, do lado da calçada; a marca aparece por cima, no teto.
    put(body, -DOOR, 0, 0, this.bus);
    put(box(0.34, 0.03, 0.7, mat(C.gold), 0.01), 0, 1.06, 0, this.bus);
    const pin = put(
      new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 16), flat(C.gold)),
      0,
      1.36,
      0,
      this.bus,
    );
    pin.rotation.x = Math.PI;
    pin.castShadow = false;
    put(this.bus, 0, 0, 0.02, s.scene);
    if (p.rain) {
      const n = 130;
      const drops = (this.rain = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.016, 0.42, 0.016),
        flat('#dcecf5', 0.62),
        n,
      ));
      const m = new THREE.Matrix4();
      // A metade de cima repete a de baixo: quando a chuva volta ao começo, nada muda na tela.
      for (let i = 0; i < n; i++) {
        const k = i % (n / 2);
        const y = ((k * 1.31) % RAIN) + (i < n / 2 ? 0 : RAIN);
        drops.setMatrixAt(i, m.makeTranslation(((k * 0.77) % 13) - 5, y, ((k * 0.59) % 6) - 3));
      }
      drops.frustumCulled = false;
      s.scene.add(drops);
    }
    s.run((dt) => this.frame(dt));
  }
  private engine = motor();
  private frame(dt: number) {
    const { p, state: st, s } = this;
    const { live, clock } = this.shell();
    const ms = clock();
    if (live) {
      const want = Math.min(PONTO.ticks, Math.floor((ms * PONTO.hz) / 1000));
      while (st.t < want && !pontoOver(p, st)) {
        const n = st.marks.length;
        pontoTick(p, st, this.pedal);
        if (st.marks.length > n) this.mark(st.marks[n]!, n);
      }
      if (pontoOver(p, st) && !this.end) this.end = ms;
      if (this.end && ms - this.end > 900) this.shell().finish(this.moves);
    }
    // Entre um passo e outro, segue na mesma velocidade: a imagem não treme.
    const part = live && !st.doors ? ((ms * PONTO.hz) / 1000 - st.t) / PONTO.hz : 0;
    const x = (st.x + st.v * Math.max(0, Math.min(0.04, part))) * U;
    this.bus.position.x = x;
    this.engine.set(live && !this.end ? Math.min(1, st.v / PONTO.max) : null);
    if (this.rain) this.rain.position.set(x, -((ms / 95) % RAIN), 0);
    s.scene.position.x = -x;
    s.light([x - 4 - x, 9, 7], [0, 0, 0]);
    // O ônibus mergulha para a frente quando freia.
    const push = dt ? ((st.v - this.wasV) / dt) * 1000 : 0;
    this.wasV = st.v;
    this.lean = ease(this.lean, Math.max(-0.05, Math.min(0.05, push * 0.007)), dt, 120);
    this.bus.rotation.z = this.lean;
    const i = st.doors ? st.next : -1;
    if (i >= 0) {
      const k = 1 - st.doors / PONTO.board;
      this.folk[i]!.forEach((o, n) => {
        const f = Math.max(0, Math.min(1, k * 1.7 - n * 0.14));
        o.position.x += (x - o.position.x) * f * 0.2;
        o.position.z = Math.min(-0.55, o.position.z + f * 0.05);
        o.visible = f < 0.95;
      });
    }
  }
  private mark(m: number, i: number) {
    (this.zones[i]!.material as THREE.MeshBasicMaterial).color.set(
      m === 2 ? '#43d17a' : m ? '#f08a3c' : '#d4463e',
    );

    // O tranco vale metade; na faixa, diz o quanto a porta chegou perto do meio.
    const how = praiseStop(this.state.x - this.p.stops[i]!.at, this.p.zone);
    if (m === 1) play('freada');
    else if (m) play('ar');
    if (m) hit(m === 2 ? how : 'pouco');
    else miss();
    if (m < 2) buzz(60);
    this.tell({
      mark: m,
      at: i,
      text: m === 2 ? PRAISE[how].text : m ? 'Quase! Freada brusca' : 'Passou do ponto',
    });
  }
  press(k: arcade.PontoPedal) {
    if (!this.shell().live || k === this.pedal || pontoOver(this.p, this.state)) return;
    this.pedal = k;
    // Dois toques no mesmo passo: vale o último.
    if (this.moves.at(-1)?.[0] === this.state.t) this.moves.pop();
    this.moves.push([this.state.t, k]);
  }
  resize = () => this.s.resize();
  dispose = () => {
    this.engine.stop();
    this.s.dispose();
  };
}

export function Ponto({ board, level }: GameProps<arcade.PontoPublic>) {
  const shell = useShell();
  const [note, setNote] = useState<Note>(null);
  const [host, stage] = useStage((el, sh) => new Street(el, board, level, sh, setNote));
  const far = useRef<HTMLElement>(null);
  const held = useRef<number[]>([]);
  const marks = stage.current?.state.marks ?? [];
  const at = Math.min(board.stops.length, marks.length + 1);
  // A distância muda a cada quadro: escreve direto, sem redesenhar a tela.
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const st = stage.current?.state;
      const stop = st && board.stops[st.next];
      if (far.current)
        far.current.textContent = st?.doors
          ? 'embarque'
          : stop
            ? `${Math.max(0, Math.round(stop.at - st.x))} m`
            : '';
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [board, stage]);
  // Vale o último botão que ainda está apertado.
  const set = (k: number, on: boolean) => {
    held.current = held.current.filter((h) => h !== k);
    if (on) held.current.push(k);
    stage.current?.press((held.current.at(-1) ?? 0) as arcade.PontoPedal);
  };
  const hold = (k: number) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      set(k, true);
    },
    onPointerUp: () => set(k, false),
    onPointerCancel: () => set(k, false),
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    onKeyDown: (e: { key: string; repeat: boolean }) =>
      (e.key === ' ' || e.key === 'Enter') && !e.repeat && set(k, true),
    onKeyUp: () => set(k, false),
  });
  return (
    <>
      <div className="ca-host" ref={host} />
      <Hud>
        <Clock seconds={60} always onEnd={() => shell.finish(stage.current?.moves ?? [])} />
        <Chip icon={<MapPin size={20} />} note={`de ${board.stops.length}`}>
          {at}
        </Chip>
        <Gap />
        <Chip icon={<Users size={20} />}>
          {board.stops.reduce((a, q, i) => a + (marks[i] ? q.people : 0), 0)}
        </Chip>
      </Hud>
      <div className="on-far">
        <small>Próximo ponto</small>
        <b ref={far} />
      </div>
      {note ? (
        <div className={`on-note m${note.mark}`} key={note.at} role="status">
          {note.text}
        </div>
      ) : null}
      <div className="ca-foot wide">
        <div className="on-act">
          <button className="go" {...hold(1)}>
            <ChevronsRight size={24} /> Acelerar
          </button>
          <button className="stop" {...hold(2)}>
            <OctagonMinus size={24} /> Frear
          </button>
        </div>
      </div>
    </>
  );
}
