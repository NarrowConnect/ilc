import {
  baseKind,
  TOWN_WORKS,
  townWork,
  type TownAttributeId,
  type TownBand,
  type TownSource,
  type TownWorkDef,
} from '@nd/shared';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Droplets,
  Factory,
  Gauge,
  GraduationCap,
  Hammer,
  HeartPulse,
  Lock,
  ShieldCheck,
  Smile,
  Sparkles,
  Users,
  Wheat,
} from 'lucide-react';
import { useState } from 'react';
import { navigate, useBack } from '../router';
import { Card } from '../ui';
import { useExplain, type HintInfo } from '../ui/Hint';
import './Town.css';

/** Índices da cidade: o painel do mapa, a janela de cada índice e o que cada obra soma (doc 53). */

export interface CityAttribute {
  id: TownAttributeId;
  name: string;
  value: number;
  band: TownBand;
  /** Quanto soma ou tira da produção das empresas. */
  pct: number;
  nearLow: boolean;
  sources: TownSource[];
}
export interface CityBands {
  low: number;
  high: number;
  highPct: number;
  lowPct: number;
}
export interface City {
  index: number;
  bonusPct: number;
  quizzesPerPoint: number;
  bands: CityBands;
  attributes: CityAttribute[];
}
/** O que uma obra soma num índice. */
export interface Gives {
  attribute: string;
  points: number;
  people: number;
}

export const ATTR_ICONS: Record<TownAttributeId, typeof Droplets> = {
  agua_esgoto: Droplets,
  saude: HeartPulse,
  comida: Wheat,
  educacao: GraduationCap,
  seguranca: ShieldCheck,
  felicidade: Smile,
};
const ABOUT: Record<TownAttributeId, string> = {
  agua_esgoto: 'A média entre quem tem água e quem tem esgoto. Cai quando chega gente e não há obra nova.',
  saude: 'Quantos habitantes têm atendimento. As pesquisas de saúde também somam aqui.',
  comida: 'Quantos habitantes encontram comida perto de casa.',
  educacao: 'Quantos habitantes têm vaga. Os quizzes que todos terminam no dia somam pontos até meia-noite.',
  seguranca: 'Quantos habitantes têm proteção por perto. Cada ocorrência resolvida soma até a meia-noite.',
  felicidade: 'Metade vem dos outros cinco índices, metade do lazer.',
};

export const signedPct = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`;
const num = (n: number) => n.toLocaleString('pt-BR');
const points = (n: number) => `${n} ${n === 1 ? 'ponto' : 'pontos'}`;

/** Janela de um índice: o que é, o que está somando nele e o efeito na produção. */
export function attrInfo(a: CityAttribute, more: NonNullable<HintInfo['rows']> = []): HintInfo {
  const Icon = ATTR_ICONS[a.id];
  return {
    icon: <Icon />,
    title: `${a.name}: ${a.value} de 100`,
    text: ABOUT[a.id],
    rows: [
      ...a.sources.map((s) => ({
        icon: townWork(s.id) ? <Hammer /> : s.id === 'base' ? <Building2 /> : <Sparkles />,
        label: s.name,
        value: `+${s.points}`,
      })),
      ...more,
      { icon: <Factory />, label: 'Na produção', value: a.pct ? signedPct(a.pct) : 'Não muda' },
    ],
  };
}

/** Uma frase com o que a obra soma, pronta ou quando ficar pronta. */
export function givesText(g: Gives, done: boolean): string {
  const who = `atende ${num(g.people)} habitantes`;
  if (!done) return `Quando ficar pronta, soma ${points(g.points)} em ${g.attribute} e ${who}.`;
  return g.points
    ? `Soma ${points(g.points)} em ${g.attribute} e ${who}.`
    : `${who.charAt(0).toUpperCase()}${who.slice(1)} em ${g.attribute}.`;
}

/** Número geral no mapa. Tocar abre os seis índices; tocar num deles diz o que está somando. */
export function CityPanel({ city }: { city: City }) {
  const [open, setOpen] = useState(false);
  const explain = useExplain();
  useBack(open, () => setOpen(false));
  const { low, high } = city.bands;
  const band = city.index >= high ? 'alta' : city.index < low ? 'baixa' : 'normal';
  const weak = city.attributes.filter((a) => a.band === 'baixa').length;
  return (
    <section className={`city ${open ? 'open' : ''}`} aria-label="Índices da cidade">
      <button className={`city-top ${band}`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Gauge size={20} />
        {open ? <span className="grow">Cidade</span> : <span className="sr-only">Índice da cidade</span>}
        <b>{city.index}</b>
        {weak && !open ? (
          <i className="city-alert">
            <span className="sr-only">
              {weak} {weak === 1 ? 'índice baixo' : 'índices baixos'}
            </span>
          </i>
        ) : null}
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      {open ? (
        <>
          {city.attributes.map((a) => {
            const Icon = ATTR_ICONS[a.id];
            return (
              <button key={a.id} className={`city-row ${a.band}`} onClick={() => explain(attrInfo(a))}>
                <Icon size={18} />
                <span className="grow">{a.name}</span>
                <b>{a.value}%</b>
                <span className="town-bar" aria-hidden>
                  <span style={{ width: `${a.value}%` }} />
                </span>
              </button>
            );
          })}
          <button className="city-row city-sum" onClick={() => navigate('/bairro')}>
            <Factory size={18} />
            <span className="grow">Produção</span>
            <b className={city.bonusPct > 0 ? 'pos' : city.bonusPct < 0 ? 'neg' : ''}>
              {city.bonusPct ? signedPct(city.bonusPct) : 'Normal'}
            </b>
          </button>
        </>
      ) : null}
    </section>
  );
}

/** Níveis de um prédio que evolui, do primeiro ao terceiro. */
const levelsOf = (kind: string): TownWorkDef[] => {
  const base = baseKind(kind);
  const all: readonly TownWorkDef[] = TOWN_WORKS;
  return all.some((w) => w.upgrades === base) ? all.filter((w) => w.id === base || w.upgrades === base) : [];
};
const levelOf = (kind: string) => Number(/_([23])$/.exec(kind)?.[1] ?? 1);

/** O que o prédio soma, em uma linha, para o balão do mapa. Nulo em prédio que não mexe nos índices. */
export function buildingText(
  kind: string,
  city: City | null,
  work?: { done: boolean; gives: Gives | null } | null,
): string | null {
  if (work?.gives) return givesText(work.gives, work.done);
  if (kind === 'escola' && city)
    return `A cada ${city.quizzesPerPoint} quizzes terminados no dia por todos, a Educação ganha 1 ponto.`;
  return null;
}

/** Cartão da tela do prédio: o que soma agora e o que cada evolução traz. */
export function BuildingBonus({
  kind,
  city,
  work,
}: {
  kind: string;
  city: City | null;
  work?: { done: boolean; gives: Gives | null } | null;
}) {
  const text = buildingText(kind, city, work);
  const levels = levelsOf(kind);
  const now = work && !work.done ? 0 : levelOf(kind);
  if (!text && !levels.length) return null;
  return (
    <Card title={levels.length ? 'Evoluções' : 'O que esta construção soma'}>
      {text ? (
        <div className="row">
          <Users size={20} color="var(--muted)" />
          <span className="grow">{text}</span>
        </div>
      ) : null}
      {levels.map((w) => {
        const n = w.level ?? 1;
        return (
          <div key={w.id} className="row bonus-level">
            {n <= now ? (
              <Check size={20} color="var(--ok)" aria-label="Ativo" />
            ) : (
              <Lock size={20} color="var(--muted)" aria-label="Ainda não" />
            )}
            <span className="grow">
              <b>{w.name}</b>
              <span className="sm">{w.brings}</span>
            </span>
          </div>
        );
      })}
    </Card>
  );
}
