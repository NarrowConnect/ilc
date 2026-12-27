import { ROUTE_ACTIVITY } from './rules.js';

/**
 * Desafios que fecham os serviços de risco (doc 33, seção 9). Cada serviço tem o seu:
 * a rota (`rules.ts`), a mensagem cifrada ou a carga do comboio.
 * Todos cabem no mesmo prazo, 100 segundos.
 */
export const CONVOY_ACTIVITY = 'militar.comboio';
export const MESSAGE_ACTIVITY = 'militar.mensagem';
export const CHALLENGE_OF: Record<string, string> = {
  patrulha: ROUTE_ACTIVITY,
  trincheira: MESSAGE_ACTIVITY,
  reconhecimento: MESSAGE_ACTIVITY,
  resgate: CONVOY_ACTIVITY,
  civis: ROUTE_ACTIVITY,
  ajuda: CONVOY_ACTIVITY,
};
export const CHALLENGE_NAME: Record<string, string> = {
  [ROUTE_ACTIVITY]: 'Desafio de rota',
  [CONVOY_ACTIVITY]: 'Carga do comboio',
  [MESSAGE_ACTIVITY]: 'Mensagem cifrada',
};
/** Acertos para passar, em palavras. */
export const CHALLENGE_GOAL: Record<string, string> = {
  [ROUTE_ACTIVITY]: '3 acertos em 5',
  [CONVOY_ACTIVITY]: '3 acertos em 4',
  [MESSAGE_ACTIVITY]: '3 acertos em 4',
};
export const CHALLENGE_SECONDS = 100;

export const CONVOY_ROUNDS = 4;
export const CONVOY_SECONDS = 25;
export const CONVOY_CARGO = ['Remédios', 'Água', 'Comida', 'Munição', 'Rádios', 'Barracas'] as const;
export interface ConvoyRound {
  capacity: number;
  /** Na ordem de `CONVOY_CARGO`. */
  items: { weight: number; value: number }[];
}
export const convoyLoad = (r: ConvoyRound, mask: number) =>
  r.items.reduce(
    (a, it, i) => (mask & (1 << i) ? { weight: a.weight + it.weight, value: a.value + it.value } : a),
    { weight: 0, value: 0 },
  );
/** Basta chegar a esta fatia da melhor carga possível: a conta é de cabeça e contra o relógio. */
export const CONVOY_GOOD = 0.9;
export const convoyRight = (r: ConvoyRound, best: number, mask: number) => {
  const l = convoyLoad(r, mask);
  return l.weight <= r.capacity && l.value >= convoyLoad(r, best).value * CONVOY_GOOD;
};

/** Uma carga em que pegar as caixas mais valiosas primeiro não basta. */
export function buildConvoyRound(rng: () => number): { round: ConvoyRound; best: number } {
  for (;;) {
    const items = CONVOY_CARGO.map(() => ({
      weight: 1 + Math.floor(rng() * 9),
      value: 1 + Math.floor(rng() * 9),
    }));
    const total = items.reduce((a, i) => a + i.weight, 0);
    const round = { capacity: Math.round(total * 0.5), items };
    let best = 0;
    for (let m = 1; m < 1 << items.length; m++) {
      const l = convoyLoad(round, m);
      if (l.weight <= round.capacity && l.value > convoyLoad(round, best).value) best = m;
    }
    let greedy = 0;
    for (const { i } of items.map((it, i) => ({ i, v: it.value })).sort((a, b) => b.v - a.v))
      if (convoyLoad(round, greedy | (1 << i)).weight <= round.capacity) greedy |= 1 << i;
    if (!convoyRight(round, best, greedy)) return { round, best };
  }
}

export const MESSAGE_ROUNDS = 4;
export const MESSAGE_SECONDS = 25;
const WORDS = [
  'PONTE',
  'NORTE',
  'ALIADO',
  'ESCOLTA',
  'REFORCO',
  'TRINCHEIRA',
  'PATRULHA',
  'COMBOIO',
  'BANDEIRA',
  'FRONTEIRA',
  'CAPITAL',
  'DEFESA',
  'HOSPITAL',
  'MUNICAO',
  'RADIO',
  'SILENCIO',
  'MONTANHA',
  'FLORESTA',
  'COMANDO',
  'DIVISAO',
  'SARGENTO',
  'CAPITAO',
  'REGRESSO',
  'AVANCAR',
  'RECUAR',
  'ABRIGO',
  'COLINA',
  'NEBLINA',
  'ESTRADA',
  'VIGIA',
  'SINAL',
  'BUSSOLA',
  'RESGATE',
  'TREGUA',
  'UNIAO',
  'NACAO',
  'CIDADAO',
  'ENGENHARIA',
  'LOGISTICA',
  'CORAGEM',
];
const A = 65;
/** Anda `shift` letras no alfabeto. */
export const turn = (text: string, shift: number) =>
  text.replace(/[A-Z]/g, (c) => String.fromCharCode(A + ((((c.charCodeAt(0) - A + shift) % 26) + 26) % 26)));
export interface MessageRound {
  /** A palavra embaralhada pelo disco. */
  cipher: string;
}
/** Quem joga gira o disco até a palavra aparecer. A resposta é quantas letras voltar (1 a 25). */
export function buildMessageRounds(rng: () => number): { round: MessageRound; shift: number }[] {
  const pool = [...WORDS];
  return Array.from({ length: MESSAGE_ROUNDS }, () => {
    const word = pool.splice(Math.floor(rng() * pool.length), 1)[0]!;
    // Nunca começa perto da resposta.
    const shift = 4 + Math.floor(rng() * 19);
    return { round: { cipher: turn(word, shift) }, shift };
  });
}
