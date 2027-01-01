import type { arcade } from '@nd/shared';
import { useEffect, useRef } from 'react';
import type { Praise } from '../arcade/praise';
import { play, SOUNDS } from './effects';
import { getPrefs, liveBus, pen, wakeSound, type Pen } from './engine';

/**
 * Acerto e erro dentro das partidas (doc 44, seção 8). Cada jogo acerta com o material dele, a melodia
 * diz o quanto a jogada chegou perto do perfeito, e acertos seguidos sobem de tom.
 */
type Strike = (p: Pen, f: number, at: number) => void;
export const VOICES = {
  suave: ({ note }, f, at) => note(f, at, 0.17, 'sine', 0.13),
  /** Folha e carimbo: repartição, prova, delegacia. */
  papel: ({ note, hiss }, f, at) => {
    hiss(2600, at, 0.05, 0.1);
    note(f, at, 0.15, 'triangle', 0.12);
  },
  /** Tábua e caixote. */
  madeira: ({ note, hiss }, f, at) => {
    hiss(1100, at, 0.03, 0.2);
    note(f, at, 0.16, 'sine', 0.16);
    note(f * 3, at, 0.04, 'sine', 0.04);
  },
  /** Peça de metal na linha de montagem. */
  metal: ({ note }, f, at) => {
    note(f, at, 0.2, 'triangle', 0.11);
    note(f * 2.4, at, 0.11, 'triangle', 0.035);
  },
  /** Sineta de ônibus e bicicleta. */
  sineta: ({ note }, f, at) => {
    note(f, at, 0.34, 'sine', 0.1);
    note(f * 2.76, at, 0.16, 'sine', 0.03);
  },
  agua: ({ note, hiss }, f, at) => {
    note(f * 0.6, at, 0.13, 'sine', 0.15, f);
    hiss(2400, at, 0.16, 0.06, { to: 900 });
  },
  /** Saco e tampa de lixeira. */
  lixeira: ({ note, hiss }, f, at) => {
    hiss(700, at, 0.08, 0.26, { to: 350 });
    note(f, at, 0.15, 'triangle', 0.12);
  },
  /** Moedas na mão. */
  dinheiro: ({ note }, f, at) => {
    note(f * 1.5, at, 0.05, 'triangle', 0.07);
    note(f * 2, at + 0.035, 0.2, 'triangle', 0.08);
  },
  /** Aparelho: radar, raio-X e painel de dados. */
  aparelho: ({ note }, f, at) => note(f, at, 0.1, 'square', 0.09),
} satisfies Record<string, Strike>;
export type Voice = keyof typeof VOICES;

/** De que material é o acerto de cada jogo. */
export const GAME_VOICES: Record<arcade.ArcadeId, Voice> = {
  fronteira: 'papel',
  obras: 'madeira',
  feira: 'suave',
  baloes: 'suave',
  corrida: 'suave',
  carga: 'madeira',
  dados: 'aparelho',
  rede: 'agua',
  bau: 'madeira',
  preco: 'dinheiro',
  contradicao: 'papel',
  campo: 'suave',
  mistura: 'suave',
  ponte: 'metal',
  linha: 'metal',
  banco: 'dinheiro',
  acordo: 'papel',
  radar: 'aparelho',
  pistas: 'papel',
  transito: 'sineta',
  fumaca: 'agua',
  vistoria: 'metal',
  coleta: 'lixeira',
  separacao: 'lixeira',
  plantao: 'suave',
  raiox: 'aparelho',
  trajeto: 'sineta',
  ponto: 'sineta',
  indicacao: 'sineta',
  troco: 'dinheiro',
};

/** Só o perfeito fecha no alto; o quase perfeito para uma nota antes, pedindo mais uma tentativa. */
export type How = Praise | 'certo';
const TUNES: Record<How, [f: number, at: number][]> = {
  certo: [
    [784, 0],
    [1047, 0.08],
  ],
  perfeito: [
    [784, 0],
    [1047, 0.07],
    [1319, 0.14],
    [1568, 0.21],
  ],
  quase: [
    [784, 0],
    [1047, 0.08],
    [1175, 0.17],
  ],
  bom: [
    [784, 0],
    [988, 0.09],
  ],
  pouco: [
    [784, 0],
    [698, 0.12],
  ],
};
/** Degraus dos acertos seguidos, em semitons. Para no oitavo: mais agudo que isso cansa. */
const STEPS = [0, 2, 4, 5, 7, 9, 11, 12];
export const lift = (run: number) => 2 ** (STEPS[Math.max(0, Math.min(STEPS.length - 1, run))]! / 12);

export function drawHit(p: Pen, voice: Voice, how: How, run: number) {
  const k = lift(run);
  for (const [f, at] of TUNES[how]) VOICES[voice](p, f * k, at);
  if (how === 'perfeito') p.note(2093 * k, 0.29, 0.45, 'sine', 0.06);
}
/** Quantos acertos seguidos depois deste: o "bom" segura o tom e o "foi por pouco" volta ao começo. */
export const nextRun = (run: number, how: How) => (how === 'pouco' ? 0 : how === 'bom' ? run : run + 1);

let voice: Voice = 'suave';
let run = 0;
/** Começa uma partida: material do jogo e tom de volta ao começo. */
export function startHits(game?: string) {
  voice = GAME_VOICES[game as arcade.ArcadeId] ?? 'suave';
  run = 0;
}
export function hit(how: How = 'certo') {
  const now = run;
  run = nextRun(run, how);
  if (!getPrefs().on || document.hidden) return;
  wakeSound();
  const b = liveBus();
  if (b) drawHit(pen(b, b.fx), voice, how, now);
}
/** Erro. Com `near`, faltou pouco de verdade na regra: soa leve, sem a buzina. */
export function miss(near = false) {
  run = 0;
  play(near ? 'porPouco' : 'erro');
}

/** Tique dos últimos segundos; os três finais são mais agudos. Nulo ou parado, fica quieto. */
export const tickSound = (left: number, from: number): keyof typeof SOUNDS | null =>
  left > 0 && left <= from ? (left <= 3 ? 'tiqueFinal' : 'tique') : null;
export function useLastSeconds(left: number | null, from = 10) {
  const said = useRef<number | null>(null);
  const now = left === null ? null : Math.ceil(left);
  useEffect(() => {
    if (now === null || said.current === now) return;
    said.current = now;
    const s = tickSound(now, from);
    if (s) play(s);
  }, [now, from]);
}
