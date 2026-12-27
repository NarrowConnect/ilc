import hino from './audio/hino.mp3?url';
import trecho from './audio/hino-promocao.mp3?url';
import { getPrefs, liveBus, type Bus } from './engine';

/**
 * Hino da Democracia Gerenciada (doc 44, seção 8): a única gravação do aplicativo, enviada pelo dono.
 * Os arquivos só são baixados quando vão tocar.
 */
export const HYMNS = {
  /** Tela de entrada. */
  hino: 0.5,
  /** Governo: mais baixo, para ler por cima. */
  hinoBaixo: 0.24,
} as const;
export type HymnId = keyof typeof HYMNS;
export const isHymn = (id: string | undefined): id is HymnId => !!id && id in HYMNS;
/** O trecho da promoção: os últimos 15 segundos, com o final. */
export const CUT_SECONDS = 15;

/** Onde o hino parou: sair e voltar continua dali, em vez de recomeçar toda vez. */
let resumeAt = 0;

/** Toca uma gravação. A função devolvida cala aos poucos e diz em que segundo parou. */
function record(b: Bus, url: string, vol: number, from: number, o: { end?: () => void; fail?: () => void }) {
  const { ctx } = b;
  let src: AudioBufferSourceNode | null = null;
  let out: GainNode | null = null;
  let began = 0;
  let gone = false;
  void fetch(url)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((data) => ctx.decodeAudioData(data))
    .then((buffer) => {
      if (gone) return;
      out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, ctx.currentTime);
      out.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + (from ? 0.8 : 0.03));
      src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(out).connect(b.master);
      src.onended = () => {
        out?.disconnect();
        if (!gone) o.end?.();
      };
      began = ctx.currentTime - from;
      src.start(0, from);
    })
    .catch(() => {
      if (!gone) o.fail?.();
    });
  return () => {
    gone = true;
    if (!src || !out) return from;
    const t = ctx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setTargetAtTime(0.0001, t, 0.3);
    src.stop(t + 1.6);
    return t - began;
  };
}

/** O hino como fundo de uma tela. Toca uma vez até o fim; só volta quando a tela for aberta de novo. */
export function startHymn(b: Bus, id: HymnId) {
  let over = false;
  const halt = record(b, hino, HYMNS[id], resumeAt, {
    end: () => {
      over = true;
      resumeAt = 0;
    },
  });
  return {
    fill: () => {},
    stop: () => {
      if (!over) resumeAt = halt();
    },
  };
}

/** Os 15 segundos da promoção. Nulo quando o hino está desligado; `fail` é para o som de sempre entrar. */
export function startCut(fail: () => void, end: () => void) {
  const b = liveBus();
  const p = getPrefs();
  if (!b || !p.on || !p.music) return null;
  return record(b, trecho, 0.6, 0, { end, fail });
}
