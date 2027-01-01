import { arcade } from '@nd/shared';
/**
 * O que dizer no fim de uma partida (doc 45). Regra pura: o retorno é proporcional ao que a pessoa fez,
 * a comparação é só com ela mesma, e perder nunca vira bronca.
 */
export interface FinaleInput {
  score: number;
  passed: boolean;
  passScore: number;
  /** Melhor nota anterior nesta atividade e neste nível; nulo na primeira partida. */
  previousBest: number | null;
  /** Em jogo de perguntas, quantas são: o que falta é dito em acertos. */
  rounds?: number | undefined;
  /** Nota que abre o próximo nível, quando ainda há um. */
  levelUpScore?: number | undefined;
}
export interface Finale {
  stars: 0 | 1 | 2 | 3;
  title: string;
  /** Um só próximo passo, o mais perto. */
  next: string | null;
  record: boolean;
  levelUp: boolean;
  party: 'grande' | 'pequeno' | null;
}

export function finaleOf(f: FinaleInput): Finale {
  const points = (gap: number) => {
    const n = f.rounds ? Math.ceil((gap * f.rounds) / 100) : gap;
    const what = f.rounds ? 'acerto' : 'ponto';
    return n === 1 ? `Falta 1 ${what}` : `Faltam ${n} ${what}s`;
  };
  const stars = !f.passed || f.score <= 0 ? 0 : (Math.max(1, arcade.scoreStars(f.score)) as 1 | 2 | 3);
  const levelUp = stars > 0 && f.levelUpScore !== undefined && f.score >= f.levelUpScore;
  const record = stars > 0 && f.previousBest !== null && f.score > f.previousBest;
  const next = !stars
    ? f.score > 0 && f.passScore > f.score
      ? `${points(f.passScore - f.score)} para a primeira estrela`
      : null
    : f.levelUpScore !== undefined && !levelUp
      ? `${points(f.levelUpScore - f.score)} para abrir o próximo nível`
      : stars < 3
        ? `${points((stars === 1 ? 80 : 95) - f.score)} para ${stars + 1} estrelas`
        : f.score < 100
          ? `${points(100 - f.score)} para o perfeito`
          : null;
  const title = !stars
    ? f.passScore - f.score <= 20
      ? 'Quase!'
      : 'Valeu o treino'
    : f.score === 100
      ? 'Perfeito!'
      : stars === 3
        ? 'Quase perfeito!'
        : stars === 2
          ? 'Muito bem!'
          : 'Bom!';
  return {
    stars,
    title,
    next,
    record,
    levelUp,
    party: stars === 3 || levelUp ? 'grande' : record ? 'pequeno' : null,
  };
}
