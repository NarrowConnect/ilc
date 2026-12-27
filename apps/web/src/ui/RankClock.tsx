import { rankTimeLeft } from '@nd/shared';
import { useEffect, useRef, useState } from 'react';
import { whenAhead } from '../format';
import { ProgressBar } from './index';

export interface RankDays {
  have: number;
  need: number;
  ok: boolean;
  since: string | null;
  readyAt: string | null;
}

/**
 * Tempo na patente e na carreira, em dias e horas. A conta corre na tela, mas quem libera a promoção é o
 * servidor: ao zerar, `onReady` busca o estado de novo.
 */
export function RankClock({
  days,
  joinedAt,
  onReady,
}: {
  days: RankDays;
  joinedAt: string | null;
  onReady?: () => void;
}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(t);
  }, []);
  const left = days.readyAt ? Date.parse(days.readyAt) - now : 0;
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (days.ok || left > 0 || !days.readyAt || asked.current === days.readyAt) return;
    asked.current = days.readyAt;
    onReady?.();
  }, [days, left, onReady]);
  if (!days.since || !days.readyAt) return null;
  const total = Date.parse(days.readyAt) - Date.parse(days.since);
  const done = left <= 0;
  const career = joinedAt ? rankTimeLeft(now - Date.parse(joinedAt)) : null;
  return (
    <div className="rank-clock">
      <ProgressBar
        value={done ? 1 : total - left}
        max={done ? 1 : total}
        label="Tempo na patente"
        right={done ? 'Cumprido' : `Falta: ${rankTimeLeft(left)}`}
      />
      <div className="sm">
        {done ? null : `Libera ${whenAhead(days.readyAt, now)}. `}
        {career
          ? career === 'agora'
            ? 'Você entrou na carreira agora.'
            : `Na carreira há ${career}.`
          : null}
      </div>
    </div>
  );
}
