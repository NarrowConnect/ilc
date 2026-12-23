import { useSyncExternalStore } from 'react';

/** Sons dos Infiltrados (doc 39, etapa 6), feitos na hora pelo próprio aparelho: sem arquivo para baixar. */
const KEY = 'nd_som_infiltrados';
let ctx: AudioContext | null = null;
let on = (() => {
  try {
    return localStorage.getItem(KEY) !== '0';
  } catch {
    return true;
  }
})();
const subs = new Set<() => void>();
export const soundStore = {
  subscribe: (f: () => void) => {
    subs.add(f);
    return () => void subs.delete(f);
  },
  get: () => on,
};
export const useSound = () => useSyncExternalStore(soundStore.subscribe, soundStore.get);
export function setSound(v: boolean) {
  on = v;
  try {
    localStorage.setItem(KEY, v ? '1' : '0');
  } catch {
    // Sem armazenamento, a escolha vale até fechar o app.
  }
  subs.forEach((f) => f());
  if (v) play('feita');
}
/** O navegador só libera som depois de um toque: chamar dentro de um. */
export function wakeSound() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  } catch {
    ctx = null;
  }
}

type Wave = OscillatorType;
/** Uma nota: começa em `at`, dura `len`, e pode deslizar até `to`. */
function note(f: number, at: number, len: number, wave: Wave = 'triangle', vol = 0.16, to = f) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = wave;
  o.frequency.setValueAtTime(f, t);
  if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + len + 0.02);
}
const SOUNDS = {
  papelGuarda: () => [392, 494, 587].forEach((f, i) => note(f, i * 0.14, 0.4)),
  papelInfiltrado: () => [233, 220, 175].forEach((f, i) => note(f, i * 0.2, 0.5, 'sawtooth', 0.07)),
  feita: () => [660, 880].forEach((f, i) => note(f, i * 0.09, 0.2)),
  pista: () => [784, 988, 1175].forEach((f, i) => note(f, i * 0.07, 0.28, 'sine', 0.13)),
  preso: () => {
    note(320, 0, 0.5, 'square', 0.07, 90);
    note(120, 0.06, 0.45, 'triangle', 0.2, 60);
  },
  sino: () =>
    [0, 0.5].forEach((t) => [880, 1320, 1760].forEach((f, i) => note(f, t, 1.1, 'sine', 0.14 / (i + 1)))),
  luzes: () => note(420, 0, 0.7, 'sawtooth', 0.06, 55),
  portas: () => [0, 0.12].forEach((t) => note(150, t, 0.16, 'square', 0.08, 70)),
  alarme: () => {
    note(620, 0, 0.32, 'square', 0.045, 880);
    note(880, 0.34, 0.32, 'square', 0.045, 620);
  },
  // Tarefas: curtos e baixos, porque se repetem muito.
  tecla: () => note(740, 0, 0.07, 'square', 0.03),
  certo: () => [784, 1047].forEach((f, i) => note(f, i * 0.07, 0.16, 'sine', 0.12)),
  erro: () => note(190, 0, 0.2, 'square', 0.05, 130),
  carimbo: () => note(140, 0, 0.13, 'triangle', 0.3, 55),
  pasta: () => note(300, 0, 0.09, 'triangle', 0.12, 190),
  chave: () => note(230, 0, 0.06, 'square', 0.06, 330),
  chiado: () => note(1500 + Math.random() * 900, 0, 0.05, 'sawtooth', 0.015),
  faisca: () => [0, 0.04, 0.09].forEach((t) => note(1900, t, 0.035, 'square', 0.035, 700)),
  voto: () => note(520, 0, 0.12, 'square', 0.05),
  venceu: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.15, 0.5)),
  perdeu: () => [392, 330, 262].forEach((f, i) => note(f, i * 0.22, 0.55)),
};
export type SpySound = keyof typeof SOUNDS;
export function play(s: SpySound) {
  if (!on || document.hidden) return;
  wakeSound();
  if (ctx?.state === 'running') SOUNDS[s]();
}
