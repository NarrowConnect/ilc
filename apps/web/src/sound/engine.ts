import { useSyncExternalStore } from 'react';

/**
 * Som do aplicativo (doc 44): tudo é feito na hora pelo próprio aparelho, sem arquivo para baixar.
 * A exceção é o hino (`hymn.ts`), que é uma gravação.
 * Dois canais, efeitos e ambiente, passam por um volume geral e por um limitador.
 */
export interface SoundPrefs {
  /** Chave geral. */
  on: boolean;
  /** Som de fundo do Mundo, do Conflito e dos jogos. */
  ambient: boolean;
  /** O hino na entrada, no Governo e na promoção. */
  music: boolean;
  /** Toques em botões, abas e janelas. */
  touch: boolean;
  /** Tremor do aparelho nos momentos importantes e nos jogos. Não depende da chave geral do som. */
  vibrate: boolean;
  /** De 0 a 1. */
  volume: number;
}
const KEY = 'nd_som';
/** Escolha antiga, de quando só o Infiltrados tinha som. */
const OLD_KEY = 'nd_som_infiltrados';
const DEFAULTS: SoundPrefs = {
  on: true,
  ambient: true,
  music: true,
  touch: true,
  vibrate: true,
  volume: 0.7,
};
export function readPrefs(store: Pick<Storage, 'getItem'>): SoundPrefs {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return { ...DEFAULTS, on: store.getItem(OLD_KEY) !== '0' };
    const p = JSON.parse(raw) as Partial<SoundPrefs>;
    const flag = (k: 'on' | 'ambient' | 'music' | 'touch' | 'vibrate') =>
      typeof p[k] === 'boolean' ? p[k] : DEFAULTS[k];
    const v = typeof p.volume === 'number' && p.volume >= 0 && p.volume <= 1 ? p.volume : DEFAULTS.volume;
    return {
      on: flag('on'),
      ambient: flag('ambient'),
      music: flag('music'),
      touch: flag('touch'),
      vibrate: flag('vibrate'),
      volume: v,
    };
  } catch {
    return DEFAULTS;
  }
}
let prefs = typeof localStorage === 'undefined' ? DEFAULTS : readPrefs(localStorage);
const subs = new Set<() => void>();
export const getPrefs = () => prefs;
export const onPrefs = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export const usePrefs = () => useSyncExternalStore(onPrefs, getPrefs);
export function setPrefs(p: Partial<SoundPrefs>) {
  prefs = { ...prefs, ...p };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Sem armazenamento, a escolha vale até fechar o app.
  }
  if (bus) bus.master.gain.setTargetAtTime(prefs.volume, bus.ctx.currentTime, 0.03);
  subs.forEach((f) => f());
}

export interface Bus {
  ctx: BaseAudioContext;
  master: GainNode;
  fx: GainNode;
  ambient: GainNode;
  /** Chiado pronto, para vento, mar, chuva e batidas. */
  noise: AudioBuffer;
}
export function makeBus(ctx: BaseAudioContext, volume: number): Bus {
  const master = ctx.createGain();
  master.gain.value = volume;
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -14;
  limit.ratio.value = 8;
  master.connect(limit).connect(ctx.destination);
  const fx = ctx.createGain();
  const ambient = ctx.createGain();
  // Medido para alto-falante de celular: o fundo fica bem abaixo dos efeitos.
  fx.gain.value = 2.2;
  ambient.gain.value = 3;
  fx.connect(master);
  ambient.connect(master);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return { ctx, master, fx, ambient, noise };
}

let bus: (Bus & { ctx: AudioContext }) | null = null;
/** O canal, só quando o aparelho já deixou tocar. */
export const liveBus = () => (bus?.ctx.state === 'running' ? bus : null);
const wakes = new Set<() => void>();
export const onWake = (f: () => void) => {
  wakes.add(f);
  return () => void wakes.delete(f);
};
/** O navegador só libera som depois de um toque: chamar dentro de um. */
export function wakeSound() {
  if (!prefs.on || document.hidden) return;
  try {
    if (!bus) {
      const ctx = new AudioContext();
      bus = { ...makeBus(ctx, prefs.volume), ctx };
      ctx.addEventListener('statechange', () => wakes.forEach((f) => f()));
      if (ctx.state === 'running') wakes.forEach((f) => f());
    }
    if (bus!.ctx.state !== 'running') void bus!.ctx.resume().catch(() => {});
  } catch {
    bus = null;
  }
}
if (typeof document !== 'undefined') {
  // Fora do app, silêncio e nenhum gasto de bateria.
  document.addEventListener('visibilitychange', () => {
    if (!bus) return;
    if (document.hidden) void bus.ctx.suspend().catch(() => {});
    else if (prefs.on) void bus.ctx.resume().catch(() => {});
  });
  for (const e of ['pointerup', 'keydown'] as const) window.addEventListener(e, wakeSound, true);
}

/** Uma nota: começa em `at` segundos, dura `len`, e pode deslizar até `to`. */
export interface Pen {
  note(f: number, at: number, len: number, wave?: OscillatorType, vol?: number, to?: number): void;
  /** Batida de chiado filtrado: caixa, trovão, vapor, passos. */
  hiss(
    f: number,
    at: number,
    len: number,
    vol: number,
    o?: { to?: number; q?: number; type?: BiquadFilterType },
  ): void;
}
export function pen(b: Bus, out: AudioNode): Pen {
  const shape = (t: number, len: number, vol: number) => {
    const g = b.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, len / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(out);
    return g;
  };
  return {
    note(f, at, len, wave = 'triangle', vol = 0.16, to = f) {
      const t = b.ctx.currentTime + at;
      const o = b.ctx.createOscillator();
      o.type = wave;
      o.frequency.setValueAtTime(f, t);
      if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
      o.connect(shape(t, len, vol));
      o.start(t);
      o.stop(t + len + 0.02);
    },
    hiss(f, at, len, vol, { to = f, q = 0.8, type = 'bandpass' } = {}) {
      const t = b.ctx.currentTime + at;
      const s = b.ctx.createBufferSource();
      s.buffer = b.noise;
      s.loop = true;
      const w = b.ctx.createBiquadFilter();
      w.type = type;
      w.Q.value = q;
      w.frequency.setValueAtTime(f, t);
      if (to !== f) w.frequency.exponentialRampToValueAtTime(to, t + len);
      s.connect(w).connect(shape(t, len, vol));
      s.start(t, Math.random() * 2);
      s.stop(t + len + 0.02);
    },
  };
}
