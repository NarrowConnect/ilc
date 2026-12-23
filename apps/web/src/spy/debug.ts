import type { TestReportContext } from '@nd/shared';

/** Registro do painel de teste (doc 39, seção 0.1). Fica no aparelho e só sai daqui junto de um relato. */
const lines: string[] = [];
const listeners = new Set<() => void>();
let ping: number | null = null;
let fps: string | null = null;
let shown: { lines: string[]; ping: number | null; fps: string | null } = { lines: [], ping, fps };

const changed = () => {
  shown = { lines: [...lines], ping, fps };
  listeners.forEach((f) => f());
};
export function spyLog(text: string) {
  lines.push(`${new Date().toLocaleTimeString('pt-BR')} ${text}`.slice(0, 200));
  if (lines.length > 40) lines.shift();
  changed();
}
export function setPing(ms: number | null) {
  ping = ms;
  changed();
}
/** Fluidez da ronda: agora, a média e o pior segundo. A última medição fica para o relato. */
export function setFps(text: string | null) {
  if (text === null) return;
  fps = text;
  changed();
}
export const debugStore = {
  subscribe: (f: () => void) => {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
  get: () => shown,
};

/** Anota os erros da tela enquanto o jogo está aberto. */
export function watchErrors() {
  const err = (e: ErrorEvent) => spyLog(`Erro: ${e.message}`);
  const rej = (e: PromiseRejectionEvent) =>
    spyLog(`Erro: ${e.reason instanceof Error ? e.reason.message : 'promessa rejeitada'}`);
  window.addEventListener('error', err);
  window.addEventListener('unhandledrejection', rej);
  return () => {
    window.removeEventListener('error', err);
    window.removeEventListener('unhandledrejection', rej);
  };
}

export const viewText = () =>
  `${innerWidth}x${innerHeight}, ${innerWidth > innerHeight ? 'deitada' : 'em pé'}, densidade ${devicePixelRatio}`;

export const reportContext = (screen: string): TestReportContext => ({
  screen,
  view: viewText().slice(0, 60),
  device: navigator.userAgent.slice(0, 300),
  ping,
  fps,
  log: [...lines],
});
