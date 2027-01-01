import { z } from 'zod';

/**
 * Plano do dia e primeiros passos (doc 34). O progresso nunca é guardado: sai do que a pessoa já fez.
 * `icon` é a chave do mapa de ícones da tela.
 */
export const planRulesSchema = z.object({
  /** Áreas diferentes para fechar o dia. */
  areasPerDay: z.number().int().min(1).max(6),
  /** Parcelas de acelerador universal ao fechar o dia. */
  dailyUnits: z.number().int().min(1).max(10),
  /** Parcelas ao concluir os 7 primeiros passos (uma vez). */
  journeyUnits: z.number().int().min(1).max(30),
});
export type PlanRules = z.infer<typeof planRulesSchema>;
export const DEFAULT_PLAN_RULES: PlanRules = { areasPerDay: 3, dailyUnits: 1, journeyUnits: 3 };

interface PlanDef<T extends string> {
  id: T;
  icon: string;
  title: string;
  description: string;
  route: string;
}
interface AreaDef extends PlanDef<PlanArea> {
  /** O que fazer, em poucas palavras, embaixo do nome. */
  short: string;
}
export type PlanArea = 'estudo' | 'jogo' | 'economia' | 'trabalho' | 'nacao' | 'convivio';
export const PLAN_AREAS: AreaDef[] = [
  {
    id: 'estudo',
    icon: 'livro',
    title: 'Estudar',
    short: 'Um quiz ou uma leitura',
    description: 'Faça um quiz com ao menos um acerto ou conclua um conteúdo da Biblioteca.',
    route: '/jogos',
  },
  {
    id: 'jogo',
    icon: 'jogo',
    title: 'Jogar',
    short: 'Um jogo dos prédios',
    description: 'Pontue em qualquer jogo aberto a todos nos prédios ou termine uma partida de Infiltrados.',
    route: '/jogos',
  },
  {
    id: 'economia',
    icon: 'fabrica',
    title: 'Produzir',
    short: 'Obra ou produção',
    description: 'Comece uma obra ou um ciclo da sua empresa, ou envie uma ordem ao mercado.',
    route: '/mundo#produzir',
  },
  {
    id: 'trabalho',
    icon: 'capacete',
    title: 'Trabalhar',
    short: 'Missão ou obra',
    description:
      'Resgate uma missão da sua carreira. Com ela cumprida, dê o seu dia à obra do bairro ou a um projeto nacional.',
    route: '/carreiras#missoes',
  },
  {
    id: 'nacao',
    icon: 'escudo',
    title: 'Servir',
    short: 'Serviço ou voto',
    description: 'Cumpra um serviço militar ou vote numa consulta aberta.',
    route: '/conflito#servicos',
  },
  {
    id: 'convivio',
    icon: 'conversa',
    title: 'Conviver',
    short: 'Publicar ou comentar',
    description: 'Publique ou comente no Feed.',
    route: '/',
  },
];

export type JourneyStep = 'terreno' | 'quiz' | 'obra' | 'jogo' | 'feed' | 'carreira' | 'militar';
export const JOURNEY: PlanDef<JourneyStep>[] = [
  {
    id: 'terreno',
    icon: 'mapa',
    title: 'Escolha o seu lote',
    description: 'Seu terreno já é seu. Diga onde ele fica no Mundo.',
    route: '/mundo#terreno',
  },
  {
    id: 'quiz',
    icon: 'livro',
    title: 'Responda a um quiz',
    description: 'O Quiz Diário paga Đ por acerto.',
    route: '/jogos',
  },
  {
    id: 'obra',
    icon: 'martelo',
    title: 'Comece a sua casa',
    description: 'Inicie a primeira obra no terreno. Ela continua com o app fechado.',
    route: '/mundo#terreno',
  },
  {
    id: 'jogo',
    icon: 'jogo',
    title: 'Jogue num prédio',
    description:
      'Vale qualquer jogo aberto a todos nos prédios, como o Despacho no Ministério, ou Infiltrados.',
    route: '/jogos',
  },
  {
    id: 'feed',
    icon: 'conversa',
    title: 'Apareça no Feed',
    description: 'Publique algo ou comente a publicação de alguém.',
    route: '/',
  },
  {
    id: 'carreira',
    icon: 'capacete',
    title: 'Entre numa carreira',
    description: 'Uma prova curta abre missões, XP e promoções.',
    route: '/carreiras',
  },
  {
    id: 'militar',
    icon: 'espadas',
    title: 'Aliste-se',
    description: 'Abre serviços, habilidades e o mapa de guerra. Você continua na sua carreira atual.',
    route: '/carreiras',
  },
];
