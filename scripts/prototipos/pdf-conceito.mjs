// PDF do Conflito no novo conceito de jogo (doc 66): node scripts/prototipos/pdf-conceito.mjs <pasta das imagens> <saída.pdf>
import * as T from './textos-conflito.mjs';
import { cartoes, conf, fones, grava, img, larga, lista, tab, topo } from './pdf-kit.mjs';

/** Fases combinadas com o plano do bairro: [nome, gente, estrutura militar, imagem, até quantos]. */
const FASES = [
  ['Povoado', 'Até 1.999 moradores', 'Posto de vigia e alistamento', 'f-1', 1999],
  ['Vila', 'De 2.000 a 9.999', 'Quartel pequeno e depósito', 'f-2', 9999],
  ['Cidade', 'De 10.000 a 39.999', 'Quartel, oficina e uma base, no mar ou no ar', 'f-3', 39999],
  ['Metrópole', '40.000 ou mais', 'Comando, academia e bases completas', 'f-4', 40000],
];
/** Como hoje: 1% da população ativa. São 600 vagas para 100 mil habitantes. */
const vagas = (n) => Math.round((n * 600) / 100000);

const paginas = [
  `<div class="capa">${img('f-capa')}<div><h1>O Conflito na nova Nação Digital</h1><p class="sub">Como Exército, Marinha e Aeronáutica entram no novo conceito de jogo, com cidades que crescem e uma economia viva. Plano para aprovar. Nada disto está no jogo ainda.</p></div></div>`,

  `${topo('A ideia em uma frase', 'Você escreveu que a força militar depende da economia, da indústria e da tecnologia do país.')}<div class="g g3 altos">${[
    ['f-3', 'A cidade cresce', 'Mais moradores, mais empregos, mais imposto.'],
    ['f-encomenda', 'A indústria produz', 'As empresas fazem aço, veículos, navios e aviões.'],
    ['x-junto', 'A defesa fica forte', 'E protege a nação para ela continuar crescendo.'],
  ]
    .map(([i, t, d]) => `<div>${img(i, t)}<h3>${t}</h3><p>${d}</p></div>`)
    .join(
      '',
    )}</div><p class="linhas"><b>Este PDF e o outro.</b> A versão 4 do plano do Conflito mostra como se joga: tropa, batalha, navios e aviões. Este mostra de onde vem essa força e para que ela serve.</p>`,

  `${topo('O que muda', 'O jeito de jogar o Conflito fica. O que muda é o que está por trás dele.')}${tab(
    ['', 'Hoje no jogo', 'No novo conceito'],
    [
      ['De onde vêm os soldados', 'De uma conta da nação inteira', 'Dos moradores de cada cidade'],
      ['De onde vem o material', 'Das províncias e dos serviços militares', 'Das empresas, por encomenda'],
      [
        'O que a tecnologia faz',
        'As pesquisas de defesa ainda não têm efeito',
        'Libera navios, aviões e bases',
      ],
      ['O que é uma província', 'Um pedaço do mapa de guerra', 'O lugar de uma cidade viva'],
      ['O que se ganha ao conquistar', 'Território e material', 'Um povoado novo, que pode virar metrópole'],
      ['E sem jogadores', 'As divisões seguem sozinhas', 'A defesa inteira segue sozinha, no básico'],
    ],
    'tres hoje',
  )}`,

  fones(
    'Militar é um dos quatro caminhos',
    'Ninguém é obrigado a lutar, e ninguém fica preso a um caminho.',
    `${tab(
      ['Área', 'Como ajuda a defesa'],
      [
        ['Militar', 'Treina, comanda e cumpre missões nas três forças'],
        ['Empresarial', 'Vende comida, aço, veículos, navios e aviões'],
        ['Civil', 'Médico trata feridos, professor forma, cientista pesquisa'],
        ['Administração pública', 'Decide quanto investir. Fica para um plano próprio, como você pediu'],
      ],
      'curta areas',
    )}<h3>Mudar de caminho ${conf}</h3>${lista([
      'Você pode mudar quando quiser. O XP e a patente ficam guardados.',
      'Ao voltar para a área militar, você continua de onde parou.',
      'Quem é civil ou empresário pode ser <b>reservista</b>: tem quartel, tropa e batalhas, mas não sobe de patente.',
    ])}`,
    ['s-areas', 'Escolha do caminho'],
  ),

  `${topo('O ciclo que move tudo', 'Cada parte alimenta a seguinte. Se uma para, as outras sentem.')}<div class="ciclo">${[
    ['f-2', 'A população trabalha', 'Os moradores produzem, compram e pagam imposto.'],
    ['f-4', 'O Tesouro recebe', 'Uma parte vai para o Ministério da Defesa. Hoje são 15% do orçamento.'],
    ['f-encomenda', 'A Defesa encomenda', 'As empresas produzem o que as três forças precisam.'],
    ['f-recruta', 'As forças se formam', 'Moradores se alistam, treinam e recebem salário.'],
    ['mn-1', 'A nação fica segura', 'Estrada, mar e céu livres. O comércio anda.'],
    ['f-adesao', 'O país cresce', 'Chega mais gente, e surgem cidades novas.'],
  ]
    .map(([i, t, d], n) => `<div>${img(i, t)}<h3><b>${n + 1}</b>${t}</h3><p>${d}</p></div>`)
    .join('')}</div>`,

  `${topo('A cidade cresce, e a defesa cresce junto', 'As fases são as mesmas do plano do bairro. Olhe o canto direito de cada desenho.')}<div class="g g2 dois fases">${FASES.map(([n, g, e, i]) => `<div>${img(i, n)}<h3>${n}</h3><p><b>${g}.</b> ${e}.</p></div>`).join('')}</div>`,

  `${topo('O que cada fase dá para a nação', 'A cidade não escolhe a guerra. Ela sustenta a defesa com o que já faz.')}${tab(
    ['Fase', 'Vagas militares', 'O que pode ter', 'O que entrega'],
    [
      ['Povoado', `Até ${vagas(1999)}`, 'Posto de vigia', 'Aviso cedo de quem chega na fronteira'],
      ['Vila', `Até ${vagas(9999)}`, 'Quartel pequeno, depósito, enfermaria', 'Infantaria e comida'],
      ['Cidade', `Até ${vagas(39999)}`, 'Oficina, e um estaleiro ou uma pista', 'Veículos, navios ou aviões'],
      [
        'Metrópole',
        `${vagas(40000)} ou mais`,
        'Comando, academia, estaleiro e aeródromo grandes',
        'Oficiais, pesquisa e porta-aviões',
      ],
    ],
    'patentes',
  )}<p class="linhas">A conta é a de hoje: 1% da população que trabalha. Com 100 mil habitantes, a nação tem 600 vagas. ${conf}</p><p class="linhas">Cada vaga ocupada é uma pessoa a menos nas empresas da cidade. Por isso não vale a pena ter soldado demais.</p>`,

  `${topo('Sete províncias, sete cidades', 'São as sete que já estão no mapa de guerra. Cada uma ajuda de um jeito.')}${tab(
    ['Província', 'Terreno', 'Vocação militar', 'No começo'],
    [
      [
        'Capital Democrática',
        'Cidade',
        'Comando das três forças. Nunca pode ser atacada',
        'Aberta. É o Mundo de hoje',
      ],
      ['Campos do Leste', 'Planície', 'Comida da tropa e blindados, na fronteira leste', 'Aberta'],
      ['Costa do Poente', 'Costa', 'Marinha: base naval, estaleiro e farol', 'Aberta'],
      ['Serra da Aliança', 'Montanha', 'Minério, aço e tropa de montanha', 'Automática'],
      ['Vale Cívico', 'Planície', 'Fábricas de veículos e de aviões', 'Automática'],
      ['Bosque da União', 'Floresta', 'Madeira e escola de batedores', 'Automática'],
      ['Passo do Norte', 'Montanha', 'Radar e vigia da fronteira norte', 'Automática'],
    ],
    'hoje areas',
  )}<p class="linhas">“Automática” quer dizer que ela existe, produz e se defende sozinha, e abre quando houver gente. O primeiro teste usa uma cidade só. ${conf}</p>`,

  fones(
    'Capacidade nacional: cinco medidores',
    'Uma tela que mostra, sem conta difícil, como está a defesa.',
    `${tab(
      ['Medidor', 'De onde vem', 'Se estiver baixo'],
      [
        ['Gente', 'População e emprego', 'Menos vagas nas forças'],
        ['Indústria', 'Empresas de aço, máquinas, navios e aviões', 'Equipamento demora mais'],
        ['Tecnologia', 'Pesquisas de defesa', 'Modelos novos não abrem'],
        ['Suprimento', 'Comida e combustível guardados', 'A tropa marcha mais devagar'],
        ['Preparo', 'Exercícios e missões dos cidadãos', 'A defesa automática é mais fraca'],
      ],
      'curta areas',
    )}${lista([
      'A força do país é puxada pelo medidor <b>mais baixo</b>. Não adianta ter navio sem comida.',
      'Cada medidor diz o que fazer para ajudar, com um botão.',
      'Ele muda o que a nação pode, e nunca tira a sua tropa.',
    ])}`,
    ['s-capacidade', 'Capacidade nacional'],
  ),

  `${topo('Quem produz cada coisa', 'Nenhum equipamento aparece do nada. Alguém cavou, fundiu, montou e transportou.')}${tab(
    ['Equipamento', 'Caminho até ficar pronto', 'Já existe no jogo?'],
    [
      ['Comida da tropa', 'Fazenda, moinho e padaria', 'Sim'],
      ['Barracas e pontes', 'Madeireira e serraria', 'Sim'],
      ['Blindados e caminhões', 'Mina, siderúrgica, fábrica de máquinas e montadora', 'Falta a montadora'],
      ['Navios', 'Siderúrgica, fábrica de máquinas e estaleiro', 'Falta o estaleiro'],
      ['Aviões', 'Siderúrgica, fábrica de máquinas e fábrica de aviões', 'Falta a fábrica'],
      ['Combustível', 'Poço e refinaria', 'Falta tudo'],
    ],
    'tres',
  )}<p class="linhas">São quatro setores novos: montadora, estaleiro, fábrica de aviões e refinaria. Entram um por vez, e o simulador confere antes. ${conf}</p><p class="linhas">O combustível só começa a ser cobrado depois que houver refinaria produzindo. Até lá, a tropa anda sem ele.</p>`,

  fones(
    'O governo compra, as empresas entregam',
    'Uma forma nova de vender, sem depender do Mercado.',
    `<ol class="passo4">${[
      ['A Defesa abre a encomenda', 'O que precisa, quanto paga e até quando. O dinheiro já fica reservado.'],
      ['As empresas entregam aos poucos', 'Quem tem só 5 de aço também participa.'],
      [
        'As automáticas completam',
        'Se faltar empresa de jogador, as do sistema entregam o resto, mais devagar.',
      ],
      [
        'O equipamento fica pronto',
        'Todos veem a fragata nova chegar, com o nome das empresas que ajudaram.',
      ],
    ]
      .map(([a, b]) => `<li><b>${a}</b>${b}</li>`)
      .join('')}</ol><h3>Regras para ser justo ${conf}</h3>${lista([
      'Cada empresa entrega até um terço do pedido.',
      'O preço segue a referência do Mercado Nacional.',
      'Tudo aparece no Portal da Transparência.',
    ])}`,
    ['s-encomenda', 'Encomendas da Defesa'],
  ),

  `${topo('Tecnologia militar', 'O jogo já tem pesquisas de defesa à espera de um efeito. Aqui elas ganham um.')}${tab(
    ['Pesquisa', 'Situação', 'O que passa a fazer'],
    [
      ['Comunicações seguras', 'Já existe', 'As ordens chegam sem atraso na operação com as três forças'],
      ['Doutrina de defesa', 'Já existe', 'Melhora a defesa automática das cidades'],
      ['Logística de defesa', 'Já existe', 'A tropa gasta menos comida e combustível na marcha'],
      ['Ciberdefesa', 'Já existe', 'O inimigo demora mais para descobrir os seus planos'],
      ['Inteligência estratégica', 'Já existe', 'Mostra com antecedência onde pode haver ataque'],
      ['Engenharia naval', 'Nova', 'Libera fragata e submarino, e depois o porta-aviões'],
      ['Aviação', 'Nova', 'Libera avião-radar, caça e, depois, bombardeiro'],
    ],
    'hoje areas',
  )}<p class="linhas">A pesquisa continua sendo de todos, com votação. Aceleradores seguem proibidos nas pesquisas militares, como hoje.</p>`,

  larga(
    'Quem entra nas forças',
    'Moradores gerados pelo jogo se alistam. Os jogadores são os comandantes.',
    'f-recruta',
    tab(
      ['Alistar', 'Treinar', 'Servir', 'Voltar'],
      [
        [
          'Só entra quem quer. Salário bom e escola perto trazem mais gente',
          'De 5 minutos a 6 horas, como no plano do Conflito',
          'O soldado recebe salário e gasta na cidade onde mora',
          'Depois do serviço, volta ao trabalho com mais estudo',
        ],
      ],
      'curta igual',
    ) +
      '<p class="linhas"><b>O equilíbrio:</b> cidade com muito desemprego forma tropa depressa, mas paga pouco imposto. Cidade rica paga tudo, mas tem menos gente sobrando.</p>',
    'media',
  ),

  `${topo('A carreira militar continua', 'Patentes, provas e XP ficam como são. Entram só os nomes das outras forças.')}${tab(
    ['Força', '1ª', '2ª', '3ª', '4ª', '5ª'],
    T.FORCAS.map(([n, , p]) => [n, ...p]),
    'hoje areas',
  )}<div class="g g2"><div><h3>Para subir, como hoje</h3>${lista([
    'XP, missões, tempo na patente, exame e vaga.',
    'Exame de entrada e de promoção, com o material na Biblioteca Nacional.',
    'O quiz da carreira e os 20 serviços continuam dando XP.',
    'O ILC continua separado: não dá nem tira patente.',
  ])}</div><div><h3>O que o conceito acrescenta ${conf}</h3>${lista([
    'O número de vagas de Capitão e General cresce com a população.',
    'O exame ganha perguntas da força escolhida. As perguntas não aparecem neste PDF.',
    'A metrópole abre a academia, onde Capitães dão aula e ganham XP.',
  ])}</div></div>`,

  `${topo('Em tempo de paz, as forças ajudam', 'A maior parte do tempo não tem guerra. E mesmo assim há muito o que fazer.')}${cartoes(
    [
      ['f-enchente', 'Socorro na enchente', 'Barcos e helicópteros tiram as famílias da água.'],
      ['mn-6', 'Resgate no mar', 'O pescador não voltou, e o tempo fechou.'],
      ['i-23', 'Navio-hospital', 'Leva médicos às cidades que ainda não têm hospital.'],
      ['ma-1', 'Vigiar a fronteira', 'O drone passa, e o radar avisa.'],
      ['ma-2', 'Levar comida', 'O avião chega aonde a estrada ainda não chegou.'],
      ['r-depois', 'Ajudar na obra', 'Engenheiros montam pontes e estradas entre cidades.'],
    ],
    'g3 objetivos',
  )}<p class="linhas">Cada ajuda soma nos índices da cidade atendida, como já fazem os Chamados da cidade.</p>`,

  larga(
    'Defender o território',
    'O inimigo avisa com antecedência, e a cidade tem tempo de se preparar.',
    'f-defesa',
    tab(
      ['1. O aviso', '2. O preparo', '3. A batalha', '4. O depois'],
      [
        [
          'Radar, farol e vigias mostram o ataque 24 horas antes, como é hoje',
          'Cidadãos mandam tropa, comida e tábua',
          'Acontece fora da cidade, no campo da província',
          'Se a defesa cair, a província muda de dono, e a cidade para de crescer até voltar',
        ],
      ],
      'curta igual',
    ) +
      '<p class="linhas"><b>O que nunca acontece:</b> bairro, casa, empresa, estoque ou Đ de um cidadão ser destruído ou tomado. A capital não pode ser atacada.</p>',
    'media',
  ),

  `${topo('Três jeitos de o país crescer', 'A guerra é só um deles, e é o mais caro.')}<div class="g g3 altos">${[
    [
      'f-1',
      'Ocupar terra vazia',
      'Engenheiros abrem a estrada, e nasce um povoado. Custa tempo e material. É o caminho do começo.',
    ],
    [
      'f-adesao',
      'Adesão por vontade',
      'Uma província vizinha vê saúde, emprego e paz, e pede para entrar. Os cidadãos votam.',
    ],
    [
      'o-destruir',
      'Guerra e tratado',
      'Só com o Alto Comando. Quem controla a província na trégua fica com ela.',
    ],
  ]
    .map(([i, t, d]) => `<div>${img(i, t)}<h3>${t}</h3><p>${d}</p></div>`)
    .join(
      '',
    )}</div><p class="linhas"><b>Crescer tem um limite natural.</b> Cada província nova pede estrada, escola, hospital e defesa. Quem cresce rápido demais fica com povoados fracos. ${conf}</p>`,

  `${topo('A terra nova vira povoado', 'Conquistar é o começo. O trabalho de verdade vem depois.')}${cartoes(
    [
      ['r-antes', '1. O que sobrou', 'Casas quebradas e poucos moradores. A tropa fica para proteger.'],
      ['r-depois', '2. Reconstruir', 'Todos doam tábua, aço e pão. É a ideia 16 do outro plano.'],
      ['f-1', '3. Povoado', 'Os moradores voltam, e o posto de vigia abre.'],
      ['f-2', '4. Vila', 'Chegam comércio e quartel pequeno. Ela já ajuda a nação.'],
    ],
    'g2 coronel',
  )}<p class="linhas">Os moradores que já viviam ali viram cidadãos da nação, com os mesmos direitos. Lotes novos só abrem quando a terra está em paz.</p>`,

  `${topo('A nação se defende mesmo sem ninguém on-line', 'Você pediu um mundo que continua sozinho. Na defesa, isso funciona assim.')}${tab(
    ['O que precisa ser feito', 'Se ninguém fizer', 'Se os jogadores fizerem'],
    [
      [
        'Comprar comida e material',
        'O Estado-Maior automático encomenda o mínimo',
        'Escolhem prioridade e pagam melhor',
      ],
      ['Treinar', 'Os moradores treinam devagar', 'Pelotões com história, níveis e habilidades'],
      [
        'Defender uma província',
        'As divisões seguram a linha e pedem trégua cedo',
        'Vencem batalhas e recuperam terreno',
      ],
      ['Ajudar na enchente', 'Uma equipe simples atende', 'Chegam antes e salvam mais'],
      ['Crescer', 'Não avança. Só protege o que tem', 'Ocupam, convencem ou conquistam'],
    ],
    'tres hoje',
  )}<p class="linhas">O automático faz o básico, e sempre um pouco pior que uma pessoa. Assim o país não para, e a sua presença faz diferença. Ele nunca começa uma guerra.</p>`,

  `${topo('O que já existe e continua', 'Tudo o que você pediu para preservar tem um lugar aqui.')}${tab(
    ['Do jogo de hoje', 'Onde fica no novo conceito'],
    [
      ['Democratas (Đ)', 'Pagam treino, salário e encomendas. Batalha continua sem dar Đ'],
      ['Quizzes e exames', 'Abrem a carreira e cada patente, nas três forças'],
      ['Aceleradores', 'Valem no treino e na obra. Nunca na batalha nem na pesquisa militar'],
      ['Biblioteca Nacional', 'Material de estudo de cada força e de cada patente'],
      ['XP e carreiras', 'Mesmo teto por dia e mesma contagem'],
      ['Árvore tecnológica', 'Ganha o efeito das pesquisas de defesa e duas áreas novas'],
      ['ILC', 'Continua privado e separado. Não dá nem tira patente'],
      ['Mapa de guerra', 'O mesmo, agora com uma cidade em cada província nossa'],
      ['Serviços e medalhas', 'Os 20 serviços e as medalhas ficam como estão'],
    ],
    'hoje areas',
  )}`,

  `${topo('Em que ordem fazer', 'Você escreveu que o próximo passo é o protótipo das cidades. A defesa vem por cima dele.')}${tab(
    ['', 'Etapa', 'O que entra', 'Depende de'],
    [
      [
        '1',
        'Protótipo da cidade',
        'Uma cidade só: moradores, moradia, emprego, produção e imposto',
        'Plano do bairro',
      ],
      [
        '2',
        'Primeira batalha',
        'Um campo, pelotões emprestados e tutorial',
        'Nada. Pode andar junto com a 1',
      ],
      ['3', 'Gente e quartel', 'Vagas pela população, alistamento e quartel por fase', '1 e 2'],
      ['4', 'Encomendas', 'O governo compra, e as empresas entregam', 'Empresas automáticas'],
      ['5', 'Capacidade nacional', 'Os cinco medidores e o efeito das pesquisas', '3 e 4'],
      ['6', 'Marinha e Aeronáutica', 'Estaleiro, fábrica de aviões, bases e missões', '5'],
      ['7', 'Território', 'Terra vazia, adesão, reconstrução e cidade nova', 'Mais de uma cidade aberta'],
    ],
    'etapas',
  )}<p class="linhas">As etapas da versão 4 continuam valendo para o jeito de jogar. Aqui elas se encaixam com a cidade e a economia.</p>`,

  `${topo('Cuidados para dar certo', 'O que pode sair errado e como evitar.')}${tab(
    ['Risco', 'O que fazer'],
    [
      ['Guerra virar o jogo todo', 'Crescer em paz é mais barato, e a maioria das missões é de ajuda'],
      [
        'Economia travar por causa da tropa',
        'A Defesa só gasta o que tem no orçamento, e o simulador roda antes de cada etapa',
      ],
      ['Empresas grandes pegarem todas as encomendas', 'Limite por empresa e entrega aos poucos'],
      ['Jogador novo se sentir pequeno', 'A primeira tropa é grátis, e a nação divide o esforço'],
      ['Ficar complicado demais', 'Cinco medidores e uma frase dizendo o que ajuda agora'],
      ['Pesar no celular', 'Moradores são números. Só alguns aparecem na tela'],
      ['Poucos jogadores no começo', 'O automático cuida do básico, e só uma cidade abre no primeiro teste'],
    ],
    'hoje areas',
  )}`,

  `${topo('Oito pontos para você confirmar', 'Usei a minha sugestão em todos. É só dizer a letra e o que mudar.')}${tab(
    ['', 'Assunto', 'O que está no plano', ''],
    [
      ['Reservista', 'Civil e empresário têm tropa e batalha, sem subir de patente'],
      ['Vagas', '1% da população que trabalha, por cidade, como a conta de hoje'],
      ['Encomendas', 'Preço de referência, e até um terço do pedido por empresa'],
      ['Setores novos', 'Montadora, estaleiro, fábrica de aviões e refinaria'],
      ['Combustível', 'Só passa a ser cobrado quando houver refinaria'],
      ['Crescer em paz', 'Terra vazia e adesão por voto, além da guerra'],
      ['Derrota', 'A província muda de dono, mas nada de um cidadão é perdido'],
      ['Automático', 'Faz o básico, nunca começa guerra e rende menos que uma pessoa'],
    ].map((d, i) => [
      'ABCDEFGH'[i],
      ...d,
      '<span class="cx"></span>Concordo &nbsp; <span class="cx"></span>Mudar',
    ]),
    'dec dec2',
  )}<p class="linhas"><b>Fica para depois, como você pediu:</b> prefeitos, governadores e governo central. Quem decide o orçamento e as encomendas será definido naquele plano. Até lá, segue a regra automática.</p>`,
];

await grava(
  paginas,
  'O Conflito na nova Nação Digital',
  'Nação Digital · O Conflito no novo conceito de jogo · versão 1 · 01/01/2027',
);
