import {
  BarChart3,
  ClipboardCheck,
  Download,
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
  Target,
  Trophy,
  User,
  UserRound,
  Wallet,
} from 'lucide-react';
import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { UpdateSheet, useApkDownload, useApkUpdate } from './InstallBanner';
import { navigate } from './router';
import { useSession } from './session';
import { useToday } from './today';
import { Sheet } from './ui';
import { useHold } from './ui/Hint';

/** Abas do menu de baixo (doc 27). `match` lista as rotas que acendem a aba. */
export const NAV = [
  {
    path: '/',
    label: 'Início',
    about: 'O Feed da nação, o seu resumo e o que espera por você hoje.',
    Icon: Home,
    match: ['/', '/plano', '/jogos', '/copa'],
  },
  {
    path: '/mundo',
    label: 'Mundo',
    about: 'A cidade em 3D: seu terreno, obras, empresas e os prédios com mini jogos.',
    Icon: Globe2,
    match: ['/mundo'],
  },
  {
    path: '/conflito',
    label: 'Conflito',
    about: 'O mapa de guerra, as divisões e a carreira militar.',
    Icon: Swords,
    match: ['/conflito'],
  },
  {
    path: '/governo',
    label: 'Governo',
    about: 'Orçamento, ciência, votações e transparência.',
    Icon: Landmark,
    match: ['/governo'],
  },
  {
    path: '/cidadao',
    label: 'Cidadão',
    about: 'Seus indicadores, carreiras, pontuação e perfil.',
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
  {
    path: '/plano',
    label: 'Plano do dia',
    about: 'Três áreas por dia valem um acelerador. Aqui também ficam os primeiros passos.',
    Icon: Target,
  },
  {
    path: '/carteira',
    label: 'Carteira',
    about: 'Seu saldo em Đ, o extrato e a renda diária.',
    Icon: Wallet,
  },
  { path: '/jogos', label: 'Jogos', about: 'Quiz, Despacho e Memória em um lugar só.', Icon: Gamepad2 },
  {
    path: '/copa',
    label: 'Copa de Inteligência',
    about: 'Prova nacional com classificação e Hall dos vencedores.',
    Icon: Trophy,
  },
  {
    path: '/carreiras',
    label: 'Carreiras e XP',
    about: 'Admissão, missões, Biblioteca, exame e promoção.',
    Icon: GraduationCap,
  },
  {
    path: '/projetos',
    label: 'Projetos nacionais',
    about: 'Metas que todos cumprem juntos com o trabalho das carreiras.',
    Icon: Hammer,
  },
  {
    path: '/justica',
    label: 'Pontuação e justiça',
    about: 'Sua pontuação cívica, advertências e recursos.',
    Icon: Scale,
  },
  {
    path: '/perfil',
    label: 'Perfil e configurações',
    about: 'Seus dados, privacidade e opções do aplicativo.',
    Icon: UserRound,
  },
];
const MORE_ADMIN = [
  {
    path: '/homologacao',
    label: 'Homologação',
    about: 'Fila única do que espera decisão da administração.',
    Icon: ClipboardCheck,
  },
  { path: '/moderacao', label: 'Moderação do Feed', about: 'Denúncias do Feed para analisar.', Icon: Flag },
  {
    path: '/admin/economia',
    label: 'Painel de economia',
    about: 'Emissão, circulação e inflação.',
    Icon: BarChart3,
  },
  {
    path: '/admin/carreiras',
    label: 'Conteúdo das carreiras',
    about: 'Perguntas das provas e textos da Biblioteca.',
    Icon: GraduationCap,
  },
  {
    path: '/admin/config',
    label: 'Configuração',
    about: 'Valores da economia e das regras do jogo.',
    Icon: SlidersHorizontal,
  },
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
  /** `true` volta na história; uma função fecha uma tela interna. */
  back?: boolean | (() => void);
}) {
  return (
    <header className={`topbar ${className}`}>
      {back ? (
        <button
          className="iconbtn"
          aria-label="Voltar"
          onClick={() => (typeof back === 'function' ? back() : history.back())}
        >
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

/** Item de menu: tocar abre, segurar explica o que há lá. */
function NavItem({
  about,
  label,
  icon,
  className = '',
  onClick,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { about: string; label: string; icon: ReactNode }) {
  const hold = useHold({
    icon,
    title: label,
    text: about,
    action: { label: 'Abrir', run: () => onClick?.(null!) },
  });
  return (
    <button className={`${className} hintable`} onClick={onClick} {...hold} {...rest}>
      {children}
    </button>
  );
}

export function BottomNav({ path }: { path: string }) {
  const { me } = useSession();
  const today = useToday(path);
  const [more, setMore] = useState(false);
  const update = useApkUpdate();
  const download = useApkDownload();
  const [updating, setUpdating] = useState(false);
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
        {NAV.map(({ path: p, label, about, Icon, match }) => {
          const n = badge(p);
          return (
            <NavItem
              key={p}
              about={about}
              label={label}
              icon={<Icon />}
              aria-current={on(match, path) ? 'page' : undefined}
              aria-label={n ? `${label} (${n} pendente${n > 1 ? 's' : ''})` : label}
              onClick={() => navigate(p)}
            >
              <span className="nav-ico">
                <Icon size={22} />
                {n ? <span className="nav-badge">{n > 9 ? '9+' : n}</span> : null}
              </span>
              {label}
            </NavItem>
          );
        })}
        <button aria-label="Mais opções" aria-expanded={more} onClick={() => setMore(true)}>
          <span className="nav-ico">
            <Menu size={22} />
            {update ? <span className="nav-badge">1</span> : null}
          </span>
          Mais
        </button>
      </nav>
      <Sheet open={more} onClose={() => setMore(false)}>
        <div className="h" style={{ fontSize: 17, marginBottom: 8 }}>
          Mais
        </div>
        <div className="list">
          {[...MORE, ...(isAdmin ? MORE_ADMIN : [])].map(({ path: p, label, about, Icon }) => (
            <NavItem
              key={p}
              about={about}
              label={label}
              icon={<Icon />}
              className="it"
              style={{ width: '100%' }}
              onClick={() => go(p)}
            >
              <div className="ico g">
                <Icon size={20} />
              </div>
              <div className="grow h" style={{ fontSize: 15, textAlign: 'left' }}>
                {label}
              </div>
            </NavItem>
          ))}
          {update ? (
            <NavItem
              about="Baixa e instala a versão nova por cima desta. Sua conta continua igual."
              label="Atualizar aplicativo"
              icon={<Download />}
              className="it"
              style={{ width: '100%' }}
              onClick={() => {
                setMore(false);
                setUpdating(true);
              }}
            >
              <div className="ico">
                <Download size={20} />
              </div>
              <div className="grow h" style={{ fontSize: 15, textAlign: 'left' }}>
                Atualizar aplicativo ({update.versionName})
              </div>
            </NavItem>
          ) : null}
          {download ? (
            <a className="it" href={download.url} download>
              <div className="ico g">
                <Download size={20} />
              </div>
              <div className="grow h" style={{ fontSize: 15 }}>
                Baixar o app para Android ({download.versionName})
              </div>
            </a>
          ) : null}
        </div>
      </Sheet>
      <UpdateSheet apk={update} open={updating} onClose={() => setUpdating(false)} />
    </>
  );
}
