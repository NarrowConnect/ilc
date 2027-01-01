import type { arcade } from '@nd/shared';
import { useEffect, useRef } from 'react';
import { play } from './effects';
import { isHymn, startCut, startHymn, type HymnId } from './hymn';
import { getPrefs, liveBus, onPrefs, onWake, pen, type Bus, type Pen } from './engine';

/** Som de fundo: camadas contínuas (vento, mar, máquina) e acontecimentos soltos (pássaro, trovão). */
interface Layer {
  filter: BiquadFilterType;
  f: number;
  q?: number;
  vol: number;
  /** Sobe e desce: voltas por segundo e força, de 0 a 1. */
  sway?: [number, number];
}
interface Happening {
  /** Intervalo entre um e outro, em segundos. */
  every: [number, number];
  make: (p: Pen, at: number) => void;
}
interface Scene {
  layers: Layer[];
  /** Zumbido de motor ou lâmpada: frequência e volume. */
  hum?: [number, number];
  events: Happening[];
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const wind = (vol: number, f = 420): Layer => ({ filter: 'lowpass', f, vol, sway: [0.11, 0.55] });
const sea: Layer = { filter: 'lowpass', f: 620, vol: 0.03, sway: [0.13, 0.85] };
const room = (vol = 0.012): Layer => ({ filter: 'lowpass', f: 260, vol });
const crowd = (vol: number): Layer => ({ filter: 'bandpass', f: 520, q: 1.1, vol, sway: [0.6, 0.4] });

const bird: Happening = {
  every: [3, 9],
  make: ({ note }, at) => {
    const f = rnd(2300, 3700);
    for (let i = 0, n = 2 + Math.floor(rnd(0, 4)); i < n; i++)
      note(f * rnd(0.94, 1.06), at + i * rnd(0.11, 0.16), 0.09, 'sine', 0.018, f * rnd(1.12, 1.3));
  },
};
const cricket: Happening = {
  every: [0.7, 1.5],
  make: ({ note }, at) => {
    for (let i = 0; i < 4; i++) note(4300, at + i * 0.055, 0.035, 'sine', 0.011);
  },
};
const owl: Happening = {
  every: [14, 30],
  make: ({ note }, at) => {
    note(400, at, 0.28, 'sine', 0.03, 370);
    note(395, at + 0.45, 0.6, 'sine', 0.035, 340);
  },
};
const car: Happening = {
  every: [6, 15],
  make: ({ hiss, note }, at) => {
    hiss(260, at, 3.2, 0.045, { to: 170 });
    note(88, at, 3, 'triangle', 0.022, 66);
  },
};
const horn: Happening = {
  every: [18, 40],
  make: ({ note }, at) => [330, 415].forEach((f) => note(f, at, 0.22, 'triangle', 0.012)),
};
const bell: Happening = {
  every: [35, 70],
  make: ({ note }, at) => [523, 1046, 1410].forEach((f, i) => note(f, at, 2.6, 'sine', 0.022 / (i + 1))),
};
const hammer: Happening = {
  every: [2.5, 6],
  make: ({ note, hiss }, at) => {
    for (let i = 0, n = 2 + Math.floor(rnd(0, 3)); i < n; i++) {
      hiss(1800, at + i * 0.34, 0.05, 0.05);
      note(720, at + i * 0.34, 0.09, 'triangle', 0.02);
    }
  },
};
const press: Happening = {
  every: [1.9, 2.1],
  make: ({ note, hiss }, at) => {
    note(82, at, 0.2, 'triangle', 0.06, 48);
    hiss(2600, at + 0.5, 0.32, 0.022, { type: 'highpass' });
    note(980, at + 1.1, 0.07, 'triangle', 0.012);
  },
};
const clock: Happening = {
  every: [1, 1],
  make: ({ note }, at) => {
    note(1900, at, 0.02, 'square', 0.006);
    note(1500, at + 0.5, 0.02, 'square', 0.004);
  },
};
const paper: Happening = {
  every: [4, 10],
  make: ({ hiss }, at) => hiss(3200, at, rnd(0.18, 0.4), 0.014, { to: 2200, q: 0.5 }),
};
const crackle: Happening = {
  every: [0.55, 1.4],
  make: ({ hiss }, at) => {
    for (let i = 0, t = at; i < 4; i++, t += rnd(0.03, 0.2)) hiss(rnd(1200, 3200), t, 0.02, 0.06, { q: 2 });
  },
};
/** Seta do carro: liga por alguns segundos e apaga. */
const blinker: Happening = {
  every: [7, 13],
  make: ({ note }, at) => {
    for (let i = 0; i < 6; i++) note(i % 2 ? 1050 : 1350, at + i * 0.36, 0.022, 'square', 0.012);
  },
};
/** Sinal de parada pedido por um passageiro. */
const stopBell: Happening = {
  every: [14, 28],
  make: ({ note }, at) => [1047, 2889].forEach((f, i) => note(f, at, 0.5, 'sine', 0.022 / (i * 2 + 1))),
};
const heartbeat: Happening = {
  every: [1.1, 1.1],
  make: ({ note }, at) => note(988, at, 0.07, 'sine', 0.009),
};
const steps: Happening = {
  every: [5, 11],
  make: ({ hiss }, at) => {
    for (let i = 0; i < 5; i++) hiss(900, at + i * 0.42, 0.045, 0.03, { q: 1.5 });
  },
};
const farSiren: Happening = {
  every: [12, 24],
  make: ({ note }, at) => {
    for (let i = 0; i < 6; i++) note(i % 2 ? 494 : 622, at + i * 0.42, 0.42, 'sine', 0.009);
  },
};
/** Compressor do caminhão de lixo. */
const crusher: Happening = {
  every: [8, 16],
  make: ({ note, hiss }, at) => {
    note(170, at, 1.3, 'sawtooth', 0.012, 235);
    hiss(2600, at + 1.35, 0.35, 0.03, { to: 1300 });
  },
};
const lorry: Happening = {
  every: [5, 11],
  make: ({ hiss, note }, at) => {
    hiss(620, at, 2.4, 0.05, { to: 360 });
    note(120, at, 2.2, 'sawtooth', 0.01, 88);
  },
};
const typing: Happening = {
  every: [3, 8],
  make: ({ hiss }, at) => {
    for (let i = 0, t = at; i < 7; i++, t += rnd(0.08, 0.2)) hiss(2600, t, 0.025, 0.018, { q: 2 });
  },
};
const voice: Happening = {
  every: [1.5, 5],
  make: ({ note }, at) => {
    const f = rnd(150, 290);
    for (let i = 0, t = at; i < 4; i++, t += rnd(0.12, 0.2))
      note(f * rnd(0.9, 1.15), t, 0.13, 'triangle', 0.012, f * rnd(0.85, 1.1));
  },
};
const bubble: Happening = {
  every: [0.8, 3],
  make: ({ note }, at) => {
    const f = rnd(380, 720);
    note(f, at, 0.08, 'sine', 0.025, f * 1.7);
  },
};
const drip: Happening = {
  every: [3, 8],
  make: ({ note }, at) => {
    note(1100, at, 0.06, 'sine', 0.025, 1900);
    note(1100, at + 0.24, 0.05, 'sine', 0.008, 1900);
  },
};
const creak: Happening = {
  every: [12, 26],
  make: ({ note }, at) => note(130, at, 0.7, 'sawtooth', 0.008, 175),
};
const sweep: Happening = {
  every: [3.2, 3.2],
  make: ({ note }, at) => note(1240, at, 0.9, 'sine', 0.02, 1190),
};
const radio: Happening = {
  every: [7, 16],
  make: ({ hiss, note }, at) => {
    hiss(1900, at, 0.5, 0.014, { q: 3 });
    note(1500, at + 0.55, 0.07, 'sine', 0.012);
  },
};
const guns: Happening = {
  every: [4, 11],
  make: ({ hiss, note }, at) => {
    for (let i = 0, n = 1 + Math.floor(rnd(0, 3)); i < n; i++) {
      const t = at + i * rnd(0.35, 0.8);
      hiss(150, t, 1.1, 0.11, { type: 'lowpass', to: 55 });
      note(62, t, 0.6, 'sine', 0.06, 34);
    }
  },
};
const drums: Happening = {
  every: [16, 28],
  make: ({ note }, at) =>
    [0, 0.5, 0.75, 1, 1.5].forEach((t) => note(92, at + t, 0.22, 'triangle', 0.035, 62)),
};
const thunder: Happening = {
  every: [9, 22],
  make: ({ hiss }, at) => {
    hiss(420, at, 0.3, 0.09, { type: 'lowpass', to: 160 });
    hiss(170, at + 0.15, 3.2, 0.14, { type: 'lowpass', to: 55 });
  },
};

export type SceneId =
  | 'silencio'
  | 'cidadeDia'
  | 'cidadeNoite'
  | 'rua'
  | 'praca'
  | 'campo'
  | 'feira'
  | 'obra'
  | 'fabrica'
  | 'reparticao'
  | 'sala'
  | 'laboratorio'
  | 'agua'
  | 'radar'
  | 'arquivo'
  | 'onibus'
  | 'taxi'
  | 'estrada'
  | 'cruzamento'
  | 'madrugada'
  | 'incendio'
  | 'hospital'
  | 'doca'
  | 'guerra'
  | 'guerraSeca'
  | 'guerraChuva'
  | 'guerraNeve'
  | 'batalha';
export const SCENES: Record<SceneId, Scene> = {
  silencio: { layers: [], events: [] },
  cidadeDia: {
    layers: [wind(0.022), { filter: 'lowpass', f: 170, vol: 0.05 }],
    events: [bird, bird, car, horn, bell],
  },
  cidadeNoite: {
    layers: [wind(0.02, 300), { filter: 'lowpass', f: 140, vol: 0.035 }],
    events: [cricket, cricket, owl, { ...car, every: [18, 35] }],
  },
  rua: {
    layers: [wind(0.018), { filter: 'lowpass', f: 210, vol: 0.06 }],
    events: [{ ...car, every: [2.5, 6] }, horn, bird],
  },
  praca: { layers: [wind(0.026)], events: [bird, bird, voice] },
  campo: { layers: [wind(0.045, 520)], events: [bird, { ...bird, every: [8, 18] }] },
  feira: { layers: [crowd(0.045), wind(0.012)], events: [voice, voice, voice, bird] },
  obra: { layers: [wind(0.02), { filter: 'lowpass', f: 200, vol: 0.04 }], events: [hammer, car] },
  fabrica: {
    layers: [{ filter: 'bandpass', f: 320, q: 0.7, vol: 0.03, sway: [1, 0.35] }],
    hum: [58, 0.014],
    events: [press, { ...hammer, every: [7, 15] }],
  },
  reparticao: { layers: [room(0.02), crowd(0.012)], events: [typing, paper, { ...voice, every: [5, 12] }] },
  sala: { layers: [room(0.018)], events: [clock, paper] },
  laboratorio: {
    layers: [room(0.016)],
    hum: [118, 0.006],
    events: [bubble, bubble, { ...bubble, every: [2, 6] }],
  },
  agua: {
    layers: [{ filter: 'bandpass', f: 900, q: 0.6, vol: 0.03, sway: [0.23, 0.45] }, wind(0.015)],
    events: [bird, drip],
  },
  radar: { layers: [room(0.024)], hum: [98, 0.008], events: [sweep, radio] },
  arquivo: { layers: [room(0.03)], hum: [62, 0.012], events: [drip, creak, { ...paper, every: [9, 20] }] },
  onibus: {
    layers: [{ filter: 'bandpass', f: 420, q: 0.6, vol: 0.035, sway: [0.31, 0.3] }],
    hum: [92, 0.012],
    events: [stopBell, { ...voice, every: [4, 10] }],
  },
  taxi: {
    layers: [{ filter: 'bandpass', f: 480, q: 0.6, vol: 0.03, sway: [0.21, 0.35] }],
    hum: [104, 0.009],
    events: [blinker, radio, { ...horn, every: [14, 30] }],
  },
  estrada: { layers: [wind(0.04, 560), { filter: 'lowpass', f: 240, vol: 0.04 }], events: [lorry, bird] },
  cruzamento: {
    layers: [
      { filter: 'lowpass', f: 260, vol: 0.05 },
      { filter: 'bandpass', f: 560, q: 0.8, vol: 0.02, sway: [0.17, 0.5] },
    ],
    events: [{ ...car, every: [2.5, 6] }, { ...horn, every: [5, 13] }, voice],
  },
  madrugada: {
    layers: [wind(0.022, 340)],
    events: [crusher, { ...cricket, every: [1.6, 3.4] }, { ...bird, every: [7, 15] }],
  },
  incendio: {
    layers: [
      { filter: 'bandpass', f: 1700, q: 0.4, vol: 0.022, sway: [0.4, 0.25] },
      { filter: 'lowpass', f: 420, vol: 0.05, sway: [0.7, 0.4] },
    ],
    events: [crackle, crackle, farSiren],
  },
  hospital: { layers: [room(0.022), crowd(0.012)], events: [heartbeat, steps, { ...voice, every: [6, 14] }] },
  doca: {
    layers: [wind(0.02), sea],
    events: [{ ...lorry, every: [9, 18] }, { ...hammer, every: [8, 16] }, voice],
  },
  guerra: { layers: [wind(0.045, 380), sea], events: [drums, { ...bird, every: [14, 30] }] },
  guerraSeca: { layers: [wind(0.07, 560), sea], events: [drums] },
  guerraChuva: {
    layers: [{ filter: 'highpass', f: 1500, vol: 0.022 }, wind(0.05, 380), sea],
    events: [thunder, drums],
  },
  guerraNeve: {
    layers: [{ filter: 'bandpass', f: 620, q: 2.2, vol: 0.05, sway: [0.09, 0.8] }, sea],
    events: [drums],
  },
  batalha: { layers: [wind(0.05, 380), sea], events: [guns, drums] },
};

/** Fundo de cada mini jogo. */
export const GAME_SCENES: Record<arcade.ArcadeId, SceneId> = {
  fronteira: 'reparticao',
  obras: 'obra',
  feira: 'feira',
  baloes: 'praca',
  corrida: 'rua',
  carga: 'estrada',
  dados: 'laboratorio',
  rede: 'agua',
  bau: 'doca',
  preco: 'feira',
  contradicao: 'sala',
  campo: 'campo',
  mistura: 'laboratorio',
  ponte: 'agua',
  linha: 'fabrica',
  banco: 'reparticao',
  acordo: 'sala',
  radar: 'radar',
  pistas: 'cidadeDia',
  transito: 'cruzamento',
  fumaca: 'incendio',
  vistoria: 'fabrica',
  coleta: 'madrugada',
  separacao: 'fabrica',
  plantao: 'hospital',
  raiox: 'laboratorio',
  trajeto: 'praca',
  ponto: 'onibus',
  indicacao: 'taxi',
  troco: 'taxi',
};
export const cityScene = (hour: number): SceneId => (hour >= 6 && hour < 18.5 ? 'cidadeDia' : 'cidadeNoite');
/** Com batalha no mapa, ouve-se a artilharia; sem ela, o tempo da temporada. */
export const warScene = (theme: string | undefined, battles: number): SceneId =>
  battles
    ? 'batalha'
    : theme === 'tempestades'
      ? 'guerraChuva'
      : theme === 'inverno'
        ? 'guerraNeve'
        : theme === 'estiagem'
          ? 'guerraSeca'
          : 'guerra';

/** Fundo de cada serviço militar (doc 49). */
export const SERVICE_SCENES: Record<string, SceneId> = {
  mantimentos: 'campo',
  manutencao: 'fabrica',
  acampamento: 'obra',
  cozinha: 'feira',
  guarda: 'cidadeNoite',
  patrulha: 'campo',
  radio: 'radar',
  socorros: 'campo',
  trincheira: 'batalha',
  recrutas: 'guerra',
  ponte: 'agua',
  reconhecimento: 'campo',
  resgate: 'rua',
  mapa: 'sala',
  fortificacao: 'obra',
  civis: 'rua',
  revista: 'guerra',
  cerimonia: 'praca',
  exercicio: 'fabrica',
  ajuda: 'campo',
};

/** Liga uma cena num canal. `fill` agenda o que acontece até tantos segundos à frente. */
export function startScene(b: Bus, id: SceneId) {
  const scene: Scene = SCENES[id];
  const out = b.ctx.createGain();
  const t0 = b.ctx.currentTime;
  out.gain.setValueAtTime(0.0001, t0);
  out.gain.exponentialRampToValueAtTime(1, t0 + 1.2);
  out.connect(b.ambient);
  const live: AudioScheduledSourceNode[] = [];
  for (const l of scene.layers) {
    const s = b.ctx.createBufferSource();
    s.buffer = b.noise;
    s.loop = true;
    const w = b.ctx.createBiquadFilter();
    w.type = l.filter;
    w.frequency.value = l.f;
    w.Q.value = l.q ?? 0.5;
    const g = b.ctx.createGain();
    g.gain.value = l.vol;
    s.connect(w).connect(g).connect(out);
    s.start(t0, Math.random() * 2);
    live.push(s);
    if (l.sway) {
      const o = b.ctx.createOscillator();
      const k = b.ctx.createGain();
      o.frequency.value = l.sway[0];
      k.gain.value = l.vol * l.sway[1];
      o.connect(k).connect(g.gain);
      o.start(t0);
      live.push(o);
    }
  }
  if (scene.hum) {
    const o = b.ctx.createOscillator();
    const g = b.ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = scene.hum[0];
    g.gain.value = scene.hum[1];
    o.connect(g).connect(out);
    o.start(t0);
    live.push(o);
  }
  const p = pen(b, out);
  const next = scene.events.map((e) => t0 + rnd(0.2, e.every[1] * 0.6));
  const fill = (ahead: number) => {
    const now = b.ctx.currentTime;
    scene.events.forEach((e, i) => {
      // Depois de uma pausa longa, retoma daqui em vez de despejar o atrasado.
      next[i] = Math.max(next[i]!, now);
      while (next[i]! < now + ahead) {
        e.make(p, next[i]! - now);
        next[i]! += rnd(...e.every);
      }
    });
  };
  const stop = () => {
    const t = b.ctx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setTargetAtTime(0.0001, t, 0.25);
    live.forEach((s) => s.stop(t + 1.5));
    setTimeout(() => out.disconnect(), 1700);
  };
  return { fill, stop };
}

/** Quem abriu por último manda: o jogo por cima do Mundo cala a cidade. */
type Background = SceneId | HymnId;
const stack: { id: Background }[] = [];
let playing: { id: Background; stop: () => void; fill: (n: number) => void } | null = null;
/** Trecho da promoção no ar: nenhum fundo toca, seja qual for a tela aberta depois. */
let hushed = 0;
let timer: ReturnType<typeof setInterval> | undefined;
function sync() {
  const p = getPrefs();
  const b = liveBus();
  const top = stack.at(-1)?.id;
  const want = !hushed && p.on && (isHymn(top) ? p.music : p.ambient) ? top : undefined;
  // Suspenso (fora do app): a cena fica como está e volta sozinha.
  if (!b && playing && want === playing.id) return;
  if (playing && playing.id !== want) {
    playing.stop();
    playing = null;
    clearInterval(timer);
  }
  if (!b || !want || want === 'silencio' || playing) return;
  playing = { id: want, ...(isHymn(want) ? startHymn(b, want) : startScene(b, want)) };
  playing.fill(1.6);
  timer = setInterval(() => liveBus() && playing?.fill(1.6), 1000);
}
onWake(sync);
onPrefs(sync);
/** Som de fundo enquanto o componente estiver na tela. Nulo não muda nada. */
export function useAmbient(id: Background | null) {
  const me = useRef<{ id: Background } | null>(null);
  useEffect(() => {
    if (!id) return;
    // Trocar de cena (anoiteceu, começou batalha) não passa por cima de quem abriu depois.
    if (me.current) me.current.id = id;
    else stack.push((me.current = { id }));
    sync();
  }, [id]);
  const off = !id;
  useEffect(() => {
    if (off) return;
    return () => {
      if (me.current) stack.splice(stack.indexOf(me.current), 1);
      me.current = null;
      setTimeout(sync, 0);
    };
  }, [off]);
}
/** Promoção: 15 segundos do hino, com o fundo calado. Fechar a janela antes cala aos poucos. */
export function useHymnCut(on: boolean) {
  useEffect(() => {
    if (!on) return;
    let mine = false;
    const free = () => {
      if (mine) hushed--;
      mine = false;
      sync();
    };
    const instead = () => {
      free();
      play('promocao');
    };
    const halt = startCut(instead, free);
    if (!halt) {
      play('promocao');
      return;
    }
    mine = true;
    hushed++;
    sync();
    return () => {
      halt();
      free();
    };
  }, [on]);
}
/** A cena que toca agora, para a conferência. */
export const nowPlaying = () => playing?.id ?? null;

/** Motor do caminhão, do ônibus e do táxi: o tom sobe com a velocidade. `set(null)` cala. */
export function motor() {
  let on: { o: OscillatorNode; g: GainNode; b: Bus } | null = null;
  return {
    set(speed: number | null) {
      const b = liveBus();
      if (!on) {
        if (speed === null || !b || !getPrefs().on) return;
        const o = b.ctx.createOscillator();
        const w = b.ctx.createBiquadFilter();
        const g = b.ctx.createGain();
        o.type = 'sawtooth';
        w.type = 'lowpass';
        // O alto-falante do celular não faz o grave: são os harmônicos que contam que há um motor.
        w.frequency.value = 900;
        g.gain.value = 0;
        o.connect(w).connect(g).connect(b.fx);
        o.start();
        on = { o, g, b };
      }
      const t = on.b.ctx.currentTime;
      const quiet = speed === null || !getPrefs().on;
      on.g.gain.setTargetAtTime(quiet ? 0 : 0.035 + (speed ?? 0) * 0.03, t, 0.08);
      if (speed !== null) on.o.frequency.setTargetAtTime(46 + speed * 74, t, 0.12);
    },
    stop() {
      on?.o.stop(on.b.ctx.currentTime + 0.05);
      on = null;
    },
  };
}
