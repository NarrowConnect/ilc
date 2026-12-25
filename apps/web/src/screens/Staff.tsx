import {
  autoText,
  nextTraining,
  STAFF_SKILL_NAMES,
  STAFF_SKILLS,
  type StaffRules,
  type StaffSkill,
  staffLevelName,
} from '@nd/shared';
import { ArrowLeftRight, Check, Gauge, GraduationCap, TrendingUp, Users, Zap } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '../api';
import { money } from '../format';
import { buzz, play } from '../sound';
import { Button, Pill, ProgressBar, Sheet } from '../ui';
import { celebrate } from '../ui/celebrate';
import { Count } from '../ui/Finale';
import { daysGained, levelProgress, teamChange, type TeamChange } from './staff-rules';
import { Pips, WorkerBadge, WorkerFace } from './WorkerFace';

/**
 * Níveis e habilidades de um funcionário (doc 46, seção 4). O servidor decide dias, preço e efeito; aqui a
 * pessoa vê o que cada escolha vale no tamanho atual da empresa.
 */
export interface StaffMember {
  id: string;
  title: string;
  dailyWageCents: number;
  status: 'ativo' | 'suspenso';
  hiredDay: string;
  levelName: string;
  skills: StaffSkill[];
  workedDays: number;
  training: { costCents: number; needDays: number; daysLeft: number } | null;
  swapCents: number;
}

export const SKILL_ICON: Record<StaffSkill, ReactNode> = {
  automatico: <Zap />,
  producao: <TrendingUp />,
  rapidez: <Gauge />,
};
const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const days = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`;

/** O que uma escolha faz nesta empresa. */
export function skillEffect(s: StaffSkill, slots: number, r: StaffRules): string {
  if (s === 'automatico') return `Começa sozinho ${autoText(1, slots, r.autoPerDay)}`;
  if (s === 'producao') return `Produz mais ${num(r.productionPct / slots)}%`;
  return `Ciclo ${num(r.speedPct / slots)}% mais curto`;
}

const SEEN = 'nd.staff.seen';
const readSeen = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(SEEN) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
};
/** Dias que cada um ganhou desde a última visita à equipe. Só o aparelho sabe: não vai ao servidor. */
export function useDaysGained(staff: StaffMember[]): Record<string, number> {
  const [seen] = useState(readSeen);
  const now = JSON.stringify(Object.fromEntries(staff.map((x) => [x.id, x.workedDays])));
  useEffect(() => {
    try {
      localStorage.setItem(SEEN, JSON.stringify({ ...readSeen(), ...(JSON.parse(now) as object) }));
    } catch {
      /* sem armazenamento: o avanço só não aparece */
    }
  }, [now]);
  const gained = Object.fromEntries(staff.map((x) => [x.id, daysGained(x.workedDays, seen[x.id])]));
  const any = Object.values(gained).some((n) => n > 0);
  useEffect(() => {
    if (!any) return;
    const t = setTimeout(() => {
      play('certo');
      buzz(12);
    }, 450);
    return () => clearTimeout(t);
  }, [any]);
  return gained;
}

export function StaffRow({
  x,
  rules,
  gained = 0,
  onOpen,
}: {
  x: StaffMember;
  rules: StaffRules;
  gained?: number | undefined;
  onOpen: () => void;
}) {
  const t = x.training;
  const level = x.skills.length;
  const ready = !!t && !t.daysLeft && x.status === 'ativo';
  return (
    <button className="staff" onClick={onOpen}>
      <span className="staff-face">
        <WorkerBadge
          id={x.id}
          level={level}
          progress={levelProgress(level, x.workedDays, rules)}
          from={gained ? levelProgress(level, x.workedDays - gained, rules) : undefined}
          ready={ready}
        />
        {gained ? <span className="staff-plus">+{days(gained)}</span> : null}
      </span>
      <span className="grow">
        <b>{x.levelName}</b>
        <span className="sm">
          {x.status === 'suspenso'
            ? 'Suspenso'
            : !t
              ? 'Nível máximo'
              : t.daysLeft
                ? `Treina em ${days(t.daysLeft)} de trabalho`
                : 'Escolha uma habilidade'}
        </span>
        {level ? (
          <span className="staff-skills" aria-label={x.skills.map((s) => STAFF_SKILL_NAMES[s]).join(', ')}>
            {x.skills.map((s, i) => (
              <span key={i}>{SKILL_ICON[s]}</span>
            ))}
          </span>
        ) : null}
      </span>
      {ready ? <Pill tone="gold">Treinar</Pill> : null}
    </button>
  );
}

/** Treinos feitos pela equipe inteira: a coleção que a empresa vai completando. */
export function TeamProgress({
  staff,
  slots,
  rules,
}: {
  staff: StaffMember[];
  slots: number;
  rules: StaffRules;
}) {
  const max = slots * rules.trainingCents.length;
  const done = staff.reduce((n, x) => n + x.skills.length, 0);
  if (!staff.length) return null;
  return (
    <div className="team-progress">
      <ProgressBar
        value={done}
        max={max}
        label={done >= max ? 'Equipe só de Mestres' : 'Treinos da equipe'}
        right={`${done} de ${max}`}
      />
    </div>
  );
}

interface Won {
  id: string;
  level: number;
  skill: StaffSkill;
  change: TeamChange[];
  nextIn: number | null;
  crewDone: boolean;
}

export function StaffSheet({
  x,
  crew,
  slots,
  teamPct,
  rules,
  freeCents,
  busy,
  run,
  onOpen,
  onClose,
}: {
  x: StaffMember | null;
  /** Todos os funcionários da empresa. */
  crew: StaffMember[];
  slots: number;
  /** Bônus da equipe completa, sem as habilidades. */
  teamPct: number;
  rules: StaffRules;
  /** Caixa livre da empresa. */
  freeCents: number;
  busy: boolean;
  run: (fn: () => Promise<unknown>, ok?: string) => Promise<boolean>;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const [won, setWon] = useState<Won | null>(null);
  /** Posição da habilidade que acabou de entrar por troca. */
  const [fresh, setFresh] = useState<number | null>(null);
  const close = () => {
    setWon(null);
    setFresh(null);
    onClose();
  };
  const party = won && x?.id === won.id ? won : null;
  const other = party
    ? crew.find((w) => w.id !== party.id && w.status === 'ativo' && w.training?.daysLeft === 0)
    : undefined;
  return (
    <Sheet open={!!x} onClose={close} title={party ? 'Treino concluído' : x?.levelName} tall>
      {!x ? null : party ? (
        <LevelUp
          won={party}
          slots={slots}
          rules={rules}
          onDone={close}
          onNext={
            other
              ? () => {
                  setWon(null);
                  onOpen(other.id);
                }
              : null
          }
        />
      ) : (
        <Detail
          key={`${x.id}:${x.skills.join()}`}
          {...{ x, crew, slots, teamPct, rules, freeCents, busy, run, fresh }}
          onWon={setWon}
          onSwapped={setFresh}
        />
      )}
    </Sheet>
  );
}

const CHANGE_NAME: Record<StaffSkill, string> = {
  automatico: 'Ciclos automáticos',
  producao: 'Bônus de produção',
  rapidez: 'Tempo a menos por ciclo',
};
const changeText = (s: StaffSkill, n: number) =>
  s === 'producao' ? `+${num(n)}%` : s === 'rapidez' ? `${num(n)}%` : `${num(n)} por dia`;

/** Antes e depois da empresa inteira. */
function Changes({ list, count, skip }: { list: TeamChange[]; count?: boolean; skip?: boolean }) {
  return (
    <dl className="team-change">
      {list.map((c) => (
        <div key={c.skill}>
          <dt>{CHANGE_NAME[c.skill]}</dt>
          <dd>
            <span>{changeText(c.skill, c.before)}</span>
            <b className={c.after > c.before ? 'up' : ''}>
              {count ? (
                <Count
                  from={Math.round(c.before * 100)}
                  to={Math.round(c.after * 100)}
                  show={(n) => changeText(c.skill, n / 100)}
                  skip={skip}
                />
              ) : (
                changeText(c.skill, c.after)
              )}
            </b>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Quando cada parte da cerimônia entra, em ms. Um toque mostra tudo; o botão vale desde o início. */
const STEP = { hat: 480, skill: 1050, change: 1450 };

function LevelUp({
  won,
  slots,
  rules,
  onDone,
  onNext,
}: {
  won: Won;
  slots: number;
  rules: StaffRules;
  onDone: () => void;
  onNext: (() => void) | null;
}) {
  const [skip, setSkip] = useState(false);
  const [beat, setBeat] = useState(0);
  const top = won.nextIn === null;
  const box = useRef<HTMLDivElement>(null);
  // A janela pode ter ficado rolada até a escolha.
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'start' });
  }, []);
  useEffect(() => {
    if (skip) return setBeat(3);
    const at = (ms: number, n: number, act: () => void) =>
      setTimeout(() => {
        setBeat(n);
        act();
      }, ms);
    play('nivel');
    const t = [
      at(STEP.hat, 1, () => {
        celebrate(top ? 'grande' : 'pequeno');
        buzz([20, 60, 40]);
      }),
      at(STEP.skill, 2, () => {
        play('habilidade');
        buzz(14);
      }),
      at(STEP.change, 3, () => top && play('conquista')),
    ];
    return () => t.forEach(clearTimeout);
  }, [skip, top]);
  const level = beat > 0 ? won.level : won.level - 1;
  return (
    <div className="stack staff-sheet">
      <div ref={box} className={`level-up ${skip ? 'now' : ''}`} onPointerDown={() => setSkip(true)}>
        <div className={`level-face ${beat > 0 ? 'won' : ''}`}>
          <WorkerBadge key={level} id={won.id} level={level} progress={1} big />
        </div>
        <Pips on={level} of={rules.trainingCents.length} fresh={beat > 0 && !skip} />
        <h2 className="title">Agora é {staffLevelName(won.level)}</h2>
        <div className={`level-skill ${beat > 1 ? 'in' : ''}`}>
          {SKILL_ICON[won.skill]}
          <span>
            <b>{STAFF_SKILL_NAMES[won.skill]}</b>
            <span className="sm">{skillEffect(won.skill, slots, rules)}</span>
          </span>
        </div>
        <div className={`level-change ${beat > 2 ? 'in' : ''}`}>
          {beat > 2 ? <Changes list={won.change} count skip={skip} /> : <Changes list={won.change} />}
        </div>
        <p className="sm level-next">
          {won.crewDone
            ? 'A equipe inteira chegou ao nível máximo.'
            : top
              ? 'Chegou ao nível máximo.'
              : won.nextIn === 0
                ? `Já pode treinar para ${staffLevelName(won.level + 1)}.`
                : `${staffLevelName(won.level + 1)} em ${days(won.nextIn!)} de trabalho.`}
        </p>
      </div>
      <div className="sheet-foot">
        {onNext ? (
          <Button block onClick={onNext}>
            <Users /> Treinar outro funcionário
          </Button>
        ) : null}
        <Button block variant={onNext ? 'ghost' : 'primary'} onClick={onDone}>
          Concluir
        </Button>
      </div>
    </div>
  );
}

function Detail({
  x,
  crew,
  slots,
  teamPct,
  rules,
  freeCents,
  busy,
  run,
  fresh,
  onWon,
  onSwapped,
}: Omit<Parameters<typeof StaffSheet>[0], 'x' | 'onOpen' | 'onClose'> & {
  x: StaffMember;
  fresh: number | null;
  onWon: (w: Won) => void;
  onSwapped: (slot: number) => void;
}) {
  const [pick, setPick] = useState<StaffSkill | null>(null);
  /** Posição da habilidade que a pessoa quer trocar; null no treino. */
  const [swap, setSwap] = useState<number | null>(null);
  const t = x.training;
  const swapping = swap !== null;
  const works = x.status === 'ativo';
  const choosing = works && (swapping || (t !== null && t.daysLeft === 0));
  const cost = swapping ? x.swapCents : (t?.costCents ?? 0);
  const short = Math.max(0, cost - freeCents);

  /** O que a empresa ganha (ou deixa de ter) com esta escolha. */
  const changeWith = (skill: StaffSkill) => {
    const on = crew.filter((w) => w.status === 'ativo');
    const next = swapping ? x.skills.map((s, i) => (i === swap ? skill : s)) : [...x.skills, skill];
    return teamChange(
      on.map((w) => w.skills),
      on.findIndex((w) => w.id === x.id),
      next,
      slots,
      teamPct,
      rules,
    );
  };

  async function confirm() {
    if (!pick) return;
    const level = x.skills.length;
    if (swapping) {
      const ok = await run(
        () => api(`/staff/${x.id}/swap`, { body: { slot: swap, skill: pick } }),
        'Habilidade trocada',
      );
      if (!ok) return;
      onSwapped(swap);
      play('habilidade');
      buzz(14);
      return;
    }
    const max = rules.trainingCents.length;
    const won: Won = {
      id: x.id,
      level: level + 1,
      skill: pick,
      change: changeWith(pick),
      nextIn: nextTraining(level + 1, x.workedDays, rules)?.daysLeft ?? null,
      crewDone:
        crew.length >= slots && crew.every((w) => (w.id === x.id ? level + 1 : w.skills.length) >= max),
    };
    if (await run(() => api(`/staff/${x.id}/train`, { body: { level, skill: pick } }))) onWon(won);
  }

  return (
    <div className="stack staff-sheet">
      <div className="staff-top">
        <WorkerBadge
          id={x.id}
          level={x.skills.length}
          progress={levelProgress(x.skills.length, x.workedDays, rules)}
          big
        />
        <Pips on={x.skills.length} of={rules.trainingCents.length} />
      </div>
      <p className="sm">
        {x.title}. Já trabalhou {days(x.workedDays)}: conta o dia em que a empresa termina um ciclo.
      </p>

      {x.skills.length ? (
        <section>
          <h3>Habilidades</h3>
          <div className="trait-list">
            {x.skills.map((s, i) => (
              <div className={`trait owned ${fresh === i ? 'fresh' : ''}`} key={i}>
                {SKILL_ICON[s]}
                <span className="grow">
                  <b>{STAFF_SKILL_NAMES[s]}</b>
                  <span className="sm">{skillEffect(s, slots, rules)}</span>
                </span>
                {works ? (
                  <button
                    className="act quiet"
                    aria-label={`Trocar ${STAFF_SKILL_NAMES[s]}`}
                    aria-pressed={swap === i}
                    onClick={() => {
                      setSwap(swap === i ? null : i);
                      setPick(null);
                    }}
                  >
                    <ArrowLeftRight />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {!swapping && t?.daysLeft ? (
        <section>
          <h3 className="next-level">
            <WorkerFace id={x.id} level={x.skills.length + 1} />
            Próximo nível: {staffLevelName(x.skills.length + 1)}
          </h3>
          <ProgressBar
            value={x.workedDays - rules.daysPerLevel * x.skills.length}
            max={rules.daysPerLevel}
            label={`Faltam ${days(t.daysLeft)} de trabalho`}
            right={money(t.costCents)}
          />
          <p className="sm">No treino, você escolhe uma destas habilidades:</p>
        </section>
      ) : null}
      {!swapping && !t ? <p className="sm">Nível máximo. Você ainda pode trocar uma habilidade.</p> : null}

      {swapping || t ? (
        <section>
          {choosing ? (
            <h3>{swapping ? `Trocar ${STAFF_SKILL_NAMES[x.skills[swap]!]} por` : 'Escolha a habilidade'}</h3>
          ) : null}
          <div className="trait-list" role={choosing ? 'radiogroup' : undefined}>
            {STAFF_SKILLS.filter((s) => !swapping || s !== x.skills[swap]).map((s) => {
              const body = (
                <>
                  {SKILL_ICON[s]}
                  <span className="grow">
                    <b>{STAFF_SKILL_NAMES[s]}</b>
                    <span className="sm">{skillEffect(s, slots, rules)}</span>
                  </span>
                </>
              );
              return choosing ? (
                <button
                  key={s}
                  className="trait"
                  role="radio"
                  aria-checked={pick === s}
                  onClick={() => {
                    setPick(s);
                    buzz(8);
                  }}
                >
                  {body}
                  {pick === s ? <Check /> : null}
                </button>
              ) : (
                <div key={s} className="trait owned">
                  {body}
                </div>
              );
            })}
          </div>
          <ul className="staff-notes sm">
            <li>O salário não muda com o nível: continua a mesma parte do lucro.</li>
            <li>O Automático usa o insumo do depósito e nunca compra nada.</li>
            <li>Dispensar o funcionário perde o nível e as habilidades.</li>
          </ul>
        </section>
      ) : null}

      {choosing ? (
        <div className="sheet-foot">
          {pick ? <Changes key={pick} list={changeWith(pick)} /> : null}
          <Button block disabled={busy || !pick || short > 0} onClick={() => void confirm()}>
            {swapping ? <ArrowLeftRight /> : <GraduationCap />}
            {short > 0
              ? `Faltam ${money(short)} no caixa livre`
              : `${swapping ? 'Trocar' : 'Treinar'} por ${money(cost)}`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
