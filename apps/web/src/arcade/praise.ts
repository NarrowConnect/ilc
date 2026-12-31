import { useState } from 'react';
import type { PopNote } from './Shell';

/**
 * O que dizer de uma jogada que tem meio-termo (doc 45): do perfeito ao "foi por pouco".
 * Só vale para jogo em que a distância até o perfeito existe de verdade na regra. Nunca invente um "quase".
 */
export type Praise = 'perfeito' | 'quase' | 'bom' | 'pouco';
export const PRAISE: Record<Praise, { text: string; tone: 'gold' | 'ok' | 'soft' }> = {
  perfeito: { text: 'Perfeito!', tone: 'gold' },
  quase: { text: 'Quase perfeito!', tone: 'ok' },
  bom: { text: 'Bom!', tone: 'ok' },
  pouco: { text: 'Foi por pouco', tone: 'soft' },
};
/** Jogada com nota de 0 a 100 na própria regra. Abaixo de 40, nada: o jogo já explica o erro. */
export const praiseOf = (score: number): Praise | null =>
  score >= 100 ? 'perfeito' : score >= 85 ? 'quase' : score >= 60 ? 'bom' : score >= 40 ? 'pouco' : null;
/** Acerto na primeira, na segunda ou na última tentativa. */
export const praiseTry = (tries: number): Praise => (tries < 2 ? 'perfeito' : tries < 3 ? 'bom' : 'pouco');
/** Mestre de Obras: quanto sobrou para fora, contra a folga do perfeito e a largura do andar de baixo. */
export const praiseCut = (cut: number, slack: number, width: number): Praise => {
  const off = Math.abs(cut);
  return !off ? 'perfeito' : off <= slack * 2.5 ? 'quase' : off <= width / 4 ? 'bom' : 'pouco';
};
/** Ponto a Ponto: a que distância do meio da faixa a porta parou. */
export const praiseStop = (off: number, zone: number): Praise => {
  const k = Math.abs(off) / zone;
  return k <= 0.35 ? 'perfeito' : k <= 0.7 ? 'quase' : 'bom';
};

/** O aviso que salta: `say` recebe o elogio, com uma explicação curta quando ela ajuda. */
export function usePraise(): [PopNote | null, (p: Praise | null, small?: string, text?: string) => void] {
  const [note, setNote] = useState<PopNote | null>(null);
  return [
    note,
    (p, small, text) =>
      setNote((o) =>
        p
          ? { ...PRAISE[p], ...(text ? { text } : {}), ...(small ? { small } : {}), id: (o?.id ?? 0) + 1 }
          : null,
      ),
  ];
}
/** Logo abaixo do placar: não cobre a peça que a pessoa acabou de tocar. */
export const PRAISE_TOP = 'calc(var(--t) + 100px)';
