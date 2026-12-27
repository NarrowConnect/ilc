import type { PlanData } from './today';

/** O que acabou de contar, para dizer na hora (doc 50). */
export interface PlanNews {
  /** Uma tarefa avisa uma vez só, mesmo que duas leituras cheguem juntas. */
  id: string;
  icon: string;
  title: string;
  detail: string;
  route: string;
  /** Andamento em traços. */
  done: number;
  need: number;
}

/** Compara dois retratos do plano. Só fala do que passou de "falta" para "feito" entre um e outro. */
export function planNews(before: PlanData | null, now: PlanData): PlanNews | null {
  if (!before) return null;
  const fresh = <T extends { id: string; done: boolean }>(old: T[], cur: T[]) =>
    cur.find((x) => x.done && old.some((o) => o.id === x.id && !o.done));

  const step = now.journey.claimed ? undefined : fresh(before.journey.steps, now.journey.steps);
  // Depois de fechar o dia, outra área não muda nada.
  const area =
    now.daily.claimed || before.daily.done >= before.daily.need
      ? undefined
      : fresh(before.daily.areas, now.daily.areas);
  const next = now.next.route === '/plano' ? null : `Agora: ${now.next.title}`;

  if (area && now.daily.done >= now.daily.need)
    return {
      id: 'dia',
      icon: 'presente',
      title: 'Dia completo',
      detail: 'Toque para receber o prêmio',
      route: '/plano',
      done: now.daily.done,
      need: now.daily.need,
    };
  if (step) {
    const done = now.journey.steps.filter((s) => s.done).length;
    return {
      id: `passo:${step.id}`,
      icon: step.icon,
      title: `Feito: ${step.title}`,
      detail: now.journey.complete
        ? 'Primeiros passos concluídos. Receba o prêmio'
        : (next ?? 'Primeiros passos'),
      route: now.journey.complete ? '/plano' : now.next.route,
      done,
      need: now.journey.steps.length,
    };
  }
  if (area)
    return {
      id: `area:${area.id}`,
      icon: area.icon,
      title: `${area.title}: conta no dia`,
      detail: next ?? `${now.daily.done} de ${now.daily.need} áreas`,
      route: now.next.route,
      done: now.daily.done,
      need: now.daily.need,
    };
  return null;
}

/** O aviso não pode levar para a tela em que a pessoa já está: aí ele abre o plano. */
export const newsTarget = (route: string, here: string) =>
  route.split('#')[0] === here && !route.includes('#') ? '/plano' : route;
