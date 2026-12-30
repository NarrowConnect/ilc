import { arcade } from '@nd/shared';
import { Cloud, CloudRain, Croissant, Minus, Newspaper, Plus, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { play } from '../spy/sound';
import { tap } from '../spy/tap';
import {
  bake,
  box,
  C,
  cap,
  cyl,
  ease,
  flat,
  HAIRS,
  person,
  put,
  Scene3D,
  sign,
  SKINS,
  THREE,
  town,
  walk,
} from './kit';
import type { Person } from './kit';
import { Chip, Clock, Gap, Hud } from './Shell';
import { useShell, useStage, type GameProps, type Stage } from './shell-context';

const { PRECO } = arcade;
const dem = (c: number) => `Đ ${(c / 100).toFixed(2).replace('.', ',')}`;
const ICON = { sol: Sun, nublado: Cloud, chuva: CloudRain };
const CROWD = { sol: 40, nublado: 30, chuva: 18 };

function stall(color: string) {
  const g = new THREE.Group();
  for (const a of [-1.3, 1.3]) for (const b of [-0.5, 0.6]) put(box(0.1, 2.7, 0.1, C.wood), a, 1.35, b, g);
  put(box(2.8, 0.9, 1.1, '#a8764c', 0.05), 0, 0.45, 0.1, g);
  put(box(3, 0.1, 1.3, '#c08850', 0.03), 0, 0.94, 0.12, g);
  for (let i = 0; i < 7; i++) {
    const c = i % 2 ? '#fbfaf6' : color;
    put(box(0.44, 0.07, 1.7, c, 0.02), -1.32 + i * 0.44, 2.86, 0.15, g).rotation.x = 0.3;
    put(cyl(0.22, 0.22, 0.07, c), -1.32 + i * 0.44, 2.6, 0.97, g).rotation.x = Math.PI / 2;
  }
  put(box(1.3, 0.62, 0.06, '#2c3442', 0.04), 0, 0.46, 0.72, g);
  return bake(g);
}
/** A feira: a sua barraca, as duas vizinhas e quem passa. */
class Market implements Stage {
  private s: Scene3D;
  private tags: ReturnType<typeof sign>[] = [];
  private bread: THREE.Mesh[] = [];
  private folk: { p: Person; go: number; buys: boolean }[] = [];
  private rain: THREE.InstancedMesh;
  private t = 0;
  private open = false;
  constructor(host: HTMLElement) {
    const s = (this.s = new Scene3D(host, { sky: ['#69b7e8', '#eaf3e6'], shadow: 7 }));
    s.light([-5, 10, 8], [0, 1, 0]);
    s.onSize = () =>
      s.fit(
        [0, 0.3, 1],
        [
          [-2.15, 0, 1.4],
          [2.15, 0, 1.4],
          [0, 3.2, 0],
        ],
        120,
        252,
      );
    s.onSize();
    const g = new THREE.Group();
    put(box(60, 0.2, 60, '#e3d6b8'), 0, -0.1, 0, g);
    put(box(60, 0.21, 30, C.grass), 0, -0.1, -20, g);
    s.scene.add(bake(g));
    s.scene.add(
      town([
        { kind: 'mercado', x: 0, z: -10, s: 2.4 },
        { kind: 'arvore', x: -4, z: -8, s: 2 },
        { kind: 'arvore', x: 4, z: -8, s: 2 },
      ]),
    );
    for (const [x, z, k, c] of [
      [0, 0, 1.05, C.red],
      [-2.4, -3.8, 0.85, C.roofBlue],
      [2.4, -3.8, 0.85, C.roofTeal],
    ] as const) {
      const b = put(stall(c), x, 0, z, s.scene);
      b.scale.setScalar(k);
      const t = put(sign('', 1.2, 0.5, { size: 78 }), x, 0.47 * k, z + 0.78 * k, s.scene);
      t.scale.setScalar(k);
      t.castShadow = false;
      this.tags.push(t);
    }
    const seller = put(
      person({ skin: SKINS[0]!, hair: HAIRS[1]!, style: 1, shirt: '#fbfaf6', pants: C.navy }),
      0,
      0.1,
      -0.45,
      s.scene,
    );
    seller.scale.setScalar(1.2);
    for (let i = 0; i < 14; i++) {
      const b = put(
        cap(0.13, 0.2, i % 2 ? '#d58a3f' : '#c77a35'),
        -1.15 + (i % 7) * 0.385,
        1.15,
        0.6 - Math.floor(i / 7) * 0.36,
        s.scene,
      );
      b.rotation.set(0, 0.25, Math.PI / 2);
      this.bread.push(b);
    }
    const shirts = [C.purple, C.roofTeal, C.orange, '#4f7fc4', C.pink, C.gold];
    for (let i = 0; i < 6; i++) {
      const p = person({
        skin: SKINS[(i * 3) % 4]!,
        hair: HAIRS[(i * 2) % 5]!,
        style: i % 4,
        shirt: shirts[i]!,
        pants: '#3b4a66',
      });
      p.scale.setScalar(1.15);
      p.visible = false;
      s.scene.add(p);
      this.folk.push({ p, go: -1, buys: false });
    }
    this.rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.4, 0.018), flat('#dcecf7', 0.7), 140);
    this.rain.frustumCulled = false;
    s.scene.add(this.rain);
    const m = new THREE.Matrix4();
    s.run((dt) => {
      this.t += dt;
      if (this.rain.visible)
        for (let i = 0; i < 140; i++) {
          const y = 6 - ((this.t * 0.011 + i * 1.7) % 7);
          this.rain.setMatrixAt(i, m.setPosition(((i * 37) % 80) / 8 - 5, y, ((i * 53) % 60) / 8 - 3.4));
        }
      this.rain.instanceMatrix.needsUpdate = true;
      for (const [i, f] of this.folk.entries()) {
        if (f.go < 0) continue;
        f.go += dt;
        if (f.go < i * 170) continue;
        const k = (f.go - i * 170) / 1700;
        const side = i % 2 ? 1 : -1;
        const stop = f.buys ? side * (0.45 + (i % 3) * 0.55) : side * 2;
        f.p.visible = k < 1.15;
        const x = k < 0.42 ? side * 5 + (stop - side * 5) * (k / 0.42) : k < 0.68 && f.buys ? stop : stop;
        const away = Math.max(0, k - 0.68) * 11 * side;
        f.p.position.set(x + away, 0, 1.75 + (i % 3) * 0.3);
        const still = f.buys && k > 0.42 && k < 0.68;
        const turn = still ? Math.PI : k < 0.42 ? (-side * Math.PI) / 2 : (side * Math.PI) / 2;
        f.p.rotation.y = ease(f.p.rotation.y, turn, dt, 90);
        walk(f.p, this.t / 75, still ? 0 : 1);
      }
    });
  }
  day(d: arcade.PrecoDay) {
    this.open = false;
    this.tags[1]!.set(dem(d.rivals[0]));
    this.tags[2]!.set(dem(d.rivals[1]));
    this.rain.visible = d.sky === 'chuva';
    this.s.sun.intensity = d.sky === 'sol' ? 2.4 : d.sky === 'nublado' ? 1.3 : 0.8;
    this.loaves(d.stock);
    for (const f of this.folk) {
      f.go = -1;
      f.p.visible = false;
    }
  }
  private loaves(n: number) {
    this.bread.forEach((b, i) => (b.visible = i < Math.ceil((n / 42) * this.bread.length)));
  }
  price(c: number) {
    this.tags[0]!.set(dem(c), '#ffd45e');
  }
  sell(d: arcade.PrecoDay, r: ReturnType<typeof arcade.precoSell>) {
    this.open = true;
    const share = r.sold / d.crowd;
    this.folk.forEach((f, i) => {
      f.go = 0;
      f.buys = i < Math.round(share * this.folk.length);
      f.p.position.x = (i % 2 ? 1 : -1) * 5;
    });
    setTimeout(() => this.open && this.loaves(r.left), 1500);
  }
  resize = () => this.s.resize();
  dispose = () => this.s.dispose();
}

export function Preco({ board }: GameProps<arcade.PrecoPublic>) {
  const shell = useShell();
  const [host, market] = useStage((el) => new Market(el));
  const [at, setAt] = useState(0);
  const [price, setPrice] = useState(450);
  const [res, setRes] = useState<ReturnType<typeof arcade.precoSell> | null>(null);
  const [cash, setCash] = useState(0);
  const moves = useRef<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const d = board.days[at]!;
  useEffect(() => market.current?.day(d), [market, d]);
  useEffect(() => market.current?.price(price), [market, price]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const Sky = ICON[d.sky];
  const step = (k: number) => {
    if (!shell.live || res) return;
    setPrice(Math.max(PRECO.min, Math.min(PRECO.max, price + k * PRECO.step)));
    play('tecla');
  };
  const open = () => {
    if (!shell.live || res) return;
    const r = arcade.precoSell(d, price);
    moves.current.push((price - PRECO.min) / PRECO.step);
    setRes(r);
    setCash(cash + r.cash);
    market.current?.sell(d, r);
    play('sino');
    timer.current = setTimeout(() => play(arcade.precoGrade(d, price) >= 60 ? 'certo' : 'erro'), 1500);
  };
  const next = () => {
    if (!shell.live) return;
    if (at + 1 >= board.days.length) return shell.finish(moves.current);
    setRes(null);
    setAt(at + 1);
  };
  const best = res ? arcade.precoBest(d) : 0;
  return (
    <>
      <div className="ca-host" ref={host} />
      <Hud>
        <Clock seconds={180} onEnd={() => shell.finish(moves.current)} />
        <Chip note={`de ${board.days.length}`}>Dia {at + 1}</Chip>
        <Gap />
        <Chip icon={<Croissant size={20} />} note="pães">
          {res ? res.left : d.stock}
        </Chip>
      </Hud>
      <div className="ca-sky">
        <Sky size={18} />
        <span>
          {arcade.PRECO_SKY[d.sky]}: costumam passar {CROWD[d.sky]} pessoas
        </span>
        {d.news ? (
          <>
            <Newspaper size={18} />
            <b>{arcade.PRECO_NEWS[d.news]}</b>
          </>
        ) : null}
      </div>
      <div className="ca-foot wide">
        {res ? (
          <div className="ca-card" role="status">
            <h3>
              Vendeu {res.sold} {res.sold === 1 ? 'pão' : 'pães'}: {dem(res.cash)}
            </h3>
            <p>
              {res.missed
                ? `Faltou pão para ${res.missed} ${res.missed === 1 ? 'pessoa' : 'pessoas'}. Dava para cobrar mais.`
                : res.left
                  ? `${res.left === 1 ? 'Sobrou 1' : `Sobraram ${res.left}`}${d.waste ? `, e isso custou ${dem(res.left * d.waste)}` : ''}. Um preço menor chamaria mais gente.`
                  : 'Vendeu tudo, na medida.'}
            </p>
            <p>
              Melhor resultado possível: {dem(best)}. Caixa da semana: {dem(cash)}
            </p>
          </div>
        ) : (
          <div className="ca-card">
            <p>
              Os vizinhos cobram {dem(d.rivals[0])} e {dem(d.rivals[1])}
              {d.waste ? `. Cada pão que sobrar custa ${dem(d.waste)}` : ''}
            </p>
            <div className="ca-step">
              <button aria-label="Baixar o preço" disabled={price <= PRECO.min} {...tap(() => step(-1))}>
                <Minus size={22} />
              </button>
              <b>{dem(price)}</b>
              <button aria-label="Subir o preço" disabled={price >= PRECO.max} {...tap(() => step(1))}>
                <Plus size={22} />
              </button>
            </div>
          </div>
        )}
        <button className="ca-btn main" {...tap(res ? next : open)}>
          {res ? (at + 1 < board.days.length ? 'Próximo dia' : 'Fechar a semana') : 'Abrir a barraca'}
        </button>
      </div>
    </>
  );
}
