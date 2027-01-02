// PDF do novo conceito de jogo aplicado às cidades (doc 65): node scripts/prototipos/pdf-cidades.mjs <pasta das imagens> <saída.pdf>
import { CENARIOS, FASES, fase, FATORES, PESO } from './cidade-sim.mjs';
import { cartoes, dupla, grava, img, lado, lista, N, tab, topo } from './pdf-pecas.mjs';

const CORES = ['#257de0', '#f47230', '#00b894'];
const SERIES = [
  ['30 jogadores', CENARIOS[2][1], CORES[0]],
  ['10 jogadores', CENARIOS[1][1], CORES[1]],
  ['Sem jogador', CENARIOS[0][1], CORES[2]],
];

/** Linhas da população nos três casos. Os números são da conta de exemplo, não do jogo. */
function grafico() {
  const [W, H, L, B, T, R] = [1000, 410, 74, 46, 14, 150];
  const MAX = 60000;
  const x = (d) => L + (d / 180) * (W - L - R);
  const y = (p) => H - B - (p / MAX) * (H - B - T);
  const txt = (a, b, t, c = '') => `<text x="${a}" y="${b}" ${c}>${t}</text>`;
  const grade = [0, 10000, 20000, 40000, 60000]
    .map(
      (v) =>
        `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? '#e3e7ee' : '#98a2b3'}"/>${txt(L - 10, y(v) + 5, N(v), 'text-anchor="end"')}`,
    )
    .join('');
  const dias = [0, 30, 60, 90, 120, 150, 180]
    .map((d) => txt(x(d), H - B + 24, d ? d : 'Dia 0', 'text-anchor="middle"'))
    .join('');
  const linhas = SERIES.map(([n, l, c]) => {
    const f = l.at(-1);
    return `<polyline points="${l.map((r) => `${x(r.d).toFixed(1)},${y(r.p).toFixed(1)}`).join(' ')}" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><circle cx="${x(180)}" cy="${y(f.p)}" r="5.5" fill="${c}" stroke="#fff" stroke-width="2"/>${txt(x(180) + 13, y(f.p) + 1, n, 'class="nome"')}${txt(x(180) + 13, y(f.p) + 20, N(f.p))}`;
  }).join('');
  return `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="População da cidade em 180 dias, nos três casos">${grade}${dias}${linhas}</svg>`;
}
const quando = (l, m) => {
  const r = l.find((x) => x.p >= m);
  return r ? `Dia ${r.d}` : 'Ainda não';
};

/** O ciclo da economia: cinco passos numa roda. */
function ciclo() {
  const P = [
    ['Governo', 'faz ruas, escolas e postos', 500, 62],
    ['Empresas', 'produzem e contratam', 838, 190],
    ['População', 'trabalha e compra', 720, 385],
    ['Impostos', 'vão para o caixa da cidade', 280, 385],
    ['Ciência e defesa', 'recebem parte do que sobra', 162, 190],
  ];
  const seta = (a, b, c) =>
    `<path d="M${a} Q${c} ${b}" fill="none" stroke="#1f3a68" stroke-width="3.5" marker-end="url(#s)"/>`;
  return `<svg class="roda" viewBox="0 0 1000 450" role="img" aria-label="O ciclo: governo, empresas, população, impostos, ciência e defesa"><defs><marker id="s" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1f3a68"/></marker></defs>${seta('652 72', '838 142', '790 82')}${seta('850 240', '800 335', '850 290')}${seta('566 392', '440 392', '503 404')}${seta('200 335', '160 242', '156 290')}${seta('162 142', '346 72', '210 82')}${P.map(
    ([n, t, x, y]) =>
      `<rect x="${x - 150}" y="${y - 46}" width="300" height="94" rx="16" fill="#eef2f8"/><text x="${x}" y="${y - 5}" text-anchor="middle" class="nome">${n}</text><text x="${x}" y="${y + 23}" text-anchor="middle">${t}</text>`,
  ).join(
    '',
  )}<text x="500" y="228" text-anchor="middle" class="nome">A cidade cresce</text><text x="500" y="254" text-anchor="middle">e o ciclo recomeça maior</text></svg>`;
}

/** Quem cobre o básico: empresas automáticas e empresas dos jogadores, em %. */
const COBRE = [
  ['Povoado', 70, 10],
  ['Vila', 55, 35],
  ['Cidade', 40, 55],
  ['Metrópole', 25, 75],
];
const barras = () =>
  `<div class="cobre"><p class="leg"><i style="background:${CORES[0]}"></i>Empresas automáticas <i style="background:${CORES[1]}"></i>Empresas de jogadores</p>${COBRE.map(
    ([n, a, j]) =>
      `<b>${n}</b><div><span style="width:${a}%;background:${CORES[0]}">${a}%</span><span style="width:${j}%;background:${CORES[1]}">${j}%</span></div>`,
  ).join('')}</div>`;

const d60 = CENARIOS[1][1][60];
const s60 = CENARIOS[0][1][60];
const NOMES = {
  moradia: ['Moradias', 'Casas para quem quer chegar', 'Construir e melhorar a casa; obras de prédios'],
  emprego: ['Empregos', 'Vagas para quem quer trabalhar', 'Abrir empresa e contratar'],
  saude: ['Saúde', 'Atendimento para todos', 'Postinho no bloco, obra do hospital, Chamados'],
  educacao: ['Educação', 'Vagas em escola', 'Escolinha no bloco, Biblioteca e provas'],
  seguranca: ['Segurança', 'Rondas e bombeiros', 'Obras de segurança e Chamados da cidade'],
  infra: ['Infraestrutura', 'Ruas, água, luz e lixo', 'Votar e levar material para as obras'],
  qualidade: ['Qualidade de vida', 'Áreas verdes e blocos cuidados', 'Cuidar e enfeitar o próprio bloco'],
  economia: ['Desenvolvimento econômico', 'Produção e renda da cidade', 'Produzir, vender e exportar'],
};
const ORDEM = Object.keys(NOMES).sort((a, b) => PESO[b] - PESO[a] || FATORES.indexOf(a) - FATORES.indexOf(b));

const paginas = [
  `<div class="capa">${img('u-cidade', 'Uma cidade vista do alto, com prédios médios e ruas')}<div><h1>Nação Digital: cidades que vivem</h1><p class="sub">O novo conceito de jogo aplicado às cidades. De povoado a metrópole, com moradores próprios, e com a cidade andando mesmo sem ninguém conectado.</p></div></div>`,

  `${topo('O que muda em uma página', 'O jogo deixa de ser uma cidade parada com tarefas e vira uma nação que funciona sozinha.')}${tab(
    ['', 'Hoje', 'No novo conceito'],
    [
      ['<b>Cidades</b>', 'Uma, montada por você', 'Sete. Cada uma nasce povoado e pode virar metrópole'],
      ['<b>Moradores</b>', 'Um número: 100 mil na nação toda', 'Vivem, trabalham, compram e mudam de cidade'],
      ['<b>Sem jogador</b>', 'A cidade espera', 'A administração automática mantém o básico'],
      [
        '<b>Empresas</b>',
        'De jogadores, com o Mercado Nacional',
        'As automáticas cobrem o básico e recuam quando um jogador assume',
      ],
      ['<b>Carreira</b>', 'Seis carreiras', 'Quatro áreas, com as carreiras de hoje dentro delas'],
      ['<b>Seu bloco</b>', 'Um terreno', 'Pequeno, médio ou grande, na cidade que você escolher'],
    ],
    'tresc',
  )}<p class="linhas">Este plano vai junto com dois outros: o guia do bairro, que mostra o bloco por dentro, e o do Conflito, que trata da parte militar. Prefeitos, governadores e governo central ficam para um plano próprio, como você pediu.</p>`,

  `${topo('Quatro áreas para escolher', 'Cada pessoa segue o seu caminho, e ninguém é obrigado a ter cargo.')}${tab(
    ['Área', 'O que a pessoa faz', 'O que já existe', 'O que falta'],
    [
      [
        '<b>Civil</b>',
        'Trabalha, estuda, junta patrimônio e sobe na profissão',
        'Carreiras de Cientista, Engenheiro, Economista e Jurista, provas, Biblioteca',
        'Emprego numa empresa da cidade',
      ],
      [
        '<b>Empresarial</b>',
        'Abre fazenda, indústria, comércio ou serviço',
        'Empresas, mercado, funcionários, carreira de Industrial',
        'Comércio e serviços para os moradores',
      ],
      [
        '<b>Militar</b>',
        'Serve no Exército, na Marinha ou na Força Aérea',
        'Patentes, serviços, mapa de guerra',
        'Marinha e Força Aérea, no plano do Conflito',
      ],
      [
        '<b>Administração Pública</b>',
        'Prefeitos, governadores e governo central',
        'Orçamento, ministérios, votação',
        'Tudo no plano separado',
      ],
    ],
    'quatroa',
  )}${lado(
    lista([
      'A área Civil é o começo de todos.',
      'Mudar de área é livre. O XP de cada carreira fica guardado.',
    ]),
    lista(['A empresa continua sua se você mudar de área.', 'Cargo público nunca será condição para jogar.']),
  )}`,

  dupla(
    'A escolha, na tela',
    'Uma pergunta só, no começo, que pode mudar depois.',
    `<h3>Os quatro caminhos no primeiro dia</h3>${lista([
      '<b>Civil:</b> primeira prova e salário da carreira.',
      '<b>Empresarial:</b> primeira empresa e primeira venda.',
      '<b>Militar:</b> alistamento e primeiro treino.',
      '<b>Administração Pública:</b> aparece fechada, com um aviso, até o plano dela ficar pronto.',
    ])}<h3>O que as áreas têm em comum</h3>${lista([
      'Todas ajudam a mesma cidade, cada uma num fator diferente.',
      'Todas têm bloco, plano do dia, medalhas e Feed.',
      'O teto de Đ300 por dia continua igual para as quatro.',
    ])}`,
    ['t-area', 'tela com a escolha da área de carreira'],
  ),

  `<div class="larg c2">${topo('A nação tem sete cidades', 'Uma em cada província do mapa do Conflito, ligadas por estrada, trem e navio.')}${img('nacao', 'Mapa da nação com as sete cidades')}${lado(
    lista([
      'Os nomes são os das províncias que já existem no jogo.',
      'Quem mora numa cidade pode visitar e vender para as outras.',
    ]),
    lista([
      'Cada cidade tem o seu caixa, os seus índices e a sua população.',
      'A moeda, as leis, a pesquisa e o governo são da nação toda.',
    ]),
  )}</div>`,

  `${topo('Com quantas cidades começar', 'Recomendação: três abertas para jogadores. As outras quatro já existem e andam sozinhas.')}${tab(
    ['Cidade', 'Começa como', 'Vocação', 'Para jogadores'],
    [
      [
        '<b>Capital Democrática</b>',
        'Vila, com todos os prédios de hoje',
        'Governo, ensino e indústria',
        'Aberta',
      ],
      ['<b>Campos do Leste</b>', 'Povoado', 'Fazendas e alimentos', 'Aberta'],
      ['<b>Costa do Poente</b>', 'Povoado', 'Porto e pesca', 'Aberta'],
      ['<b>Serra da Aliança</b>', 'Povoado', 'Minério e aço', 'Abre depois'],
      ['<b>Bosque da União</b>', 'Povoado', 'Madeira e móveis', 'Abre depois'],
      ['<b>Vale Cívico</b>', 'Povoado', 'Comércio e serviços', 'Abre depois'],
      ['<b>Passo do Norte</b>', 'Povoado', 'Fronteira e transporte', 'Abre depois'],
    ],
    'curta aberta',
  )}${lado(
    `<h3>Por que três</h3>${lista(['Com 20 ou 50 pessoas, sete cidades ficariam vazias.', 'Três já dão escolha e troca entre cidades diferentes.'])}`,
    `<h3>Quando abre a próxima</h3>${lista(['Quando as abertas passam de 80 jogadores ativos, em média.', 'A vocação dá 10% a mais naquele setor. Não impede os outros.'])}`,
  )}`,

  `${topo('De povoado a metrópole', 'A mesma cidade, vista do mesmo lugar. A fase sai do número de moradores.')}${cartoes(
    'g2 fases',
    [
      ['u-povoado', 'Povoado', 'Até 1.999 moradores. Casas simples em volta do centro.'],
      ['u-vila', 'Vila', 'De 2.000 a 9.999. Ruas completas e os primeiros sobrados.'],
      ['u-cidade', 'Cidade', 'De 10.000 a 39.999. Prédios de apartamentos.'],
      ['u-metropole', 'Metrópole', '40.000 ou mais. Torres, avenidas cheias e luzes.'],
    ],
  )}`,

  `${topo('O que cada fase abre', 'Subir de fase é uma conquista de todos, com festa na cidade e notícia no Feed.')}${tab(
    ['Fase', 'Serviços públicos', 'Empresas', 'Para o jogador'],
    [
      [
        '<b>Povoado</b>',
        'Posto de saúde, escola pequena e poço',
        'Fazenda, padaria e serraria',
        'Os três tamanhos de bloco',
      ],
      [
        '<b>Vila</b>',
        'Hospital, delegacia, bombeiros e coleta de lixo',
        'Siderúrgica, lojas e oficinas',
        'Votação da próxima obra da cidade',
      ],
      [
        '<b>Cidade</b>',
        'Ônibus, estação de trem e faculdade',
        'Móveis, máquinas e exportação',
        'Serviços para os moradores, como farmácia e mercado',
      ],
      [
        '<b>Metrópole</b>',
        'Aeroporto grande e centro de pesquisa',
        'Indústria avançada e sedes',
        'Obras nacionais e monumentos',
      ],
    ],
    'quatroa',
  )}${lado(
    lista([
      'A Capital não perde nada: os prédios que já existem nela ficam, mesmo na fase vila.',
      'Empresa que um jogador já tem continua valendo em qualquer fase.',
    ]),
    lista([
      'Se a população cair, a cidade só volta de fase depois de 14 dias abaixo do limite.',
      'Voltar de fase fecha obras novas, mas nunca derruba o que foi construído.',
    ]),
  )}`,

  `<div>${topo('Os moradores são do sistema', 'Milhares de habitantes, mesmo com poucos jogadores.')}${cartoes(
    'g3 mora',
    [
      ['a-casas', 'Casas', 'Povoado e vila. Uma família em cada.'],
      ['a-predio', 'Prédios', 'Cidade. Várias famílias por lote.'],
      ['a-torre', 'Torres', 'Metrópole. Centenas de pessoas.'],
    ],
  )}${lado(
    `<h3>Um dia na vida deles</h3>${lista([
      'Trabalham, se houver vaga, e recebem salário.',
      'Compram comida, roupa e móveis com esse salário.',
      'Pagam imposto, usam escola e posto.',
      'Chegam quando a cidade está boa e vão embora quando piora.',
    ])}`,
    `<h3>Como isso cabe no jogo</h3>${lista([
      'O servidor faz uma conta por cidade, uma vez por dia. Não guarda pessoa por pessoa.',
      'As que andam na rua são desenho, na quantidade que o celular aguenta.',
      'Eles moram em quadras próprias, fora do bloco dos jogadores.',
      'A nação continua com 100 mil pessoas. Elas saem do interior para as cidades.',
    ])}`,
  )}</div>`,

  `${topo('Oito fatores fazem a cidade crescer', 'São os oito do seu texto. Cada um tem nota de 0 a 100 e um peso na nota da cidade.')}${tab(
    ['Fator', 'Peso', 'O que mede', 'Como o jogador ajuda'],
    ORDEM.map((f) => [`<b>${NOMES[f][0]}</b>`, `${PESO[f]}%`, NOMES[f][1], NOMES[f][2]]),
    'curta oito',
  )}${lado(
    lista([
      '<b>Nota acima de 50:</b> chega gente, e mais rápido quanto maior a nota.',
      '<b>Nota abaixo de 50:</b> as pessoas começam a ir embora.',
    ]),
    lista([
      'Sem casa vaga, ninguém chega, por melhor que esteja o resto.',
      'Os seis índices do bairro de hoje entram nessas contas. Não se cria outra tabela.',
    ]),
  )}`,

  dupla(
    'O painel da cidade',
    'Abre ao tocar no nome da cidade, e mostra o que está segurando o crescimento.',
    `${lista([
      'Em cima, a população, a fase e quanto falta para a próxima.',
      'No meio, os oito fatores, com o mais fraco em primeiro lugar.',
      'O botão leva direto ao que mais ajuda hoje. A pessoa nunca precisa adivinhar.',
      'Quem quer saber mais toca num fator e vê de onde saiu a nota.',
    ])}<h3>De onde vem a nota</h3>${lista([
      '<b>O básico:</b> administração e empresas automáticas.',
      '<b>Todos juntos:</b> obras votadas e pesquisas.',
      '<b>Cada um:</b> blocos cuidados e empresas dos jogadores.',
    ])}<h3>Exemplo</h3><p>Um postinho no seu bloco sobe a Saúde do bloco, que entra na média da cidade. Todas as empresas da cidade ganham com isso.</p>`,
    ['t-cidade', 'painel da cidade com população, fase e fatores'],
  ),

  `<div class="larg c2">${topo('O seu bloco faz parte da cidade', 'Os três tamanhos do guia do bairro entram aqui sem mudança.')}${img('vida', 'Blocos de jogadores com moradores e carros')}${lado(
    lista([
      'Você escolhe a cidade e depois o bloco: 1 × 2, 3 × 3 ou 10 × 15 lotes.',
      'Os moradores da cidade passeiam, trabalham e compram no seu bloco.',
    ]),
    lista([
      'Mudar de cidade segue a regra da troca de bloco: vende um, compra outro e leva tudo.',
      'Cada pessoa tem um bloco só, para ninguém tomar conta da cidade.',
    ]),
  )}</div>`,

  dupla(
    'Administração automática',
    'Sem prefeito, a cidade cuida do básico sozinha, todo dia.',
    `<div class="g2 regras"><div><h3>O que ela faz</h3>${lista([
      'Recolhe os impostos.',
      'Paga professores, médicos e coleta.',
      'Conserta rua, água e luz.',
      'Põe o que sobra no fator mais fraco.',
      'Guarda uma reserva de 10 dias.',
    ])}</div><div><h3>O que ela não faz</h3>${lista([
      'Obra grande ou monumento.',
      'Mudar imposto ou lei.',
      'Mexer em bloco ou empresa de jogador.',
      'Gastar mais do que tem no caixa.',
      'Passar dos 55 pontos num serviço.',
    ])}</div></div><h3>Por que parar em 55</h3><p>Com 55 a cidade vive e cresce devagar. O resto depende de pessoas. Assim o jogo anda sem ninguém, mas sempre vale a pena entrar.</p><h3>Quando houver prefeito</h3><p>Ele assume essas escolhas. Se ficar 7 dias fora, a automática volta. Os detalhes ficam para o plano da administração.</p>`,
    ['t-auto', 'tela da administração automática com o caixa e o que foi feito hoje'],
  ),

  `${topo('Empresas automáticas e empresas de jogadores', 'As automáticas garantem o pão na mesa. Quem produz melhor e ganha mais é o jogador.')}<div class="g2 regras meio"><div><h3>Quanto cada uma cobre do que a cidade precisa</h3>${barras()}<p class="linhas">É uma meta por fase, não um limite. O que passa de 100% é vendido para outras cidades e para o porto. Num povoado falta um pouco, e isso abre espaço para quem chega.</p></div><div><h3>As regras</h3>${lista(
    [
      'Só produzem o básico: alimento, tábua, aço simples e serviços.',
      'Recuam um pouco por dia quando jogadores produzem o mesmo, e voltam devagar quando eles param.',
      'Contratam primeiro os moradores. Jogador nunca perde funcionário para elas.',
      'Pagam os mesmos impostos.',
      'Não compram anúncio de jogador para revender.',
      'Produto especial, máquina, móvel e exportação são só de jogadores.',
    ],
  )}</div></div><p class="linhas">O Mercado Nacional já recua hoje conforme os jogadores produzem. A regra nova usa essa mesma ideia, separada por cidade.</p>`,

  `<div>${topo('O ciclo que move tudo', 'O que um setor faz alimenta o próximo.')}${ciclo()}${lado(
    lista([
      'Se as empresas param, falta emprego, cai o imposto e a obra atrasa.',
      'Se falta escola ou posto, chega menos gente, e a empresa vende menos.',
    ]),
    lista([
      'Nenhum Đ nasce no caminho: o dinheiro passa de uma conta para outra.',
      'Os moradores ganham uma conta só deles, por cidade, para tudo bater no fim do dia.',
    ]),
  )}</div>`,

  `${topo('Para onde vai o dinheiro', `Um dia de exemplo numa vila de ${N(d60.p)} moradores, com 10 jogadores.`)}${tab(
    ['Passo', 'Quanto', 'De onde e para onde'],
    [
      [
        '<b>1. Salários</b>',
        N(Math.round(d60.renda)),
        `Empresas pagam ${N(Math.round(d60.trabalham))} trabalhadores`,
      ],
      ['<b>2. Compras</b>', N(Math.round(d60.consumo)), 'Moradores gastam 80% do salário nas empresas'],
      [
        '<b>3. Impostos</b>',
        N(Math.round(d60.imposto)),
        '10% do salário e 5% das compras, para o caixa da cidade',
      ],
      [
        '<b>4. Serviços</b>',
        N(Math.round(d60.imposto * 0.5)),
        'Até metade do caixa do dia, para o serviço mais fraco',
      ],
      [
        '<b>5. Nação</b>',
        N(Math.round(d60.imposto * 0.2)),
        'Um quinto do imposto, para pesquisa, defesa e cidades menores',
      ],
      ['<b>6. Reserva</b>', N(Math.round(d60.imposto * 0.3)), 'O que sobra fica guardado para obras grandes'],
    ],
    'passos',
  )}<p class="linhas">Os valores servem para mostrar a proporção. Os de verdade saem do simulador de economia do jogo, antes de qualquer etapa ir ao ar, e todos poderão ser ajustados por você na Configuração.</p><p class="linhas">Nada muda nos impostos que os jogadores pagam hoje.</p>`,

  `${topo('Quanto tempo leva para crescer', 'Três cidades iguais, com 800 moradores no primeiro dia. Conta de exemplo, feita para este plano.')}${grafico()}${tab(
    ['', 'Vira vila', 'Vira cidade', 'Vira metrópole'],
    SERIES.map(([n, l]) => [`<b>${n}</b>`, ...FASES.slice(1).map(([, m]) => quando(l, m))]),
    'curta',
  )}<p class="linhas">Sem ninguém, a cidade cresce devagar e continua viva. Com gente jogando, cada mês traz uma mudança que se vê. O ritmo é ajustável.</p>`,

  `${topo('A mesma vila, com e sem jogadores', 'O dia 60 da conta de exemplo mostra onde a presença das pessoas pesa.')}${tab(
    ['Fator', 'Sem jogador', '10 jogadores'],
    [
      [
        '<b>Moradores</b>',
        `${N(s60.p)} (${fase(s60.p).toLowerCase()})`,
        `${N(d60.p)} (${fase(d60.p).toLowerCase()})`,
      ],
      ...ORDEM.map((f) => [NOMES[f][0], Math.round(s60.n[f]), Math.round(d60.n[f])]),
      ['<b>Nota da cidade</b>', `<b>${s60.nota}</b>`, `<b>${d60.nota}</b>`],
    ],
    'curta tresc',
  )}<p class="linhas">As moradias aparecem mais folgadas sem jogador porque chega menos gente. Serviços e empregos são o que os jogadores mais mudam.</p>`,

  `${topo('A cidade forte sustenta a defesa', 'O militar continua como é, e passa a depender da economia, como no seu texto.')}${img('costa', 'Aeroporto e porto na costa', 'larga')}${tab(
    ['O que a cidade tem', 'O que a defesa ganha'],
    [
      ['<b>Moradores</b>', 'Mais gente para o recrutamento'],
      ['<b>Siderúrgica e máquinas</b>', 'Equipamento mais barato e mais rápido'],
      ['<b>Porto na costa</b>', 'Base naval, com a Marinha'],
      ['<b>Aeroporto</b>', 'Base aérea, com a Força Aérea'],
      ['<b>Centro de pesquisa</b>', 'Pesquisas militares em menos tempo'],
      ['<b>Um quinto do imposto</b>', 'Verba da defesa, dividida com a ciência'],
    ],
    'curta larga2',
  )}${lado(
    lista([
      'Patentes, serviços, missões e mapa de guerra continuam iguais.',
      'Não há batalha dentro da cidade, e nenhum bloco é destruído.',
    ]),
    lista([
      'Província conquistada entra na nação como povoado, com administração automática.',
      'Marinha e Força Aérea por dentro estão no plano do Conflito.',
    ]),
  )}`,

  `${topo('O que já existe continua', 'Os dez sistemas da sua lista e o lugar de cada um no novo modelo.')}${tab(
    ['Sistema', 'Fica igual', 'Ganha'],
    [
      ['<b>Democratas</b>', 'Moeda virtual, sem dinheiro real', 'Circula também entre moradores e cidades'],
      ['<b>Quizzes</b>', 'Perguntas, prêmios e limite do dia', 'Somam na Educação da sua cidade'],
      ['<b>Aceleradores</b>', 'Os tipos e o uso', 'Servem também nas obras da cidade'],
      ['<b>Biblioteca Nacional</b>', 'Conteúdos e XP', 'Uma sede em cada cidade a partir da fase cidade'],
      ['<b>Experiência</b>', 'Tudo o que já foi ganho', 'Contada dentro das quatro áreas'],
      ['<b>Carreiras</b>', 'As seis, com salário', 'Cada uma ajuda um fator da cidade'],
      ['<b>Exames</b>', 'Ingresso e promoção', 'Nada muda'],
      ['<b>Árvore tecnológica</b>', 'Pesquisas e votação', 'Pesquisas melhoram as cidades da nação toda'],
      ['<b>ILC</b>', 'Índice, advertências e recursos', 'A média dos moradores jogadores aparece na cidade'],
      ['<b>Sistema militar</b>', 'Patentes, serviços e guerra', 'Ligação com a economia, na página anterior'],
    ],
    'curta tresc',
  )}`,

  `${topo('O que pegamos de cada referência', 'A ideia de cada jogo, com regras e arte próprias.')}<div class="g3 faixa">${img('u-cidade', 'Cidade')}${img('p-empresa', 'Empresa')}${img('nacao', 'Nação')}</div>${tab(
    ['Referência', 'O que entra', 'O que fica de fora'],
    [
      [
        '<b>SimCity</b><br>A cidade',
        'Cidade que cresce por moradia, emprego e serviços. Painel com o que está faltando',
        'Desastres que destroem o que a pessoa fez',
      ],
      [
        '<b>Capitalism</b><br>A empresa',
        'Cadeias de produção, preço, concorrência e expansão para outras cidades',
        'Quebrar o outro jogador como objetivo',
      ],
      [
        '<b>Supreme Ruler</b><br>A nação',
        'Economia, ciência e defesa ligadas. Províncias no mapa',
        'Telas cheias de números. Aqui cabe no celular',
      ],
    ],
    'curta tresc',
  )}<h3 class="esp">O que é só do Nação Digital</h3>${lista([
    'A Democracia Gerenciada: voto popular, lealdade cívica, exames e patentes.',
    'Um bloco de cada pessoa dentro da cidade de todos.',
    'Ninguém perde o que construiu, nem por ausência nem por guerra.',
  ])}`,

  `${topo('O protótipo que vem primeiro', 'Uma cidade só, fora do jogo de verdade, com os sete pontos que você listou.')}<div class="g4 faixa">${['u-povoado', 'u-vila', 'u-cidade', 'u-metropole'].map((n) => img(n, n.slice(2))).join('')}</div>${tab(
    ['Ponto', 'O que será testado', 'Está bom quando'],
    [
      ['<b>Crescimento</b>', 'De 800 moradores a 40 mil', 'Passa pelas quatro fases sem travar'],
      ['<b>Moradias</b>', 'Casas, prédios e torres surgindo', 'Ninguém fica sem casa por mais de 3 dias'],
      ['<b>Empregos</b>', 'Vagas automáticas e de jogadores', 'De 50% a 95% empregados'],
      ['<b>Produção</b>', 'Empresas automáticas que recuam', 'Jogador sempre vende o que produz bem'],
      ['<b>Consumo</b>', 'Compra conforme o salário', 'Preços ficam dentro das faixas de hoje'],
      ['<b>Arrecadação</b>', 'Impostos no caixa da cidade', 'Nenhum Đ criado nem perdido'],
      [
        '<b>Administração automática</b>',
        '90 dias sem ninguém',
        'Serviços entre 50 e 60, caixa nunca negativo',
      ],
    ],
    'curta tresc',
  )}${lado(
    lista(['Uma tela de teste só para você, com botões para avançar o tempo e pôr jogadores de mentira.']),
    lista(['Nenhum jogador é afetado. Só depois da sua aprovação o sistema entra no jogo.']),
  )}`,

  `${topo('A ordem das etapas', 'Uma por vez, com teste e a sua aprovação entre elas, como você pediu.')}${tab(
    ['', 'Etapa', 'O que entrega', 'Depende de'],
    [
      ['1', 'Protótipo da cidade', 'Os sete pontos, fora do jogo', 'Sua aprovação deste plano'],
      ['2', 'Capital viva', 'População, fatores e painel na cidade de hoje', 'Etapa 1'],
      ['3', 'Blocos dos cidadãos', 'As etapas do guia do bairro', 'Aprovação do guia'],
      ['4', 'Administração e empresas automáticas', 'A cidade anda sozinha', 'Etapa 2'],
      ['5', 'Três cidades', 'Campos do Leste e Costa do Poente abertas', 'Etapas 3 e 4'],
      ['6', 'Áreas de carreira', 'As quatro áreas e o emprego civil', 'Etapa 4'],
      ['7', 'Defesa ligada à economia', 'Bases, verba e equipamento', 'Plano do Conflito'],
      ['8', 'Administração Pública', 'Prefeitos e governadores', 'Plano separado'],
    ],
    'etapas ord',
  )}`,

  `${topo('O que pode dar errado', 'E o que já está previsto para cada caso.')}${tab(
    ['Risco', 'Como evitar'],
    [
      [
        '<b>A economia desandar</b>',
        'Simular 90 dias antes de cada etapa. Tudo ajustável na Configuração, e cada parte pode ser desligada',
      ],
      ['<b>A automática fazer tudo</b>', 'Ela para nos 55 pontos, e as empresas dela recuam'],
      ['<b>Cidades vazias</b>', 'Só três abertas, e as outras abrem com gente suficiente'],
      [
        '<b>Ficar complicado demais</b>',
        'Uma frase e um botão por tela. O detalhe só aparece para quem toca',
      ],
      [
        '<b>Pesar no celular simples</b>',
        'Moradores e prédios são desenhos repetidos. Só a cidade aberta é carregada',
      ],
      [
        '<b>Quem já joga se sentir perdido</b>',
        'Nada some. A Capital é a cidade de hoje, e a mudança vem com um guia curto',
      ],
    ],
    'risco',
  )}`,

  `${topo('O que preciso que você decida', 'Se concordar com tudo, basta dizer isso. Código só começa com a sua autorização.')}${tab(
    ['Assunto', 'Recomendação', 'Resposta'],
    [
      ['1. Número de cidades', 'Sete no mapa, três abertas no começo.'],
      ['2. Limites das fases', '2 mil, 10 mil e 40 mil moradores.'],
      ['3. Empresas automáticas', 'Cobrem 70% do básico no povoado e descem até 25%.'],
      ['4. Administração automática', 'Mantém os serviços em até 55 de 100.'],
      ['5. Peso dos oito fatores', 'Moradia e emprego 20% cada; os outros, de 5% a 15%.'],
      ['6. Ritmo', 'Com 10 jogadores, vila em 1 mês e cidade em 3.'],
      ['7. Impostos da cidade', '80% ficam nela e 20% vão para a nação.'],
      ['8. Mudar de área', 'Livre, com o XP guardado.'],
      ['9. Por onde começar', 'Pelo protótipo de uma cidade, fora do jogo.'],
    ].map((d) => [...d, '<span class="cx"></span>Concordo &nbsp;&nbsp; <span class="cx"></span>Mudar']),
    'dec',
  )}`,
];

await grava(
  'Nação Digital: cidades que vivem',
  'Cidades que vivem · novo conceito de jogo · 01/01/2027',
  paginas,
  `.faixa{margin-top:4mm}.faixa img{height:38mm;margin:0}.larga{height:50mm;object-position:50% 70%}.graf,.roda{display:block;width:100%;margin-top:3mm;font:400 15px A,sans-serif}.graf{height:103mm}.roda{height:116mm}.graf text,.roda text{fill:#475467}.graf .nome,.roda .nome{font-weight:700;fill:#1b2230}.roda text{font-size:17px}.roda .nome{font-size:20px}
.cobre{display:grid;grid-template-columns:25mm 1fr;gap:4mm 3mm;align-items:center;margin-top:3mm}.cobre>div{display:flex;gap:.6mm;height:10mm}.cobre span{display:grid;place-items:center;color:#fff;font-weight:700;font-size:11pt}.cobre span:last-child{color:#1b2230;border-radius:0 1.2mm 1.2mm 0}.leg{grid-column:1/-1;font-size:11.5pt}.leg i{display:inline-block;width:3.6mm;height:3.6mm;border-radius:1mm;margin:0 1.5mm 0 0}.leg i+i,.leg i:nth-of-type(2){margin-left:5mm}
.tresc td:first-child{width:62mm}.tresc td:nth-child(2){width:92mm}.quatroa td:first-child{width:44mm}.quatroa td{width:74mm}.mora img{height:52mm}.meio{margin-top:2mm}.oito td:first-child{width:66mm}.oito td:nth-child(2){width:20mm}.oito td:nth-child(3){width:76mm}.passos td:first-child{width:50mm}.passos td:nth-child(2){width:34mm}.larga2 td:first-child{width:96mm}.folga td{padding-top:5mm;padding-bottom:5mm}.ord{margin-top:4mm}.ord td{padding-top:2.7mm;padding-bottom:2.7mm}.ord td:nth-child(2){width:78mm!important}.ord td:nth-child(3){width:96mm!important}.ord td:nth-child(4){width:auto!important}.aberta td:first-child{width:60mm}`,
);
