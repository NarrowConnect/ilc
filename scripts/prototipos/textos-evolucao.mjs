// Plano do bairro que evolui em linguagem simples (doc 52). Fonte única do PDF.
// Todos os valores são propostas, à espera do dono.
export const PAGO = { pao: 1.105, farinha: 1.445, trigo: 0.48, tabua: 1.445, aco: 1.98 };

/** [foto, nome, atributo, efeito, tábua, aço, dias no mínimo] */
export const obras = [
  [
    'Para virar Bairro',
    [
      ['caixa', 'Caixa d’água', 'Água para mais 25 mil', 600, 300, 3],
      ['posto', 'Posto de saúde', 'Saúde para mais 25 mil', 700, 250, 3],
      ['feira', 'Feira coberta', 'Comida para mais 25 mil', 800, 100, 3],
      ['coreto', 'Praça com coreto', 'Lazer para mais 25 mil', 500, 100, 2],
    ],
  ],
  [
    'Para virar Cidade',
    [
      ['tratamento', 'Estação de tratamento', 'Água para mais 40 mil', 900, 700, 6],
      ['hospital', 'Hospital', 'Saúde para mais 40 mil', 1200, 900, 7],
      ['armazem', 'Armazém de alimentos', 'Comida para mais 40 mil', 1500, 500, 5],
      ['estacao', 'Estação de trem', 'Leva carga sozinho', 1500, 1800, 8],
      ['porto', 'Porto', 'Abre as exportações', 2000, 2000, 10],
    ],
  ],
  [
    'Para virar Metrópole',
    [
      ['teatro', 'Teatro', 'Lazer para mais 25 mil', 900, 400, 5],
      ['estadio', 'Estádio', 'Lazer para mais 40 mil', 1500, 1500, 8],
      ['aeroporto', 'Aeroporto', 'Abre os pedidos com pressa', 2500, 3000, 14],
    ],
  ],
];

export const niveis = [
  ['nivel-1', 'Vila', 'É o bairro de hoje.'],
  ['nivel-2', 'Bairro', '4 obras prontas. Mais casas e serviços.'],
  ['nivel-3', 'Cidade', '9 obras prontas. O mapa cresce: porto e trem.'],
  ['nivel-4', 'Metrópole', '12 obras prontas. Aeroporto e prédios altos.'],
];

export const cadeias = [
  [
    'Pão',
    [
      ['fazenda', 'Fazenda', 'trigo'],
      ['moinho', 'Moinho', 'farinha'],
      ['padaria', 'Padaria', 'pão'],
    ],
    'As três etapas já existem',
  ],
  [
    'Madeira',
    [
      ['madeireira', 'Madeireira', 'madeira'],
      ['serraria', 'Serraria', 'tábua'],
      ['marcenaria', 'Marcenaria', 'móveis'],
    ],
    'A marcenaria é nova',
  ],
  [
    'Metal',
    [
      ['mineradora', 'Mineradora', 'minério'],
      ['siderurgica', 'Siderúrgica', 'aço'],
      ['maquinas', 'Fábrica de máquinas', 'máquinas'],
    ],
    'A fábrica de máquinas é nova',
  ],
];

/** Área: [foto, nome, [[pesquisa, o que muda no mapa]]]. Todas as 37 de hoje. */
export const pesquisas = [
  [
    'agricultura',
    'Agricultura',
    [
      ['Mecanização agrícola', 'tratores nos campos'],
      ['Irrigação', 'braços de água sobre o trigo'],
      ['Agricultura de precisão', 'drones e sensores'],
      ['Manejo florestal', 'bosque replantado em fileiras'],
    ],
  ],
  [
    'educacao',
    'Educação',
    [
      ['Educação básica', 'crianças e ônibus na escola'],
      ['Formação técnica', 'oficina ao lado da escola'],
      ['Universidades avançadas', 'novo bloco no campus'],
      ['Pós-graduação', 'torre de pesquisa no campus'],
    ],
  ],
  [
    'energia',
    'Energia',
    [
      ['Rede elétrica', 'postes e ruas iluminadas'],
      ['Energia renovável', 'painéis solares e turbinas'],
      ['Hidrelétricas', 'represa com queda d’água'],
      ['Rede elétrica inteligente', 'luzes que mudam com a hora'],
    ],
  ],
  [
    'industria',
    'Indústria',
    [
      ['Automação industrial', 'esteiras no moinho e na padaria'],
      ['Logística industrial', 'caminhões entre as empresas'],
      ['Metalurgia avançada', 'forno novo na siderúrgica'],
      ['Indústria integrada', 'passarelas ligando as fábricas'],
    ],
  ],
  [
    'infraestrutura',
    'Infraestrutura',
    [
      ['Rodovias modernas', 'avenidas de quatro faixas'],
      ['Ferrovias modernas', 'libera a obra da estação'],
      ['Portos modernos', 'libera a obra do porto'],
      ['Cidades inteligentes', 'semáforos e painéis nas ruas'],
    ],
  ],
  [
    'saude',
    'Saúde',
    [
      ['Saneamento básico', 'rio limpo e bueiros'],
      ['Vacinação em massa', 'tendas de vacina na praça'],
      ['Medicina avançada', 'heliponto no hospital'],
      ['Biotecnologia', 'estufas do laboratório'],
    ],
  ],
  [
    'computacao',
    'Computação',
    [
      ['Computação básica', 'sala de informática na escola'],
      ['Redes de dados', 'antenas nos prédios'],
      ['Inteligência artificial', 'centro de dados iluminado'],
      ['Criptografia', 'cofre digital no Banco Central'],
    ],
  ],
  [
    'defesa',
    'Defesa',
    [
      ['Comunicações seguras', 'torre de rádio no quartel'],
      ['Doutrina de defesa', 'novo pátio no quartel'],
      ['Logística de defesa', 'comboio de caminhões'],
      ['Ciberdefesa', 'sala de comando acesa'],
      ['Inteligência estratégica', 'radar girando'],
    ],
  ],
  [
    'ciencia',
    'Ciência',
    [
      ['Astronomia', 'observatório no morro'],
      ['Satélites', 'antena parabólica e satélite no céu'],
      ['Lançadores orbitais', 'foguete na plataforma'],
      ['Estação orbital', 'estação que passa à noite'],
    ],
  ],
];

export const etapas = [
  ['Bairro vivo', 'Quatro atributos, votação, as quatro primeiras obras e as casas novas no mapa', 'Grande'],
  ['Pesquisas e aviões', 'As 37 pesquisas mudando o mapa e os avisos no céu', 'Média'],
  ['Empresa que cresce', 'Ampliações, escolha da receita e do destino do material', 'Grande'],
  ['Porto e trem', 'As cinco obras de Cidade, os navios, o fundo e as viagens do trem', 'Grande'],
  ['Aeroporto', 'As três obras de Metrópole e os pedidos com pressa', 'Média'],
  ['Móveis e máquinas', 'As duas etapas novas das cadeias de madeira e de metal', 'Média'],
];

export const decisoes = [
  ['Efeito dos atributos', 'Cada um acima de 70 dá +3% de produção. Cada um abaixo de 40 tira 5%.'],
  ['Prêmio de quem ajuda', 'XP da carreira e o nome na placa da obra. Sem Đ.'],
  ['Material das obras', 'O governo paga o mesmo preço do Mercado Nacional.'],
  ['Preço para fora', 'Porto paga 25% a mais que o Mercado Nacional. Avião, 40%.'],
  ['Dinheiro das exportações', 'Fundo de Đ100 mil, com até Đ2 mil por dia.'],
  ['Preço das ampliações', 'Segunda etapa por Đ2.500 e terceira por Đ4.500.'],
  ['Mapa maior', 'De 40 × 40 para 52 × 52 lotes. Nada do que existe muda de lugar.'],
  ['Pesquisa nova', 'Aviação civil, para liberar o aeroporto.'],
];
