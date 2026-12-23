import { useEffect, useState } from 'react';
import { api, type RewardsToday } from '../api';
import { money } from '../format';
import { ProgressBar } from '../ui';

/** Semana e recompensas de hoje, na aba Cidadão. */
export function DailyPanel() {
  const [today, setToday] = useState<RewardsToday | null>(null);
  useEffect(() => {
    api<RewardsToday>('/rewards/today')
      .then(setToday)
      .catch(() => {});
  }, []);
  if (!today) return null;
  const extra = today.complementaryPaid ? today.complementaryCents : 0;
  return (
    <>
      <div className="stack">
        <div className="between">
          <h2 className="h" style={{ fontSize: 18 }}>
            Sua semana
          </h2>
          <span className="sm">
            {today.weekActiveDays} de {today.weekGoalDays} dias
          </span>
        </div>
        <div
          className="week"
          role="img"
          aria-label={`${today.weekActiveDays} de ${today.weekGoalDays} dias com atividade. Perder um dia não zera a semana.`}
        >
          {Array.from({ length: today.weekGoalDays }, (_, i) => (
            <i key={i} className={i < today.weekActiveDays ? 'on' : ''} />
          ))}
        </div>
      </div>
      <ProgressBar
        label="Recompensas de hoje"
        right={`${money(today.earnedCents)} de ${money(today.capCents)}`}
        value={today.earnedCents}
        max={today.capCents}
      />
      <ProgressBar
        label="Renda complementar"
        right={`${money(extra)} de ${money(today.complementaryCents)}`}
        value={extra}
        max={today.complementaryCents}
      />
    </>
  );
}
