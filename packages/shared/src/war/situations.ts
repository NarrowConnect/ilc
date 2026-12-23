import { z } from 'zod';
import type { ServicePay } from './rules.js';

/**
 * Situações no meio dos serviços de risco (doc 33, seção 9). Da metade do tempo em diante surge uma cena
 * com três saídas. O efeito de cada uma é mostrado antes; ler bem a cena vale um pouco mais de chance.
 * Decidir é opcional: quem não abre o app cumpre o serviço nas condições combinadas.
 */
export const CHOICES = [
  { id: 'desviar', name: 'Desviar', description: 'Caminho mais longo e mais seguro' },
  { id: 'observar', name: 'Observar', description: 'Ficar e anotar o que se passa' },
  { id: 'apoio', name: 'Pedir apoio', description: 'Dividir a carga com outra equipe' },
] as const;
export type ChoiceId = (typeof CHOICES)[number]['id'];
export const CHOICE_IDS = CHOICES.map((c) => c.id) as [ChoiceId, ...ChoiceId[]];

const effect = z.object({
  chance: z.number().min(-30).max(30),
  xpPct: z.number().min(-100).max(100),
  materialPct: z.number().min(-100).max(100),
});
export type ChoiceEffect = z.infer<typeof effect>;
export const situationRulesSchema = z.object({
  desviar: effect,
  observar: effect,
  apoio: effect,
  /** Pontos de chance a mais para quem escolhe a saída que combina com a cena. */
  fitChance: z.number().min(0).max(30),
});
export type SituationRules = z.infer<typeof situationRulesSchema>;
export const DEFAULT_SITUATION_RULES: SituationRules = {
  desviar: { chance: 8, xpPct: -20, materialPct: 0 },
  observar: { chance: -6, xpPct: 25, materialPct: 0 },
  apoio: { chance: 5, xpPct: 0, materialPct: -40 },
  fitChance: 6,
};

export interface Situation {
  id: string;
  service: string;
  title: string;
  text: string;
  fit: ChoiceId;
}
const list: [string, string, string, string, ChoiceId][] = [
  [
    'nevoa',
    'patrulha',
    'Névoa na trilha',
    'A névoa fecha a trilha à beira do penhasco. Não se vê o chão a três passos.',
    'desviar',
  ],
  [
    'fogueira',
    'patrulha',
    'Fogueira ao longe',
    'Há uma fogueira do outro lado do vale. Vocês estão num ponto alto e ninguém os viu.',
    'observar',
  ],
  [
    'ponte',
    'patrulha',
    'Ponte caída',
    'A enchente levou metade da ponte. Uma equipe de engenharia está acampada a poucos quilômetros.',
    'apoio',
  ],
  [
    'pegadas',
    'patrulha',
    'Pegadas frescas',
    'Pegadas recentes cruzam a divisa. Dá para segui-las com os olhos, da mata, sem sair do lugar.',
    'observar',
  ],
  [
    'bombardeio',
    'trincheira',
    'Caminho sob fogo',
    'A artilharia cai bem no caminho de sempre. O caminho do rio está quieto.',
    'desviar',
  ],
  [
    'caixas',
    'trincheira',
    'Carga dobrada',
    'O posto pediu o dobro de caixas e sua equipe já está no limite do peso.',
    'apoio',
  ],
  [
    'silencio',
    'trincheira',
    'Silêncio estranho',
    'O outro lado parou de atirar. De onde você está, dá para ver toda a linha sem se expor.',
    'observar',
  ],
  [
    'lama',
    'trincheira',
    'Vala de lama',
    'A vala virou um atoleiro fundo. O desvio pela encosta é longo, mas firme.',
    'desviar',
  ],
  [
    'pneu',
    'resgate',
    'Caminhões parados',
    'Dois caminhões do comboio não ligam. Há uma oficina de campanha na estrada de trás.',
    'apoio',
  ],
  [
    'cruzamento',
    'resgate',
    'Cruzamento vigiado',
    'O cruzamento à frente está vigiado. Uma estrada de terra dá a volta por ele.',
    'desviar',
  ],
  [
    'drone',
    'resgate',
    'Vulto no céu',
    'Algo sobrevoa a estrada e vai embora sem notar vocês, escondidos sob as árvores. Pode voltar.',
    'observar',
  ],
  [
    'feridos',
    'resgate',
    'Motoristas exaustos',
    'Os motoristas dirigem há dois dias. A base mais próxima tem gente descansada.',
    'apoio',
  ],
];
export const SITUATIONS: Situation[] = list.map(([id, service, title, text, fit]) => ({
  id,
  service,
  title,
  text,
  fit,
}));
export const situationById = (id: string) => SITUATIONS.find((s) => s.id === id) ?? null;

/** Condições do serviço depois da escolha. A chance nunca passa de 95% nem fica abaixo de 5%. */
export function applyChoice(t: ServicePay, s: Situation, c: ChoiceId, r: SituationRules): ServicePay {
  const e = r[c];
  const chance = t.chancePct + e.chance + (s.fit === c ? r.fitChance : 0);
  return {
    ...t,
    xp: Math.max(0, Math.round(t.xp * (1 + e.xpPct / 100))),
    material: Math.max(0, Math.round(t.material * (1 + e.materialPct / 100) * 10) / 10),
    chancePct: Math.max(5, Math.min(Math.max(95, t.chancePct), chance)),
  };
}
