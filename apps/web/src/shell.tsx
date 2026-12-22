import {
  BarChart3,
  ClipboardCheck,
  Flag,
  Gamepad2,
  Globe2,
  Hammer,
  GraduationCap,
  Home,
  Landmark,
  Menu,
  Scale,
  SlidersHorizontal,
  Swords,
  Trophy,
  User,
  UserRound,
  Wallet,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { navigate } from './router';
import { useSession } from './session';
import { useToday } from './today';
import { Sheet } from './ui';

/** Abas do menu de baixo (doc 27). `match` lista as rotas que acendem a aba. */
export const NAV = [
  { path: '/', label: 'Início', Icon: Home, match: ['/', '/jogos', '/copa'] },
  { path: '/mundo', label: 'Mundo', Icon: Globe2, match: ['/mundo'] },
  { path: '/conflito', label: 'Conflito', Icon: Swords, match: ['/conflito'] },
  { path: '/governo', label: 'Governo', Icon: Landmark, match: ['/governo'] },
  {
    path: '/cidadao',
    label: 'Cidadão',
    Icon: User,
    match: [
      '/cidadao',
      '/carteira',
      '/perfil',
      '/carreiras',
      '/projetos',
      '/justica',
      '/homologacao',
      '/moderacao',
      '/admin',
    ],
  },
] as const;

const MORE = [
  { path: '/carteira', label: 'Carteira', Icon: Wallet },
  { path: '/jogos', label: 'Jogos', Icon: Gamepad2 },
  { path: '/copa', label: 'Copa de Inteligência', Icon: Trophy },
  { path: '/carreiras', label: 'Carreiras e XP', Icon: GraduationCap },
  { path: '/projetos', label: 'Projetos nacionais', Icon: Hammer },
  { path: '/justica', label: 'Pontuação e justiça', Icon: Scale },
  { path: '/perfil', label: 'Perfil e configurações', Icon: UserRound },
];
const MORE_ADMIN = [
  { path: '/homologacao', label: 'Homologação', Icon: ClipboardCheck },
  { path: '/moderacao', label: 'Moderação do Feed', Icon: Flag },
  { path: '/admin/economia', label: 'Painel de economia', Icon: BarChart3 },
  { path: '/admin/carreiras', label: 'Conteúdo das carreiras', Icon: GraduationCap },
  { path: '/admin/config', label: 'Configuração', Icon: SlidersHorizontal },
];

export function TopBar({
  title,
  subtitle,
  right,
  back,
  className = '',
}: {
  className?: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  back?: boolean;
}) {
  return (
    <header className={`topbar ${className}`}>
      {back ? (
        <button className="iconbtn" aria-label="Voltar" onClick={() => history.back()}>
          ‹
        </button>
      ) : (
        <img src="/logo.png" alt="" />
      )}
      <div>
        <div className="t">{title}</div>
        {subtitle ? <div className="s">{subtitle}</div> : null}
      </div>
      <div className="r">{right}</div>
    </header>
  );
}

const on = (match: readonly string[], path: string) =>
  match.some((m) => (m === '/' ? path === '/' : path === m || path.startsWith(m + '/')));

export function BottomNav({ path }: { path: string }) {
  const { me } = useSession();
  const today = useToday(path);
  const [more, setMore] = useState(false);
  const badge = (p: string) =>
    p === '/governo'
      ? (today?.badges.governo ?? 0)
      : p === '/conflito'
        ? (today?.badges.conflito ?? 0)
        : p === '/cidadao'
          ? (today?.badges.cidadao ?? 0)
          : 0;
  const isAdmin = !!me?.user.roles.includes('admin');
  const go = (p: string) => {
    setMore(false);
    navigate(p);
  };
  return (
    <>
      <nav className="bottom-nav" aria-label="Navegação principal">
        {NAV.map(({ path: p, label, Icon, match }) => {
          const n = badge(p);
          return (
            <button
              key={p}
              aria-current={on(match, path) ? 'page' : undefined}
              aria-label={n ? `${label} (${n} pendente${n > 1 ? 's' : ''})` : label}
              onClick={() => navigate(p)}
            >
              <span className="nav-ico">
                <Icon size={22} />
                {n ? <span className="nav-badge">{n > 9 ? '9+' : n}</span> : null}
              </span>
              {label}
            </button>
          );
        })}
        <button aria-label="Mais opções" aria-expanded={more} onClick={() => setMore(true)}>
          <span className="nav-ico">
            <Menu size={22} />
          </span>
          Mais
        </button>
      </nav>
      <Sheet open={more} onClose={() => setMore(false)}>
        <div className="h" style={{ fontSize: 17, marginBottom: 8 }}>
          Mais
        </div>
        <div className="list">
          {[...MORE, ...(isAdmin ? MORE_ADMIN : [])].map(({ path: p, label, Icon }) => (
            <button key={p} className="it" style={{ width: '100%' }} onClick={() => go(p)}>
              <div className="ico g">
                <Icon size={20} />
              </div>
              <div className="grow h" style={{ fontSize: 15, textAlign: 'left' }}>
                {label}
              </div>
            </button>
          ))}
        </div>
      </Sheet>
    </>
  );
}
