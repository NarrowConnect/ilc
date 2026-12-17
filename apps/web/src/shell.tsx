import { Gamepad2, Globe2, Home, Landmark, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { navigate } from './router';

export const NAV = [
  { path: '/', label: 'Início', Icon: Home },
  { path: '/carteira', label: 'Carteira', Icon: Wallet },
  { path: '/mundo', label: 'Mundo', Icon: Globe2 },
  { path: '/jogos', label: 'Jogos', Icon: Gamepad2 },
  { path: '/governo', label: 'Governo', Icon: Landmark },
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

export function BottomNav({ path }: { path: string }) {
  return (
    <nav className="bottom-nav" aria-label="Navegação principal">
      {NAV.map(({ path: p, label, Icon }) => (
        <button key={p} aria-current={path === p ? 'page' : undefined} onClick={() => navigate(p)}>
          <Icon size={22} />
          {label}
        </button>
      ))}
    </nav>
  );
}
