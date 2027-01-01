import { BadPlay, clampScore, moveList, pick, roll, tuple, type ArcadeGame } from './base.js';

/** Rota da Carga: dirigir o caminhão visto de cima. Passos de 1/30 s, medidas em centésimos de quadra. */
export const CARGA = {
  tickMs: 1000 / 30,
  block: 1000,
  road: 150,
  curb: 230,
  blocks: 5,
  stop: 130,
  hold: 12,
  seconds: 170,
  top: 26,
};

export const CARGA_LOADS = {
  tabua: { name: 'Tábuas', brake: 9, turn: 7, crash: 180 },
  trigo: { name: 'Trigo', brake: 10, turn: 14, crash: 220 },
  vidro: { name: 'Vidro', brake: 18, turn: 10, crash: 350 },
  ovos: { name: 'Ovos', brake: 24, turn: 20, crash: 450 },
} as const;
export type CargaLoad = keyof typeof CARGA_LOADS;
export type Spot = [number, number];
export interface CargaPublic {
  load: CargaLoad;
  start: { x: number; y: number; heading: number };
  /** Primeiro buscar, depois entregar. */
  stops: [Spot, Spot];
}
export interface CargaState {
  tick: number;
  x: number;
  y: number;
  /** 0 a 4095: 0 = leste, 1024 = sul (o y cresce para baixo). */
  heading: number;
  speed: number;
  /** Milésimos de carga inteira. */
  cargo: number;
  stage: 0 | 1 | 2;
  held: number;
  steer: number;
  pedal: number;
  crashed: number;
  done: boolean;
}
// Tabela arredondada: igual em qualquer aparelho, ao contrário do seno direto.
const SIN = Array.from({ length: 256 }, (_, i) => Math.round(Math.sin((i * Math.PI) / 128) * 1024));
const sin = (h: number) => SIN[(h >> 4) & 255]! / 1024;
const cos = (h: number) => SIN[((h >> 4) + 64) & 255]! / 1024;

export const cargaStart = (p: CargaPublic): CargaState => ({
  tick: 0,
  ...p.start,
  speed: 0,
  cargo: 1000,
  stage: 0,
  held: 0,
  steer: 0,
  pedal: 0,
  crashed: 0,
  done: false,
});
/** Distância até o meio da rua mais próxima. Há rua em cada linha da grade. */
export function cargaOffRoad(x: number, y: number): number {
  const max = CARGA.block * CARGA.blocks;
  const line = (v: number) => {
    const k = Math.max(0, Math.min(CARGA.blocks, Math.round(v / CARGA.block)));
    return Math.abs(v - k * CARGA.block);
  };
  const out = (v: number) => Math.max(0, -v, v - max);
  return Math.min(Math.max(line(x), out(y)), Math.max(line(y), out(x)));
}
/**
 * Quanto a carga balança agora: em 1 ou mais, ela está se perdendo. É a mesma conta do dano em
 * `cargaTick`, para o medidor da tela nunca mentir.
 */
export function cargaRisk(s: CargaState): number {
  const steer = Math.abs(s.steer);
  // Volante pouco virado só avisa: quem perde carga é a curva fechada.
  const turn = steer >= 3 ? s.speed / 17 : Math.min(0.95, ((steer / 3) * s.speed) / 17);
  const brake = s.pedal < 0 ? s.speed / 14 : 0;
  return Math.max(0, turn, brake, s.crashed ? 1.3 : 0);
}
export function cargaTick(p: CargaPublic, s: CargaState): void {
  const load = CARGA_LOADS[p.load];
  const loaded = s.stage === 1;
  const hurt = (n: number) => {
    if (loaded) s.cargo = Math.max(0, s.cargo - n);
  };
  s.tick++;
  if (s.crashed) s.crashed--;
  if (s.pedal > 0) s.speed = Math.min(CARGA.top, s.speed + 0.5);
  else if (s.pedal < 0) {
    if (s.speed > 14) hurt(load.brake);
    s.speed = s.speed > 0 ? Math.max(0, s.speed - 1.2) : Math.max(-6, s.speed - 0.3);
  } else s.speed = s.speed > 0 ? Math.max(0, s.speed - 0.18) : Math.min(0, s.speed + 0.18);
  const off = cargaOffRoad(s.x, s.y);
  if (off > CARGA.road) {
    s.speed = Math.min(s.speed, 9);
    if (s.speed > 4) hurt(1);
  }
  // Quanto mais rápido, mais aberta a curva; curva fechada em velocidade joga a carga.
  s.heading =
    (s.heading + Math.trunc(s.steer * Math.min(Math.abs(s.speed), 13) * (s.speed < 0 ? -0.9 : 0.9)) + 4096) %
    4096;
  // Volante solto, quase alinhado com a rua: o caminhão termina de se endireitar sozinho.
  if (!s.steer && s.speed > 4) {
    const d = ((s.heading + 512) % 1024) - 512;
    if (Math.abs(d) <= 110) s.heading = (s.heading - Math.max(-8, Math.min(8, d)) + 4096) % 4096;
  }
  if (Math.abs(s.steer) >= 3 && s.speed > 17) hurt(load.turn);
  const [nx, ny] = [s.x + cos(s.heading) * s.speed, s.y + sin(s.heading) * s.speed];
  if (cargaOffRoad(nx, ny) > CARGA.curb) {
    if (!s.crashed && Math.abs(s.speed) > 6) {
      hurt(load.crash);
      s.crashed = 30;
    }
    s.speed = 0;
  } else [s.x, s.y] = [nx, ny];
  const [tx, ty] = p.stops[s.stage as 0 | 1]!;
  const near = Math.abs(s.x - tx) <= CARGA.stop && Math.abs(s.y - ty) <= CARGA.stop;
  s.held = near && Math.abs(s.speed) < 0.5 ? s.held + 1 : 0;
  if (s.held >= CARGA.hold) {
    s.held = 0;
    s.stage = (s.stage + 1) as 1 | 2;
  }
  s.done = s.stage === 2 || s.tick >= CARGA.seconds * 30;
}

/** Toques: [passo, volante de -4 a 4, pedal -1/0/1] a cada mudança; o último é [passo final, 0, 9]. */
export const carga: ArcadeGame<CargaPublic, null> = {
  id: 'carga',
  title: 'Rota da Carga',
  building: 'fabrica',
  grade: 5,
  landscape: true,
  minSeconds: 15,
  maxSeconds: CARGA.seconds + 10,
  setup(r, level) {
    const max = CARGA.blocks;
    // Pontos no meio de uma quadra de rua horizontal, para sempre haver onde encostar.
    const spot = (): Spot => [roll(r, max) * 1000 + 500, roll(r, max + 1) * 1000];
    const far = ([a, b]: Spot, [c, d]: Spot) => Math.abs(a - c) + Math.abs(b - d);
    const [lo, hi] = (
      [
        [3000, 5000],
        [4000, 7000],
        [4000, 9000],
        [4000, 9000],
        [5000, 9000],
      ] as const
    )[level - 1]!;
    const from = (o: Spot): Spot => {
      for (;;) {
        const s = spot();
        if (far(o, s) >= lo && far(o, s) <= hi) return s;
      }
    };
    const a = spot();
    const b = from(a);
    return {
      pub: {
        load: pick(
          r,
          ([['tabua'], ['tabua', 'trigo'], ['trigo', 'vidro'], ['vidro', 'ovos'], ['ovos']] as CargaLoad[][])[
            level - 1
          ]!,
        ),
        start: { x: a[0], y: a[1], heading: b[0] >= a[0] ? 0 : 2048 },
        stops: [b, from(b)],
      },
      secret: null,
    };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, 4000);
    const s = cargaStart(pub);
    let last = 0;
    list.forEach((m, i) => {
      const [t, steer, pedal] = tuple(m, [
        [last, CARGA.seconds * 30],
        [-4, 4],
        [-1, 9],
      ]) as [number, number, number];
      if ((pedal === 9) !== (i === list.length - 1) || (pedal > 1 && pedal !== 9))
        throw new BadPlay('pedal inválido');
      while (s.tick < t && !s.done) cargaTick(pub, s);
      if (s.done && pedal !== 9) throw new BadPlay('comando depois do fim');
      if (pedal !== 9) [s.steer, s.pedal] = [steer, pedal];
      last = t;
    });
    const seconds = Math.round(s.tick / 30);
    const delivered = s.stage === 2;
    const [a, b, c] = [[pub.start.x, pub.start.y] as Spot, ...pub.stops];
    const way = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(b[0] - c[0]) + Math.abs(b[1] - c[1]);
    // Tempo cheio até 1,6 vez o de um motorista a 14 por passo; dali em diante cai aos poucos.
    const good = (way / 14 / 30) * 1.6 + 8;
    const time = Math.max(0, Math.min(1, 1 - (seconds - good) / good));
    return {
      score: delivered ? clampScore((s.cargo / 1000) * 75 + time * 25) : s.stage === 1 ? 20 : 0,
      playMs: s.tick * CARGA.tickMs,
      summary: { cargo: Math.round(s.cargo / 10), seconds, delivered: delivered ? 1 : 0 },
    };
  },
};
