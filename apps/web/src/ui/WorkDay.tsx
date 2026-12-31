import { Check, ChevronRight, GraduationCap, HardHat, Target } from 'lucide-react';
import { navigate } from '../router';
import { useToday, type TodayData } from '../today';
import { ProgressBar } from '.';
import { ConfirmButton } from './Hint';
import { NextStep } from './NextStep';

type Site = NonNullable<TodayData['site']>;
const left = (s: Site) =>
  s.done < s.need ? `${s.done} de ${s.need} dias de trabalho` : 'Falta entregar material';

/** Trabalhar na obra do bairro: o botão quando dá, ou o que falta fazer antes, com o caminho. */
export function WorkDay({ day, busy, run }: { day: Site['day']; busy: boolean; run: () => void }) {
  const area = useToday()?.plan.daily.areas.find((a) => a.id === 'trabalho');
  if (day === 'usado')
    return (
      <p className="row" style={{ margin: 0 }}>
        <Check size={20} color="var(--ok)" />
        Seu dia de hoje já foi usado. Volte amanhã.
      </p>
    );
  if (day === 'pronto')
    return (
      <ConfirmButton
        disabled={busy}
        info={{
          icon: <HardHat />,
          title: 'Dar o dia de hoje à obra',
          text: 'Sua missão de hoje vale um dia de trabalho. Ele vai para esta obra ou para um projeto nacional, não para os dois.',
          action: { label: 'Trabalhar na obra', run },
        }}
      >
        Trabalhar na obra
      </ConfirmButton>
    );
  const Icon = area?.locked ? GraduationCap : Target;
  return (
    <div className="list">
      <button className="it" onClick={() => navigate(area?.locked ? '/carreiras' : '/carreiras#missoes')}>
        <Icon size={22} color="var(--gold)" />
        <span className="grow">
          <span className="h">{area?.locked ? 'Entre numa carreira' : 'Cumpra uma missão de hoje'}</span>
          <span className="sm" style={{ display: 'block' }}>
            {area?.locked
              ? 'Uma prova curta abre as missões, e cada uma vale um dia aqui.'
              : 'Ela vale o seu dia de trabalho nesta obra.'}
          </span>
        </span>
        <ChevronRight size={18} color="var(--muted)" />
      </button>
    </div>
  );
}

/** Faixa no pé do Mundo: a obra aberta e o botão de ajudar. Sai depois que a pessoa usa o dia. */
export function SiteStrip({ site }: { site: Site }) {
  if (site.day === 'usado') return null;
  const ready = site.day === 'pronto' && site.done < site.need;
  return (
    <div className="world-banner site-strip">
      <NextStep
        step={{
          icon: <HardHat size={24} />,
          title: `Obra: ${site.name}`,
          detail: ready ? 'Seu dia de trabalho está pronto' : left(site),
          label: ready ? 'Trabalhar' : 'Ajudar',
          run: () => navigate('/bairro#obra'),
        }}
      />
    </div>
  );
}

/** Em Missões: para onde vai o trabalho de hoje. `waiting`: há missão pronta para resgatar. */
export function SiteCard({ site, waiting }: { site: Site; waiting: boolean }) {
  if (site.day === 'pronto')
    return (
      <NextStep
        step={{
          icon: <HardHat size={24} />,
          title: `Trabalhe na obra: ${site.name}`,
          detail: 'Sua missão de hoje vale um dia de trabalho',
          label: 'Trabalhar',
          run: () => navigate('/bairro#obra'),
        }}
      />
    );
  return (
    <button className="site-card" onClick={() => navigate('/bairro#obra')}>
      <ProgressBar value={site.done} max={site.need} label={`Obra: ${site.name}`} right={left(site)} />
      <span className="sm">
        {site.day === 'usado'
          ? 'Seu dia de trabalho de hoje já foi usado.'
          : waiting
            ? 'Resgate a missão pronta para poder trabalhar na obra.'
            : 'Cumpra uma missão e trabalhe na obra ainda hoje.'}
      </span>
    </button>
  );
}
