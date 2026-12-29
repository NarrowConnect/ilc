// Conteúdo do plano do Conflito (doc 59): o mesmo texto e as mesmas contas nas telas e no PDF. Valores ilustrativos.
/** Preço de referência do Mercado Nacional, em centavos (`market.reference_prices`). */
const PRECO = { pao: 130, tabua: 170, aco: 220, maquinas: 800 };
export const PRODUTO = { pao: 'pão', tabua: 'tábua', aco: 'aço', maquinas: 'máquina' };
const VARIOS = { pao: 'pães', tabua: 'tábuas', aco: 'de aço', maquinas: 'máquinas' };

export const TROPAS = [
  {
    id: 'infantaria',
    nome: 'Infantaria',
    icone: 'Swords',
    gente: 8,
    min: 5,
    soldo: 500,
    gasta: { pao: 10, tabua: 5 },
    patente: 0,
    faz: 'Toma posições e prende inimigos',
    forte: 'Artilharia',
    fraca: 'Mecanizada',
  },
  {
    id: 'batedores',
    nome: 'Batedores',
    icone: 'Binoculars',
    gente: 4,
    min: 10,
    soldo: 500,
    gasta: { pao: 8, tabua: 5 },
    patente: 1,
    faz: 'Enxergam longe e entram sem alarme',
    forte: 'Artilharia',
    fraca: 'Infantaria',
  },
  {
    id: 'socorristas',
    nome: 'Socorristas',
    icone: 'HeartPulse',
    gente: 4,
    min: 20,
    soldo: 500,
    gasta: { pao: 15, tabua: 10 },
    patente: 1,
    faz: 'Recuperam pelotões feridos no campo',
    forte: 'Batalhas longas',
    fraca: 'Qualquer ataque',
  },
  {
    id: 'engenheiros',
    nome: 'Engenheiros',
    icone: 'Bomb',
    gente: 5,
    min: 30,
    soldo: 800,
    gasta: { pao: 10, tabua: 20, aco: 5 },
    patente: 2,
    faz: 'Explodem alvos e montam pontes',
    forte: 'Muros e torres',
    fraca: 'Infantaria',
  },
  {
    id: 'motorizada',
    nome: 'Motorizada',
    icone: 'Truck',
    gente: 6,
    min: 45,
    soldo: 800,
    gasta: { pao: 10, aco: 10, maquinas: 1 },
    patente: 2,
    faz: 'Leva outro pelotão depressa',
    forte: 'Batedores',
    fraca: 'Artilharia',
  },
  {
    id: 'artilharia',
    nome: 'Artilharia',
    icone: 'Crosshair',
    gente: 4,
    min: 60,
    soldo: 1000,
    gasta: { pao: 8, aco: 25, maquinas: 1 },
    patente: 3,
    faz: 'Acerta de longe, parada',
    forte: 'Blindada e muros',
    fraca: 'Batedores',
  },
  {
    id: 'mecanizada',
    nome: 'Mecanizada',
    icone: 'Shield',
    gente: 6,
    min: 120,
    soldo: 1200,
    gasta: { pao: 12, aco: 30, maquinas: 2 },
    patente: 3,
    faz: 'Abre caminho e protege quem vem atrás',
    forte: 'Infantaria',
    fraca: 'Blindada',
  },
  {
    id: 'blindada',
    nome: 'Blindada',
    icone: 'CircleGauge',
    gente: 3,
    min: 240,
    soldo: 1500,
    gasta: { pao: 8, aco: 45, maquinas: 4 },
    patente: 4,
    faz: 'Rompe a defesa mais forte',
    forte: 'Mecanizada',
    fraca: 'Artilharia',
  },
];
export const tropa = (id) => TROPAS.find((t) => t.id === id);
export const custo = (t) => t.soldo + Object.entries(t.gasta).reduce((a, [p, n]) => a + PRECO[p] * n, 0);
export const reais = (c) =>
  `Đ ${(c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const tempo = (m) => (m < 60 ? `${m} min` : `${m / 60} h`);
export const gasto = (t) =>
  Object.entries(t.gasta)
    .map(([p, n]) => `${n} ${n > 1 ? VARIOS[p] : PRODUTO[p]}`)
    .join(', ');

export const PATENTES = [
  ['Soldado', 1, 'Infantaria', 'Destruir o depósito, tomar o rádio'],
  ['Cabo', 2, 'Batedores e socorristas', 'Resgatar aliados'],
  ['Sargento', 3, 'Engenheiros e motorizada', 'Explodir a ponte, prender um inimigo'],
  ['Capitão', 4, 'Artilharia e mecanizada', 'Escoltar o comboio, prender o coronel'],
  ['General', 6, 'Blindada', 'Operação com três objetivos'],
];

/**
 * Árvore: 5 caminhos de 9. Linhas: 1 raiz, 2 livres, 2 que se excluem, 2 de continuação, 1 comum e 1 final.
 * `*` no nome: habilidade que já existe hoje.
 */
export const CAMINHOS = [
  {
    id: 'infantaria',
    nome: 'Infantaria',
    cor: '#7cc48a',
    frase: 'Gente a pé, bem conduzida',
    itens: [
      ['Dar o exemplo*', 'Star', '+10% de XP'],
      ['Marcha forçada*', 'Footprints', 'Tropa 10% mais rápida no mapa'],
      ['Tiro coordenado', 'Crosshair', 'Dois pelotões juntos acertam 10% mais'],
      ['Assalto rápido', 'Zap', '+20% de velocidade no campo'],
      ['Linha firme', 'Shield', 'Parada, sofre 20% menos'],
      ['Cortina de fumaça', 'Cloud', 'Uma por batalha: o inimigo não vê 15 s'],
      ['Trincheira relâmpago', 'Shovel', 'Cava proteção em 5 s'],
      ['Sangue-frio*', 'ShieldCheck', 'O pelotão ferido não foge'],
      ['Segundo comando*', 'Medal', 'Leva 1 pelotão a mais, de Sargento em diante'],
    ],
  },
  {
    id: 'blindados',
    nome: 'Blindados',
    cor: '#8fb4ea',
    frase: 'Força para romper a linha',
    itens: [
      ['Mecânica de campo*', 'Wrench', 'Veículos 10% mais rápidos'],
      ['Blindagem reforçada', 'ShieldPlus', 'Veículos sofrem 10% menos'],
      ['Rádio de bordo', 'RadioTower', 'Veículos enxergam 20% mais longe'],
      ['Ponta de lança', 'ArrowBigUp', '+25% de ataque no primeiro minuto'],
      ['Muro de aço', 'BrickWall', 'Quem vai atrás do veículo sofre metade'],
      ['Cerco', 'Target', '+15% contra inimigo cercado'],
      ['Lado a lado', 'Users', '+15% com infantaria por perto'],
      ['Oficina móvel', 'Hammer', 'Conserta 20% de um veículo, uma vez'],
      ['Coluna blindada', 'Truck', 'A blindada fica pronta na metade do tempo'],
    ],
  },
  {
    id: 'engenharia',
    nome: 'Engenharia',
    cor: '#f0b04a',
    frase: 'Construir, explodir e mirar',
    itens: [
      ['Caixa de ferramentas', 'Toolbox', 'Arma a carga em 8 s, não em 12'],
      ['Ponte rápida', 'Waypoints', 'Monta uma ponte em 15 s'],
      ['Olho no alvo', 'Focus', 'Artilharia acerta 10% mais'],
      ['Demolição', 'Bomb', 'Explosão com área 30% maior'],
      ['Fortificação', 'Castle', 'Proteções aguentam o dobro'],
      ['Carga dupla', 'Layers', 'Leva duas cargas em vez de uma'],
      ['Torre de vigia', 'TowerControl', 'Constrói uma torre no campo'],
      ['Barragem', 'CloudLightning', 'Um ataque de artilharia por batalha'],
      ['Mestre de obras', 'HardHat', 'Começa com duas proteções prontas'],
    ],
  },
  {
    id: 'inteligencia',
    nome: 'Inteligência',
    cor: '#b79cf0',
    frase: 'Ver antes e chegar sem barulho',
    itens: [
      ['Orientação*', 'Compass', '+4 pontos nos serviços de risco'],
      ['Olhos no horizonte*', 'Binoculars', 'Vê uma fronteira a mais'],
      ['Camuflagem', 'Leaf', 'Batedores são vistos só de perto'],
      ['Infiltração', 'Footprints', 'Batedores abrem o portão por dentro'],
      ['Escuta', 'Ear', 'Mostra por onde vem o reforço'],
      ['Disfarce', 'VenetianMask', 'Um pelotão passa pela guarda'],
      ['Mensagem falsa', 'MessageSquareWarning', 'Atrasa o reforço em 30 s'],
      ['Cerco silencioso', 'Lock', 'Prende em 4 s, não em 8'],
      ['Rede de informantes', 'Network', 'A batalha começa com o coronel no mapa'],
    ],
  },
  {
    id: 'retaguarda',
    nome: 'Retaguarda',
    cor: '#f08f9c',
    frase: 'Treinar, cuidar e abastecer',
    itens: [
      ['Passo firme*', 'Clock', 'Serviços 10% mais rápidos'],
      ['Mochila cheia*', 'Backpack', '+25% de material'],
      ['Primeiros socorros*', 'BriefcaseMedical', 'Hospital 25% mais curto'],
      ['Treino intensivo', 'Dumbbell', 'Treino 20% mais rápido'],
      ['Cozinha boa', 'CookingPot', 'Treino gasta 15% menos'],
      ['Fila dupla', 'ListPlus', 'Treina dois pelotões ao mesmo tempo'],
      ['Reaproveitar', 'Recycle', 'Devolve 30% do aço perdido'],
      ['Recuperação*', 'HeartPulse', 'Feridos voltam 25% antes'],
      ['Comboio*', 'Package', '+50% de material'],
    ],
  },
];
/** Custo em pontos por linha; as duas da terceira linha se excluem e cada uma leva à sua na quarta. */
export const LINHAS = [[0], [1, 2], [3, 4], [5, 6], [7], [8]];
export const CUSTO_LINHA = [1, 1, 2, 2, 2, 3];
export const XP_PONTO = 75;
export const CAMINHO_PONTOS = LINHAS.reduce((a, l, i) => a + CUSTO_LINHA[i] * (i === 1 ? 2 : 1), 0);
export const ARVORE_PONTOS = CAMINHO_PONTOS * CAMINHOS.length;
export const ARVORE_XP = ARVORE_PONTOS * XP_PONTO;
export const TOTAL_H = CAMINHOS.reduce((a, c) => a + c.itens.length, 0);
export const JA_TEM = CAMINHOS.flatMap((c) => c.itens).filter((i) => i[0].endsWith('*')).length;

export const ETAPAS = [
  [
    '1',
    'Quartel e treino',
    'Quartel em 3D, infantaria, batedores e socorristas, fila de treino e gasto de recursos',
    'Treinar é gostoso? O gasto está justo?',
  ],
  [
    '2',
    'Primeira batalha',
    'Campo ao vivo com pausa, dois objetivos, resultado e tutorial',
    'Dá para comandar com o dedo? Roda no celular simples?',
  ],
  [
    '3',
    'Mapa vivo e guerra',
    'Marcha visível, frente da província e efeito da vitória na guerra',
    'O jogador sente que ajudou a nação?',
  ],
  ['4', 'Árvore grande', 'As 45 habilidades, com escolhas que se excluem', 'Há mais de um caminho bom?'],
  [
    '5',
    'Objetivos e tropas novas',
    'Explodir, escoltar, prender o coronel, veículos e seis terrenos',
    'As batalhas ficam diferentes entre si?',
  ],
  [
    '6',
    'Convite',
    'Chamar até dois amigos na hora, com aviso no celular',
    'A batalha continua boa se alguém cair?',
  ],
];
