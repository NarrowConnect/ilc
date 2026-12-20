import { Bell, ChevronRight, FileText, Target, TrendingUp, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, type Announcement, type RewardsToday, type Wallet } from '../api';
import { money, when } from '../format';
import { navigate } from '../router';
import { AppUpdateBanner, InstallPrompt } from '../InstallBanner';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { useToday } from '../today';
import { Button, Card, Pill, ProgressBar, Spinner } from '../ui';

export function Home() {
  const { me, config } = useSession();
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [news, setNews] = useState<Announcement[] | null>(null);
  const [today, setToday] = useState<RewardsToday | null>(null);
  const agenda = useToday('/');

  useEffect(() => {
    api<Wallet>('/wallet')
      .then(setWallet)
      .catch(() => {});
    api<RewardsToday>('/rewards/today')
      .then(setToday)
      .catch(() => {});
    api<{ items: Announcement[] }>('/announcements')
      .then((r) => setNews(r.items))
      .catch(() => setNews([]));
  }, []);

  // Renda complementar: paga pela 1ª atividade concluída no dia.
  const complementaryMax = today?.complementaryCents ?? 1000;
  const complementary = today?.complementaryPaid ? complementaryMax : 0;

  return (
    <>
      <TopBar
        title="Início"
        subtitle={me?.profile ? `Olá, ${me.profile.nickname}` : 'Feed Nacional'}
        right={
          <>
            <button className="iconbtn" aria-label="Comunicados">
              <Bell size={18} />
            </button>
            <button className="iconbtn" aria-label="Meu perfil" onClick={() => navigate('/perfil')}>
              <UserRound size={18} />
            </button>
          </>
        }
      />
      <main className="page">
        <AppUpdateBanner />
        <InstallPrompt />
        {agenda && agenda.items.length ? (
          <Card title="Para você hoje">
            <div className="list">
              {agenda.items.map((i) => (
                <button key={i.id} className="it" style={{ width: '100%' }} onClick={() => navigate(i.route)}>
                  <div className="grow" style={{ textAlign: 'left' }}>
                    <div className="h" style={{ fontSize: 15 }}>
                      {i.title}
                    </div>
                    <div className="sm">{i.detail}</div>
                  </div>
                  <ChevronRight size={18} color="var(--muted)" />
                </button>
              ))}
            </div>
          </Card>
        ) : null}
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

        <div className="sec">Comunicados e eventos</div>
        <Card className="list">
          {news === null ? (
            <Spinner />
          ) : news.length === 0 ? (
            <div className="empty">Nenhum comunicado oficial por enquanto.</div>
          ) : (
            news.map((n) => (
              <div className="it" key={n.id}>
                <div className="ico b">
                  <FileText size={20} />
                </div>
                <div className="grow">
                  <div className="h" style={{ fontSize: 15 }}>
                    {n.title}
                  </div>
                  <div className="sm">
                    {n.ministry ? `${n.ministry} · ` : ''}
                    {when(n.publishedAt)}
                  </div>
                  <div className="sm" style={{ color: 'var(--text)', marginTop: 4 }}>
                    {n.body}
                  </div>
                </div>
                <ChevronRight size={18} color="var(--muted)" />
              </div>
            ))
          )}
        </Card>
      </main>
    </>
  );
}
