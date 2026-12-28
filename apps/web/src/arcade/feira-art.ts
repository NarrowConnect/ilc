import { arcade } from '@nd/shared';

/** Peças da Feira Nacional, desenhadas em 3D por `scripts/prototipos/feira-pecas.mjs`. */
const FILES = import.meta.glob<string>('../art/feira/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
const file = (n: string | number) => FILES[`../art/feira/${n}.webp`]!;

export const goodArt = (g: number) => file(g);
export const pieceArt = (v: arcade.FeiraCell) =>
  v === arcade.FEIRA_PROMO
    ? file('promocao')
    : v === arcade.FEIRA_PARCEL
      ? file('encomenda')
      : file(arcade.feiraGood(v));
export const crateArt = (n: number) => file(n === arcade.FEIRA_ANTS ? 'formigas' : `caixote${n}`);
export const hammerArt = () => file('martelo');

export const GOOD_NAMES = ['Trigo', 'Farinha', 'Pão', 'Tábua', 'Minério', 'Aço'];
export const goalArt = (g: arcade.FeiraGoal): string | null =>
  g.kind === 'good'
    ? file(g.good!)
    : g.kind === 'crate'
      ? file('caixote1')
      : g.kind === 'ants'
        ? file('formigas')
        : g.kind === 'parcel'
          ? file('encomenda')
          : null;
export const goalName = (g: arcade.FeiraGoal): string =>
  ({
    good: GOOD_NAMES[g.good ?? 0]!,
    dust: 'Poeira',
    crate: 'Caixotes',
    ants: 'Formigas',
    parcel: 'Encomendas',
    points: 'Pontos',
  })[g.kind];

export const HELP_NAMES: Record<arcade.FeiraHelp, { name: string; text: string }> = {
  martelo: { name: 'Martelo', text: 'Quebra ou recolhe uma casa, sem gastar jogada.' },
  jogadas: { name: 'Mais 5', text: 'Dá mais 5 jogadas.' },
  mistura: { name: 'Mistura', text: 'Troca os produtos de lugar, sem gastar jogada.' },
};
