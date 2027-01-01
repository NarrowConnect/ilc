import {
  HardHat,
  Landmark,
  Map as MapIcon,
  Plane,
  Ship,
  ShoppingBasket,
  Siren,
  Building2,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { navigate, useBack } from '../router';
import type { TodayData, TodayItem } from '../today';
import { NextStep } from '../ui/NextStep';
import { left } from '../ui/WorkDay';

/**
 * Menu da cidade (doc 62): um botão só por cima do mapa, com o número do que espera pela pessoa.
 * Abre a obra em andamento e os atalhos que antes só se achavam tocando no prédio certo.
 */
export function useCityMenu(today: TodayData | null) {
  const [open, setOpen] = useState(false);
  useBack(open, () => setOpen(false));
  const n = (...kinds: TodayItem['kind'][]) => today?.items.filter((i) => kinds.includes(i.kind)).length ?? 0;
  // A obra conta até a pessoa dar o dia dela; sem carreira ainda não dá para trabalhar, então não cobra.
  const working = !today?.plan.daily.areas.find((a) => a.id === 'trabalho')?.locked;
  const site = today?.site ?? null;
  const canHelp = !!site && site.done < site.need && site.day !== 'usado' && working;
  return {
    open,
    setOpen,
    site,
    calls: n('ocorrencia'),
    ships: n('navio'),
    planes: n('aviao'),
    total: Number(canHelp) + n('ocorrencia', 'navio', 'aviao'),
  };
}
type Menu = ReturnType<typeof useCityMenu>;

export const CityMenuButton = ({ menu }: { menu: Menu }) => (
  <button
    className={`iconbtn city-menu-btn ${menu.open ? 'on' : ''}`}
    aria-label={menu.total ? `Menu da cidade (${menu.total} esperando)` : 'Menu da cidade'}
    aria-expanded={menu.open}
    onClick={() => menu.setOpen(!menu.open)}
  >
    <Landmark size={20} />
    {menu.total ? <span className="nav-badge">{menu.total}</span> : null}
  </button>
);

export function CityMenu({
  menu,
  town,
  port,
  airport,
  onPlaces,
}: {
  menu: Menu;
  /** O que já existe na cidade: atalho para o que está fechado não aparece. */
  town: boolean;
  port: boolean;
  airport: boolean;
  onPlaces: () => void;
}) {
  if (!menu.open) return null;
  const { site } = menu;
  const ready = site?.day === 'pronto' && site.done < site.need;
  const items: [string, ReactNode, () => void, number?][] = [
    ['Lugares', <MapIcon key="i" size={22} />, onPlaces],
    ['Recursos', <ShoppingBasket key="i" size={22} />, () => navigate('/recursos')],
  ];
  if (town)
    items.unshift(
      ['Bairro', <Building2 key="i" size={22} />, () => navigate('/bairro')],
      ['Chamados', <Siren key="i" size={22} />, () => navigate('/ocorrencias'), menu.calls],
    );
  if (port) items.push(['Porto', <Ship key="i" size={22} />, () => navigate('/porto'), menu.ships]);
  if (airport)
    items.push(['Aeroporto', <Plane key="i" size={22} />, () => navigate('/aeroporto'), menu.planes]);
  return (
    <>
      <div className="city-menu-back" onClick={() => menu.setOpen(false)} />
      <section className="city-menu" aria-label="Menu da cidade">
        {site ? (
          <NextStep
            step={{
              icon: <HardHat size={24} />,
              title: `Obra: ${site.name}`,
              detail: ready
                ? 'Seu dia de trabalho está pronto'
                : site.day === 'usado'
                  ? 'Você já trabalhou hoje'
                  : left(site),
              label: ready ? 'Trabalhar' : site.day === 'usado' ? 'Ver' : 'Ajudar',
              run: () => navigate('/bairro#obra'),
            }}
          />
        ) : null}
        <nav
          aria-label="Atalhos da cidade"
          style={{ gridTemplateColumns: `repeat(${items.length > 4 ? 3 : items.length}, 1fr)` }}
        >
          {items.map(([label, icon, run, n]) => (
            <button
              key={label}
              aria-label={n ? `${label} (${n} esperando)` : label}
              onClick={() => {
                menu.setOpen(false);
                run();
              }}
            >
              <span className="nav-ico">
                {icon}
                {n ? <span className="nav-badge">{n}</span> : null}
              </span>
              {label}
            </button>
          ))}
        </nav>
      </section>
    </>
  );
}
