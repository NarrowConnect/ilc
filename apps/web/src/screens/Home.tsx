import {
  Bell,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Flag,
  Scale,
  Target,
  UserRound,
  Vote,
} from 'lucide-react';

const KIND_ICON = {
  votacao: Vote,
  defesa: Scale,
  missao: Target,
  homologacao: ClipboardCheck,
  moderacao: Flag,
} as const;
import { useEffect, useState } from 'react';
import { api, type Announcement, type Wallet } from '../api';
import { money, when } from '../format';
import { navigate } from '../router';
import { AppUpdateBanner, InstallPrompt } from '../InstallBanner';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Feed } from './Feed';
import { useToday } from '../today';
import { Button, Card } from '../ui';

export function Home() {
  const { me } = useSession();
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [news, setNews] = useState<Announcement[] | null>(null);
  const agenda = useToday('/');

  useEffect(() => {
    api<Wallet>('/wallet')
      .then(setWallet)
      .catch(() => {});
    api<{ items: Announcement[] }>('/announcements')
      .then((r) => setNews(r.items))
      .catch(() => setNews([]));
  }, []);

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
          <div className="strip" aria-label="Para você hoje">
            {agenda.items.map((i) => (
              <button key={i.id} className="strip-item" onClick={() => navigate(i.route)}>
                <span className="strip-ring">
                  {(() => {
                    const I = KIND_ICON[i.kind];
                    return <I size={24} />;
                  })()}
                </span>
                <span className="strip-t">{i.title}</span>
              </button>
            ))}
          </div>
        ) : null}
        <Card>
          <div className="between">
            <button
              className="linkbtn"
              style={{
                textAlign: 'left',
                background: 'none',
                border: 0,
                color: 'inherit',
                cursor: 'pointer',
              }}
              onClick={() => navigate('/carteira')}
            >
              <div className="sm">Saldo (ver extrato)</div>
              <div className="h num" style={{ fontSize: 18 }}>
                {wallet ? money(wallet.balanceCents) : '…'}
              </div>
            </button>
            <Button onClick={() => navigate('/jogos')}>Fazer atividade</Button>
          </div>
        </Card>

        {news && news.length > 0 ? (
          <>
            <div className="sec">Comunicados e eventos</div>
            <Card className="list">
              {news.slice(0, 2).map((n) => (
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
              ))}
            </Card>
          </>
        ) : null}
        <Feed />
      </main>
    </>
  );
}
