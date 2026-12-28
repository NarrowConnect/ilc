import { z } from 'zod';

/** Avisos no celular (doc 36): Firebase no APK, Web Push no navegador e no iPhone. */
export const PUSH_TOPICS = [
  {
    id: 'servico',
    title: 'Serviço militar pronto',
    about: 'Quando o tempo do serviço termina ou a rota espera por você.',
  },
  {
    id: 'batalha',
    title: 'Batalha na sua divisão',
    about: 'Quando uma divisão que você comanda entra em combate.',
  },
  {
    id: 'producao',
    title: 'Obras e produção',
    about: 'Quando a obra ou o ciclo da empresa termina, ou falta insumo para a equipe.',
  },
  {
    id: 'carreira',
    title: 'Promoção na carreira',
    about: 'Quando você já pode evoluir, o tempo de patente termina ou sua vaga abre.',
  },
  {
    id: 'mercado',
    title: 'Seus anúncios no Mercado',
    about: 'Quando um cidadão negocia com o seu anúncio ou o prazo dele termina.',
  },
  {
    id: 'terreno',
    title: 'Seu terreno',
    about: 'Quando o mapa do bairro muda ou o seu terreno troca de lugar.',
  },
  {
    id: 'bairro',
    title: 'Obras do bairro',
    about: 'Quando abre a votação de uma obra, ela começa ou fica pronta, e quando um atributo está caindo.',
  },
  {
    id: 'transporte',
    title: 'Porto, trem e aeroporto',
    about:
      'Quando um navio ou avião compra o que você tem no depósito, está de saída, ou o trem sai sem a sua carga.',
  },
  {
    id: 'ocorrencias',
    title: 'Chamados da cidade',
    about: 'Quando um serviço da cidade precisa de ajuda.',
  },
  {
    id: 'pesquisas',
    title: 'Pesquisas no bairro',
    about: 'Quando uma pesquisa do país termina e muda o mapa.',
  },
  {
    id: 'votacao',
    title: 'Votação popular',
    about: 'Quando uma etapa começa, no último dia sem o seu voto e no resultado.',
  },
  {
    id: 'eventos',
    title: 'Eventos da Democracia',
    about: 'Evento novo, convocação, mudança e lembrete dos seus.',
  },
  { id: 'feed', title: 'Feed', about: 'Comentários, citações e novos seguidores.' },
  { id: 'copa', title: 'Copa de Inteligência', about: 'Quando uma nova edição abre.' },
  {
    id: 'justica',
    title: 'Justiça cívica',
    about: 'Notificação com prazo de defesa e decisão do seu caso.',
  },
] as const;
export type PushTopic = (typeof PUSH_TOPICS)[number]['id'];
/** Assuntos que nascem desligados: só chegam a quem ligar. */
export const PUSH_OFF_BY_DEFAULT: PushTopic[] = ['ocorrencias'];
const topicIds = PUSH_TOPICS.map((t) => t.id) as [PushTopic, ...PushTopic[]];
export const pushTopicSchema = z.enum(topicIds);

/** Os endereços de envio vêm do navegador da pessoa: só aceitamos os serviços conhecidos, para o servidor não ser usado para acessar outros lugares. */
const PUSH_HOSTS = [
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  '.push.apple.com',
  '.notify.windows.com',
];
export function isPushEndpoint(url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== 'https:' || u.port || u.username || u.password) return false;
  return PUSH_HOSTS.some((h) => (h.startsWith('.') ? u.hostname.endsWith(h) : u.hostname === h));
}

export const pushDeviceSchema = z.discriminatedUnion('platform', [
  z.object({ platform: z.literal('app'), token: z.string().min(20).max(4096) }),
  z.object({
    platform: z.literal('web'),
    token: z.string().max(2048).refine(isPushEndpoint, 'Serviço de avisos desconhecido'),
    p256dh: z.string().regex(/^[\w-]{80,100}=*$/),
    auth: z.string().regex(/^[\w-]{16,32}=*$/),
  }),
]);
export type PushDeviceInput = z.infer<typeof pushDeviceSchema>;

export const pushRulesSchema = z.object({
  /** Sem avisos entre estas horas (no fuso do jogo). Iguais: não há silêncio. */
  quietFrom: z.number().int().min(0).max(23),
  quietTo: z.number().int().min(0).max(23),
  /** Avisos por pessoa a cada 24 horas. A Justiça cívica fica fora do limite. */
  maxPerDay: z.number().int().min(1).max(50),
  /** Depois deste tempo, o aviso perde a validade e não sai mais. */
  maxAgeHours: z.number().int().min(1).max(72),
  /** A partir desta quantidade esperando, sai um aviso só, com o resumo. */
  groupFrom: z.number().int().min(2).max(20),
});
export type PushRules = z.infer<typeof pushRulesSchema>;
export const DEFAULT_PUSH_RULES: PushRules = {
  quietFrom: 22,
  quietTo: 8,
  maxPerDay: 8,
  maxAgeHours: 14,
  groupFrom: 3,
};

export function isQuietHour(rules: Pick<PushRules, 'quietFrom' | 'quietTo'>, hour: number): boolean {
  const { quietFrom: a, quietTo: b } = rules;
  if (a === b) return false;
  return a < b ? hour >= a && hour < b : hour >= a || hour < b;
}
