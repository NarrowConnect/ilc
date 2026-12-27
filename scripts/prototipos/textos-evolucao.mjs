// Plano do bairro que evolui em linguagem simples (doc 52). Fonte única do PDF.
// Todos os valores são propostas, à espera do dono.
export const PAGO = { pao: 1.105, farinha: 1.445, trigo: 0.48, tabua: 1.445, aco: 1.98 };

/** [foto, nome, atributo, efeito, tábua, aço, dias no mínimo] */
export const obras = [
  [
    'Para virar Bairro',
    [
      ['caixa', 'Caixa d’água', 'Água para mais 30 mil', 600, 300, 3],
      ['esgoto', 'Rede de esgoto', 'Esgoto para mais 30 mil', 300, 500, 3],
      ['posto', 'Posto de saúde', 'Saúde para mais 30 mil', 700, 250, 3],
      ['feira', 'Feira coberta', 'Comida para mais 30 mil', 800, 100, 3],
      ['creche', 'Creche', 'Educação para mais 30 mil', 700, 200, 3],
      ['xerife', 'Posto do xerife', 'Segurança para mais 30 mil', 400, 150, 2],
      ['coreto', 'Praça com coreto', 'Lazer para mais 30 mil', 500, 100, 2],
    ],
  ],
  [
    'Para virar Cidade',
    [
      ['tratamento', 'Tratamento de água', 'Água para mais 50 mil', 900, 700, 6],
      ['trataesgoto', 'Tratamento de esgoto', 'Esgoto para mais 50 mil', 900, 800, 5],
      ['hospital', 'Hospital', 'Saúde para mais 50 mil', 1200, 900, 7],
      ['tecnica', 'Escola técnica', 'Educação para mais 50 mil', 1200, 600, 5],
      ['delegacia', 'Delegacia', 'Segurança para mais 25 mil', 900, 600, 4],
      ['bombeiros', 'Corpo de Bombeiros', 'Segurança para mais 25 mil', 900, 700, 4],
      ['armazem', 'Armazém de alimentos', 'Comida para mais 50 mil', 1500, 500, 5],
      ['estacao', 'Estação de trem', 'Leva carga sozinho', 1500, 1800, 8],
      ['porto', 'Porto', 'Abre as exportações', 2000, 2000, 10],
    ],
  ],
  [
    'Para virar Metrópole',
    [
      ['quartel', 'Quartel', 'Leva ao Conflito. Segurança para mais 10 mil', 1500, 1200, 5],
      ['teatro', 'Teatro', 'Lazer para mais 30 mil', 900, 400, 5],
      ['estadio', 'Estádio', 'Lazer para mais 50 mil', 1500, 1500, 8],
      ['aeroporto', 'Aeroporto', 'Abre os pedidos com pressa', 2500, 3000, 14],
    ],
  ],
];

export const niveis = [
  ['nivel-1', 'Vila', 'O bairro de hoje, já no mapa de 50 × 50.'],
  ['nivel-2', 'Bairro', '7 obras prontas. Mais casas, creche e xerife.'],
  ['nivel-3', 'Cidade', '16 obras prontas. Delegacia, bombeiros, porto e trem.'],
  ['nivel-4', 'Metrópole', '20 obras prontas. Quartel, aeroporto e prédios altos.'],
];

/** As 25 quadras do mapa novo, da esquerda para a direita e de cima para baixo. [nome curto, uso, cor] */
export const quadras = [
  ['Esporte', 'lazer'],
  ['Escritórios', 'economia'],
  ['Educação', 'servico'],
  ['Energia', 'servico'],
  ['Água e esgoto', 'servico'],
  ['Moradia', 'moradia'],
  ['Governo', 'servico'],
  ['Ministérios', 'servico'],
  ['Saúde e feira', 'servico'],
  ['Estação e porto', 'economia'],
  ['Moradia', 'moradia'],
  ['Comércio', 'economia'],
  ['Parque', 'lazer'],
  ['Empresas', 'economia'],
  ['Porto', 'economia'],
  ['Moradia nova', 'moradia'],
  ['Recepção', 'recepcao'],
  ['Segurança', 'servico'],
  ['Quartel', 'servico'],
  ['Porto', 'economia'],
  ['Aeroporto', 'economia'],
  ['Aeroporto', 'economia'],
  ['Aeroporto', 'economia'],
  ['Reserva', 'livre'],
  ['Turbinas', 'servico'],
];
export const usos = {
  moradia: ['Moradia e terrenos', '#e06a2c'],
  recepcao: ['Recepção de quem mudou', '#c0262d'],
  economia: ['Empresas, comércio e transporte', '#7a3fc0'],
  servico: ['Serviços públicos', '#1f5fbf'],
  lazer: ['Lazer', '#0f7d5c'],
  livre: ['Livre para crescer', '#5b6472'],
};
export const kit = [
  ['Rua nos quatro lados', 'toda porta dá para a rua, sem beco'],
  ['4 postes de luz', 'um em cada esquina'],
  ['4 hidrantes', 'um por lado, para os bombeiros'],
  ['8 tampas de esgoto', 'aparecem quando a rede fica pronta'],
  ['Área verde ou praça', 'no centro da quadra'],
  ['Até 25 lotes', 'nas quadras de moradia e de empresas'],
];

/** Carreiras novas, com as cinco patentes de cada uma. */
export const carreiras = [
  ['Polícia', 'xerife', ['Xerife', 'Policial', 'Investigador', 'Inspetor', 'Delegado']],
  ['Bombeiros', 'bombeiros', ['Brigadista', 'Bombeiro', 'Socorrista', 'Chefe de equipe', 'Comandante']],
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
      ['mecanizacao_agricola', 'Mecanização agrícola', 'tratores nos campos'],
      ['irrigacao', 'Irrigação', 'braços de água sobre o trigo'],
      ['agricultura_precisao', 'Agricultura de precisão', 'drones e sensores'],
      ['manejo_florestal', 'Manejo florestal', 'bosque replantado em fileiras'],
    ],
  ],
  [
    'educacao',
    'Educação',
    [
      ['educacao_basica', 'Educação básica', 'crianças e ônibus na escola'],
      ['formacao_tecnica', 'Formação técnica', 'oficina de cursos técnicos'],
      ['universidades_avancadas', 'Universidades avançadas', 'novo bloco no campus'],
      ['pos_graduacao', 'Pós-graduação', 'torre de pesquisa no campus'],
    ],
  ],
  [
    'energia',
    'Energia',
    [
      ['rede_eletrica', 'Rede elétrica', 'postes e ruas iluminadas'],
      ['energia_renovavel', 'Energia renovável', 'painéis solares e turbinas'],
      ['hidreletrica', 'Hidrelétricas', 'represa com queda d’água'],
      ['rede_inteligente', 'Rede elétrica inteligente', 'luzes que mudam com a hora'],
    ],
  ],
  [
    'industria',
    'Indústria',
    [
      ['automacao_industrial', 'Automação industrial', 'esteiras entre as empresas'],
      ['logistica_industrial', 'Logística industrial', 'caminhões entre as empresas'],
      ['metalurgia_avancada', 'Metalurgia avançada', 'forno novo na siderúrgica'],
      ['industria_integrada', 'Indústria integrada', 'passarelas ligando as fábricas'],
    ],
  ],
  [
    'infraestrutura',
    'Infraestrutura',
    [
      ['rodovias_modernas', 'Rodovias modernas', 'avenidas de quatro faixas'],
      ['ferrovias_modernas', 'Ferrovias modernas', 'libera a obra da estação'],
      ['portos_modernos', 'Portos modernos', 'libera a obra do porto'],
      ['cidades_inteligentes', 'Cidades inteligentes', 'semáforos e painéis nas ruas'],
    ],
  ],
  [
    'saude',
    'Saúde',
    [
      ['saneamento', 'Saneamento básico', 'tanques de tratamento e água limpa'],
      ['vacinacao_em_massa', 'Vacinação em massa', 'tendas de vacina na praça'],
      ['medicina_avancada', 'Medicina avançada', 'heliponto no hospital'],
      ['biotecnologia', 'Biotecnologia', 'estufas do laboratório'],
    ],
  ],
  [
    'computacao',
    'Computação',
    [
      ['computacao_basica', 'Computação básica', 'painel e computadores na escola'],
      ['redes_de_dados', 'Redes de dados', 'antenas nos prédios'],
      ['inteligencia_artificial', 'Inteligência artificial', 'centro de dados iluminado'],
      ['criptografia', 'Criptografia', 'cofre digital no Banco Central'],
    ],
  ],
  [
    'defesa',
    'Defesa',
    [
      ['comunicacoes_seguras', 'Comunicações seguras', 'torre de rádio no quartel'],
      ['doutrina_defesa', 'Doutrina de defesa', 'novo pátio no quartel'],
      ['logistica_militar', 'Logística de defesa', 'comboio de caminhões'],
      ['ciberdefesa', 'Ciberdefesa', 'sala de comando com painéis'],
      ['inteligencia_estrategica', 'Inteligência estratégica', 'radar girando'],
    ],
  ],
  [
    'ciencia',
    'Ciência',
    [
      ['astronomia', 'Astronomia', 'observatório no morro'],
      ['satelites', 'Satélites', 'antena parabólica e satélite no céu'],
      ['lancadores_orbitais', 'Lançadores orbitais', 'foguete na plataforma'],
      ['estacao_orbital', 'Estação orbital', 'estação que passa à noite'],
    ],
  ],
];

/** Níveis do porto e do aeroporto: [foto, pesquisa que abre, o que o nível traz]. */
export const niveisTransporte = [
  [
    'porto',
    'Porto',
    [
      ['Portos modernos', 'já existe', 'Um navio por vez no cais.'],
      [
        'Terminal de contêineres',
        'nova',
        'Dois navios ao mesmo tempo, com produtos diferentes, e o trem dentro do porto.',
      ],
      ['Porto automático', 'nova', 'Três navios ao mesmo tempo, com torre de controle e energia solar.'],
    ],
  ],
  [
    'aeroporto',
    'Aeroporto',
    [
      ['Aviação civil', 'nova', 'Um voo por jogador por dia, com prazo de 3 a 6 horas.'],
      ['Carga aérea', 'nova', 'Dois voos por jogador por dia e um armazém ao lado da pista.'],
      ['Aeroporto internacional', 'nova', 'Prazo de 6 a 12 horas, segunda pista e segundo terminal.'],
    ],
  ],
];

/** Quem anda no mapa: [foto, nome, quando aparece]. */
export const andando = [
  ['viatura', 'Viatura', 'Ronda pelo bairro e vai até a ocorrência aberta'],
  ['policial', 'Policiais', 'Andam perto da Delegacia, da escola e do comércio'],
  ['autobomba', 'Caminhão dos bombeiros', 'Sai do prédio deles quando há fumaça ou resgate'],
  ['bombeiro', 'Bombeiros', 'Atendem no lugar e fazem vistoria nas empresas'],
  ['ambulancia', 'Ambulância', 'Entre as casas e o hospital, depois que ele fica pronto'],
  ['onibus', 'Ônibus escolar', 'Às 7h e às 17h, com a creche ou a pesquisa pronta'],
  ['crianca', 'Crianças', 'Na porta das escolas, de dia'],
  ['caminhao', 'Caminhão de carga', 'Sai da empresa que terminou uma produção'],
  ['lixo', 'Coleta', 'De manhã, quando a rede de esgoto fica pronta'],
  ['jipe', 'Jipe militar', 'Entre o quartel e a saída do bairro'],
  ['tropa', 'Tropa', 'Marcha no pátio e quando alguém sobe de patente'],
  ['drone', 'Drones', 'Sobre as fazendas, com Agricultura de precisão'],
];

/** Avisos novos no celular: [assunto, quando chega, para quem, toque abre]. */
export const avisos = [
  [
    'Obras do bairro',
    'Falta material que você produz. Obra pronta. O bairro mudou de fase. Um atributo vai cair de faixa.',
    'Todos',
    'A obra ou o bairro',
  ],
  [
    'Ocorrências',
    'Uma nova ocorrência da sua carreira está aberta.',
    'Só polícia e bombeiros',
    'A ocorrência no mapa',
  ],
  [
    'Porto, trem e aeroporto',
    'Chegou navio ou voo que compra o que você tem em estoque. O navio sai em 2 horas. O trem não levou a carga.',
    'Quem tem o produto',
    'O navio, o voo ou o trem',
  ],
  [
    'Seu terreno',
    'O bairro novo chegou, e o seu terreno mudou de lugar ou ganhou a mudança grátis.',
    'Donos de terreno e empresa',
    'Escolher novo lugar',
  ],
  ['Pesquisas no bairro', 'Uma pesquisa terminou e mudou o mapa.', 'Todos', 'O lugar no mapa'],
];
export const avisosDeHoje = [
  ['Votação aberta', 'também avisa da votação da próxima obra'],
  ['Obras e produção', 'também avisa que a ampliação da empresa ficou pronta ou parou'],
  ['Promoção na carreira', 'também vale para polícia e bombeiros'],
];

export const etapas = [
  ['Mapa novo', 'O mapa de 50 × 50, a quadra padrão e a troca segura, com a mudança grátis', 'Grande'],
  ['Bairro vivo', 'Seis atributos, votação e as sete primeiras obras, com creche e esgoto', 'Grande'],
  [
    'Polícia e bombeiros',
    'As duas carreiras, as ocorrências, a delegacia e o prédio dos bombeiros',
    'Grande',
  ],
  ['Pesquisas e aviões', 'As 37 pesquisas mudando o mapa e os avisos no céu', 'Média'],
  ['Empresa que cresce', 'Ampliações, escolha da receita e do destino do material', 'Grande'],
  ['Porto e trem', 'As outras sete obras de Cidade, os navios, o fundo e o trem', 'Grande'],
  ['Quartel e aeroporto', 'As obras de Metrópole, os pedidos com pressa e os níveis II e III', 'Média'],
  ['Móveis e máquinas', 'As duas etapas novas das cadeias de madeira e de metal', 'Média'],
];

export const decisoes = [
  ['Tamanho do mapa', 'De 40 × 40 para 50 × 50 lotes: 25 quadras no lugar de 16.'],
  ['Terrenos na troca', 'Ficam no lugar. Só sai quem está onde entra um prédio novo.'],
  ['Mudança de lugar', 'Uma grátis para cada terreno e empresa, sem prazo.'],
  ['Polícia e bombeiros', 'Duas carreiras novas, com as mesmas regras das seis de hoje.'],
  ['Ocorrências', 'Nunca estragam casa nem empresa, e a polícia nunca pune jogador.'],
  ['Efeito dos atributos', 'São seis: acima de 70, +2% de produção cada. Abaixo de 40, −3%.'],
  ['Prêmio de quem ajuda', 'XP da carreira e o nome na placa da obra. Sem Đ.'],
  ['Material das obras', 'O governo paga o mesmo preço do Mercado Nacional.'],
  ['Preço para fora', 'Porto paga 25% a mais que o Mercado Nacional. Avião, 40%.'],
  ['Fundo das exportações', 'Đ100 mil, com até Đ2 mil por dia.'],
  ['Preço das ampliações', 'Segunda etapa por Đ2.500 e terceira por Đ4.500.'],
  ['Avisos no celular', 'Cinco assuntos novos, com o mesmo limite de 8 por dia.'],
  ['Movimento no mapa', 'Cada veículo novo mostra algo que aconteceu no jogo.'],
  ['Pesquisas novas', 'Cinco: três para o aeroporto e duas para os níveis II e III do porto.'],
];
