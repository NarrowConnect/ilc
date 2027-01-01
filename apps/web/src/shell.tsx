import { ALPHA_VERSION } from '@nd/shared';
import {
  BarChart3,
  Bug,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Download,
  Flag,
  Gamepad2,
  Globe2,
  Hammer,
  HardHat,
  GraduationCap,
  Home,
  Landmark,
  Menu,
  Scale,
  Ship,
  ShoppingBasket,
  Siren,
  Smartphone,
  Sparkles,
  Star,
  SlidersHorizontal,
  Swords,
  Target,
  Trophy,
  User,
  UserRound,
  Users,
  VenetianMask,
  Vote,
  Wallet,
  Wrench,
  CalendarDays,
} from 'lucide-react';
import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { canInstallIos } from './install';
import { IosInstallSheet } from './IosInstall';
import { UpdateSheet, useApkDownload, useApkUpdate } from './InstallBanner';
import { AllNews } from './News';
import { navigate, pressBack, useBack } from './router';
import { useSession } from './session';
import { useToday } from './today';
import { glide, Sheet } from './ui';
import { Thumb, type ArtId } from './ui/Art';
import { useHold } from './ui/Hint';

/** Abas do menu de baixo (doc 27). `match` lista as rotas que acendem a aba. */
export const NAV = [
  {
    path: '/',
    label: 'Início',
    about: 'O Feed da nação, o seu resumo e o que espera por você hoje.',
    Icon: Home,
    match: ['/', '/plano', '/jogos', '/copa', '/infiltrados', '/c'],
  },
  {
    path: '/mundo',
    label: 'Mundo',
    about: 'A cidade em 3D: seu terreno, obras, empresas e os prédios com mini jogos.',
    Icon: Globe2,
    match: ['/mundo', '/bairro', '/recursos', '/ocorrencias', '/porto', '/aeroporto', '/enfeites'],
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
    about: 'Orçamento, eventos, ciência, votações e transparência.',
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
      '/avisos',
      '/carreiras',
      '/esquadrao',
      '/medalhas',
      '/projetos',
      '/justica',
      '/homologacao',
      '/moderacao',
      '/admin',
    ],
  },
] as const;

interface Door {
  path: string;
  label: string;
  about: string;
  art: ArtId;
  Icon: typeof Home;
  /** Só aparece quando a administração já abriu esta parte. */
  needs?: 'bairro' | 'comercio';
}
/** Lugares para ir, com foto, no alto da folha Mais: três grupos pelo que a pessoa quer fazer (doc 62). */
const DOORS: { title: string; doors: Door[] }[] = [
  {
    title: 'Construir a cidade',
    doors: [
      {
        path: '/bairro',
        label: 'Nosso bairro',
        about: 'Os índices da cidade, a obra em andamento e a votação da próxima.',
        art: 'obras',
        Icon: Hammer,
        needs: 'bairro',
      },
      {
        path: '/ocorrencias',
        label: 'Chamados',
        about: 'Pedidos da cidade que qualquer cidadão atende e que somam nos índices.',
        art: 'gato',
        Icon: Siren,
        needs: 'bairro',
      },
      {
        path: '/recursos',
        label: 'Recursos',
        about: 'A sua cota diária de tábua, aço e outros recursos.',
        art: 'fabrica',
        Icon: ShoppingBasket,
      },
      {
        path: '/porto',
        label: 'Porto',
        about: 'Navios e trem que compram o que as empresas produzem.',
        art: 'carga',
        Icon: Ship,
        needs: 'comercio',
      },
    ],
  },
  {
    title: 'Crescer',
    doors: [
      {
        path: '/carreiras',
        label: 'Carreiras',
        about: 'Admissão, missões, Biblioteca, exame e promoção.',
        art: 'escola',
        Icon: GraduationCap,
      },
      {
        path: '/copa',
        label: 'Copa',
        about: 'Prova nacional com classificação e Hall dos vencedores.',
        art: 'ciencia',
        Icon: Trophy,
      },
      {
        path: '/jogos',
        label: 'Jogos',
        about: 'Todos os jogos em um lugar só, com o que ainda paga hoje.',
        art: 'museu',
        Icon: Gamepad2,
      },
      {
        path: '/infiltrados',
        label: 'Infiltrados',
        about: 'Partida em grupo: ache os espiões no Arquivo, ou seja um deles.',
        art: 'tropa',
        Icon: VenetianMask,
      },
    ],
  },
  {
    title: 'Participar',
    doors: [
      {
        path: '/governo#votacao',
        label: 'Votação',
        about: 'Consultas e pesquisas em que a nação decide, com voto secreto.',
        art: 'congresso',
        Icon: Vote,
      },
      {
        path: '/projetos',
        label: 'Projetos',
        about: 'Metas que todos cumprem juntos com o trabalho das carreiras.',
        art: 'praca',
        Icon: HardHat,
      },
      {
        path: '/esquadrao',
        label: 'Esquadrão',
        about: 'O seu grupo de amigos, com uma meta por semana.',
        art: 'frente',
        Icon: Users,
      },
      {
        path: '/governo#eventos',
        label: 'Eventos',
        about: 'Eventos da Democracia: veja a agenda e inscreva-se.',
        art: 'orla',
        Icon: CalendarDays,
      },
    ],
  },
];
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
  { path: '/moderacao', label: 'Moderação', about: 'Denúncias do Feed e dos Infiltrados.', Icon: Flag },
  {
    path: '/admin/pesquisa',
    label: 'Pesquisa por aba',
    about: 'Nota de cada aba, o que os jogadores gostam e as ideias deles.',
    Icon: Star,
  },
  {
    path: '/admin/alpha',
    label: 'Alpha 1.0',
    about: 'Respostas guardadas do questionário e checklist de validação.',
    Icon: ClipboardList,
  },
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
    path: '/admin/testes',
    label: 'Infiltrados',
    about: 'Partidas, equilíbrio, links de teste e relatos.',
    Icon: Bug,
  },
  {
    path: '/admin/manutencao',
    label: 'Manutenção do jogo',
    about: 'Fecha o jogo para os jogadores enquanto você publica uma versão.',
    Icon: Wrench,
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
  logo,
  className = '',
}: {
  className?: string;
  /** Marca da nação ao lado do título (só no Início). */
  logo?: boolean;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  /** `true` volta na história; uma função fecha uma tela interna. */
  back?: boolean | (() => void);
}) {
  const inner = typeof back === 'function' ? back : null;
  useBack(!!inner, () => inner?.());
  return (
    <header className={`topbar ${back ? 'back' : ''} ${className}`}>
      {back ? (
        <button className="iconbtn" aria-label="Voltar" onClick={() => (inner ? inner() : pressBack(false))}>
          <ChevronLeft size={26} />
        </button>
      ) : null}
      {logo ? <img src="/logo.png" alt="" /> : null}
      <div>
        <h1 className="t">{title}</h1>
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
  const [news, setNews] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [ios, setIos] = useState(false);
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
              // Tocar de novo na área em que se está volta ao topo.
              onClick={() => (path === p ? window.scrollTo({ top: 0, behavior: glide() }) : navigate(p))}
            >
              <span className="nav-ico">
                <Icon size={24} strokeWidth={1.8} />
                {n ? <span className="nav-badge">{n > 9 ? '9+' : n}</span> : null}
              </span>
              {label}
            </NavItem>
          );
        })}
        <button aria-label="Mais opções" aria-expanded={more} onClick={() => setMore(true)}>
          <span className="nav-ico">
            <Menu size={24} strokeWidth={1.8} />
            {update ? <span className="nav-badge">1</span> : null}
          </span>
          Mais
        </button>
      </nav>
      <Sheet open={more} onClose={() => setMore(false)} title="Mais">
        {DOORS.map(({ title, doors }) => (
          <section key={title} className="door-group">
            <h3 className="sec">{title}</h3>
            <div className="doors">
              {doors
                .filter((d) => !d.needs || today?.open?.includes(d.needs))
                .map(({ path: p, label, about, art, Icon }) => (
                  <NavItem key={p} about={about} label={label} icon={<Icon />} onClick={() => go(p)}>
                    <Thumb id={art} size={52} />
                    {label}
                  </NavItem>
                ))}
            </div>
          </section>
        ))}
        <div className="list" style={{ marginTop: 12 }}>
          {MORE.map(({ path: p, label, about, Icon }) => (
            <NavItem key={p} about={about} label={label} icon={<Icon />} className="it" onClick={() => go(p)}>
              <Icon size={22} color="var(--muted)" />
              <span className="grow h">{label}</span>
              <ChevronRight size={18} color="var(--muted)" />
            </NavItem>
          ))}
          <NavItem
            about="O que mudou nas últimas atualizações."
            label="Novidades"
            icon={<Sparkles />}
            className="it"
            onClick={() => {
              setMore(false);
              setNews(true);
            }}
          >
            <Sparkles size={22} color="var(--muted)" />
            <span className="grow h">Novidades</span>
            <ChevronRight size={18} color="var(--muted)" />
          </NavItem>
          {(isAdmin ? MORE_ADMIN : []).map(({ path: p, label, about, Icon }) => (
            <NavItem key={p} about={about} label={label} icon={<Icon />} className="it" onClick={() => go(p)}>
              <Icon size={22} color="var(--muted)" />
              <span className="grow h">{label}</span>
              <ChevronRight size={18} color="var(--muted)" />
            </NavItem>
          ))}
          {update ? (
            <NavItem
              about="Baixa e instala a versão nova por cima desta. Sua conta continua igual."
              label="Atualizar aplicativo"
              icon={<Download />}
              className="it"
              onClick={() => {
                setMore(false);
                setUpdating(true);
              }}
            >
              <Download size={22} color="var(--gold)" />
              <span className="grow">
                <span className="h">Atualizar o aplicativo</span>
                <span className="sm" style={{ display: 'block' }}>
                  Versão {update.versionName}
                </span>
              </span>
              <ChevronRight size={18} color="var(--muted)" />
            </NavItem>
          ) : null}
          {canInstallIos() ? (
            <NavItem
              about="Mostra como pôr o ícone do jogo na tela do seu iPhone."
              label="Instalar no iPhone"
              icon={<Smartphone />}
              className="it"
              onClick={() => {
                setMore(false);
                setIos(true);
              }}
            >
              <Smartphone size={22} color="var(--muted)" />
              <span className="grow h">Instalar no iPhone</span>
              <ChevronRight size={18} color="var(--muted)" />
            </NavItem>
          ) : null}
          {download ? (
            <a className="it" href={download.url} download>
              <Download size={22} color="var(--muted)" />
              <span className="grow">
                <span className="h">Baixar o app para Android</span>
                <span className="sm" style={{ display: 'block' }}>
                  Versão {download.versionName}
                </span>
              </span>
            </a>
          ) : null}
        </div>
        <p className="sm" style={{ margin: '12px 0 0' }}>
          {ALPHA_VERSION}. Os valores podem mudar durante os testes.
        </p>
      </Sheet>
      <AllNews open={news} onClose={() => setNews(false)} />
      <IosInstallSheet open={ios} onClose={() => setIos(false)} />
      <UpdateSheet apk={update} open={updating} onClose={() => setUpdating(false)} />
    </>
  );
}
