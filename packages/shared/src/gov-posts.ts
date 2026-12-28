import type { MinistryId } from './budget.js';
import type { ResearchArea } from './research.js';
import { effectText } from './research-text.js';
import type { TechDef } from './research.js';
import { TOWN_WORKS, townWork, type TownPhase, type TownWorkId } from './town.js';

/**
 * Publicações automáticas do governo no Feed (doc 57, etapa 1). O texto é montado só com fatos do jogo e
 * nunca cita jogador. A chave da publicação diz do que ela trata: `tech:<id>`, `work:<id>` ou `resumo`.
 */
export const AREA_MINISTRY: Record<ResearchArea, MinistryId> = {
  energia: 'infraestrutura',
  infraestrutura: 'infraestrutura',
  saude: 'saude',
  educacao: 'educacao',
  agricultura: 'desenvolvimento',
  industria: 'desenvolvimento',
  computacao: 'ciencia',
  ciencia: 'ciencia',
  defesa: 'defesa',
};

export const WORK_MINISTRY: Record<TownWorkId, MinistryId> = {
  caixa: 'infraestrutura',
  esgoto: 'infraestrutura',
  tratamento: 'infraestrutura',
  trataesgoto: 'infraestrutura',
  estacao: 'infraestrutura',
  porto: 'infraestrutura',
  porto_2: 'infraestrutura',
  porto_3: 'infraestrutura',
  aeroporto: 'infraestrutura',
  aeroporto_2: 'infraestrutura',
  aeroporto_3: 'infraestrutura',
  reciclagem: 'infraestrutura',
  posto: 'saude',
  socorro: 'saude',
  terminal: 'infraestrutura',
  ponto_taxi: 'infraestrutura',
  hospital: 'saude',
  creche: 'educacao',
  tecnica: 'educacao',
  feira: 'desenvolvimento',
  armazem: 'desenvolvimento',
  xerife: 'defesa',
  delegacia: 'defesa',
  bombeiros: 'defesa',
  quartel: 'defesa',
  coreto: 'esportes_cultura',
  teatro: 'esportes_cultura',
  estadio: 'esportes_cultura',
};

const MINISTRY_TITLE: Record<MinistryId, string> = {
  defesa: 'Ministério da Defesa',
  renda: 'Ministério da Renda',
  salarios: 'Ministério dos Salários',
  infraestrutura: 'Ministério da Infraestrutura',
  desenvolvimento: 'Ministério do Desenvolvimento',
  ciencia: 'Ministério da Ciência',
  esportes_cultura: 'Ministério da Cultura',
  saude: 'Ministério da Saúde',
  educacao: 'Ministério da Educação',
  reserva: 'Governo',
};
/** Nome que assina a publicação automática. */
export const ministryTitle = (id: string): string => MINISTRY_TITLE[id as MinistryId] ?? 'Governo';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const list = (names: readonly string[]) =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;

/** `helpers`: quantas pessoas deram pontos. `next`: pesquisas que esta acabou de abrir. */
export function techPost(
  t: Pick<TechDef, 'id' | 'name' | 'effects'>,
  helpers: number,
  next: readonly string[],
): string {
  return [
    `Pesquisa concluída: ${t.name}.`,
    `${effectText(t.effects, t.id)}.`,
    helpers ? `${count(helpers, 'cidadão ajudou', 'cidadãos ajudaram')} na análise.` : '',
    next.length ? `Agora ${next.length > 1 ? 'podem' : 'pode'} vir: ${list(next.slice(0, 3))}.` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** `index`: o índice que a obra melhorou, antes e depois. `done`: obras que contam para a fase. */
export function workPost(
  id: string,
  helpers: number,
  index: { name: string; from: number; to: number } | null,
  phase: TownPhase,
  done: number,
): string {
  const w = townWork(id);
  const left = phase.next ? phase.next.works - done : 0;
  const base = w?.upgrades && townWork(w.upgrades);
  return [
    base ? `${base.name}: agora no nível ${'I'.repeat(w.level ?? 1)}.` : `Obra pronta: ${w?.name ?? id}.`,
    index
      ? index.to > index.from
        ? `${index.name} no bairro: de ${index.from} para ${index.to}.`
        : `${index.name} no bairro: ${index.to}.`
      : w?.brings
        ? `${w.brings}.`
        : '',
    helpers ? `${count(helpers, 'cidadão ajudou', 'cidadãos ajudaram')} na obra. Obrigado a cada um.` : '',
    left > 0 && phase.next
      ? `${left === 1 ? 'Falta 1 obra' : `Faltam ${left} obras`} para virar ${phase.next.name}.`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Uma vez só: o que já estava pronto quando as publicações automáticas chegaram. */
export function summaryPost(works: readonly string[], techs: readonly string[]): string {
  const some = (l: readonly string[]) =>
    l.length > 6 ? `${l.slice(0, 6).join(', ')} e mais ${l.length - 6}` : list(l);
  return [
    'A cidade até aqui.',
    works.length ? `${count(works.length, 'obra pronta', 'obras prontas')}: ${some(works)}.` : '',
    techs.length
      ? `${count(techs.length, 'pesquisa concluída', 'pesquisas concluídas')}: ${some(techs)}.`
      : '',
    'A partir de hoje, cada avanço vira uma publicação aqui.',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Do que a publicação trata: a foto dela e o lugar no mapa. */
export function autoPostOf(key: string): { art: string; route: string } | null {
  const [kind, id] = key.split(':');
  if (key === 'resumo') return { art: 'resumo', route: '/mundo' };
  if (kind === 'tech' && id) return { art: `tech-${id}`, route: `/mundo#pesquisa/${id}` };
  if (kind === 'work' && TOWN_WORKS.some((w) => w.id === id))
    return { art: `work-${id}`, route: `/mundo#obra/${id}` };
  return null;
}
