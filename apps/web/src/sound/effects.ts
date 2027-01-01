import { getPrefs, liveBus, pen, wakeSound, type Pen } from './engine';

/** Efeitos curtos: jogos, momentos e toques. */
export const SOUNDS = {
  papelGuarda: ({ note }) => [392, 494, 587].forEach((f, i) => note(f, i * 0.14, 0.4)),
  papelInfiltrado: ({ note }) => [233, 220, 175].forEach((f, i) => note(f, i * 0.2, 0.5, 'sawtooth', 0.07)),
  feita: ({ note }) => [660, 880].forEach((f, i) => note(f, i * 0.09, 0.2)),
  pista: ({ note }) => [784, 988, 1175].forEach((f, i) => note(f, i * 0.07, 0.28, 'sine', 0.13)),
  preso: ({ note }) => {
    note(320, 0, 0.5, 'square', 0.07, 90);
    note(120, 0.06, 0.45, 'triangle', 0.2, 60);
  },
  sino: ({ note }) =>
    [0, 0.5].forEach((t) => [880, 1320, 1760].forEach((f, i) => note(f, t, 1.1, 'sine', 0.14 / (i + 1)))),
  luzes: ({ note }) => note(420, 0, 0.7, 'sawtooth', 0.06, 55),
  portas: ({ note }) => [0, 0.12].forEach((t) => note(150, t, 0.16, 'square', 0.08, 70)),
  alarme: ({ note }) => {
    note(620, 0, 0.32, 'square', 0.045, 880);
    note(880, 0.34, 0.32, 'square', 0.045, 620);
  },
  // Tarefas e jogos: curtos e baixos, porque se repetem muito.
  /** Duas notas que se alternam, baixinho: a ambulância está chegando. */
  sirene: ({ note }) => [0, 1, 2, 3].forEach((i) => note(i % 2 ? 622 : 784, i * 0.2, 0.22, 'sine', 0.07)),
  tecla: ({ note }) => note(740, 0, 0.07, 'square', 0.07),
  certo: ({ note }) => [784, 1047].forEach((f, i) => note(f, i * 0.07, 0.16, 'sine', 0.12)),
  // Graves sozinhos somem no alto-falante do celular: cada batida leva também um corpo médio.
  erro: ({ note }) => {
    note(190, 0, 0.2, 'square', 0.1, 130);
    note(560, 0, 0.18, 'triangle', 0.13, 370);
  },
  /** Errou, mas faltou pouco: leve, sem buzina. */
  porPouco: ({ note }) => {
    note(659, 0, 0.14, 'triangle', 0.12);
    note(587, 0.13, 0.26, 'triangle', 0.12, 554);
  },
  tique: ({ note }) => note(1250, 0, 0.05, 'square', 0.1),
  tiqueFinal: ({ note }) => {
    note(1660, 0, 0.07, 'square', 0.1);
    note(830, 0, 0.09, 'triangle', 0.1);
  },
  carimbo: ({ note, hiss }) => {
    note(140, 0, 0.13, 'triangle', 0.3, 55);
    note(620, 0, 0.09, 'triangle', 0.17, 330);
    hiss(1200, 0, 0.06, 0.4);
  },
  pasta: ({ note, hiss }) => {
    note(300, 0, 0.09, 'triangle', 0.12, 190);
    note(640, 0, 0.08, 'triangle', 0.13, 430);
    hiss(1500, 0, 0.04, 0.16);
  },
  chave: ({ note }) => {
    note(230, 0, 0.06, 'square', 0.1, 330);
    note(700, 0.02, 0.07, 'triangle', 0.12, 900);
  },
  chiado: ({ note }) => note(1500 + Math.random() * 900, 0, 0.05, 'sawtooth', 0.04),
  faisca: ({ note }) => [0, 0.04, 0.09].forEach((t) => note(1900, t, 0.035, 'square', 0.06, 700)),
  voto: ({ note }) => note(520, 0, 0.12, 'square', 0.1),
  venceu: ({ note }) => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.15, 0.5)),
  perdeu: ({ note }) => [392, 330, 262].forEach((f, i) => note(f, i * 0.22, 0.55)),
  vidro: ({ note }) => {
    note(1850, 0, 0.18, 'sine', 0.12);
    note(2790, 0.01, 0.12, 'sine', 0.03);
  },
  lanca: ({ hiss }) => hiss(700, 0, 0.22, 0.35, { to: 2200 }),
  /** Porta e freio a ar do ônibus. */
  ar: ({ hiss, note }) => {
    hiss(3200, 0, 0.32, 0.22, { to: 1200 });
    note(420, 0.26, 0.07, 'triangle', 0.13, 260);
  },
  /** Freada brusca. */
  freada: ({ note, hiss }) => {
    note(1500, 0, 0.32, 'sawtooth', 0.07, 1050);
    hiss(2400, 0, 0.3, 0.3, { to: 1300, q: 3 });
  },
  /** Jato forte da mangueira. */
  jato: ({ hiss }) => {
    hiss(1400, 0, 0.6, 0.34, { to: 2600, q: 0.5 });
    hiss(3400, 0.1, 0.5, 0.14, { type: 'highpass' });
  },
  metal: ({ note }) => {
    note(620, 0, 0.14, 'triangle', 0.16);
    note(1490, 0, 0.09, 'triangle', 0.045);
  },
  racha: ({ note, hiss }) => {
    hiss(1600, 0, 0.12, 0.4, { to: 500 });
    [0.1, 0.19, 0.31].forEach((t, i) => hiss(1300 - i * 250, t, 0.12, 0.34 - i * 0.07, { to: 600 }));
    note(520, 0.02, 0.22, 'triangle', 0.14, 260);
    note(95, 0.03, 0.4, 'triangle', 0.25, 45);
  },
  sonar: ({ note }) => note(1180, 0, 0.55, 'sine', 0.12, 1120),
  // Momentos: o que vale a pena notar.
  moeda: ({ note }) => {
    note(1319, 0, 0.1, 'triangle', 0.1);
    note(1976, 0.07, 0.32, 'triangle', 0.1);
  },
  // As três estrelas do fim de uma partida, cada uma acima da anterior.
  estrela1: ({ note }) => note(784, 0, 0.3, 'triangle', 0.13),
  estrela2: ({ note }) => note(988, 0, 0.32, 'triangle', 0.13),
  estrela3: ({ note }) => [1319, 1976].forEach((f, i) => note(f, i * 0.05, 0.5, 'triangle', 0.1)),
  bau: ({ note, hiss }) => {
    hiss(420, 0, 0.18, 0.12, { to: 900 });
    [659, 784, 988, 1319].forEach((f, i) => note(f, 0.14 + i * 0.07, 0.35, 'sine', 0.11));
  },
  conquista: ({ note }) => {
    [523, 659, 784].forEach((f, i) => note(f, i * 0.11, 0.3));
    [1047, 1319, 1568].forEach((f) => note(f, 0.36, 0.8, 'sine', 0.07));
  },
  // Funcionário que sobe de nível: o martelo bate duas vezes e o acorde sobe.
  nivel: ({ note, hiss }) => {
    [0, 0.16].forEach((t) => {
      hiss(1300, t, 0.05, 0.16);
      note(190, t, 0.09, 'triangle', 0.18, 110);
    });
    [523, 659, 784, 1047].forEach((f, i) => note(f, 0.36 + i * 0.08, 0.4, 'triangle', 0.09));
    [1319, 1568].forEach((f) => note(f, 0.7, 0.7, 'sine', 0.06));
  },
  // Habilidade que entra no lugar.
  habilidade: ({ note }) => {
    note(587, 0, 0.12, 'sine', 0.1, 880);
    note(1175, 0.1, 0.35, 'sine', 0.09);
  },
  promocao: ({ note, hiss }) => {
    [0, 0.13, 0.26].forEach((t) => hiss(210, t, 0.1, 0.3, { type: 'lowpass' }));
    [392, 523, 659, 784].forEach((f, i) => note(f, 0.4 + i * 0.15, 0.35, 'sawtooth', 0.055));
    [523, 659, 784, 1047].forEach((f) => note(f, 1.02, 1, 'triangle', 0.075));
  },
  obra: ({ note, hiss }) => {
    [0, 0.18, 0.36].forEach((t) => {
      hiss(1300, t, 0.05, 0.2);
      note(170, t, 0.09, 'triangle', 0.2, 100);
    });
    [784, 988, 1319].forEach((f, i) => note(f, 0.6 + i * 0.09, 0.4, 'sine', 0.1));
  },
  marcha: ({ note, hiss }) =>
    [0, 0.2, 0.4, 0.5, 0.6].forEach((t) => {
      note(110, t, 0.12, 'triangle', 0.2, 70);
      hiss(1700, t, 0.06, 0.07);
    }),
  ataque: ({ note, hiss }) => {
    [294, 392, 392, 587].forEach((f, i) => note(f, i * 0.13, i === 3 ? 0.55 : 0.15, 'sawtooth', 0.06));
    hiss(120, 0.4, 0.7, 0.35, { type: 'lowpass', to: 50 });
  },
  publicado: ({ note, hiss }) => {
    hiss(500, 0, 0.3, 0.09, { to: 2600 });
    note(880, 0.2, 0.25, 'sine', 0.09, 1175);
  },
  curtir: ({ note }) => {
    note(520, 0, 0.08, 'sine', 0.12, 780);
    note(1040, 0.07, 0.13, 'sine', 0.08);
  },
  aviso: ({ note }) => [880, 1175].forEach((f, i) => note(f, i * 0.11, 0.28, 'sine', 0.09)),
  // Toques da interface: quase um sussurro.
  toque: ({ note }) => note(660, 0, 0.04, 'sine', 0.09, 560),
  confirma: ({ note }) => [523, 784].forEach((f, i) => note(f, i * 0.05, 0.11, 'sine', 0.065)),
  aba: ({ note }) => note(880, 0, 0.05, 'sine', 0.08, 990),
  liga: ({ note }) => [587, 880].forEach((f, i) => note(f, i * 0.05, 0.08, 'sine', 0.06)),
  desliga: ({ note }) => [880, 587].forEach((f, i) => note(f, i * 0.05, 0.08, 'sine', 0.06)),
  abre: ({ hiss }) => hiss(500, 0, 0.14, 0.2, { to: 1500 }),
  fecha: ({ hiss }) => hiss(1300, 0, 0.12, 0.18, { to: 450 }),
  areaInicio: ({ note }) => [523, 659].forEach((f, i) => note(f, i * 0.07, 0.22, 'sine', 0.06)),
  areaMundo: ({ note }) => [587, 880].forEach((f, i) => note(f, i * 0.07, 0.26, 'sine', 0.06)),
  areaConflito: ({ note }) => [147, 220].forEach((f, i) => note(f, i * 0.09, 0.24, 'triangle', 0.14)),
  areaGoverno: ({ note }) => [392, 494].forEach((f, i) => note(f, i * 0.08, 0.3, 'sine', 0.07)),
  areaCidadao: ({ note }) => [659, 784].forEach((f, i) => note(f, i * 0.07, 0.22, 'sine', 0.06)),
} satisfies Record<string, (p: Pen) => void>;
export type Sound = keyof typeof SOUNDS;

export function play(s: Sound) {
  if (!getPrefs().on || document.hidden) return;
  wakeSound();
  const b = liveBus();
  if (b) SOUNDS[s](pen(b, b.fx));
}
