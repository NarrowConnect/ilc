import type { arcade } from '@nd/shared';
import { Plus, Star } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { tap } from '../spy/tap';
import { Button } from '../ui';
import type { PhaseHelp } from './phase-book';
import { useShell } from './shell-context';

/** Pontos, com o lugar das três estrelas. */
export function PointsBar({ points, stars: [two, three] }: { points: number; stars: [number, number] }) {
  const full = three * 1.1;
  return (
    <div className="fe-stars" role="img" aria-label={`${points} pontos`}>
      <b>{points.toLocaleString('pt-BR')}</b>
      <i style={{ '--v': `${Math.min(100, (points / full) * 100)}%` } as CSSProperties} />
      {[0, two, three].map((n, i) => (
        <Star
          key={n}
          size={17}
          className={points >= n && (i > 0 || points > 0) ? 'on' : ''}
          style={{ left: `calc(12px + (100% - 24px) * ${n / full})` }}
        />
      ))}
    </div>
  );
}

/** Objetivos da fase e quanto falta. */
export function GoalRow({ goals }: { goals: { art: ReactNode; done: number; n: number }[] }) {
  return (
    <div className="fe-orders" style={{ '--n': goals.length } as CSSProperties}>
      {goals.map(({ art, done, n }, i) => (
        <div className={`fe-order ${done >= n ? 'ok' : ''}`} key={i}>
          {art}
          <b>{done.toLocaleString('pt-BR')}</b>
          <small>de {n.toLocaleString('pt-BR')}</small>
          <i style={{ '--v': `${(done / n) * 100}%` } as CSSProperties} />
        </div>
      ))}
    </div>
  );
}

/** As três ajudas, embaixo da tela. */
export function HelpBar({
  helps,
  left,
  can,
  on,
  use,
}: {
  helps: PhaseHelp[];
  left: (k: number) => number;
  can: (k: number) => boolean;
  /** Ajuda esperando a pessoa escolher o lugar. */
  on?: number | null;
  use: (k: number) => void;
}) {
  return (
    <div className="fe-helps">
      {helps.map((h, k) => (
        <button
          key={h.name}
          className={on === k ? 'on' : ''}
          disabled={!can(k)}
          aria-label={`${h.name}: ${left(k)}. ${h.text}`}
          {...tap(() => use(k))}
        >
          {h.icon}
          <span>{h.name}</span>
          <b>{left(k)}</b>
        </button>
      ))}
    </div>
  );
}

/** Acabou a vez, mas ainda há a ajuda que dá mais 5. */
export function MoreOffer({
  what,
  helps,
  use,
  end,
}: {
  what: string;
  helps: arcade.PhaseHelps;
  use: (k: number) => void;
  end: () => void;
}) {
  const { live } = useShell();
  if (!live) return null;
  const k = helps.findIndex((n) => n > 0);
  return (
    <div className="arc-paused fe-offer" role="dialog" aria-label={`Acabaram ${what}`}>
      <h2 className="title">Acabaram {what}</h2>
      <p>
        Você tem {helps[k]} {helps[k] === 1 ? 'ajuda' : 'ajudas'} de mais 5 {what.split(' ')[1]}.
      </p>
      <Button block onClick={() => use(k)}>
        <Plus size={18} /> Usar e continuar
      </Button>
      <Button block variant="secondary" onClick={end}>
        Encerrar a partida
      </Button>
    </div>
  );
}
