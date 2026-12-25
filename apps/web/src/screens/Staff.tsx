import {
  autoText,
  STAFF_SKILL_NAMES,
  STAFF_SKILLS,
  type StaffRules,
  type StaffSkill,
  staffLevelName,
} from '@nd/shared';
import { ArrowLeftRight, Check, Gauge, GraduationCap, TrendingUp, UserRound, Zap } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { api } from '../api';
import { money } from '../format';
import { buzz, play } from '../sound';
import { Button, Pill, ProgressBar, Sheet } from '../ui';
import { celebrate } from '../ui/celebrate';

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

export function StaffRow({ x, onOpen }: { x: StaffMember; onOpen: () => void }) {
  const t = x.training;
  return (
    <button className="staff" onClick={onOpen}>
      <span className="staff-face">
        <UserRound size={22} />
      </span>
      <span className="grow">
        <b>{x.levelName}</b>
        <span className="sm">
          {x.status === 'suspenso'
            ? 'Suspenso'
            : !t
              ? x.title
              : t.daysLeft
                ? `Treina em ${days(t.daysLeft)} de trabalho`
                : 'Escolha uma habilidade'}
        </span>
      </span>
      {x.skills.length ? (
        <span className="staff-skills" aria-label={x.skills.map((s) => STAFF_SKILL_NAMES[s]).join(', ')}>
          {x.skills.map((s, i) => (
            <span key={i}>{SKILL_ICON[s]}</span>
          ))}
        </span>
      ) : null}
      {t && !t.daysLeft && x.status === 'ativo' ? <Pill tone="ok">Treinar</Pill> : null}
    </button>
  );
}

export function StaffSheet({
  x,
  slots,
  rules,
  freeCents,
  busy,
  run,
  onClose,
}: {
  x: StaffMember | null;
  slots: number;
  rules: StaffRules;
  /** Caixa livre da empresa. */
  freeCents: number;
  busy: boolean;
  run: (fn: () => Promise<unknown>, ok: string) => Promise<boolean>;
  onClose: () => void;
}) {
  return (
    <Sheet open={!!x} onClose={onClose} title={x?.levelName} tall>
      {x ? (
        <Detail key={`${x.id}:${x.skills.join()}`} {...{ x, slots, rules, freeCents, busy, run }} />
      ) : null}
    </Sheet>
  );
}

function Detail({
  x,
  slots,
  rules,
  freeCents,
  busy,
  run,
}: Omit<Parameters<typeof StaffSheet>[0], 'x' | 'onClose'> & { x: StaffMember }) {
  const [pick, setPick] = useState<StaffSkill | null>(null);
  /** Posição da habilidade que a pessoa quer trocar; null no treino. */
  const [swap, setSwap] = useState<number | null>(null);
  const t = x.training;
  const swapping = swap !== null;
  const works = x.status === 'ativo';
  const choosing = works && (swapping || (t !== null && t.daysLeft === 0));
  const cost = swapping ? x.swapCents : (t?.costCents ?? 0);
  const short = Math.max(0, cost - freeCents);

  async function confirm() {
    if (!pick) return;
    const level = x.skills.length;
    const ok = await run(
      () =>
        swapping
          ? api(`/staff/${x.id}/swap`, { body: { slot: swap, skill: pick } })
          : api(`/staff/${x.id}/train`, { body: { level, skill: pick } }),
      swapping ? 'Habilidade trocada' : `Agora é ${staffLevelName(level + 1)}`,
    );
    if (!ok || swapping) return;
    const top = level + 1 >= rules.trainingCents.length;
    play('conquista');
    buzz([20, 60, 40]);
    celebrate(top ? 'grande' : 'pequeno');
  }

  return (
    <div className="stack staff-sheet">
      <p className="sm">
        {x.title}. Já trabalhou {days(x.workedDays)}: conta o dia em que a empresa termina um ciclo.
      </p>

      {x.skills.length ? (
        <section>
          <h3>Habilidades</h3>
          <div className="trait-list">
            {x.skills.map((s, i) => (
              <div className="trait owned" key={i}>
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
          <h3>Próximo nível: {staffLevelName(x.skills.length + 1)}</h3>
          <ProgressBar
            value={x.workedDays}
            max={t.needDays}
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
                  onClick={() => setPick(s)}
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
