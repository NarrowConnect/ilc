import { BadPlay, clampScore, isInt, moveList, pick, roll, type ArcadeGame, type Rand } from './base.js';

/**
 * Vistoria Segura (serviço dos bombeiros): olhar o lugar e marcar os riscos, de quatro a seis. No resgate do gato, os
 * riscos são os galhos que não aguentam a escada. É orientação: ninguém é multado.
 */
export const VISTORIA = { risks: 4, miss: 15 };
export const VISTORIA_ITEMS = {
  extintor: ['Extintor', 'Extintor atrás de caixas: ninguém alcança na hora'],
  saida: ['Porta de saída', 'Saída bloqueada: precisa ficar livre'],
  tomada: ['Tomada', 'Tomada com aparelhos demais: esquenta e pega fogo'],
  fio: ['Fio', 'Fio desencapado: dá choque e solta faísca'],
  galao: ['Galão', 'Galão vazando: o líquido pega fogo'],
  lixeira: ['Lixeira', 'Lixo transbordando: papel solto queima depressa'],
  prateleira: ['Caixas', 'Pilha torta: pode cair em alguém'],
  alarme: ['Alarme', 'Alarme apagado: não avisa quando há fumaça'],
  painel: ['Painel elétrico', 'Painel aberto: deve ficar fechado'],
  lampada: ['Luminária', 'Luminária pendurada pelo fio'],
  aquecedor: ['Aquecedor', 'Pano em cima do aquecedor'],
  tapete: ['Piso', 'Piso molhado sem aviso: alguém escorrega'],
  galho_seco: ['Galho', 'Galho seco: quebra com o peso'],
  galho_rachado: ['Galho', 'Galho rachado perto do tronco'],
  galho_fino: ['Galho', 'Galho fino demais para a escada'],
} as const;
export type VistoriaItemId = keyof typeof VISTORIA_ITEMS;
export const VISTORIA_THEMES = ['empresa', 'gato'] as const;
export type VistoriaTheme = (typeof VISTORIA_THEMES)[number];
export interface VistoriaItem {
  id: VistoriaItemId;
  risk: boolean;
}
export interface VistoriaPublic {
  theme: VistoriaTheme;
  items: VistoriaItem[];
  /** Quantos riscos há e quanto custa um toque errado; sem os campos, 4 e 15. */
  risks?: number;
  miss?: number;
}
export const vistoriaRisks = (p: VistoriaPublic) => p.risks ?? VISTORIA.risks;
const ROOM = (Object.keys(VISTORIA_ITEMS) as VistoriaItemId[]).filter((k) => !k.startsWith('galho'));
const BRANCHES = ['galho_seco', 'galho_rachado', 'galho_fino'] as const;
const shuffle = <T>(r: Rand, l: readonly T[]) => {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) {
    const j = roll(r, i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

/** Toques: os objetos marcados, em ordem, sem repetir. */
export const vistoria: ArcadeGame<VistoriaPublic, null> = {
  id: 'vistoria',
  title: 'Vistoria Segura',
  building: 'bombeiros',
  grade: 1,
  minSeconds: 4,
  maxSeconds: 60,
  setup(r, level, theme) {
    const n = [8, 10, 12, 12, 12][level - 1]!;
    const total = [4, 4, 4, 5, 6][level - 1]!;
    const t = theme === 'gato' || theme === 'empresa' ? theme : pick(r, VISTORIA_THEMES);
    const ids =
      t === 'gato' ? Array.from({ length: n }, () => pick(r, BRANCHES)) : shuffle(r, ROOM).slice(0, n);
    const risks = new Set(
      shuffle(
        r,
        ids.map((_, i) => i),
      ).slice(0, total),
    );
    return {
      pub: {
        theme: t,
        items: ids.map((id, i) => ({ id, risk: risks.has(i) })),
        risks: total,
        miss: level >= 4 ? 20 : VISTORIA.miss,
      },
      secret: null,
    };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.items.length);
    const total = vistoriaRisks(pub);
    let hits = 0;
    list.forEach((m, i) => {
      if (!isInt(m, 0, pub.items.length - 1) || list.indexOf(m) !== i) throw new BadPlay('objeto inválido');
      if (hits === total) throw new BadPlay('a vistoria já tinha acabado');
      if (pub.items[m]!.risk) hits++;
    });
    const wrong = list.length - hits;
    return {
      score: clampScore((hits / total) * 100 - wrong * (pub.miss ?? VISTORIA.miss)),
      playMs: list.length * 400,
      summary: { hits, wrong, total },
    };
  },
};
