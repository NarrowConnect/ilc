import type { ArtId } from './ui/Art';

/**
 * Novidades do jogo (doc 51, seção 6): o que o jogador vê uma vez quando o jogo volta com uma versão nova.
 * Entrega que o jogador percebe ganha uma linha no alto da lista, com `id` que nunca muda nem se repete.
 */
export interface NewsItem {
  id: string;
  art: ArtId;
  title: string;
  /** O que a pessoa pode fazer agora, em uma frase curta. */
  text: string;
  route: string;
  /** Só aparece quando a administração já abriu esta parte; aberta depois, vira novidade nesse dia. */
  needs?: NewsArea;
}
export type NewsArea = 'mapa' | 'bairro' | 'comercio' | 'iphone';

export const NEWS: readonly NewsItem[] = [
  {
    id: 'sons-dos-jogos',
    art: 'feira',
    title: 'Sons novos nos mini jogos',
    text: 'Ouça a diferença entre bom, quase e perfeito, e o tom que sobe a cada acerto seguido.',
    route: '/jogos',
  },
  {
    id: 'quase-perfeito',
    art: 'obras',
    title: 'Falta pouco para o perfeito',
    text: 'Agora os jogos dizem se a jogada foi boa, quase perfeita ou perfeita. Vá atrás dos 100%.',
    route: '/jogos',
  },
  {
    id: 'cinco-niveis',
    art: 'memoria',
    title: 'Cinco níveis nos mini jogos',
    text: 'Escolha o nível e descubra uma regra nova nos níveis 4 e 5 de cada jogo.',
    route: '/jogos',
  },
  {
    id: 'quizzes-novos',
    art: 'escola',
    title: 'Mais perguntas nos quizzes',
    text: 'O Quiz Diário tem 100 perguntas, e as que você viu há pouco não voltam.',
    route: '/jogos#quiz_diario',
  },
  {
    id: 'obra-a-vista',
    art: 'obras',
    title: 'Um menu para a cidade',
    text: 'No Mundo, toque no símbolo do governo: obra, chamados, recursos e lugares.',
    route: '/mundo',
    needs: 'bairro',
  },
  {
    id: 'avisos-lembrados',
    art: 'cidade',
    title: 'Seus avisos continuam ligados',
    text: 'O jogo agora lembra da sua escolha quando o app é atualizado. Confira os assuntos.',
    route: '/avisos',
  },
  {
    id: 'pesquisa-abas',
    art: 'cidade',
    title: 'Dê nota a cada aba do jogo',
    text: 'Depois de alguns dias de jogo, a pesquisa aparece no Início. Conte o que mudar.',
    route: '/',
  },
  {
    id: 'onibus-taxi',
    art: 'indicacao',
    title: 'Dirija o ônibus e o táxi',
    text: 'Quatro jogos novos: desenhe a linha, pare no ponto, siga o caminho e dê o troco.',
    route: '/jogos',
  },
  {
    id: 'coleta-saude',
    art: 'coleta',
    title: 'Coleta Nacional e saúde',
    text: 'Quatro jogos novos: recolha e separe o lixo, organize o plantão e ache a fratura.',
    route: '/jogos',
  },
  {
    id: 'chamados',
    art: 'gato',
    title: 'Chamados para todos',
    text: 'Qualquer cidadão atende os pedidos da cidade no mapa e ganha como num mini jogo.',
    route: '/ocorrencias',
    needs: 'bairro',
  },
  {
    id: 'jogos-abertos',
    art: 'transito',
    title: 'Mais quatro jogos abertos',
    text: 'Pistas, trânsito, fumaça e vistoria agora são de todos, sem precisar de carreira.',
    route: '/jogos',
  },
  {
    id: 'governo-feed',
    art: 'ministerio',
    title: 'O governo conta no Feed',
    text: 'Pesquisa concluída e obra pronta viram publicação, com foto e botão para ver no mapa.',
    route: '/',
  },
  {
    id: 'instalar-iphone',
    art: 'cidade',
    title: 'O jogo no seu iPhone',
    text: 'Instalar ficou mais simples. Abra Mais e toque em Instalar no iPhone.',
    route: '/avisos',
    needs: 'iphone',
  },
  {
    id: 'carreira-salario',
    art: 'escola',
    title: 'Carreiras com salário todo dia',
    text: 'O valor sobe com a patente, e agora dá para chegar à última em 30 dias.',
    route: '/carreiras',
  },
  {
    id: 'feira-estrelas',
    art: 'feira',
    title: 'Estrelas mais fáceis na Feira',
    text: 'As fases pedem menos pontos, e o Feirão mostra quanto renderam as jogadas que sobraram.',
    route: '/jogos#feira',
  },
  {
    id: 'baloes-fases',
    art: 'baloes',
    title: 'Balões da Praça com 40 fases',
    text: 'Escolha o balão da fila, ganhe balões especiais e junte dois para um efeito maior.',
    route: '/jogos#baloes',
  },
  {
    id: 'feira-fases',
    art: 'feira',
    title: 'Feira Nacional com 40 fases',
    text: 'Peças novas que combinam, obstáculos, estrelas e ajudas para ganhar jogando.',
    route: '/jogos#feira',
  },
  {
    id: 'quiz-na-hora',
    art: 'quizDiario',
    title: 'Acertou ou errou na hora',
    text: 'Quizzes, provas e desafios mostram a resposta certa antes da próxima pergunta.',
    route: '/jogos#quiz_diario',
  },
  {
    id: 'mapa-maior',
    art: 'mundo',
    title: 'O bairro cresceu',
    text: 'O mapa tem 25 quadras. Seu terreno e sua empresa continuam com você.',
    route: '/mundo#terreno',
    needs: 'mapa',
  },
  {
    id: 'bairro-vivo',
    art: 'obras',
    title: 'Obras feitas por todos',
    text: 'Vote na próxima obra e ajude a construir. Saúde, água e educação mudam a produção.',
    route: '/bairro',
    needs: 'bairro',
  },
  {
    id: 'porto',
    art: 'carga',
    title: 'Porto aberto',
    text: 'Navios de outros países compram o que a sua empresa faz.',
    route: '/porto',
    needs: 'comercio',
  },
  {
    id: 'empresa-cresce',
    art: 'fabrica',
    title: 'Empresas que crescem',
    text: 'Junte fazenda, moinho e padaria no mesmo lote. Há também móveis e máquinas.',
    route: '/mundo#empresa',
  },
  {
    id: 'indices-no-mapa',
    art: 'mundo',
    title: 'Índices da cidade no mapa',
    text: 'Toque no número à esquerda para ver os seis e o que cada obra está somando.',
    route: '/mundo',
    needs: 'bairro',
  },
  {
    id: 'nome-da-empresa',
    art: 'fabrica',
    title: 'Troque o nome da empresa',
    text: 'Abra a sua empresa e toque no lápis, ao lado do nome.',
    route: '/mundo#empresa',
  },
  {
    id: 'enfeites',
    art: 'praca',
    title: 'Enfeites para o terreno',
    text: 'Monte banco, mesa e balanço com móveis. Todo mundo vê no mapa.',
    route: '/enfeites',
  },
  {
    id: 'recursos-do-dia',
    art: 'feira',
    title: 'Recursos do dia',
    text: 'Compre um pouco de cada produto todo dia, com cota garantida.',
    route: '/recursos',
  },
  {
    id: 'negociar',
    art: 'acordo',
    title: 'Compra e venda entre jogadores',
    text: 'Tela nova, com preço sugerido e anúncio com prazo.',
    route: '/mundo#empresa//mercado',
  },
  {
    id: 'servicos-militares',
    art: 'tropa',
    title: 'Serviços militares animados',
    text: 'São 20, quatro em cada patente. Ajude na cena e ganhe mais XP.',
    route: '/conflito#servicos',
  },
  {
    id: 'pesquisas-no-mapa',
    art: 'ciencia',
    title: 'Pesquisas no mapa',
    text: 'Cada pesquisa pronta aparece no bairro. Toque nela para saber o que faz.',
    route: '/mundo',
  },
  {
    id: 'constituicao-hino',
    art: 'congresso',
    title: 'Constituição e hino',
    text: 'Leia a Constituição antes do quiz e ouça o hino da nação.',
    route: '/governo#constituicao',
  },
  {
    id: 'voto-das-pesquisas',
    art: 'ciencia',
    title: 'Vote na próxima pesquisa',
    text: 'O botão Votar aparece no Início e no mapa. A tela de pesquisa ficou mais simples.',
    route: '/governo#ciencia',
  },
];

/** O que já se pode usar. */
export const openNews = (open: readonly string[], list = NEWS) =>
  list.filter((n) => !n.needs || open.includes(n.needs));
export const unseenNews = (open: readonly string[], seen: readonly string[], list = NEWS) =>
  openNews(open, list).filter((n) => !seen.includes(n.id));

const HOUR = 3_600_000;
/** Quem acabou de chegar não viu a versão antiga: para essa pessoa nada disto é novidade. */
export const isNewcomer = (createdAt: string, seen: readonly string[] | null, now: number) =>
  seen === null && now - Date.parse(createdAt) < HOUR;
