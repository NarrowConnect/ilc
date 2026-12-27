import { Vote } from 'lucide-react';
import { whenAhead } from '../format';
import { navigate } from '../router';
import type { TodayData, TodayItem } from '../today';
import { NextStep } from './NextStep';

/** A votação que espera por esta pessoa: a popular (doc 23) ou a da próxima obra do bairro (doc 53). */
export const voteOf = (today: TodayData | null): TodayItem | undefined =>
  today?.items.find((i) => i.kind === 'votacao' || i.route === '/bairro#votacao');

/** Chamada para votar no Início. Some quando a pessoa vota. */
export const VoteCall = ({ item }: { item: TodayItem }) => (
  <NextStep
    step={{
      icon: <Vote size={24} />,
      title: item.title,
      detail: `${item.detail}${item.deadline ? `. Até ${whenAhead(item.deadline)}` : ''}`,
      label: 'Votar',
      run: () => navigate(item.route),
    }}
  />
);

/** A mesma chamada por cima do mapa, num botão pequeno. */
export const VoteChip = ({ item }: { item: TodayItem }) => (
  <button className="vote-chip" aria-label={`Votar: ${item.title}`} onClick={() => navigate(item.route)}>
    <Vote size={18} /> Votar
  </button>
);
