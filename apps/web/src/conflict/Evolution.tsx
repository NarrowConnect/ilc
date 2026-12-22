import {
  CAREERS,
  MEDALS,
  SERVICES,
  serviceById,
  SKILL_BRANCHES,
  skillById,
  SKILLS,
  skillProblem,
  SKILL_MESSAGES,
  STAFF_RANK,
} from '@nd/shared';
import {
  Backpack,
  BadgePlus,
  Binoculars,
  BookOpen,
  CalendarCheck,
  Check,
  Compass,
  Crown,
  Flame,
  Footprints,
  HeartPulse,
  Lock,
  Medal,
  Megaphone,
  Package,
  Ribbon,
  Route,
  Shield,
  Sparkles,
  Star,
  Swords,
  Target,
  Truck,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { navigate } from '../router';
import { Button, Card, ProgressBar, Sheet } from '../ui';
import type { War } from './types';

/** Um ícone para cada habilidade e medalha (chaves em `packages/shared/src/war/skills.ts`). */
const ICONS: Record<string, LucideIcon> = {
  passos: Footprints,
  mochila: Backpack,
  chave: Wrench,
  caminhao: Truck,
  bussola: Compass,
  socorro: BadgePlus,
  escudo: Shield,
  coracao: HeartPulse,
  estrela: Star,
  binoculo: Binoculars,
  rota: Route,
  medalha: Medal,
  fita: Ribbon,
  calendario: CalendarCheck,
  coroa: Crown,
  chama: Flame,
  raio: Zap,
  alvo: Target,
  caixa: Package,
  megafone: Megaphone,
  livro: BookOpen,
};
const Icon = ({ id, size = 22 }: { id: string; size?: number }) => {
  const I = ICONS[id] ?? Star;
  return <I size={size} aria-hidden />;
};

export const RANKS = CAREERS.find((c) => c.id === 'militar')!.ranks;
const days = (n: number) => `${n} dia${n === 1 ? '' : 's'}`;

/** O que uma patente abre: sai das mesmas regras que o servidor confere. */
export function rankPerks(war: War, i: number): string[] {
  const { commandSlots, vision } = war.config.rules;
  const slots = commandSlots[i]!;
  return [
    ...SERVICES.filter((s) => s.minRank === i).map((s) => s.name),
    ...(slots ? [`Comanda ${slots} ${slots === 1 ? 'divisão' : 'divisões'}`] : []),
    ...(i === STAFF_RANK ? ['Forma divisões e fortifica'] : []),
    vision[i + 1]! >= 99
      ? 'Vê o mapa inteiro'
      : `Vê até ${vision[i + 1]} fronteira${vision[i + 1] === 1 ? '' : 's'} da capital`,
  ];
}

// ───────────── Próximo passo ─────────────

export interface Step {
  icon: ReactNode;
  title: string;
  detail: string;
  label: string;
  run: () => void;
}

/** A ação mais útil agora: a pessoa nunca precisa procurar o que fazer. */
export function nextStep(
  war: War,
  now: number,
  go: {
    finish: () => void;
    route: () => void;
    start: (service: string) => void;
    promote: () => void;
    tab: (t: 'evolucao' | 'comando' | 'servicos') => void;
  },
): Step {
  const { services: s, progress: p, me } = war;
  if (!me.soldier)
    return {
      icon: <Swords size={20} />,
      title: 'Entre na carreira militar',
      detail: 'Uma prova curta abre serviços, habilidades e o comando de tropas',
      label: 'Alistar',
      run: () => navigate('/carreiras'),
    };
  if (p.promotion?.eligible)
    return {
      icon: <Crown size={20} />,
      title: `Promoção a ${RANKS[p.promotion.nextRank!]}`,
      detail: 'Você cumpriu todas as exigências',
      label: 'Promover',
      run: go.promote,
    };
  if (s.current?.status === 'rota' && !s.current.routeStarted)
    return {
      icon: <Route size={20} />,
      title: 'Desafio de rota esperando',
      detail: serviceById(s.current.service)!.name,
      label: 'Jogar',
      run: go.route,
    };
  if (s.current?.status === 'andamento' && Date.parse(s.current.endsAt) <= now)
    return {
      icon: <Check size={20} />,
      title: 'Serviço terminado',
      detail: serviceById(s.current.service)!.name,
      label: 'Concluir',
      run: go.finish,
    };
  if (SKILLS.some((k) => !skillProblem(k.id, p.skills, p.xp, p.rules)))
    return {
      icon: <Sparkles size={20} />,
      title: `${p.points.free} ponto${p.points.free === 1 ? '' : 's'} de habilidade`,
      detail: 'Escolha a próxima habilidade da sua árvore',
      label: 'Escolher',
      run: () => go.tab('evolucao'),
    };
  if (
    me.commandSlots > me.commanding &&
    war.divisions.some((d) => d.nation === 'dg' && !d.commanded && d.status !== 'treinando')
  )
    return {
      icon: <Shield size={20} />,
      title: 'Uma divisão espera seu comando',
      detail: `Você comanda ${me.commanding} de ${me.commandSlots}`,
      label: 'Assumir',
      run: () => go.tab('comando'),
    };
  if (!s.current && !s.hospitalUntil) {
    // Sugere o serviço suave de maior XP que a patente permite; o de risco é escolha da pessoa.
    const best = s.items.filter((x) => !x.locked && !x.risk).sort((a, b) => b.xp - a.xp)[0]!;
    return {
      icon: <Footprints size={20} />,
      title: best.name,
      detail: `${best.minutes} min · ${best.xp} XP${p.streak && !p.servedToday ? ` · mantém ${days(p.streak)} seguidos` : ''}`,
      label: 'Começar',
      run: () => go.start(best.id),
    };
  }
  return {
    icon: <BookOpen size={20} />,
    title: s.hospitalUntil ? 'Enquanto se recupera, estude' : 'Enquanto o serviço corre, estude',
    detail: 'O Quiz Profissional também dá XP militar',
    label: 'Estudar',
    run: () => navigate('/carreiras'),
  };
}

export const NextStep = ({ step, busy }: { step: Step; busy: boolean }) => (
  <div className="war-next">
    <span className="war-next-ico">{step.icon}</span>
    <div className="grow">
      <b>{step.title}</b>
      <small>{step.detail}</small>
    </div>
    <button disabled={busy} onClick={step.run}>
      {step.label}
    </button>
  </div>
);

// ───────────── Aba Evolução ─────────────

export function Evolution({
  war,
  busy,
  learn,
  promote,
}: {
  war: War;
  busy: boolean;
  learn: (skill: string) => Promise<boolean>;
  promote: () => void;
}) {
  const p = war.progress;
  const [open, setOpen] = useState<string | null>(null);
  const [medal, setMedal] = useState<string | null>(null);
  const skill = open ? skillById(open) : null;
  const problem = open ? skillProblem(open, p.skills, p.xp, p.rules) : null;
  const m = p.medals.find((x) => x.id === medal);
  const promo = p.promotion;
  return (
    <>
      {war.me.soldier && promo ? (
        <Card title={war.me.rankName}>
          {promo.nextRank !== null ? (
            <>
              <ProgressBar
                value={Math.min(promo.xp.have, promo.xp.need)}
                max={promo.xp.need}
                label={`XP para ${RANKS[promo.nextRank]}`}
                right={`${promo.xp.have}/${promo.xp.need}`}
              />
              <div className="war-checks">
                {(
                  [
                    [promo.missions.ok, `Missões ${promo.missions.have}/${promo.missions.need}`],
                    [promo.days.ok, `Dias ${promo.days.have}/${promo.days.need}`],
                    [promo.exam.ok, `Exame ${promo.exam.needPct}%`],
                    [promo.vacancy.ok, 'Vaga'],
                  ] as const
                ).map(([ok, text]) => (
                  <span key={text} className={ok ? 'ok' : ''}>
                    {ok ? <Check size={13} /> : <Lock size={13} />} {text}
                  </span>
                ))}
              </div>
              <p className="sm">
                <b>{RANKS[promo.nextRank]} abre:</b> {rankPerks(war, promo.nextRank).join(' · ')}
              </p>
              <Button
                block
                style={{ marginTop: 10 }}
                variant={promo.eligible ? 'primary' : 'ghost'}
                disabled={busy}
                onClick={promo.eligible ? promote : () => navigate('/carreiras')}
              >
                {promo.eligible ? `Promover a ${RANKS[promo.nextRank]}` : 'Missões e exame'}
              </Button>
            </>
          ) : (
            <p className="sm">Você está na patente mais alta, com {promo.xp.have || p.xp} XP.</p>
          )}
        </Card>
      ) : null}

      <div className="grid2">
        <Card>
          <div className="war-stat">
            <Flame size={24} color={p.streak ? 'var(--gold)' : 'var(--muted)'} />
            <b>{days(p.streak)}</b>
          </div>
          <p className="sm">
            Sequência de serviço. +{p.rules.streakPct}% de XP por dia, até{' '}
            {p.rules.streakPct * p.rules.streakMaxDays}%.
          </p>
        </Card>
        <Card>
          <div className="war-stat">
            <Target size={24} color="var(--gold)" />
            <b>
              {Math.min(p.weekly.done, p.weekly.goal)}/{p.weekly.goal}
            </b>
          </div>
          <p className="sm">Operação da semana, de todos juntos. Meta: +{p.weekly.material} de material.</p>
        </Card>
      </div>

      <Card title="Habilidades">
        <p className="sm">
          {p.points.free} ponto{p.points.free === 1 ? '' : 's'} para usar. Um ponto a cada{' '}
          {p.rules.xpPerPoint} XP militar; o XP não é gasto.
        </p>
        <div className="skill-tree">
          {SKILL_BRANCHES.map((b) => (
            <div key={b.id} className="skill-branch">
              <h4>{b.name}</h4>
              {SKILLS.filter((s) => s.branch === b.id).map((s) => {
                const pr = skillProblem(s.id, p.skills, p.xp, p.rules);
                const state = pr === 'SKILL_OWNED' ? 'owned' : pr ? 'locked' : 'open';
                return (
                  <button
                    key={s.id}
                    className={`skill ${state}`}
                    aria-label={`${s.name}: ${state === 'owned' ? 'aprendida' : state === 'open' ? 'disponível' : 'bloqueada'}`}
                    onClick={() => setOpen(s.id)}
                  >
                    <span className="skill-ico">
                      <Icon id={s.icon} />
                    </span>
                    <span>{s.name}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </Card>

      <Card title={`Medalhas (${p.medals.filter((x) => x.earned).length}/${MEDALS.length})`}>
        <div className="medal-grid">
          {p.medals.map((x) => (
            <button key={x.id} className={`medal ${x.earned ? 'on' : ''}`} onClick={() => setMedal(x.id)}>
              <Icon id={x.icon} size={24} />
              <span>{x.name}</span>
              {!x.earned ? (
                <small>
                  {x.have}/{x.goal}
                </small>
              ) : null}
            </button>
          ))}
        </div>
      </Card>

      <Card title="O que cada patente abre">
        {RANKS.map((name, i) => (
          <div key={name} className={`war-rank ${war.me.rank === i ? 'on' : ''}`}>
            <b>{name}</b>
            <div className="sm">{rankPerks(war, i).join(' · ')}</div>
          </div>
        ))}
      </Card>

      <Sheet open={!!skill} onClose={() => setOpen(null)}>
        {skill ? (
          <div className="war-sheet">
            <span className={`skill-ico big ${problem === 'SKILL_OWNED' ? 'gold' : ''}`}>
              <Icon id={skill.icon} size={34} />
            </span>
            <div className="h" style={{ fontSize: 20 }}>
              {skill.name}
            </div>
            <p className="sm">{skill.description}</p>
            {problem === 'SKILL_OWNED' ? (
              <p className="sm">Aprendida. O efeito já vale.</p>
            ) : (
              <>
                {!war.me.soldier || problem ? (
                  <p className="sm">
                    {!war.me.soldier ? 'As habilidades são da carreira militar.' : SKILL_MESSAGES[problem!]}
                  </p>
                ) : null}
                <Button
                  block
                  disabled={busy || !!problem || !war.me.soldier}
                  onClick={() => void learn(skill.id).then((ok) => ok && setOpen(null))}
                >
                  Aprender · {p.rules.tierCost[skill.tier - 1]} ponto
                  {p.rules.tierCost[skill.tier - 1] === 1 ? '' : 's'}
                </Button>
              </>
            )}
          </div>
        ) : null}
      </Sheet>
      <Sheet open={!!m} onClose={() => setMedal(null)}>
        {m ? (
          <div className="war-sheet">
            <span className={`skill-ico big ${m.earned ? 'gold' : ''}`}>
              <Icon id={m.icon} size={34} />
            </span>
            <div className="h" style={{ fontSize: 20 }}>
              {m.name}
            </div>
            <p className="sm">{m.description}</p>
            <div style={{ width: '100%' }}>
              <ProgressBar
                value={m.have}
                max={m.goal}
                label={m.earned ? 'Conquistada' : 'Progresso'}
                right={`${m.have}/${m.goal}`}
              />
            </div>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}

// ───────────── Celebração ─────────────

export interface Done {
  before: War;
  after: War;
  /** Serviço cumprido, para poder repetir. Nulo na promoção. */
  service: string | null;
}

/** Resumo do que mudou: XP, pontos, medalhas, sequência e patente. Compara o antes e o depois do servidor. */
export function Celebration({
  done,
  busy,
  onClose,
  onRepeat,
  onSkills,
}: {
  done: Done | null;
  busy: boolean;
  onClose: () => void;
  onRepeat: (service: string) => void;
  onSkills: () => void;
}) {
  if (!done) return null;
  const { before: a, after: b, service } = done;
  const p = b.progress;
  const xp = p.xp - a.progress.xp;
  const points = p.points.total - a.progress.points.total;
  const medals = p.medals.filter((m) => m.earned && !a.progress.medals.find((x) => x.id === m.id)?.earned);
  const promoted = b.me.rank !== a.me.rank;
  const def = service ? serviceById(service)! : null;
  return (
    <Sheet open onClose={onClose}>
      <div className="war-sheet">
        <span className="skill-ico big gold pop-once">
          {promoted ? <Crown size={34} /> : <Check size={34} />}
        </span>
        <div className="h" style={{ fontSize: 22 }}>
          {promoted ? `Você agora é ${b.me.rankName}` : 'Serviço cumprido'}
        </div>
        {promoted ? (
          <p className="sm">Agora você tem: {rankPerks(b, b.me.rank!).join(' · ')}</p>
        ) : (
          <>
            <p className="sm">{def!.name}</p>
            <p className="war-xp">{xp > 0 ? `+${xp} XP` : 'XP do dia completo'}</p>
            {xp <= 0 ? (
              <p className="sm">O teto de XP em serviços volta amanhã. O material foi entregue.</p>
            ) : null}
            {p.promotion?.nextRank != null ? (
              <div style={{ width: '100%' }}>
                <ProgressBar
                  value={Math.min(p.promotion.xp.have, p.promotion.xp.need)}
                  max={p.promotion.xp.need}
                  label={`XP para ${RANKS[p.promotion.nextRank]}`}
                  right={`${p.promotion.xp.have}/${p.promotion.xp.need}`}
                />
              </div>
            ) : null}
          </>
        )}
        <div className="war-gains">
          {points > 0 ? (
            <span>
              <Sparkles size={16} /> +{points} ponto{points === 1 ? '' : 's'} de habilidade
            </span>
          ) : null}
          {medals.map((m) => (
            <span key={m.id}>
              <Icon id={m.icon} size={16} /> Medalha {m.name}
            </span>
          ))}
          {p.streak > a.progress.streak ? (
            <span>
              <Flame size={16} /> {days(p.streak)} seguido{p.streak === 1 ? '' : 's'}
            </span>
          ) : null}
        </div>
        {points > 0 ? (
          <Button block disabled={busy} onClick={onSkills}>
            Escolher habilidade
          </Button>
        ) : null}
        {service && xp > 0 && !b.services.current ? (
          <Button
            block
            variant={points > 0 ? 'ghost' : 'primary'}
            disabled={busy}
            onClick={() => onRepeat(service)}
          >
            Fazer de novo
          </Button>
        ) : null}
        <Button block variant="ghost" onClick={onClose}>
          Continuar
        </Button>
      </div>
    </Sheet>
  );
}
