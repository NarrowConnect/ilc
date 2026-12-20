import { Target } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, type RewardsToday, type Wallet } from '../api';
import { money } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { Button, Card, Pill, ProgressBar, Spinner } from '../ui';
import { TrendingUp } from 'lucide-react';

/** Saldo, renda e meta da semana (saiu do Início quando ele virou Feed; hoje vive no Cidadão). */
export function DailyPanel() {
  const { config } = useSession();
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [today, setToday] = useState<RewardsToday | null>(null);
  useEffect(() => {
    api<Wallet>('/wallet')
      .then(setWallet)
      .catch(() => {});
    api<RewardsToday>('/rewards/today')
      .then(setToday)
      .catch(() => {});
  }, []);
  const complementaryMax = today?.complementaryCents ?? 1000;
  const complementary = today?.complementaryPaid ? complementaryMax : 0;
  return (
    <>
      <Card className="card-gold">
        {wallet ? (
          <>
            <div className="between">
              <div className="lbl">Saldo em Democratas</div>
              {wallet.todayIncomeCents > 0 ? (
                <Pill tone="ok">
                  <TrendingUp size={13} /> {money(wallet.todayIncomeCents, true)} hoje
                </Pill>
              ) : null}
            </div>
            <div className="big num" style={{ marginTop: 6 }}>
              {money(wallet.balanceCents)}
            </div>
            <div className="sm" style={{ marginTop: 4 }}>
              {wallet.guaranteedTodayPaid
                ? 'Renda garantida de hoje creditada às 00:00'
                : `Renda garantida de ${money(config?.guaranteedDailyCents ?? 1000)} cai todo dia às 00:00, mesmo sem entrar no app`}
            </div>
            <div style={{ marginTop: 12 }}>
              <ProgressBar
                label="Renda complementar de hoje"
                right={`${money(complementary)} de ${money(complementaryMax)}`}
                value={complementary}
                max={complementaryMax}
              />
            </div>
            {today ? (
              <div style={{ marginTop: 10 }}>
                <ProgressBar
                  label="Recompensas de hoje"
                  right={`${money(today.earnedCents)} de ${money(today.capCents)}`}
                  value={today.earnedCents}
                  max={today.capCents}
                />
              </div>
            ) : null}
            <div className="row" style={{ marginTop: 12 }}>
              <Button style={{ flex: 1 }} onClick={() => navigate('/jogos')}>
                Fazer atividade
              </Button>
              <Button style={{ flex: 1 }} variant="ghost" onClick={() => navigate('/carteira')}>
                Ver extrato
              </Button>
            </div>
          </>
        ) : (
          <Spinner />
        )}
      </Card>

      <div className="between">
        <div className="sec">Meta da semana</div>
        <span className="sm">
          {today?.weekActiveDays ?? 0} de {today?.weekGoalDays ?? 5} dias
        </span>
      </div>
      <Card>
        <div className="row">
          <div className="ico g">
            <Target size={20} />
          </div>
          <div className="grow">
            <div className="h" style={{ fontSize: 15 }}>
              Dias com atividade na semana
            </div>
            <div style={{ marginTop: 6 }}>
              <ProgressBar
                value={Math.min(today?.weekActiveDays ?? 0, today?.weekGoalDays ?? 5)}
                max={today?.weekGoalDays ?? 5}
              />
            </div>
          </div>
        </div>
        <div className="sm" style={{ marginTop: 6 }}>
          Metas flexíveis: perder um dia não zera seu progresso.
        </div>
      </Card>
    </>
  );
}
