import {
  Bell,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Film,
  ImagePlus,
  Plus,
  Flag,
  Scale,
  Shield,
  Target,
  Trophy,
  UserRound,
  Users,
  Vote,
} from 'lucide-react';

const KIND_ICON = {
  votacao: Vote,
  defesa: Scale,
  missao: Target,
  homologacao: ClipboardCheck,
  moderacao: Flag,
  copa: Trophy,
  servico: Shield,
  esquadrao: Users,
} as const;
import { useEffect, useState } from 'react';
import { api, type Announcement } from '../api';
import { when } from '../format';
import { navigate } from '../router';
import { AppUpdateBanner, InstallPrompt } from '../InstallBanner';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Composer } from './Composer';
import { Feed } from './Feed';
import { PlanStrip, stepOf } from './Plan';
import { Notifications } from './Notifications';
import { useToday } from '../today';
import { Card, Tabs } from '../ui';
import { NextStep } from '../ui/NextStep';

export function Home() {
  const { me } = useSession();
  const [news, setNews] = useState<Announcement[] | null>(null);
  const agenda = useToday('/');
  // O que já está no cartão de próximo passo não se repete na faixa.
  const pending = agenda?.items.filter((i) => i.title !== agenda.plan.next.title) ?? [];
  const [tab, setTab] = useState<'todos' | 'seguindo'>('todos');
  const [bell, setBell] = useState(false);
  const [menu, setMenu] = useState(false);
  const [compose, setCompose] = useState<'post' | 'story' | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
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
            <div style={{ position: 'relative' }}>
              <button
                className="iconbtn"
                aria-label="Criar"
                aria-haspopup="menu"
                aria-expanded={menu}
                onClick={() => setMenu((m) => !m)}
              >
                <Plus size={20} />
              </button>
              {menu ? (
                <>
                  <div className="popover-backdrop" onClick={() => setMenu(false)} />
                  <div className="popover" role="menu">
                    <button
                      role="menuitem"
                      onClick={() => {
                        setMenu(false);
                        setCompose('post');
                      }}
                    >
                      <ImagePlus size={18} /> Publicação
                    </button>
                    <button
                      role="menuitem"
                      onClick={() => {
                        setMenu(false);
                        setCompose('story');
                      }}
                    >
                      <Film size={18} /> Story
                    </button>
                  </div>
                </>
              ) : null}
            </div>
            <button
              className="iconbtn"
              style={{ position: 'relative' }}
              aria-label={agenda?.notifications ? `Avisos (${agenda.notifications} novos)` : 'Avisos'}
              onClick={() => setBell(true)}
            >
              <Bell size={18} />
              {agenda?.notifications ? <span className="nav-badge">{agenda.notifications}</span> : null}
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
        {agenda ? (
          <div className="plan-home">
            <NextStep step={stepOf(agenda.plan)} />
            <PlanStrip plan={agenda.plan} />
          </div>
        ) : null}
        {pending.length ? (
          <div className="strip" aria-label="Para você hoje">
            {pending.map((i) => (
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
        <Feed
          version={version}
          following={tab === 'seguindo'}
          onNewStory={() => setCompose('story')}
          tabs={
            <Tabs
              tabs={[
                { id: 'todos', label: 'Para todos' },
                { id: 'seguindo', label: 'Seguindo' },
              ]}
              value={tab}
              onChange={setTab}
            />
          }
        />
        {compose ? (
          <Composer kind={compose} onClose={() => setCompose(null)} onDone={() => setVersion((v) => v + 1)} />
        ) : null}
        <Notifications open={bell} onClose={() => setBell(false)} />
      </main>
    </>
  );
}
