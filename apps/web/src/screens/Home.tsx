import {
  Hammer,
  Ship,
  Plane,
  Siren,
  CalendarDays,
  ChevronDown,
  CircleFadingPlus,
  ChevronsUp,
  ClipboardCheck,
  Factory,
  Flag,
  Heart,
  LayoutGrid,
  Scale,
  Shield,
  SquarePlus,
  Target,
  Trophy,
  Users,
  Vote,
} from 'lucide-react';

const KIND_ICON = {
  votacao: Vote,
  defesa: Scale,
  missao: Target,
  promocao: ChevronsUp,
  homologacao: ClipboardCheck,
  moderacao: Flag,
  copa: Trophy,
  servico: Shield,
  esquadrao: Users,
  evento: CalendarDays,
  empresa: Factory,
  bairro: Hammer,
  ocorrencia: Siren,
  aviao: Plane,
  navio: Ship,
} as const;
import { lazy, Suspense, useEffect, useState } from 'react';
import { api, type Announcement } from '../api';
import { when } from '../format';
import { navigate } from '../router';
import { AppUpdatePrompt, InstallPrompt } from '../InstallBanner';
import { PushReminder } from '../PushReminder';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Round } from '../ui/Round';
import { Feed } from './Feed';
import { FirstSteps, PlanStrip, stepOf } from './Plan';
import { Notifications } from './Notifications';
import { useToday } from '../today';
import { Sheet } from '../ui';
import { SurveyInvite } from './Survey';
import { PlanIcon } from '../planIcons';
import { NextStep } from '../ui/NextStep';
import { VoteCall, voteOf } from '../ui/VoteCall';

/** O editor só é baixado quando alguém vai criar. */
const Composer = lazy(() => import('./Composer').then((m) => ({ default: m.Composer })));

export function Home() {
  const { me } = useSession();
  const [news, setNews] = useState<Announcement[] | null>(null);
  const agenda = useToday('/');
  // O que já está no cartão de próximo passo não se repete na faixa.
  const pending = agenda?.items.filter((i) => i.title !== agenda.plan.next.title) ?? [];
  const [tab, setTab] = useState<'todos' | 'seguindo'>('todos');
  const [bell, setBell] = useState(false);
  const [menu, setMenu] = useState(false);
  const [today, setToday] = useState(false);
  // A votação tem o próprio cartão: o próximo passo não repete a mesma chamada.
  const vote = voteOf(agenda);
  const voteIsNext = !!vote && agenda?.plan.next.title === vote.title;
  const journeyOver = !!agenda?.plan.journey.claimed;
  const extra = pending.length + Math.min(news?.length ?? 0, 3);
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
        logo
        className="clean"
        title="Nação Digital"
        right={
          <>
            <button className="ghost-ico" aria-label="Criar" onClick={() => setMenu(true)}>
              <SquarePlus size={25} />
            </button>
            <button
              className="ghost-ico"
              aria-label={agenda?.notifications ? `Avisos (${agenda.notifications} novos)` : 'Avisos'}
              onClick={() => setBell(true)}
            >
              <Heart size={25} />
              {agenda?.notifications ? <span className="nav-badge">{agenda.notifications}</span> : null}
            </button>
            <button
              className="ghost-ico"
              aria-label="Meu perfil"
              onClick={() => navigate(`/c/${me?.user.id}`)}
            >
              <Round
                size={28}
                p={{
                  userId: me?.user.id ?? '',
                  nickname: me?.profile?.nickname ?? '?',
                  hasAvatar: !!me?.profile?.avatarUrl,
                }}
              />
            </button>
          </>
        }
      />
      <main className="page">
        <AppUpdatePrompt />
        <InstallPrompt />
        <PushReminder />
        <SurveyInvite />
        <Feed
          version={version}
          isAdmin={!!me?.user.roles.includes('admin')}
          following={tab === 'seguindo'}
          onNewStory={() => setCompose('story')}
          onNewPost={() => setCompose('post')}
          tabs={
            <>
              {vote && (journeyOver || !voteIsNext) ? <VoteCall item={vote} /> : null}
              {agenda && !agenda.plan.journey.claimed ? (
                <FirstSteps plan={agenda.plan} extra={extra} onMore={() => setToday(true)} />
              ) : agenda ? (
                <div className="home-today">
                  <button
                    className="go"
                    onClick={() => (voteIsNext ? setToday(true) : navigate(agenda.plan.next.route))}
                  >
                    <PlanIcon id={voteIsNext ? 'lista' : agenda.plan.next.icon} size={20} />
                    <span>{voteIsNext ? 'Seu plano de hoje' : agenda.plan.next.title}</span>
                  </button>
                  <button
                    className="dots"
                    aria-label={`Para você hoje: ${agenda.plan.daily.done} de ${agenda.plan.daily.need} áreas do plano, ${extra} item(ns) a mais`}
                    onClick={() => setToday(true)}
                  >
                    {Array.from({ length: agenda.plan.daily.need }, (_, i) => (
                      <i key={i} className={i < agenda.plan.daily.done ? 'on' : ''} />
                    ))}
                    <span className="more">{extra ? `+${extra}` : <ChevronDown size={14} />}</span>
                  </button>
                </div>
              ) : null}
              <div className="ig-tabs" role="tablist">
                {(
                  [
                    ['todos', 'Para todos'],
                    ['seguindo', 'Seguindo'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    role="tab"
                    aria-selected={tab === id}
                    className={tab === id ? 'on' : ''}
                    onClick={() => setTab(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          }
        />
        {compose ? (
          <Suspense fallback={null}>
            <Composer
              kind={compose}
              onClose={() => setCompose(null)}
              onDone={() => setVersion((v) => v + 1)}
            />
          </Suspense>
        ) : null}
        <Sheet open={menu} onClose={() => setMenu(false)} title="Criar">
          <div className="menu-list">
            {(
              [
                ['post', 'Publicação', LayoutGrid],
                ['story', 'Story', CircleFadingPlus],
              ] as const
            ).map(([kind, label, Icon]) => (
              <button
                key={kind}
                onClick={() => {
                  setMenu(false);
                  setCompose(kind);
                }}
              >
                <Icon size={22} /> {label}
              </button>
            ))}
          </div>
        </Sheet>
        <Sheet open={today} onClose={() => setToday(false)} title="Para você hoje">
          {agenda ? (
            <div className="plan-home">
              <NextStep step={stepOf(agenda.plan)} />
              <PlanStrip plan={agenda.plan} />
            </div>
          ) : null}
          {pending.length ? (
            <div className="menu-list" style={{ marginTop: 8 }}>
              {pending.map((i) => {
                const I = KIND_ICON[i.kind];
                return (
                  <button key={i.id} onClick={() => navigate(i.route)}>
                    <I size={20} color="var(--gold)" />
                    <span>{i.title}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
          {news?.length ? (
            <>
              <div className="sec">Comunicados</div>
              {news.slice(0, 3).map((n) => (
                <div key={n.id} style={{ padding: '8px 0' }}>
                  <b>{n.title}</b>
                  <div className="sm">
                    {n.ministry ? `${n.ministry}, ` : ''}
                    {when(n.publishedAt)}
                  </div>
                  <div style={{ marginTop: 4, fontSize: 14 }}>{n.body}</div>
                </div>
              ))}
            </>
          ) : null}
        </Sheet>
        <Notifications open={bell} onClose={() => setBell(false)} />
      </main>
    </>
  );
}
