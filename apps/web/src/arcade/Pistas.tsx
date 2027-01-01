import { arcade } from '@nd/shared';
import { Search, Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { hit, miss } from '../sound';
import { play } from '../spy/sound';
import { buzz, tap } from '../spy/tap';
import { bake, box, C, ease, flat, put, Scene3D, sign, THREE, town } from './kit';
import { Chip, Clock, Gap, Hud, Pop } from './Shell';
import { PRAISE_TOP, praiseTry, usePraise } from './praise';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';
import { bicycle, officer } from './team';

const { PISTAS_MARKS, pistasAnswer, pistasText, pistasTries } = arcade;
const STEP = 1.55;
/** O que se procura em cada história e o que a tela diz ao achar. */
const STORY: Record<arcade.PistasTheme, { ask: string; found: string }> = {
  bicicleta: { ask: 'Onde está a bicicleta?', found: 'Achou! A bicicleta volta para a dona.' },
  ronda: { ask: 'Quem pediu a ronda?', found: 'É aqui! A ronda passa por esta porta hoje.' },
  encomenda: { ask: 'De quem é a encomenda?', found: 'É aqui! A encomenda chegou ao dono.' },
};
function parcel() {
  const g = new THREE.Group();
  put(box(0.62, 0.46, 0.5, '#c99a63', 0.03), 0, 0.23, 0, g);
  put(box(0.12, 0.47, 0.51, C.gold, 0.01), 0, 0.23, 0, g);
  put(box(0.63, 0.47, 0.1, C.gold, 0.01), 0, 0.23, 0, g);
  return g;
}
/** Prédio do Mundo e o tamanho dele na quadra. */
const LOOK: Record<string, number> = {
  casa: 1.12,
  sobrado: 1.12,
  loja: 1.12,
  escola: 0.42,
  museu: 0.42,
  fonte: 1.3,
  feira: 0.5,
  coreto: 0.68,
};
const NAMES: Record<string, string> = {
  escola: 'Escola',
  museu: 'Museu',
  fonte: 'Fonte',
  feira: 'Feira',
  coreto: 'Coreto',
};

/** Quadra vista do alto: uma casa por espaço e o nome só nos pontos de referência. */
class Block implements Stage {
  private s: Scene3D;
  private cases: THREE.Group[] = [];
  private tiles: THREE.Mesh[][] = [];
  private prize: THREE.Object3D;
  private at = 0;
  private ring: THREE.Mesh;
  private found: THREE.Vector3 | null = null;
  private t = 0;
  constructor(host: HTMLElement, p: arcade.PistasPublic, tell: (s: { x: number; y: number }[]) => void) {
    const s = (this.s = new Scene3D(host, { sky: ['#cfe9f5', '#a9d3ea'], shadow: 7, amb: 1.7 }));
    s.light([-5, 10, 6]);
    const at = (i: number): [number, number] => [
      ((i % p.w) - (p.w - 1) / 2) * STEP,
      (Math.floor(i / p.w) - (p.h - 1) / 2) * STEP,
    ];
    const [ex, ez] = [(p.w * STEP) / 2, (p.h * STEP) / 2];
    s.onSize = () => {
      s.fit(
        [0, 1, 0.62],
        [
          [-ex, 0, -ez],
          [ex, 0, -ez],
          [-ex, 0, ez],
          [ex, 0, ez],
          [0, 0.9, -ez],
        ],
        76,
        250,
        30,
      );
      tell(
        p.cases[0]!.cells.map((_, i) => {
          const [x, z] = at(i);
          return s.spot([x, 0.3, z]);
        }),
      );
    };
    const g = new THREE.Group();
    put(box(60, 0.2, 60, C.grass), 0, -0.35, 0, g);
    put(box(ex * 2 + 0.5, 0.3, ez * 2 + 0.5, C.asphalt, 0.1), 0, -0.2, 0, g);
    s.scene.add(bake(g));
    p.cases.forEach((c, k) => {
      const group = new THREE.Group();
      const tiles = c.cells.map((_, i) => {
        const [x, z] = at(i);
        // Cor própria: cada ladrilho muda sozinho.
        const m = box(
          STEP - 0.2,
          0.16,
          STEP - 0.2,
          new THREE.MeshLambertMaterial({ color: C.sidewalk }),
          0.06,
        );
        return put(m, x, -0.02, z, group);
      });
      this.tiles.push(tiles);
      group.add(
        town(c.cells.map((kind, i) => ({ kind, x: at(i)[0], z: at(i)[1], y: 0.06, s: LOOK[kind]! }))),
      );
      c.cells.forEach((kind, i) => {
        if (!NAMES[kind]) return;
        const [x, z] = at(i);
        const l = put(
          sign(NAMES[kind]!, 1.3, 0.42, { bg: 'rgba(11,16,24,.88)', size: 52 }),
          x,
          0.92,
          z + 0.55,
          group,
        );
        l.rotation.x = -0.95;
        l.castShadow = l.receiveShadow = false;
        (l.material as THREE.MeshBasicMaterial).depthTest = false;
      });
      group.position.x = k ? 14 : 0;
      s.scene.add(group);
      this.cases.push(group);
    });
    if (p.theme === 'bicicleta') {
      this.prize = bicycle();
      this.prize.scale.setScalar(1.15);
    } else if (p.theme === 'encomenda') this.prize = parcel();
    else {
      this.prize = officer();
      this.prize.scale.setScalar(0.62);
    }
    this.prize.visible = false;
    this.ring = put(
      new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.08, 8, 40).rotateX(Math.PI / 2), flat('#f1bf3b')),
      0,
      0.1,
      0,
      s.scene,
    );
    this.ring.castShadow = this.ring.visible = false;
    s.scene.add(this.prize);
    s.onSize();
    s.run((dt) => {
      this.t += dt;
      this.cases.forEach((c, i) => {
        c.position.x = ease(c.position.x, i < this.at ? -14 : i > this.at ? 14 : 0, dt, 150);
        c.visible = Math.abs(c.position.x) < 12;
      });
      this.ring.scale.setScalar(1 + Math.sin(this.t / 170) * 0.07);
      this.prize.visible = !!this.found;
      if (this.found) {
        this.prize.position.copy(this.found);
        this.prize.position.y = 1.15 + Math.abs(Math.sin(this.t / 220)) * 0.18;
      }
    });
    this.where = at;
  }
  private where: (i: number) => [number, number];
  mark(i: number, ok: boolean) {
    (this.tiles[this.at]![i]!.material as THREE.MeshLambertMaterial).color.set(ok ? C.gold : C.red);
    if (!ok) return;
    const [x, z] = this.where(i);
    this.found = new THREE.Vector3(x, 0, z + 0.25);
  }
  /** Acende o ponto de referência de uma pista; -1 apaga. */
  look(i: number) {
    this.ring.visible = i >= 0;
    if (i < 0) return;
    const [x, z] = this.where(i);
    this.ring.position.set(x, 0.1, z);
  }
  next(i: number) {
    this.look(-1);
    this.at = i;
    this.found = null;
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Pistas({ board }: GameProps<arcade.PistasPublic>) {
  const shell = useShell();
  const [praise, say] = usePraise();
  const [spots, setSpots] = useState<{ x: number; y: number }[]>([]);
  const [host, block] = useStage((el) => new Block(el, board, setSpots));
  const [at, setAt] = useState(0);
  const [tried, setTried] = useState<number[]>([]);
  const [hits, setHits] = useState(0);
  const [over, setOver] = useState(false);
  const [look, setLook] = useState<number | null>(null);
  const moves = useRef<number[][]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const c = board.cases[at]!;
  const want = pistasAnswer(board, c);
  const tries = pistasTries(board);
  const story = STORY[board.theme];
  const pick = (i: number) => {
    if (!shell.live || over || tried.includes(i)) return;
    const list = [...tried, i];
    const ok = i === want;
    moves.current[at] = list;
    setTried(list);
    block.current?.mark(i, ok);
    if (!ok) miss();
    else hit(praiseTry(list.length));
    if (ok) {
      setHits(hits + 1);
      say(praiseTry(list.length), list.length > 1 ? `Na ${list.length}ª tentativa` : 'De primeira');
    } else buzz(60);
    if (!ok && list.length < tries) return;
    if (!ok) block.current?.mark(want, true);
    setOver(true);
    timer.current = setTimeout(
      () => {
        if (at + 1 >= board.cases.length) return shell.finish(moves.current);
        setOver(false);
        setTried([]);
        setLook(null);
        setAt(at + 1);
        block.current?.next(at + 1);
      },
      ok ? 1100 : 2200,
    );
  };
  const last = tried[tried.length - 1];
  return (
    <>
      <div className="ca-host" ref={host} />
      {spots.map((s, i) => {
        const kind = c.cells[i]!;
        if (kind in PISTAS_MARKS) return null;
        return (
          <button
            key={i}
            className="arc-spot"
            style={{ left: s.x, top: s.y }}
            aria-label={`${arcade.PISTAS_PLACES[kind as arcade.PistasPlace]}, linha ${Math.floor(i / board.w) + 1}, coluna ${(i % board.w) + 1}`}
            disabled={over || tried.includes(i)}
            {...tap(() => pick(i))}
          />
        );
      })}
      <Hud>
        <Clock seconds={75} always onEnd={() => shell.finish(moves.current)} />
        <Chip icon={<Search size={20} />} note={`de ${board.cases.length}`}>
          {at + 1}
        </Chip>
        <Gap />
        <Chip icon={<Star size={20} />}>{hits}</Chip>
      </Hud>
      <Pop note={praise} top={PRAISE_TOP} />
      <div className="ca-foot wide">
        <div className="ca-card pi-card" key={at}>
          <h3>{story.ask}</h3>
          <ol>
            {c.clues.map((k, i) => (
              <li
                key={i}
                className={
                  !over && last !== undefined && !arcade.pistasFits(board.w, c.cells, last, k) ? 'no' : ''
                }
              >
                {/* Tocar na pista mostra no mapa o ponto de que ela fala. */}
                <button
                  aria-pressed={look === i}
                  {...tap(() => {
                    const on = look === i ? null : i;
                    setLook(on);
                    block.current?.look(on === null || k.t === 'lugar' ? -1 : c.cells.indexOf(k.mark));
                    play('tecla');
                  })}
                >
                  {pistasText(k)}
                </button>
              </li>
            ))}
          </ol>
          <p role="status">
            {over
              ? last === want
                ? story.found
                : 'Era no lugar dourado.'
              : tried.length
                ? `Não é aí. ${tries - tried.length === 1 ? 'Resta 1 tentativa.' : `Restam ${tries - tried.length} tentativas.`}`
                : 'Só um lugar serve para as três. Toque numa pista para ver o ponto dela.'}
          </p>
        </div>
      </div>
    </>
  );
}
