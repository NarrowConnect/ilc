/**
 * Mundo piloto: catálogo de elementos do mapa e regras de posicionamento.
 * Usado pelo servidor (validação) e pelo app (desenho e editor), para os dois concordarem sempre.
 */

/** Lado do mapa em lotes (grade quadrada). Até 27/12/2026 eram 40; o mapa cresceu para leste e sul. */
export const WORLD_SIZE = 50;

export type WorldCategory = 'instituicao' | 'moradia' | 'economia' | 'lazer' | 'infra' | 'natureza';

export const WORLD_CATEGORIES: { id: WorldCategory; label: string }[] = [
  { id: 'instituicao', label: 'Instituições' },
  { id: 'moradia', label: 'Moradia' },
  { id: 'economia', label: 'Economia' },
  { id: 'lazer', label: 'Praças e lazer' },
  { id: 'infra', label: 'Ruas e lotes' },
  { id: 'natureza', label: 'Natureza' },
];

export interface WorldKind {
  kind: string;
  name: string;
  category: WorldCategory;
  /** Largura (x) e profundidade (y) em lotes, sem rotação. */
  w: number;
  h: number;
  description: string;
  /** Mini jogos que o prédio abre (a Escola tem o Quiz Diário e o Quiz Constitucional). */
  minigames?: string[];
  /** Tela do app que o prédio abre pelo botão Jogar (o Arquivo abre os Infiltrados). */
  opens?: string;
  /** Tela do app deste lugar, quando não é um jogo. */
  page?: { route: string; label: string; about: string };
  /** Só pode existir um no mapa (ex.: Palácio do Governo). */
  unique?: boolean;
  /** Nasce de uma obra do bairro (doc 53): não entra na lista de elementos do admin. */
  work?: boolean;
}

const PORT_PAGE = {
  route: '/porto',
  label: 'Porto',
  about: 'Navios de outros países, o que eles compram e os enfeites de fora.',
};
const AIR_PAGE = {
  route: '/aeroporto',
  label: 'Aeroporto',
  about: 'Pedidos de outros países que saem de avião em poucas horas.',
};

export const WORLD_KINDS = [
  // Instituições: cada uma lembra o que faz.
  {
    kind: 'palacio',
    name: 'Palácio do Governo',
    category: 'instituicao',
    w: 3,
    h: 3,
    unique: true,
    description: 'Sede do Executivo, com colunata branca, cúpula e mastro da bandeira.',
  },
  {
    kind: 'congresso',
    name: 'Congresso Nacional',
    category: 'instituicao',
    w: 4,
    h: 3,
    unique: true,
    description: 'Plenário em cúpula e torres gêmeas: onde a participação popular vira votação.',
  },
  {
    kind: 'ministerio',
    name: 'Ministério',
    category: 'instituicao',
    w: 2,
    h: 2,
    description: 'Prédio de escritórios com frontão. Abre o Despacho de Processos e o Posto de Fronteira.',
    minigames: ['despacho', 'fronteira'],
  },
  {
    kind: 'escola',
    name: 'Escola Nacional',
    category: 'instituicao',
    w: 3,
    h: 2,
    description: 'Escola de telhado vermelho, relógio e pátio. Abre o Quiz Diário e o Quiz Constitucional.',
    minigames: ['quiz_diario', 'quiz'],
  },
  {
    kind: 'museu',
    name: 'Museu Nacional',
    category: 'instituicao',
    w: 3,
    h: 2,
    description: 'Museu clássico com escadaria e colunas. Abre a Memória dos Emblemas.',
    minigames: ['memoria'],
  },
  {
    kind: 'arquivo',
    name: 'Arquivo Nacional',
    category: 'instituicao',
    w: 3,
    h: 2,
    unique: true,
    description: 'Cofre de documentos da nação, com guarita e holofote. Abre os Infiltrados.',
    opens: '/infiltrados',
  },
  {
    kind: 'banco_central',
    name: 'Banco Central (BCD)',
    category: 'instituicao',
    w: 2,
    h: 2,
    unique: true,
    description: 'Cofre nacional dourado: emissão e estabilidade do Democrata. Abre a Mesa do Banco.',
    minigames: ['banco'],
  },
  {
    kind: 'tribunal',
    name: 'Tribunal (SRR)',
    category: 'instituicao',
    w: 2,
    h: 2,
    description: 'Prédio de recursos e decisões, com balança no topo. Abre a Contradição e o Acordo na Mesa.',
    minigames: ['contradicao', 'acordo'],
  },
  {
    kind: 'academia',
    name: 'Academia Nacional',
    category: 'instituicao',
    w: 2,
    h: 2,
    description: 'Formação e carreiras, com torre de biblioteca. Abre o Campo Seguro e o Vigia do Radar.',
    minigames: ['campo', 'radar'],
  },
  {
    kind: 'universidade',
    name: 'Universidade Nacional',
    category: 'instituicao',
    w: 3,
    h: 2,
    description:
      'Campus com cúpula e biblioteca. Cada universidade ativa dá vagas e PP por hora à pesquisa. Abre a Rede da Cidade e a Ponte Firme.',
    minigames: ['rede', 'ponte'],
  },
  {
    kind: 'laboratorio',
    name: 'Laboratório de Pesquisa',
    category: 'instituicao',
    w: 2,
    h: 2,
    description:
      'Laboratório com antena e átomo no topo. Cada laboratório ativo soma vagas e PP à pesquisa. Abre o Dados da Nação e a Mistura Certa.',
    minigames: ['dados', 'mistura'],
  },
  {
    kind: 'diario',
    name: 'Diário Oficial',
    category: 'instituicao',
    w: 2,
    h: 1,
    description: 'Gráfica e comunicados oficiais da nação. Abre a Entrega do Diário.',
    minigames: ['corrida'],
  },

  // Moradia
  { kind: 'casa', name: 'Casa', category: 'moradia', w: 1, h: 1, description: 'Casa simples de cidadão.' },
  { kind: 'sobrado', name: 'Sobrado', category: 'moradia', w: 1, h: 1, description: 'Casa de dois andares.' },
  {
    kind: 'residencial',
    name: 'Edifício residencial',
    category: 'moradia',
    w: 2,
    h: 2,
    description: 'Prédio de apartamentos com varandas. Abre o Mestre de Obras.',
    minigames: ['obras'],
  },

  // Economia
  {
    kind: 'loja',
    name: 'Loja',
    category: 'economia',
    w: 1,
    h: 1,
    description: 'Comércio de bairro com toldo.',
  },
  {
    kind: 'mercado',
    name: 'Mercado Nacional',
    category: 'economia',
    w: 2,
    h: 2,
    description:
      'Galpão do mercado (SMG): compra e venda de produtos. Abre a Feira Nacional. Também abre o Preço Justo.',
    minigames: ['feira', 'preco'],
  },
  {
    kind: 'fabrica',
    name: 'Fábrica',
    category: 'economia',
    w: 2,
    h: 2,
    description:
      'Indústria com chaminé e telhado em serra. Abre a Rota da Carga. Também abre a Carga Encaixada e a Linha de Montagem.',
    minigames: ['carga', 'bau', 'linha'],
  },
  {
    kind: 'escritorio',
    name: 'Escritório',
    category: 'economia',
    w: 1,
    h: 1,
    description: 'Prédio comercial de vidro para empresas.',
  },

  // Praças e lazer
  {
    kind: 'praca',
    name: 'Praça Cívica',
    category: 'lazer',
    w: 3,
    h: 3,
    description: 'Praça com fonte, canteiros e o mastro da bandeira. Abre os Balões da Praça.',
    minigames: ['baloes'],
  },
  {
    kind: 'parque',
    name: 'Parque',
    category: 'lazer',
    w: 2,
    h: 2,
    description: 'Gramado com árvores e bancos.',
  },
  { kind: 'quadra', name: 'Quadra', category: 'lazer', w: 2, h: 1, description: 'Quadra poliesportiva.' },
  { kind: 'fonte', name: 'Fonte', category: 'lazer', w: 1, h: 1, description: 'Chafariz.' },

  // Obras do bairro (doc 53): só entram no mapa quando os cidadãos as constroem.
  {
    kind: 'caixa_dagua',
    name: 'Caixa d’água',
    category: 'instituicao',
    w: 2,
    h: 2,
    unique: true,
    work: true,
    description: 'Torre azul que abastece o bairro. Obra feita pelos cidadãos.',
  },
  {
    kind: 'rede_esgoto',
    name: 'Rede de esgoto',
    category: 'instituicao',
    w: 2,
    h: 2,
    unique: true,
    work: true,
    description: 'Casa de bombas da rede de esgoto. As tampas nas ruas são dela. Obra feita pelos cidadãos.',
  },
  {
    kind: 'posto_saude',
    name: 'Posto de saúde',
    category: 'instituicao',
    w: 3,
    h: 2,
    unique: true,
    work: true,
    minigames: ['plantao', 'raiox'],
    description: 'Atendimento perto de casa, com ambulância na porta. Obra feita pelos cidadãos.',
  },
  {
    kind: 'feira',
    name: 'Feira coberta',
    category: 'economia',
    w: 3,
    h: 2,
    unique: true,
    work: true,
    description: 'Barracas de comida fresca. Obra feita pelos cidadãos.',
  },
  {
    kind: 'creche',
    name: 'Creche',
    category: 'instituicao',
    w: 3,
    h: 2,
    unique: true,
    work: true,
    description: 'Salas coloridas e parquinho. Obra feita pelos cidadãos.',
  },
  {
    kind: 'posto_xerife',
    name: 'Posto do xerife',
    category: 'instituicao',
    w: 3,
    h: 2,
    unique: true,
    work: true,
    minigames: ['pistas', 'transito'],
    description: 'A primeira segurança do bairro. Obra feita pelos cidadãos.',
  },
  {
    kind: 'coreto',
    name: 'Praça com coreto',
    category: 'lazer',
    w: 2,
    h: 2,
    unique: true,
    work: true,
    description: 'Praça com música e bancos. Obra feita pelos cidadãos.',
  },
  {
    kind: 'delegacia',
    name: 'Delegacia',
    category: 'instituicao',
    w: 3,
    h: 2,
    unique: true,
    work: true,
    minigames: ['pistas', 'transito'],
    description: 'A polícia sai daqui para as ocorrências do bairro. Obra feita pelos cidadãos.',
  },
  {
    kind: 'bombeiros',
    name: 'Corpo de Bombeiros',
    category: 'instituicao',
    w: 3,
    h: 2,
    unique: true,
    work: true,
    minigames: ['fumaca', 'vistoria'],
    description: 'Caminhão pronto para sair a qualquer hora. Obra feita pelos cidadãos.',
  },
  {
    kind: 'central_reciclagem',
    name: 'Central de Reciclagem',
    category: 'instituicao',
    w: 3,
    h: 2,
    unique: true,
    work: true,
    minigames: ['coleta', 'separacao'],
    description:
      'A casa da Coleta Nacional: o lixo do bairro vira material de novo. Obra feita pelos cidadãos.',
  },
  {
    kind: 'pronto_socorro',
    name: 'Pronto-socorro',
    category: 'instituicao',
    w: 3,
    h: 2,
    unique: true,
    work: true,
    minigames: ['plantao', 'raiox'],
    description: 'Atende quem tem pressa, com ambulâncias na porta. Obra feita pelos cidadãos.',
  },
  {
    kind: 'terminal_onibus',
    name: 'Terminal de Ônibus',
    category: 'instituicao',
    w: 4,
    h: 3,
    unique: true,
    work: true,
    minigames: ['trajeto', 'ponto'],
    description: 'Daqui saem os ônibus que passam pelo bairro. Obra feita pelos cidadãos.',
  },
  {
    kind: 'ponto_taxi',
    name: 'Ponto de Táxi',
    category: 'instituicao',
    w: 2,
    h: 2,
    unique: true,
    work: true,
    minigames: ['indicacao', 'troco'],
    description: 'Táxis amarelos à espera de quem tem pressa. Obra feita pelos cidadãos.',
  },
  {
    kind: 'tratamento_agua',
    name: 'Tratamento de água',
    category: 'instituicao',
    w: 3,
    h: 2,
    unique: true,
    work: true,
    description: 'Obra coletiva do bairro. Limpa a água de mais 50 mil habitantes.',
  },
  {
    kind: 'tratamento_esgoto',
    name: 'Tratamento de esgoto',
    category: 'instituicao',
    w: 4,
    h: 3,
    unique: true,
    work: true,
    description: 'Obra coletiva do bairro. Trata o esgoto antes de ele voltar ao rio.',
  },
  {
    kind: 'hospital',
    name: 'Hospital',
    category: 'instituicao',
    w: 3,
    h: 2,
    unique: true,
    work: true,
    minigames: ['plantao', 'raiox'],
    description: 'Obra coletiva do bairro. Atende o dia inteiro, com ambulância na porta.',
  },
  {
    kind: 'escola_tecnica',
    name: 'Escola técnica',
    category: 'instituicao',
    w: 3,
    h: 2,
    unique: true,
    work: true,
    description: 'Obra coletiva do bairro. Ensina uma profissão a quem mora aqui.',
  },
  {
    kind: 'armazem',
    name: 'Armazém de alimentos',
    category: 'economia',
    w: 3,
    h: 2,
    unique: true,
    work: true,
    description: 'Obra coletiva do bairro. Guarda comida para mais gente.',
  },
  {
    kind: 'estacao',
    name: 'Estação de trem',
    category: 'economia',
    w: 2,
    h: 7,
    unique: true,
    work: true,
    page: { route: '/porto#trem', label: 'Trem', about: 'Marque as viagens que levam a sua carga ao porto.' },
    description: 'Obra coletiva do bairro. O trem leva a sua carga ao porto.',
  },
  {
    kind: 'porto',
    name: 'Porto',
    category: 'economia',
    w: 4,
    h: 9,
    unique: true,
    work: true,
    page: PORT_PAGE,
    description: 'Obra coletiva do bairro. Navios de outros países compram o que as empresas fazem.',
  },
  {
    kind: 'porto_2',
    name: 'Porto II',
    category: 'economia',
    w: 4,
    h: 9,
    unique: true,
    work: true,
    page: PORT_PAGE,
    description: 'Obra coletiva do bairro. O terminal de contêineres recebe dois navios ao mesmo tempo.',
  },
  {
    kind: 'porto_3',
    name: 'Porto III',
    category: 'economia',
    w: 4,
    h: 9,
    unique: true,
    work: true,
    page: PORT_PAGE,
    description: 'Obra coletiva do bairro. O porto automático recebe três navios ao mesmo tempo.',
  },
  {
    kind: 'quartel',
    name: 'Quartel',
    category: 'instituicao',
    w: 5,
    h: 4,
    unique: true,
    work: true,
    page: {
      route: '/conflito#servicos',
      label: 'Quartel',
      about: 'A sua patente, os serviços militares e a tropa.',
    },
    description: 'Obra coletiva do bairro. A casa da carreira militar, com a tropa no pátio.',
  },
  {
    kind: 'teatro',
    name: 'Teatro',
    category: 'lazer',
    w: 3,
    h: 2,
    unique: true,
    work: true,
    description: 'Obra coletiva do bairro. Lazer para mais 30 mil habitantes.',
  },
  {
    kind: 'estadio',
    name: 'Estádio',
    category: 'lazer',
    w: 4,
    h: 3,
    unique: true,
    work: true,
    description: 'Obra coletiva do bairro. Lazer para mais 50 mil habitantes.',
  },
  {
    kind: 'aeroporto',
    name: 'Aeroporto',
    category: 'economia',
    w: 29,
    h: 9,
    unique: true,
    work: true,
    page: AIR_PAGE,
    description: 'Obra coletiva do bairro. Pedidos pequenos, com pressa e bem pagos.',
  },
  {
    kind: 'aeroporto_2',
    name: 'Aeroporto II',
    category: 'economia',
    w: 29,
    h: 9,
    unique: true,
    work: true,
    page: AIR_PAGE,
    description: 'Obra coletiva do bairro. Com a carga aérea, cada cidadão manda dois pedidos por dia.',
  },
  {
    kind: 'aeroporto_3',
    name: 'Aeroporto III',
    category: 'economia',
    w: 29,
    h: 9,
    unique: true,
    work: true,
    page: AIR_PAGE,
    description: 'Obra coletiva do bairro. Duas pistas e mais horas para mandar cada pedido.',
  },

  // Ruas e lotes
  {
    kind: 'rua',
    name: 'Rua',
    category: 'infra',
    w: 1,
    h: 1,
    description: 'Rua que se liga sozinha às vizinhas.',
  },
  {
    kind: 'lote',
    name: 'Lote',
    category: 'infra',
    w: 1,
    h: 1,
    description: 'Terreno de cidadão (CNP), pronto para construir.',
  },
  { kind: 'poste', name: 'Poste', category: 'infra', w: 1, h: 1, description: 'Iluminação pública.' },

  // Natureza
  {
    kind: 'arvore',
    name: 'Árvore',
    category: 'natureza',
    w: 1,
    h: 1,
    description: 'Árvore de copa redonda.',
  },
  { kind: 'pinheiro', name: 'Pinheiro', category: 'natureza', w: 1, h: 1, description: 'Árvore em cone.' },
  { kind: 'lago', name: 'Lago', category: 'natureza', w: 2, h: 2, description: 'Lago com margem de areia.' },
  { kind: 'flores', name: 'Canteiro', category: 'natureza', w: 1, h: 1, description: 'Canteiro de flores.' },
] as const satisfies readonly WorldKind[];

export type WorldKindId = (typeof WORLD_KINDS)[number]['kind'];
export const WORLD_KIND_IDS = WORLD_KINDS.map((k) => k.kind) as [WorldKindId, ...WorldKindId[]];

const byKind = new Map<string, WorldKind>(WORLD_KINDS.map((k) => [k.kind, k]));
export function worldKind(kind: string): WorldKind | undefined {
  return byKind.get(kind);
}

/** Prédio que tem níveis: `porto_3` é o porto no nível III. */
export const baseKind = (kind: string) => kind.replace(/_[23]$/, '');

/** Rotação em quartos de volta (0–3). */
export type Rotation = 0 | 1 | 2 | 3;

export interface WorldPlacement {
  kind: string;
  x: number;
  y: number;
  rot: number;
}

/** Tamanho ocupado já considerando a rotação (giros ímpares trocam largura e profundidade). */
export function footprint(p: WorldPlacement): { w: number; h: number } {
  const k = worldKind(p.kind);
  if (!k) throw new Error(`Elemento desconhecido: ${p.kind}`);
  return p.rot % 2 === 0 ? { w: k.w, h: k.h } : { w: k.h, h: k.w };
}

export function cellsOf(p: WorldPlacement): [number, number][] {
  const { w, h } = footprint(p);
  const out: [number, number][] = [];
  for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < h; dy++) out.push([p.x + dx, p.y + dy]);
  return out;
}

/** Lugares guardados para as obras do bairro (doc 52): nenhum terreno de cidadão pode nascer neles. */
export const RESERVED_SITES: readonly { name: string; x: number; y: number; w: number; h: number }[] = [
  { name: 'Estádio', x: 2, y: 2, w: 4, h: 3 },
  { name: 'Teatro', x: 2, y: 6, w: 3, h: 2 },
  { name: 'Observatório', x: 7, y: 7, w: 2, h: 2 },
  { name: 'Creche', x: 21, y: 2, w: 3, h: 2 },
  { name: 'Escola técnica', x: 26, y: 2, w: 3, h: 2 },
  { name: 'Universidade', x: 22, y: 6, w: 3, h: 2 },
  { name: 'Energia solar', x: 31, y: 2, w: 5, h: 2 },
  { name: 'Estufas', x: 31, y: 6, w: 5, h: 2 },
  { name: 'Água e esgoto', x: 41, y: 1, w: 9, h: 9 },
  { name: 'Caixa d’água', x: 31, y: 12, w: 2, h: 2 },
  { name: 'Posto de saúde', x: 34, y: 12, w: 3, h: 2 },
  { name: 'Feira', x: 31, y: 16, w: 3, h: 2 },
  { name: 'Hospital', x: 31, y: 14, w: 3, h: 2 },
  { name: 'Coreto', x: 36, y: 16, w: 2, h: 2 },
  { name: 'Estação e porto', x: 41, y: 11, w: 9, h: 29 },
  { name: 'Delegacia', x: 21, y: 32, w: 3, h: 2 },
  { name: 'Bombeiros', x: 25, y: 32, w: 3, h: 2 },
  { name: 'Quartel', x: 32, y: 32, w: 5, h: 4 },
  { name: 'Reciclagem', x: 32, y: 42, w: 3, h: 2 },
  { name: 'Pronto-socorro', x: 35, y: 14, w: 3, h: 2 },
  { name: 'Terminal de Ônibus', x: 13, y: 6, w: 4, h: 3 },
  { name: 'Ponto de Táxi', x: 18, y: 7, w: 2, h: 2 },
  { name: 'Aeroporto', x: 1, y: 41, w: 29, h: 9 },
  { name: 'Turbinas', x: 41, y: 41, w: 9, h: 9 },
];
export const reservedSite = (x: number, y: number) =>
  RESERVED_SITES.find((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);

export type PlacementProblem =
  'UNKNOWN_KIND' | 'OUT_OF_BOUNDS' | 'OVERLAP' | 'UNIQUE_TAKEN' | 'BAD_ROTATION' | 'RESERVED';

/**
 * Confere se um elemento cabe no mapa. `others` são os já colocados (sem o próprio, ao mover).
 * Retorna null quando está tudo certo.
 */
export function placementProblem(
  p: WorldPlacement,
  others: readonly WorldPlacement[],
): PlacementProblem | null {
  const k = worldKind(p.kind);
  if (!k) return 'UNKNOWN_KIND';
  if (![0, 1, 2, 3].includes(p.rot)) return 'BAD_ROTATION';
  const { w, h } = footprint(p);
  if (!Number.isInteger(p.x) || !Number.isInteger(p.y) || p.x < 0 || p.y < 0) return 'OUT_OF_BOUNDS';
  if (p.x + w > WORLD_SIZE || p.y + h > WORLD_SIZE) return 'OUT_OF_BOUNDS';
  if (k.unique && others.some((o) => o.kind === p.kind)) return 'UNIQUE_TAKEN';
  const taken = new Set<string>();
  for (const o of others) for (const [cx, cy] of cellsOf(o)) taken.add(`${cx},${cy}`);
  for (const [cx, cy] of cellsOf(p)) if (taken.has(`${cx},${cy}`)) return 'OVERLAP';
  if (p.kind === 'lote' && reservedSite(p.x, p.y)) return 'RESERVED';
  return null;
}

export const PLACEMENT_MESSAGES: Record<PlacementProblem, string> = {
  UNKNOWN_KIND: 'Elemento desconhecido',
  OUT_OF_BOUNDS: 'Fora dos limites do mapa',
  OVERLAP: 'Já existe algo nesse lugar',
  UNIQUE_TAKEN: 'Só pode existir um desse no mapa',
  BAD_ROTATION: 'Rotação inválida',
  RESERVED: 'Lugar guardado para uma obra do bairro',
};
