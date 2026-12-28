import { COMPANY_ACTIVITIES, type ActivityId } from './companies.js';
import type { EffectKind } from './research.js';
import { TOWN_WORKS } from './town.js';

/** Efeito em frase de gente. O que o jogo ainda não usa não aparece como número solto. */
const TEXT: Partial<Record<EffectKind, (n: number, who: string | undefined) => string>> = {
  production_multiplier_pct: (n, who) => `${who ?? 'Empresas'}: ${n}% a mais de produção`,
  run_time_reduction_pct: (n, who) => `${who ?? 'Empresas'}: ciclo ${n}% mais curto`,
  market_supply_cost_pct: (n) => `Insumo do Mercado com margem ${n}% menor`,
  research_speed_pct: (n) => `Pesquisas ${n}% mais rápidas`,
  research_slots: (n) => (n === 1 ? 'Mais uma vaga de pesquisa' : `Mais ${n} vagas de pesquisa`),
  health_index_pts: (n) => `Saúde da cidade: +${n}`,
};
/** Obra do bairro que só entra em votação depois desta pesquisa. */
const workOf = (techId?: string) => TOWN_WORKS.find((w) => 'tech' in w && w.tech === techId && techId)?.name;

export function effectText(
  effects: { kind: EffectKind; target?: string; value: number }[],
  techId?: string,
): string {
  const known = effects.flatMap(
    (e) => TEXT[e.kind]?.(e.value, COMPANY_ACTIVITIES[e.target as ActivityId]?.name) ?? [],
  );
  const work = workOf(techId);
  if (work) known.push(`Libera a obra ${work} no bairro`);
  return known.length ? known.join('. ') : 'Abre novidades numa próxima fase do jogo';
}
/** Tira as notas internas do catálogo, como "(reservada)" e "(abstrata)". */
export const techAbout = (text: string) => text.replace(/\s*\([^)]*(?:reservad|abstrat)[^)]*\)/gi, '').trim();
