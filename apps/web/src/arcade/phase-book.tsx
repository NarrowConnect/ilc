import { arcade } from '@nd/shared';
import { Move, Plus, Send, Shuffle, Sparkles, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import * as balloon from './balloon-art';
import * as fair from './feira-art';

/** O que muda de um jogo com mapa de fases para outro (docs 55 e 56). O mapa e o fim são os mesmos. */
export interface PhaseGoal {
  art: ReactNode;
  name: string;
  n: number;
}
export interface PhaseHelp {
  icon: ReactNode;
  name: string;
  text: string;
}
export interface PhaseBook {
  /** Lugares do mapa, com o mesmo número de fases cada. */
  places: readonly string[];
  /** Aparência do mapa. */
  look: 'feira' | 'praca';
  /** Ícone das jogadas ou dos tiros. */
  turn: ReactNode;
  phases: { turns: string; stars: [number, number]; goals: PhaseGoal[]; tips: string[] }[];
  /** Imagem ao lado do caminho. */
  scene: (string | null)[];
  helps: [PhaseHelp, PhaseHelp, PhaseHelp];
  /** Título ao vencer a última fase. */
  champion: string;
}

const FEIRA_TIPS: [RegExp, string][] = [
  [/[dD]/, 'Junte produtos em cima da poeira para limpar o chão. A clara tem duas camadas.'],
  [/[123]/, 'Junte produtos ao lado do caixote para quebrar. Cada cinta de metal pede uma batida a mais.'],
  [/e/, 'Leve a encomenda até a última casa da coluna, juntando os produtos embaixo dela.'],
  [/f/, 'Junte produtos ao lado das formigas. Se nenhuma sair na jogada, elas tomam mais uma casa.'],
  [/n/, 'Produto na rede não anda. Junte outros iguais a ele para soltar.'],
];
const BALOES_TIPS: [RegExp, string][] = [
  [/n/, 'Balão amarrado: a primeira vez solta o laço, e a segunda estoura.'],
  [/v/, 'Vaso não junta com nada. Ele cai quando fica solto, ou sai com um balão especial.'],
  [/p/, 'Estoure os balões que seguram o presente para ele cair.'],
  [/c/, 'O camaleão muda de cor a cada tiro.'],
];
const tipsOf = (map: string[], list: [RegExp, string][]) =>
  list.flatMap(([r, text]) => (r.test(map.join('')) ? [text] : []));
const img = (src: string) => <img src={src} alt="" draggable={false} />;

const feira: PhaseBook = {
  places: arcade.FEIRA_PLACES,
  look: 'feira',
  turn: <Move size={19} />,
  phases: arcade.FEIRA_PHASES.map((p) => ({
    turns: `${p.moves} jogadas`,
    stars: p.stars,
    tips: tipsOf(p.map, FEIRA_TIPS),
    goals: p.goals.map((g) => {
      const src = fair.goalArt(g);
      return {
        n: g.n,
        name: fair.goalName(g),
        art: src ? (
          img(src)
        ) : g.kind === 'points' ? (
          <Star size={34} fill="currentColor" className="gold" />
        ) : (
          <span className="fm-dust">
            <Sparkles size={26} />
          </span>
        ),
      };
    }),
  })),
  scene: arcade.FEIRA_PHASES.map((p) => p.goals.map(fair.goalArt).find(Boolean) ?? null),
  helps: [
    { icon: img(fair.hammerArt()), ...fair.HELP_NAMES.martelo },
    { icon: <Plus size={24} />, ...fair.HELP_NAMES.jogadas },
    { icon: <Shuffle size={22} />, ...fair.HELP_NAMES.mistura },
  ],
  champion: 'Você venceu a Grande Feira!',
};
const baloes = (): PhaseBook => ({
  places: arcade.BALOES_PLACES,
  look: 'praca',
  turn: <Send size={19} />,
  phases: arcade.BALOES_PHASES.map((p) => ({
    turns: `${p.shots} tiros`,
    stars: p.stars,
    tips: tipsOf(p.map, BALOES_TIPS),
    goals: p.goals.map((g) => ({
      n: g.n,
      name: balloon.goalName(g),
      art: img(balloon.goalArt(g)),
    })),
  })),
  scene: arcade.BALOES_PHASES.map((p) => balloon.goalArt(p.goals[0]!)),
  helps: [
    {
      icon: img(balloon.ballArt(arcade.BOMBA)),
      name: 'Bomba',
      text: 'Põe uma bomba no lançador, sem gastar tiro.',
    },
    {
      icon: img(balloon.ballArt(arcade.ARCO)),
      name: 'Arco-íris',
      text: 'Põe um arco-íris no lançador, sem gastar tiro. Ele leva todos os balões da cor em que encosta.',
    },
    {
      icon: <Plus size={24} />,
      name: `Mais ${arcade.BALOES.extra}`,
      text: `Dá mais ${arcade.BALOES.extra} tiros.`,
    },
  ],
  champion: 'Você venceu a Festa da Praça!',
});

const books = new Map<string, PhaseBook>([['feira', feira]]);
export function phaseBook(game: string): PhaseBook {
  // Os balões são desenhados na hora: só quando o mapa deles abre.
  if (!books.has(game) && game === 'baloes') books.set(game, baloes());
  return books.get(game)!;
}
