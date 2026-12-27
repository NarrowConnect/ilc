/**
 * A ajuda na cena de um serviço (doc 49, seção 6): três jogadas curtas, uma vez por serviço. Acertar
 * soma um pouco de XP; errar ou não tentar não tira nada. As contas são as mesmas na tela e no servidor.
 */
export const TOUCH_ACTIVITY = 'militar.ajuda';
export const TOUCH_ROUNDS = 3;
export const TOUCH_SECONDS = 6;

export type Gesture = 'tempo' | 'arrastar' | 'girar' | 'segurar' | 'escolher';
export const TOUCHES: Record<string, { gesture: Gesture; text: string }> = {
  mantimentos: { gesture: 'arrastar', text: 'Arraste a caixa até a pilha' },
  manutencao: { gesture: 'girar', text: 'Gire a chave até a marca' },
  acampamento: { gesture: 'tempo', text: 'Toque na hora da batida' },
  cozinha: { gesture: 'girar', text: 'Gire a colher até a marca' },
  guarda: { gesture: 'arrastar', text: 'Leve a luz até o vulto' },
  patrulha: { gesture: 'escolher', text: 'Siga o caminho da placa' },
  radio: { gesture: 'arrastar', text: 'Arraste até achar o sinal' },
  socorros: { gesture: 'girar', text: 'Gire a faixa até a marca' },
  trincheira: { gesture: 'tempo', text: 'Toque na hora de se abaixar' },
  recrutas: { gesture: 'tempo', text: 'Toque no ritmo do treino' },
  ponte: { gesture: 'segurar', text: 'Segure e solte a tábua no lugar' },
  reconhecimento: { gesture: 'escolher', text: 'Marque para onde se mexeu' },
  resgate: { gesture: 'escolher', text: 'Aponte o caminho ao comboio' },
  mapa: { gesture: 'arrastar', text: 'Arraste a peça até a província' },
  fortificacao: { gesture: 'segurar', text: 'Segure e solte o bloco no lugar' },
  civis: { gesture: 'escolher', text: 'Mostre a saída às famílias' },
  revista: { gesture: 'tempo', text: 'Responda à continência' },
  cerimonia: { gesture: 'segurar', text: 'Segure a corda até a marca' },
  exercicio: { gesture: 'tempo', text: 'Dê o sinal na hora certa' },
  ajuda: { gesture: 'arrastar', text: 'Guie o paraquedas até o alvo' },
};
/** Quanto se pode errar para cada lado, de 0 a 100. */
export const TOUCH_SLACK: Record<Gesture, number> = {
  tempo: 11,
  arrastar: 7,
  girar: 7,
  segurar: 9,
  escolher: 0,
};
export const DIRECTIONS = ['Esquerda', 'Frente', 'Direita'] as const;

/** Alvos de 0 a 100; no gesto de escolher, o índice da direção. Um alvo nunca repete o anterior. */
export function buildTouch(gesture: Gesture, rng: () => number): number[] {
  const out: number[] = [];
  while (out.length < TOUCH_ROUNDS) {
    const t = gesture === 'escolher' ? Math.floor(rng() * DIRECTIONS.length) : 30 + Math.floor(rng() * 60);
    const last = out[out.length - 1];
    if (last === undefined || (gesture === 'escolher' ? t !== last : Math.abs(t - last) >= 12)) out.push(t);
  }
  return out;
}
export const touchRight = (gesture: Gesture, target: number, value: number | null) =>
  value !== null && Math.abs(value - target) <= TOUCH_SLACK[gesture];
/** Acertar duas das três jogadas já ajuda. */
export const TOUCH_PASS = 60;
export const touchXp = (xp: number, pct: number) =>
  pct > 0 && xp > 0 ? Math.max(xp + 1, Math.round(xp * (1 + pct / 100))) : xp;
