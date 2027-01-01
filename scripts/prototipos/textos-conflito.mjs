// Conteúdo do plano do Conflito (doc 59): o mesmo texto e as mesmas contas nas telas e no PDF. Valores ilustrativos.
import { AVIOES, CAMINHOS_FORCAS, IDEIAS_FORCAS, NAVIOS } from './textos-forcas.mjs';
export * from './textos-forcas.mjs';

/** Preço de referência do Mercado Nacional, em centavos (`market.reference_prices`). */
const PRECO = { pao: 130, tabua: 170, aco: 220, maquinas: 800 };
export const PRODUTO = { pao: 'pão', tabua: 'tábua', aco: 'aço', maquinas: 'máquina' };
export const VARIOS = { pao: 'pães', tabua: 'tábuas', aco: 'de aço', maquinas: 'máquinas' };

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
export const tropa = (id) => [...TROPAS, ...NAVIOS, ...AVIOES].find((t) => t.id === id);
export const custo = (t) => t.soldo + Object.entries(t.gasta).reduce((a, [p, n]) => a + PRECO[p] * n, 0);
/** Quanto o Mercado Nacional cobra: referência mais a margem de hoje (`market.npc_margins_bps`: 15% ou 10%). */
const MARGEM = { pao: 1.15, tabua: 1.15, aco: 1.1, maquinas: 1.1 };
export const noMercado = (p, n = 1) => Math.ceil(Math.round(PRECO[p] * MARGEM[p] * n * 1000) / 1000);
export const custoMercado = (t) =>
  t.soldo + Object.entries(t.gasta).reduce((a, [p, n]) => a + noMercado(p, n), 0);
/** Limite por cidadão e por dia hoje (`market.citizen_daily_quota`). */
export const COTA_HOJE = { pao: 0, tabua: 20, aco: 10, maquinas: 3 };
export const reais = (c) =>
  `Đ ${(c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const tempo = (m) => (m < 60 ? `${m} min` : `${m / 60} h`);
export const gasto = (t) =>
  Object.entries(t.gasta)
    .map(([p, n]) => `${n} ${n > 1 ? VARIOS[p] : PRODUTO[p]}`)
    .join(', ');

export const PATENTES = [
  ['Soldado', 1, 'Infantaria', 'Destruir o depósito, defender a vila'],
  ['Cabo', 2, 'Batedores e socorristas', 'Resgatar aliados, retirar moradores, buscar o mapa'],
  ['Sargento', 3, 'Engenheiros e motorizada', 'Explodir ou montar a ponte, tomar o rádio, parar o comboio'],
  ['Capitão', 4, 'Artilharia e mecanizada', 'Calar a artilharia, escoltar o comboio, prender o coronel'],
  ['General', 6, 'Blindada', 'Operação com três objetivos'],
];

/**
 * Árvore: 7 caminhos. Cada um tem uma raiz e 4 linhas de 4; a última de cada linha muda o jeito de jogar.
 * Em cada caminho se abrem até 2 linhas. `*` no nome: habilidade que já existe hoje.
 */
export const CAMINHOS = [
  {
    id: 'infantaria',
    nome: 'Infantaria',
    cor: '#7cc48a',
    icone: 'Swords',
    frase: 'Gente a pé, bem conduzida',
    raiz: ['Dar o exemplo*', 'Star', '+10% de XP'],
    linhas: [
      {
        nome: 'Assalto',
        frase: 'Entrar rápido',
        itens: [
          ['Marcha forçada*', 'Footprints', 'Tropa 10% mais rápida no mapa'],
          ['Assalto rápido', 'Zap', '+20% de velocidade no campo'],
          ['Granada de fumaça', 'Cloud', 'Novo botão: 15 s sem ser visto'],
          ['Carga total', 'FastForward', 'Todos correm juntos por 10 s e não podem recuar'],
        ],
      },
      {
        nome: 'Trincheira',
        frase: 'Segurar o lugar',
        itens: [
          ['Linha firme', 'Shield', 'Parado, o pelotão sofre 20% menos'],
          ['Trincheira relâmpago', 'Shovel', 'Novo botão: cava proteção em 5 s'],
          ['Sangue-frio*', 'ShieldCheck', 'O pelotão ferido não foge'],
          ['Terra nossa', 'Flag', 'Lugar tomado vira base, e feridos se recuperam nele'],
        ],
      },
      {
        nome: 'Guerrilha',
        frase: 'Atacar e sumir',
        itens: [
          ['Pés leves', 'Wind', 'Atira andando, sem parar'],
          ['Emboscada', 'Trees', 'O primeiro ataque saindo da mata vale o dobro'],
          ['Armadilhas', 'CircleAlert', 'Novo botão: esconde duas no chão'],
          ['Muitos e pequenos', 'Split', 'Cada pelotão se divide em dois, com ordens próprias'],
        ],
      },
      {
        nome: 'Comando',
        frase: 'Coordenar',
        itens: [
          ['Tiro coordenado', 'Crosshair', 'Dois pelotões juntos acertam 10% mais'],
          ['Segundo comando*', 'Medal', 'Leva 1 pelotão a mais, de Sargento em diante'],
          ['Ordem em cadeia', 'ListOrdered', 'Programa três ordens seguidas por pelotão'],
          ['Reserva pronta', 'UserPlus', 'Chama um pelotão do alojamento no meio da batalha'],
        ],
      },
    ],
  },
  {
    id: 'blindados',
    nome: 'Blindados',
    cor: '#8fb4ea',
    icone: 'Truck',
    frase: 'Força para romper a linha',
    raiz: ['Mecânica de campo*', 'Wrench', 'Veículos 10% mais rápidos'],
    linhas: [
      {
        nome: 'Ponta de lança',
        frase: 'Abrir caminho',
        itens: [
          ['Motor quente', 'Gauge', '+15% de velocidade no campo'],
          ['Primeiro golpe', 'ArrowBigUp', '+25% de ataque no primeiro minuto'],
          ['Passa por cima', 'Fence', 'Derruba cercas, sacos e barricadas'],
          ['Atravessar o muro', 'BrickWall', 'A blindada entra por onde quiser, sem portão'],
        ],
      },
      {
        nome: 'Muralha',
        frase: 'Proteger quem vem atrás',
        itens: [
          ['Blindagem reforçada', 'ShieldPlus', 'Veículos sofrem 10% menos'],
          ['Muro de aço', 'Shield', 'Quem vai atrás do veículo sofre metade'],
          ['Modo fortaleza', 'Lock', 'Novo botão: para e aguenta o dobro'],
          ['Forte sobre rodas', 'Castle', 'Três veículos juntos formam um forte no campo'],
        ],
      },
      {
        nome: 'Transporte',
        frase: 'Levar gente longe',
        itens: [
          ['Rádio de bordo', 'RadioTower', 'Veículos enxergam 20% mais longe'],
          ['Carona', 'Bus', 'A mecanizada leva um pelotão dentro'],
          ['Desembarque', 'LogOut', 'Quem desce já sai atacando'],
          ['Base móvel', 'Tent', 'Os feridos voltam à luta dentro do transporte'],
        ],
      },
      {
        nome: 'Oficina',
        frase: 'Consertar e adaptar',
        itens: [
          ['Oficina móvel', 'Hammer', 'Conserta 20% de um veículo, uma vez'],
          ['Coluna blindada', 'Timer', 'A blindada treina na metade do tempo'],
          ['Canhão trocado', 'Repeat', 'Antes da batalha, escolhe tiro longe ou rápido'],
          ['Troca de lado', 'Truck', 'Veículo inimigo rendido luta com você até o fim'],
        ],
      },
    ],
  },
  {
    id: 'engenharia',
    nome: 'Engenharia',
    cor: '#f0b04a',
    icone: 'Bomb',
    frase: 'Construir, explodir e mirar',
    raiz: ['Caixa de ferramentas', 'Toolbox', 'Arma a carga em 8 s, não em 12'],
    linhas: [
      {
        nome: 'Demolição',
        frase: 'Explodir',
        itens: [
          ['Carga dupla', 'Layers', 'Leva duas cargas em vez de uma'],
          ['Explosão larga', 'Bomb', 'Área 30% maior'],
          ['Detonador', 'ToggleRight', 'Novo botão: a carga explode quando você tocar'],
          ['Reação em cadeia', 'Link', 'Uma explosão acende as cargas e os tambores por perto'],
        ],
      },
      {
        nome: 'Fortificação',
        frase: 'Construir defesa',
        itens: [
          ['Fortificação', 'Castle', 'Proteções aguentam o dobro'],
          ['Torre de vigia', 'TowerControl', 'Novo botão: constrói uma torre no campo'],
          ['Torre armada', 'Target', 'A torre atira sozinha'],
          ['Mestre de obras', 'HardHat', 'Monta uma base murada no meio do campo'],
        ],
      },
      {
        nome: 'Artilharia',
        frase: 'Acertar de longe',
        itens: [
          ['Olho no alvo', 'Focus', 'Artilharia acerta 10% mais'],
          ['Barragem', 'CloudLightning', 'Novo botão: um ataque de área por batalha'],
          ['Tiro de fumaça', 'Cloudy', 'A artilharia esconde uma parte do campo'],
          ['Chuva de aço', 'CloudHail', 'Marca três pontos e cobre todos em sequência'],
        ],
      },
      {
        nome: 'Caminhos',
        frase: 'Mudar o terreno',
        itens: [
          ['Ponte rápida', 'Waypoints', 'Monta uma ponte em 15 s'],
          ['Passagem limpa', 'Pickaxe', 'Tira pedras, troncos e armadilhas'],
          ['Túnel', 'ArrowDownToLine', 'Dois pelotões passam por baixo do muro'],
          ['Mudar o rio', 'Waves', 'Abre a comporta e alaga uma parte do campo'],
        ],
      },
    ],
  },
  {
    id: 'inteligencia',
    nome: 'Inteligência',
    cor: '#b79cf0',
    icone: 'Binoculars',
    frase: 'Ver antes e chegar sem barulho',
    raiz: ['Orientação*', 'Compass', '+4 pontos nos serviços de risco'],
    linhas: [
      {
        nome: 'Sombra',
        frase: 'Não ser visto',
        itens: [
          ['Camuflagem', 'Leaf', 'Batedores são vistos só de perto'],
          ['Passo mudo', 'EarOff', 'A patrulha só ouve bem de perto'],
          ['Infiltração', 'DoorOpen', 'Batedores abrem o portão por dentro'],
          ['Sem alarme', 'BellOff', 'Sem ser visto, o reforço inimigo nunca é chamado'],
        ],
      },
      {
        nome: 'Vigia',
        frase: 'Ver tudo',
        itens: [
          ['Olhos no horizonte*', 'Binoculars', 'Vê uma fronteira a mais'],
          ['Escuta', 'Ear', 'Mostra por onde vem o reforço'],
          ['Balão de vigia', 'Eye', 'Novo botão: mostra meio campo por 20 s'],
          ['Rede de informantes', 'Network', 'A batalha começa com tudo no mapa'],
        ],
      },
      {
        nome: 'Engano',
        frase: 'Confundir',
        itens: [
          ['Disfarce', 'VenetianMask', 'Um pelotão passa pela guarda'],
          ['Mensagem falsa', 'MessageSquareWarning', 'Atrasa o reforço em 30 s'],
          ['Tropa de mentira', 'PersonStanding', 'Bonecos de palha atraem o inimigo'],
          ['Ordem trocada', 'Shuffle', 'Você manda em um pelotão inimigo por 10 s'],
        ],
      },
      {
        nome: 'Captura',
        frase: 'Vencer sem destruir',
        itens: [
          ['Cerco silencioso', 'Lock', 'Prende em 4 s, não em 8'],
          ['Pedir rendição', 'Megaphone', 'Inimigo cercado pode se entregar'],
          ['Boa conversa', 'MessageCircle', 'O prisioneiro mostra o objetivo extra'],
          ['Mudar de lado', 'Handshake', 'Pelotão rendido passa a lutar com você'],
        ],
      },
    ],
  },
  {
    id: 'retaguarda',
    nome: 'Retaguarda',
    cor: '#f08f9c',
    icone: 'HeartPulse',
    frase: 'Treinar, cuidar e abastecer',
    raiz: ['Passo firme*', 'Clock', 'Serviços 10% mais rápidos'],
    linhas: [
      {
        nome: 'Saúde',
        frase: 'Trazer todos de volta',
        itens: [
          ['Primeiros socorros*', 'BriefcaseMedical', 'Hospital 25% mais curto'],
          ['Recuperação*', 'HeartPulse', 'Feridos voltam 25% antes'],
          ['Posto avançado', 'Cross', 'Novo botão: monta uma enfermaria no campo'],
          ['Ninguém fica', 'HeartHandshake', 'Quem cai pode ser buscado em 30 s e volta à luta'],
        ],
      },
      {
        nome: 'Treino',
        frase: 'Formar os melhores',
        itens: [
          ['Treino intensivo', 'Dumbbell', 'Treino 20% mais rápido'],
          ['Fila dupla', 'ListPlus', 'Treina dois pelotões ao mesmo tempo'],
          ['Veteranos', 'ChevronsUp', 'Pelotão com três vitórias sobe de nível'],
          ['Tropa de elite', 'Crown', 'Junta dois pelotões iguais em um especial'],
        ],
      },
      {
        nome: 'Suprimento',
        frase: 'Nunca faltar nada',
        itens: [
          ['Mochila cheia*', 'Backpack', '+25% de material'],
          ['Comboio*', 'Package', '+50% de material'],
          ['Cozinha boa', 'CookingPot', 'Treino gasta 15% menos'],
          ['Linha de abastecimento', 'Truck', 'Um caminhão no campo recarrega os botões especiais'],
        ],
      },
      {
        nome: 'Moradores',
        frase: 'Lutar com o povo',
        itens: [
          ['Reaproveitar', 'Recycle', 'Devolve 30% do aço perdido'],
          ['Bandeira erguida', 'Flag', '+10% de ataque perto da bandeira'],
          ['Bom vizinho', 'House', 'Moradores avisam onde está o inimigo'],
          ['Vila aliada', 'Users', 'Moradores abrem caminhos e escondem um pelotão'],
        ],
      },
    ],
  },
  ...CAMINHOS_FORCAS,
];
export const CUSTO_LINHA = [1, 1, 2, 3];
export const XP_PONTO = 75;
/** Raiz e duas linhas completas. */
export const CAMINHO_PONTOS = 1 + 2 * CUSTO_LINHA.reduce((a, n) => a + n, 0);
export const ARVORE_PONTOS = CAMINHO_PONTOS * CAMINHOS.length;
export const ARVORE_XP = ARVORE_PONTOS * XP_PONTO;
const TODAS = CAMINHOS.flatMap((c) => [c.raiz, ...c.linhas.flatMap((l) => l.itens)]);
export const TOTAL_H = TODAS.length;
export const JA_TEM = TODAS.filter((i) => i[0].endsWith('*')).length;
export const VIRADAS_H = CAMINHOS.reduce((a, c) => a + c.linhas.length, 0);

// Desde a versão 3, a batalha vem antes do quartel, porque ela é a parte que precisa provar que diverte.
export const ETAPAS = [
  [
    '1',
    'Primeira batalha',
    'Um campo, pelotões emprestados, dois objetivos, pausa e tutorial. Ainda sem gasto',
    'Comandar é divertido? Roda no celular simples?',
  ],
  [
    '2',
    'Quartel e treino',
    'Quartel em 3D, fila de treino, gasto de recursos e pelotão com história',
    'Treinar é gostoso? O gasto está justo?',
  ],
  [
    '3',
    'Mapa vivo e guerra',
    'Marcha, frente da província e reconstrução depois da vitória',
    'O jogador sente que ajudou a nação?',
  ],
  [
    '4',
    'Árvore grande',
    'Os cinco caminhos do Exército, com quatro linhas em cada um',
    'Há mais de um caminho bom?',
  ],
  [
    '5',
    'Coronéis e operações',
    'Seis coronéis, operação da semana, mais dez objetivos, veículos e os 18 campos',
    'A pessoa volta para a próxima batalha?',
  ],
  [
    '6',
    'Convite',
    'Chamar até dois amigos na hora, com aviso no celular',
    'A batalha continua boa se alguém cair?',
  ],
  [
    '7',
    'Marinha',
    'Base naval, cinco navios, seis missões, três zonas de mar e o caminho da árvore',
    'Navio se comanda bem com o dedo?',
  ],
  [
    '8',
    'Aeronáutica',
    'Base aérea, seis aviões, seis missões, porta-aviões e a operação com as três forças',
    'O avião ajuda sem resolver tudo sozinho?',
  ],
];

/** As ideias: [nome, texto, situação]. `ja` é a recomendação para o plano; `antiga` veio na mensagem de 30/12. */
export const IDEIAS = [
  {
    tema: 'A sua tropa',
    sub: 'Para você gostar dela, e não só usar.',
    itens: [
      [
        'Pelotão com história',
        'Nome, bandeira, marcas das vitórias e um sargento com jeito próprio.',
        'ja',
        true,
      ],
      [
        'Quartel com vida',
        'Os soldados descansam, jogam bola e festejam. Toque em um, e ele conta algo da última batalha.',
        'depois',
      ],
      ['Mascote', 'Um cachorro que você batiza. Ele fareja armadilhas e avisa. Nunca se machuca.', 'depois'],
      [
        'Sala de troféus',
        'Bandeiras, quepes e medalhas que você conquistou. Quem visita o seu perfil pode ver.',
        'depois',
      ],
    ],
  },
  {
    tema: 'O inimigo',
    sub: 'Para cada batalha ter alguém do outro lado.',
    itens: [
      [
        'Coronéis conhecidos',
        'Seis, cada um com um estilo. Eles fogem, voltam e lembram de você.',
        'ja',
        true,
      ],
      [
        'Inimigo que aprende',
        'Se você só usa blindados, ele põe barreiras. Repetir a mesma tática deixa de funcionar.',
        'depois',
      ],
      ['Chefão de aço', 'Um trem blindado que atravessa o campo. Você derruba uma parte por vez.', 'depois'],
      [
        'Defender a sua base',
        'Você monta muros e armadilhas e resiste ao ataque. Só acontece quando você aceita.',
        'talvez',
        true,
      ],
    ],
  },
  {
    tema: 'Dentro da batalha',
    sub: 'Para nenhuma luta ser igual à outra.',
    itens: [
      [
        'Escolhas no meio',
        'Uma família pede ajuda. Desviar custa tempo, mas traz um aliado.',
        'depois',
        true,
      ],
      [
        'Apoio da cidade',
        'O aeroporto manda caixas de paraquedas. Quanto melhor o bairro, melhor o apoio.',
        'depois',
      ],
      ['Campo que reage', 'Muro cai, árvore tomba e fecha a estrada, fogo se espalha com o vento.', 'depois'],
      [
        'Ver de perto',
        'Dois toques no pelotão, e a câmera desce até ele. Outro toque volta para cima.',
        'ja',
      ],
    ],
  },
  {
    tema: 'Motivo para voltar',
    sub: 'Para amanhã ter algo que hoje não tinha.',
    itens: [
      ['Operação da semana', 'Cinco batalhas ligadas. O que você faz em uma muda a próxima.', 'ja', true],
      [
        'Desafio do dia',
        'Mesmo campo e mesma tropa para todos. Ganha quem joga melhor, não quem tem mais.',
        'depois',
        true,
      ],
      [
        'Mapa com segredos',
        'Os batedores acham ruínas, atalhos e baús com peças entre uma batalha e outra.',
        'depois',
      ],
      [
        'Reconstruir a província',
        'Depois da vitória, todos doam tábua e aço. As casas voltam, e os moradores também.',
        'ja',
      ],
    ],
  },
  {
    tema: 'Com os outros',
    sub: 'Tudo opcional, e ninguém perde nada para outro jogador.',
    itens: [
      ['Meta do esquadrão', 'O grupo de amigos soma vitórias para abrir uma frente.', 'depois', true],
      [
        'Rever a batalha',
        'Um filme de 30 segundos com os melhores momentos, para publicar se quiser.',
        'talvez',
        true,
      ],
      [
        'Treino com tinta',
        'Você contra um amigo, com bolinhas de tinta. Não gasta tropa nem dá prêmio.',
        'talvez',
      ],
      [
        'Desfile da vitória',
        'Tomou a província? Os pelotões de quem ajudou desfilam no Mundo por um dia.',
        'depois',
      ],
    ],
  },
  ...IDEIAS_FORCAS,
];
export const CORONEIS = [
  ['muralha', 'Muralha', 'Fecha tudo e espera', 'Corte o rádio e o suprimento'],
  ['neblina', 'Neblina', 'Fumaça e emboscada', 'Suba uma torre ou o balão'],
  ['trovao', 'Trovão', 'Canhões de longe', 'Chegue por trás, a pé'],
  ['ferrugem', 'Ferrugem', 'Muitos veículos', 'Barreiras e engenheiros'],
  ['pressa', 'Pressa', 'Ataca no primeiro minuto', 'Segure, e ele fica sem tropa'],
  ['espelho', 'Espelho', 'Copia a sua última vitória', 'Mude de tática'],
];
