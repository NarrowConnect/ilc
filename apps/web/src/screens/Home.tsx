import { Bell, ChevronRight, FileText, Target, TrendingUp, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, type Announcement, type Wallet } from '../api';
import { money, when } from '../format';
import { navigate } from '../router';
import { InstallBanner } from '../InstallBanner';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Button, Card, Pill, ProgressBar, Spinner } from '../ui';

export function Home() {
  const { me, config } = useSession();
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [news, setNews] = useState<Announcement[] | null>(null);

  useEffect(() => {
    api<Wallet>('/wallet')
      .then(setWallet)
      .catch(() => {});
    api<{ items: Announcement[] }>('/announcements')
      .then((r) => setNews(r.items))
      .catch(() => setNews([]));
  }, []);

  const complementary = 0; // Renda complementar: liberada pelas atividades da Central de Jogos (Fase 2).
  const complementaryMax = config?.guaranteedDailyCents ?? 1000;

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
        <InstallBanner />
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
                {wallet.todayIncomeCents > 0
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
          <span className="sm">{wallet?.weekIncomeDays ?? 0} de 7 dias</span>
        </div>
        <Card>
          <div className="row">
            <div className="ico g">
              <Target size={20} />
            </div>
            <div className="grow">
              <div className="h" style={{ fontSize: 15 }}>
                Renda cidadã recebida na semana
              </div>
              <div style={{ marginTop: 6 }}>
                <ProgressBar value={wallet?.weekIncomeDays ?? 0} max={7} />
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
