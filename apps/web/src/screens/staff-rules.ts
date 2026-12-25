import { crewEffects, nextTraining, type StaffRules, type StaffSkill } from '@nd/shared';

/** Contas da tela da equipe (doc 46, seção 4). Nada aqui decide preço nem nível: isso é do servidor. */

/** Quanto do nível atual já foi andado, de 0 a 1. Mestre fica cheio. */
export function levelProgress(skills: number, workedDays: number, r: StaffRules): number {
  if (!nextTraining(skills, workedDays, r)) return 1;
  return Math.max(0, Math.min(1, (workedDays - r.daysPerLevel * skills) / r.daysPerLevel));
}

/** Dias novos desde a última visita. Na primeira vez não há o que comemorar. */
export const daysGained = (now: number, seen: number | undefined) =>
  seen === undefined ? 0 : Math.max(0, now - seen);

export interface TeamChange {
  skill: StaffSkill;
  before: number;
  after: number;
}
/** O que a escolha muda na empresa inteira: antes e depois, nas medidas que mudam. */
export function teamChange(
  crew: readonly (readonly StaffSkill[])[],
  who: number,
  next: readonly StaffSkill[],
  slots: number,
  teamPct: number,
  r: StaffRules,
): TeamChange[] {
  const a = crewEffects(crew, slots, teamPct, r);
  const b = crewEffects(
    crew.map((s, i) => (i === who ? next : s)),
    slots,
    teamPct,
    r,
  );
  const auto = (n: number) => (slots > 0 ? (r.autoPerDay * n) / slots : 0);
  const all: TeamChange[] = [
    { skill: 'producao', before: a.productionPct, after: b.productionPct },
    { skill: 'rapidez', before: a.speedPct, after: b.speedPct },
    { skill: 'automatico', before: auto(a.autoPicks), after: auto(b.autoPicks) },
  ];
  return all.filter((x) => x.before !== x.after);
}

/** Ciclos que a equipe começou sozinha e terminaram desde a última visita. */
export function awayRuns<T extends { auto: boolean; status: string; finishAt: string; outputQty: number }>(
  recent: readonly T[],
  since: number,
): { runs: number; qty: number; /** A lista curta pode ter deixado algum de fora. */ more: boolean } {
  const done = recent.filter((x) => x.status === 'concluida' && Date.parse(x.finishAt) > since);
  const mine = done.filter((x) => x.auto);
  return {
    runs: mine.length,
    qty: mine.reduce((n, x) => n + x.outputQty, 0),
    more: mine.length > 0 && done.length === recent.length,
  };
}
