// PDF do plano da cidade com um bloco por cidadão (doc 58): node scripts/prototipos/pdf-blocos.mjs <pasta das imagens> <saída.pdf>
import { cartoes, dupla, grava, img, lado, lista, N, tab, tiras, topo } from './pdf-pecas.mjs';
import {
  cabem,
  COSTA,
  DIA_D,
  ENFEITES,
  EXEMPLO,
  JUNINA,
  NOTA,
  NA_QUADRA,
  PARTE_D,
  PARTES,
  PESO,
  quadras,
  faixas,
  TAMANHOS,
  SAUDE,
  SAUDE_CIDADE,
  SOMA,
  SOMA_T,
  TIJOLOS,
  TRILHAS,
} from './textos-blocos.mjs';

const PREDIOS =
  'Da esquerda para a direita: casa, empresa, lojinha, olaria, ateliê, postinho, escolinha e horta.';
/** Fileiras de miniaturas com um título à esquerda. */
const quadro = (pre, l, c) =>
  `<div class="quadro ${c}">${l.map(([t, x]) => `<h3>${t}</h3>${x.map(([f, n]) => `<figure>${img(`${pre}-${f}`, n)}<figcaption>${n}</figcaption></figure>`).join('')}`).join('')}</div>`;

const paginas = [
  `<div class="capa">${img('capa', 'A cidade nova: o centro de todos, as quadras dos cidadãos em volta, o aeroporto e o porto na costa')}<div><h1>Uma cidade, um bloco para cada cidadão</h1><p class="sub">O centro é de todos, e cada pessoa escolhe o tamanho do bloco que quer cuidar. É um plano para você aprovar ou mudar: nada disto está no jogo ainda.</p></div></div>`,

  `${topo('O que você já decidiu', 'Suas respostas de 29/12/2026 e as mudanças de 01/01/2027, em negrito.')}${tab(
    ['Assunto', 'Decisão'],
    [
      ['Centro da cidade', '4 × 2 quadras, com lugar para pesquisas e construções futuras'],
      [
        'Bloco de cada um',
        '<b>A pessoa escolhe: 1 × 2, 3 × 3 ou 10 × 15 lotes, conforme o quanto quer cuidar</b>',
      ],
      ['Lugar no mapa', '<b>Lotes no próprio mundo, entre ruas. Sem ilhas e sem pontes</b>'],
      ['Aumentar depois', '<b>Vende o bloco atual e compra outro</b>'],
      ['Crescimento', 'O mapa ganha quadras quando entra gente'],
      ['Índices', 'Dois níveis: o bloco de cada um e a cidade'],
      ['Casas e empresas de hoje', 'Vão inteiras para o bloco do dono. Ninguém perde nada'],
      ['Ausência', 'O bloco nunca se perde. Depois de 30 dias fora, vai para a borda, com tudo guardado'],
      ['Visitas', 'Pedir para seguir, olhar, curtir e ajudar, em até 5 blocos por dia, sem estragar nada'],
      ['Bloco mal cuidado', 'Fica feio e rende menos'],
      ['Esperar e coletar', `Materiais, enfeites e até Đ${DIA_D} por dia, fora do teto de Đ300`],
      ['Dinheiro real', 'Não existe'],
      ['Obras do centro', 'Continuam por votação, com material e trabalho de todos'],
    ],
    'dec duas',
  )}`,

  `${topo('A ideia em quatro partes', 'Cada um evolui sozinho, e o resultado de todos aparece na cidade.')}${cartoes(
    'g4 altos',
    [
      [
        'centro',
        'O centro é de todos',
        'Governo, jogos, serviços e pesquisas. Só cresce com votação e obra em conjunto.',
      ],
      [
        'bloco-3',
        'O bloco é seu',
        'Você constrói, coleta, cuida e decora. Ninguém mexe sem a sua permissão.',
      ],
      ['visita', 'As visitas ligam as pessoas', 'Quem visita ajuda, e os dois ganham um pouco.'],
      ['cresce-2', 'A cidade cresce com gente', 'Cada pessoa nova ocupa um lugar, e a borda avança.'],
    ],
  )}<h3 class="esp">O ciclo que faz a pessoa voltar</h3><p class="ciclo"><b>Coletar</b><i></i><b>Cuidar</b><i></i><b>Construir</b><i></i><b>Crescer</b><i></i><b>Mostrar e visitar</b></p><p>Cada volta leva de 2 a 5 minutos. A vista muda um pouco a cada dia, no bloco e na cidade.</p>`,

  `${topo('O que muda em relação a hoje', 'O jogo atual já tem muita coisa pronta. O plano aproveita quase tudo.')}${tab(
    ['Assunto', 'Hoje', 'Com o plano'],
    [
      [
        '<b>Mapa</b>',
        '50 × 50 lotes, com prédios públicos espalhados',
        'Quadras de 15 × 10 lotes em volta de um centro 4 × 2',
      ],
      ['<b>Terreno</b>', '1 lote por pessoa', '2, 9 ou 150 lotes, à escolha'],
      ['<b>Casa</b>', 'Três níveis, um modelo', 'Os mesmos três níveis, em seis estilos'],
      ['<b>Empresa</b>', 'Num lote comprado à parte', 'Dentro do bloco do dono, sem comprar lote'],
      [
        '<b>Enfeites</b>',
        '12, e um à mostra por terreno',
        '42, mais 30 por temporada, quantos couberem no bloco',
      ],
      ['<b>Índices</b>', 'Seis, só da cidade', 'Os seis da cidade e dois do bloco'],
      ['<b>Obras coletivas</b>', 'Votação, material e trabalho', 'Igual, agora no centro 4 × 2'],
      [
        '<b>Porto, trem e aeroporto</b>',
        'Três níveis cada um, menos o trem',
        'Os mesmos níveis, na costa, e maiores conforme a cidade cresce',
      ],
      ['<b>Visitas</b>', 'Não existem', 'Curtir e ajudar quem você segue'],
    ],
    'min',
  )}`,

  `<div class="larg">${topo('A cidade vista de cima', 'Neste desenho, 34 quadras com os três tamanhos misturados: 446 lugares para cidadãos.')}${img('planta', 'Mapa visto de cima, com as oito quadras do centro numeradas')}<p class="linhas"><b>1</b> Governo · <b>2</b> Ministérios e segurança · <b>3</b> Educação · <b>4</b> Pesquisas · <b>5</b> Lazer e jogos · <b>6</b> Saúde e saneamento · <b>7</b> Economia e transporte · <b>8</b> Construções futuras</p></div>`,

  `<div class="larg c2">${topo('Você escolhe o quanto quer cuidar', 'Três tamanhos de bloco, lado a lado e na mesma escala.')}${img('tamanhos', 'Os três tamanhos de bloco comparados')}${tab(
    ['Bloco', 'Lotes', 'Preço', 'Cuidado por dia', 'Para quem'],
    [
      ['<b>Pequeno, 1 × 2</b>', '2', 'Grátis', '1 tarefa, 1 minuto', 'Quer casa e empresa, como hoje'],
      [
        '<b>Médio, 3 × 3</b>',
        '9',
        `Đ${N(TAMANHOS[1][3])}`,
        '3 tarefas, 5 minutos',
        'Gosta de coletar e decorar um pouco',
      ],
      [
        '<b>Grande, 10 × 15</b>',
        '150',
        `Đ${N(TAMANHOS[2][3])}, aos poucos`,
        '6 tarefas, 15 minutos',
        'Quer muita coisa para brincar',
      ],
    ],
    'curta',
  )}</div>`,

  `${topo('Cada tamanho de perto', 'A linha dourada marca onde acaba o seu bloco.')}${cartoes('g3 perto', [
    ['tam-p', 'Pequeno', 'A casa e mais uma construção, quase sempre a empresa.'],
    ['tam-m', 'Médio', 'Nove construções: casa, empresa, horta, olaria, ateliê e serviços.'],
    ['tam-g', 'Grande', 'Plantações, lago, pomar, um parque no meio e espaço para dezenas de enfeites.'],
  ])}${lado(
    lista([
      'Uma construção ocupa 1 lote. No grande, ela pode crescer até 3 × 3 lotes, com jardim em volta.',
      'O tamanho muda o espaço, não o poder: a empresa produz igual nos três.',
    ]),
    lista([
      `O limite de Đ${DIA_D} por dia do bloco também é igual. O grande ganha em materiais e enfeites.`,
      'O cuidado perfeito do dia vale os mesmos 15 pontos em qualquer tamanho.',
    ]),
  )}`,

  dupla(
    'A escolha no primeiro dia',
    'O jogo pergunta quanto tempo a pessoa quer dedicar e sugere um tamanho.',
    `<h3>Como funciona</h3>${lista([
      'A pessoa vê os três blocos montados antes de escolher.',
      'O kit é igual para todos: a casa simples e 10 tijolos.',
      'Os Đ500 iniciais pagam qualquer um dos três.',
      'Depois ela escolhe o lugar: perto do centro, de um amigo ou da costa.',
    ])}<h3>Para quem já joga</h3>${lista([
      'Ninguém perde nada. Casa, empresa, estoque e produção vão juntos.',
      'O médio sai de graça. No grande, esses Đ300 entram como desconto.',
    ])}<h3>A confirmar com você</h3><p>Os preços, o desconto de quem já joga e a medida: entendi 1 × 2, 3 × 3 e 10 × 15 em <b>lotes</b>.</p>`,
    ['t-tamanho', 'tela com a escolha dos três tamanhos'],
  ),

  `${topo('O grande abre aos poucos', `São ${PARTES} partes de 15 lotes. Cada uma custa Đ${N(PARTE_D)}, e a primeira já vem na entrada.`)}${cartoes(
    'g4 altos',
    [
      ['partes-1', '1 parte', `Đ${N(PARTE_D)}. A casa e o primeiro jardim.`],
      ['partes-2', '4 partes', `Đ${N(PARTE_D * 4)}. Empresa, horta e pracinha.`],
      ['partes-3', '7 partes', `Đ${N(PARTE_D * 7)}. Olaria, ateliê e pomar.`],
      ['partes-4', '10 partes', `Đ${N(TAMANHOS[2][3])}. Lago, postinho e escolinha.`],
    ],
  )}${lado(
    lista([
      'Os 150 lotes já ficam reservados no primeiro dia. Ninguém ocupa o resto.',
      'A parte fechada é mato. Abrir limpa o terreno.',
    ]),
    lista([
      'Não existe prazo nem cobrança. Quem parar no meio fica com o que abriu.',
      'O total é o mesmo que você aprovou antes: Đ4.000, em cerca de um mês.',
    ]),
  )}`,

  `<div class="item f1"><div>${topo('Quer mais espaço? Venda e compre outro', 'O terreno é vendido. O que está em cima dele vai com você.')}<div class="g2 troca">${img('troca-1', 'O bloco médio, antes')}${img('troca-2', 'O mesmo dono no bloco grande, com três partes abertas')}</div>${tab(
    ['Exemplo: do médio para o grande', 'Đ'],
    [
      ['O Estado compra o médio pelo preço pago', `+ ${TAMANHOS[1][3]}`],
      ['Entrada do grande, com a primeira parte', `− ${TAMANHOS[2][4]}`],
      ['<b>Sai do bolso no dia</b>', `<b>${TAMANHOS[2][4] - TAMANHOS[1][3]}</b>`],
    ],
    'curta',
  )}${lista([
    '<b>Vai junto:</b> casa, empresa, estoque, produção, materiais, estilos e enfeites. Nenhum ciclo para.',
    '<b>Para diminuir:</b> o que não couber fica guardado num depósito. A casa e a empresa sempre cabem.',
    '<b>Limite:</b> uma troca a cada 7 dias. A venda é só para o Estado, para ninguém especular com terreno.',
  ])}</div><figure>${img('t-troca', 'Tela para trocar de bloco', 'fone')}</figure></div>`,

  `${topo('Como os blocos cabem na quadra', 'Toda quadra tem 15 × 10 lotes, cercada de ruas. O que muda é a divisão.')}${cartoes(
    'g3 quad',
    [
      [
        'quadra-p',
        `${NA_QUADRA.pequeno} pequenos`,
        'Duas ruas a mais por dentro. Todos têm frente para a rua.',
      ],
      ['quadra-m', `${NA_QUADRA.medio} médios`, 'Três ruas por dentro e uma faixa verde.'],
      ['quadra-g', `${NA_QUADRA.grande} grande`, 'A quadra inteira é de uma pessoa.'],
    ],
  )}${lado(
    lista([
      'A rua separa os vizinhos, no lugar da água.',
      'O bloco de ninguém muda de tamanho sozinho. Quem troca vai para uma quadra do tamanho novo.',
    ]),
    lista([
      'O lugar que ficou vazio vira gramado até chegar outra pessoa.',
      `Para 500 pessoas, com metade no pequeno, 35% no médio e 15% no grande, bastam ${quadras(500)} quadras.`,
    ]),
  )}`,

  `<div class="larg c2">${topo('O mundo tem vida', 'Carros vão e vêm pelas ruas, e os moradores andam pelo bloco de cada um, não só no centro.')}${img('vida', 'Blocos com moradores andando e carros nas ruas')}${lado(
    lista([
      'Os moradores saem de casa, passeiam na pracinha e trabalham na horta e na empresa.',
      'Quanto mais o bloco evolui, mais gente e carros. Largado, ele fica vazio.',
    ]),
    lista([
      'Os carros passam de uma quadra para a outra e vão até o centro e a costa.',
      'No mapa leve, o seu bloco continua vivo, com menos gente. Silhuetas não têm movimento.',
    ]),
  )}</div>`,

  `<div class="larg c2">${topo('O centro 4 × 2', 'Todos os prédios públicos de hoje, juntos e com folga.')}${img('centro', 'As oito quadras do centro com os nomes')}${lado(
    lista([
      'São 8 quadras e 880 lotes. Os prédios de hoje e as obras previstas ocupam 242, cerca de 28%.',
      'As quadras 4 e 8 guardam o espaço das pesquisas e das próximas obras.',
    ]),
    lista([
      'Os mini jogos continuam dentro dos prédios de sempre.',
      'A praça do Governo vira a vitrine da cidade: obra em andamento, placas de quem ajudou e bloco da semana.',
    ]),
  )}</div>`,

  `<div class="larg c2 costa">${topo('Porto e aeroporto ficam na costa', 'Fora do centro, como você pediu, e sempre perto dele.')}${img('costa', 'Aeroporto e porto na costa, com a cidade atrás')}${lado(
    `<h3>Como fica</h3>${lista(['Os três níveis, os navios, os aviões, o trem e os pedidos continuam.', 'Os dois aumentam junto com a cidade, como mostra a próxima página.', 'A estação de trem e as turbinas também ficam na faixa da costa.'])}`,
    `<h3>O que isso muda no mapa</h3>${lista(['O mar fica ao sul, na borda da cidade, que cresce para os outros três lados.', 'Há lugar guardado para a base naval, ao lado do porto, e para a base aérea, ao lado do aeroporto. O uso delas está no plano do Conflito.'])}`,
  )}</div>`,

  `${topo('O porto e o aeroporto crescem com a cidade', 'Cada marco de faixas abre um tamanho novo, e a obra aparece no mapa de todos.')}${tiras(
    COSTA.map(([n, p, a], i) => [
      `costa-${i + 1}`,
      `${n} ${n > 1 ? 'faixas' : 'faixa'}, ${cabem(n)} quadras`,
      `${p}. ${a}`,
    ]),
    'mar',
  )}${lado(
    lista([
      'O aeroporto aumenta para um lado e o porto para o outro. Nada sai do lugar.',
      'O tamanho vem sozinho, sem custo para ninguém.',
    ]),
    lista([
      'Os níveis I, II e III continuam por pesquisa e obra. São eles que mudam os aviões e quanto o porto compra.',
      'O tamanho é só visual, para não gastar o caixa do porto mais rápido.',
    ]),
  )}`,

  `${topo('A cidade cresce com as pessoas', 'Quando 80% dos lugares têm dono, abre uma faixa nova de quadras na borda.')}${cartoes(
    'g3 cresce',
    [
      ['cresce-1', '1 faixa', `${cabem(1)} quadras`],
      ['cresce-2', '2 faixas', `${cabem(2)} quadras`],
      ['cresce-3', '4 faixas', `${cabem(4)} quadras`],
    ],
  )}${lado(
    tab(
      ['Pessoas', 'Quadras ocupadas', 'Faixas'],
      [20, 50, 100, 200, 500].map((n) => [n, quadras(n), faixas(n)]),
      'curta',
    ),
    `<h3>Como funciona</h3>${lista([
      'A conta usa metade das pessoas no pequeno, 35% no médio e 15% no grande.',
      'O tipo de cada quadra nova segue o que as pessoas estão escolhendo.',
      'Quem chega ganha o lugar livre mais perto do centro, ou ao lado de um amigo.',
      'A faixa nova vira notícia: avião com faixa e post do governo.',
    ])}`,
  )}`,

  `${topo('Cada um por si e todos juntos', 'Os limites que deixam a pessoa livre sem estragar a cidade dos outros.')}${tab(
    ['Quem', 'Pode', 'Não pode'],
    [
      [
        '<b>Dono do bloco</b>',
        'Construir, mover, decorar, cuidar, coletar e escolher quem vê o nome dele',
        'Construir fora do bloco ou fechar a rua',
      ],
      [
        '<b>Visitante</b>',
        'Olhar, curtir e ajudar em até 5 blocos por dia',
        'Mover, tirar, estragar ou coletar o que é do dono',
      ],
      [
        '<b>Todos juntos</b>',
        'Votar, entregar material e dar o dia de trabalho nas obras do centro',
        'Decidir sobre o bloco de alguém',
      ],
      [
        '<b>O jogo sozinho</b>',
        'Abrir faixas, terminar obras e levar blocos parados para a borda',
        'Apagar construção ou tirar o bloco de alguém',
      ],
      [
        '<b>Você, administrador</b>',
        'Montar o centro, liberar obras, ajustar valores e abrir temporadas',
        'Tirar construção de jogador pelo editor',
      ],
    ],
    'lim',
  )}<h3 class="esp">Onde os dois lados se encontram</h3><p>O bloco bem cuidado melhora a média da cidade. A cidade boa aumenta a produção de todos. Quem só quer cuidar do seu canto já está ajudando.</p>`,

  `${topo('O bloco evolui aos olhos de todos', 'O mesmo bloco médio em quatro fases. A fase nunca volta, e vale para os três tamanhos.')}${cartoes(
    'g2 fases',
    [
      ['bloco-1', 'Começo', 'A casa do kit, a empresa e muito verde.'],
      ['bloco-2', 'Crescendo', 'Metade dos lotes com construção.'],
      ['bloco-3', 'Completo', 'Quase tudo ocupado, e a casa no nível 3.'],
      ['bloco-4', 'Exemplar', 'Tudo ocupado, com nota 70 ou mais por 7 dias.'],
    ],
  )}`,

  `${topo('O que dá para construir', 'Doze construções no começo. Outras entram a cada temporada.')}${cartoes(
    'g6',
    [
      ['p-casa', 'Casa', 'Três níveis'],
      ['p-empresa', 'Empresa', 'A de hoje, com as etapas'],
      ['p-horta', 'Horta', 'Rende mudas'],
      ['p-olaria', 'Olaria', 'Rende tijolos'],
      ['p-atelie', 'Ateliê', 'Rende tintas'],
      ['p-lojinha', 'Lojinha', 'Rende um pouco de Đ'],
      ['p-postinho', 'Postinho', 'Atende 10 moradores'],
      ['p-escolinha', 'Escolinha', 'Atende 8 moradores'],
      ['p-pracinha', 'Pracinha', 'Atende 6 moradores'],
      ['p-lago', 'Lago', 'Atende 4 moradores'],
      ['p-pomar', 'Pomar', 'Atende 3 moradores'],
      ['p-jardim', 'Jardim', 'Atende 2 moradores'],
    ],
  )}<p class="linhas">Também entram caminhos, cercas, árvores e bancos. Os doze enfeites que o jogo já tem continuam valendo, e a próxima página traz mais 30.</p>`,

  `${topo('Mais 30 enfeites para o bloco', 'Cada fileira vem de um jeito de jogar. Com os 12 de hoje, são 42.')}${quadro('f', ENFEITES, 'seisc')}`,

  dupla(
    'Esperar e coletar',
    'O ritmo do Tapped Out, sem pagar para acelerar.',
    `${tab(
      ['Construção', 'Tempo', 'Rende'],
      [
        ['Horta', '4 h', '2 mudas'],
        ['Olaria', '8 h', `${TIJOLOS} tijolos`],
        ['Ateliê', '12 h', '2 tintas'],
        ['Lojinha', '24 h', 'Đ20'],
        ['Casa', '24 h', 'Đ10, 20 ou 30, pelo nível'],
      ],
      'curta',
    )}<h3>Para que serve</h3>${lista(['<b>Tijolos</b> fazem e aumentam prédios.', '<b>Mudas</b> fazem jardins e árvores.', '<b>Tintas</b> mudam estilos e cores.'])}<h3>O cuidado</h3>${lista(
      [
        'Pronto, espera a pessoa voltar. Nada estraga.',
        'Os três materiais não se vendem, e por isso não mexem no Mercado.',
        `O bloco rende no máximo Đ${DIA_D} por dia, fora do teto de Đ300.`,
      ],
    )}`,
    ['t-bloco', 'o bloco com três coisas prontas', 'Meu bloco'],
    ['t-construir', 'a lista de construções', 'Construir'],
  ),

  `${topo('Cuidado: o bloco mostra se alguém está ali', 'O mesmo bloco, bem cuidado e largado.')}${cartoes(
    'g2 cuidado',
    [
      ['bonito', 'Cuidado alto', 'Verde, com gente na rua e tudo rendendo.'],
      ['feio', 'Cuidado baixo', 'Mato, lixo e cor desbotada. Nenhuma construção some.'],
    ],
  )}${lado(
    `<h3>O que sobe</h3>${lista(['Regar, limpar e consertar: 1, 3 ou 6 tarefas por dia, pelo tamanho. Todas feitas somam 15 pontos.', 'Ajuda de visitante: 2 pontos, até 5 ajudas por dia.'])}`,
    `<h3>O que desce</h3>${lista(['8 pontos por dia, e nunca abaixo de 20.', 'Depois de 7 dias fora, o bloco dorme e para de cair.'])}`,
  )}`,

  dupla(
    'Dois níveis de índice',
    'O seu bloco muda o que você produz. A cidade muda o que todos produzem.',
    `<h3>No bloco</h3>${lista([
      '<b>Cuidado:</b> o trabalho de cada dia.',
      '<b>Saúde:</b> moradores atendidos pelos serviços que você construiu.',
      'A nota é a média dos dois. Em 70 ou mais, a empresa produz 5% a mais. Abaixo de 40, 5% a menos.',
    ])}<h3>Na cidade</h3>${lista([
      'Os seis índices de hoje continuam.',
      '<b>Saúde</b> passa a ser 70% da conta de hoje, com obras do centro, pesquisas votadas e Chamados, e 30% da média dos blocos.',
      '<b>Felicidade</b> passa a ter 20% do cuidado médio dos blocos.',
    ])}<h3>Um exemplo</h3><p>Postinho, pracinha e dois jardins atendem 20 dos 26 moradores: Saúde ${SAUDE}. Com Cuidado ${EXEMPLO.cuidado}, a nota é ${NOTA}. Na cidade, 70% de ${EXEMPLO.obrasSaude} mais 30% de ${EXEMPLO.blocosSaude} dá ${SAUDE_CIDADE}.</p>`,
    ['t-indices', 'os índices do bloco e da cidade'],
  ),

  `${topo('Tudo se soma', 'O índice do bloco entra na mesma conta das pesquisas votadas e das evoluções de cada um.')}<h3 class="esp">Exemplo: uma padaria que faria 100 pães passa a fazer ${100 + SOMA_T}</h3><div class="barra"><span style="flex:100;background:#d5dae2;color:#1b2230">Base 100</span>${SOMA.map(([, v, c]) => `<span style="flex:${v};background:${c}">+${v}</span>`).join('')}</div>${tab(
    ['Parte', 'No exemplo', 'De onde vem', 'Quem faz subir', 'Até quanto'],
    SOMA.map(([n, v, c, d, q, m]) => [
      `<i class="cor" style="background:${c}"></i><b>${n}</b>`,
      `+${v}%`,
      d,
      q,
      m,
    ]),
    'soma',
  )}${lado(
    lista([
      'O nível da empresa aumenta a base, e as partes somam em cima dela.',
      'As cinco primeiras já existem no jogo. O bloco entra como a sexta.',
    ]),
    lista([
      'Pesquisa de medicina soma na Saúde da cidade, que rende para todos.',
      'Bloco largado ou cidade mal cuidada tiram, em vez de somar.',
    ]),
  )}`,

  `<div class="item f1"><div>${topo('Visitas', 'Entrar no bloco de alguém, dar uma força e sair com um presente pequeno.')}${img('visita', 'Uma pessoa visitando um bloco no estilo campo', 'larga alta')}${lado(
    `<h3>Regras</h3>${lista(['Ajuda em até 5 blocos por dia, uma vez em cada.', 'Quem ajuda ganha 1 muda ou 1 tinta. O bloco ganha 2 de cuidado.', 'Curtir não tem prêmio, para ninguém trocar curtida.'])}`,
    `<h3>Segurança</h3>${lista(['O nome do dono só aparece se ele permitir, como hoje.', 'Sem texto livre: o nome do bloco sai de uma lista de palavras.', 'Dá para fechar o bloco às visitas ou bloquear alguém.'])}`,
  )}<p class="linhas"><b>Quem visitar:</b> quem você segue. A lista sugere vizinhos, pessoas do esquadrão e blocos que precisam de ajuda, para você pedir para seguir.</p></div><figure>${img('t-visita', 'Tela da visita', 'fone')}</figure></div>`,

  `${topo('Personalização: seis estilos', 'O estilo muda todos os prédios, o piso e as árvores. É só aparência: nenhum dá vantagem.')}${cartoes(
    'g3 estilos',
    [
      ['e-classico', 'Clássico', 'Vem com o bloco'],
      ['e-colonial', 'Colonial', '4 tintas no bloco inteiro'],
      ['e-campo', 'Campo', '4 tintas no bloco inteiro'],
      ['e-praia', 'Praia', '4 tintas no bloco inteiro'],
      ['e-moderno', 'Moderno', 'Fase Completo'],
      ['e-futuro', 'Futuro', 'Pesquisa Cidades inteligentes'],
    ],
  )}`,

  `${topo('Todos os prédios mudam de estilo', PREDIOS)}${tiras(
    [
      ['l-classico', 'Clássico'],
      ['l-colonial', 'Colonial'],
      ['l-campo', 'Campo'],
    ],
    'tres',
  )}`,

  `${topo('Todos os prédios mudam de estilo', 'Os outros três, na mesma ordem.')}${tiras(
    [
      ['l-praia', 'Praia'],
      ['l-moderno', 'Moderno'],
      ['l-futuro', 'Futuro'],
    ],
    'tres',
  )}`,

  `<div class="item f1"><div>${topo('Cada prédio com o seu estilo', 'Um postinho moderno ao lado da sua casa do campo, no mesmo bloco.')}${img('mistura', 'Bloco com casa do campo, postinho moderno e lojinha colonial', 'larga mist')}${lado(
    lista([
      'Toque no prédio, escolha Estilo e veja a prévia antes de pagar.',
      'Cada prédio custa 1 tinta. O bloco inteiro de uma vez custa 4.',
    ]),
    lista([
      'A cor da parede também é de cada prédio.',
      'O estilo comprado fica guardado, e voltar para ele é grátis.',
    ]),
  )}</div><figure>${img('t-estilo', 'Tela de estilo do postinho', 'fone')}</figure></div>`,

  dupla(
    'Deixar com a sua cara',
    'Decorar é o que se faz quando não há nada para coletar.',
    `<h3>O que dá para mudar</h3>${lista([
      'Estilo e cor de cada prédio, e da cerca.',
      'Caminhos, jardins, bancos e árvores, lote por lote.',
      'Bandeira e nome do bloco.',
      'Três arrumações guardadas, para trocar quando quiser.',
    ])}<h3>Coleções</h3>${lista([
      'Juntar um conjunto dá o enfeite especial dele. Exemplo: os quatro móveis de jardim dão uma casinha na árvore.',
      'As medalhas que o jogo já dá viram estátuas para o jardim.',
      'Pesquisas prontas liberam peças, como painel solar no telhado.',
    ])}<h3>Mostrar</h3>${lista(['Foto do bloco direto para o Feed, no quadro certo.', 'Bloco da semana: o mais curtido aparece na praça do Governo.'])}`,
    ['t-enfeites', 'a lista de enfeites'],
  ),

  `${topo('Os primeiros 30 dias de um jogador', 'Sempre existe um próximo passo perto, em qualquer tamanho.')}${tab(
    ['Quando', 'Pequeno', 'Médio', 'Grande'],
    [
      [
        '<b>10 primeiros minutos</b>',
        'Casa do kit e horta',
        'Casa do kit e olaria',
        'Casa do kit, olaria e a primeira parte',
      ],
      ['<b>Dia 1</b>', 'Primeira coleta', 'Primeira coleta', 'Primeira coleta'],
      [
        '<b>Semana 1</b>',
        'Empresa aberta no outro lote',
        'Cinco construções. Primeira visita',
        'Terceira parte. Primeira visita',
      ],
      [
        '<b>Semana 2</b>',
        'Casa média e o primeiro estilo',
        'Sete construções e o primeiro estilo',
        'Quinta parte, pomar e parque',
      ],
      ['<b>Semana 3</b>', 'Bloco exemplar', 'Nove construções', 'Sétima parte e lago'],
      [
        '<b>Dia 30</b>',
        'Troca para o médio, se quiser',
        'Bloco exemplar',
        'Décima parte: os 150 lotes abertos',
      ],
    ],
    'quatroc',
  )}<p class="linhas esp">Depois continuam as coleções, os estilos, as obras do centro e, se você aprovar, as temporadas.</p>`,

  dupla(
    'O que faz voltar',
    'Um motivo para hoje, um para a semana e um para a temporada.',
    `${tab(
      ['Ritmo', 'Motivo', 'Tempo'],
      [
        ['<b>Hoje</b>', 'Coletar, três tarefas de cuidado e duas ajudas', '5 min'],
        ['<b>Semana</b>', 'Uma meta com a cidade, uma no bloco e uma com o esquadrão', '15 min'],
        ['<b>Temporada</b>', 'Trilha de 30 enfeites em 6 semanas, 5 por semana', 'Sem pressa'],
        ['<b>Longo prazo</b>', 'Bloco exemplar, coleções e a cidade virar Metrópole', 'Meses'],
      ],
      'curta',
    )}<h3>Avisos no celular</h3>${lista(['“Sua olaria terminou”, “Seu bloco precisa de água”, “Abriu uma faixa nova”.', 'No máximo dois por dia deste assunto, dentro do limite de 8 que já existe.'])}<h3>O que não vamos fazer</h3>${lista(
      ['Sequência que zera quando a pessoa falta.', 'Colheita que apodrece.', 'Pagar para pular a espera.'],
    )}`,
    ['t-metas', 'metas do dia, da semana e da temporada'],
  ),

  `${topo('Temporadas: todos os prédios entram na festa', 'Quatro por ano, com 6 semanas cada. Todas de graça.')}${tiras(
    [
      ['tprimavera', 'Primavera', 'Árvores floridas e canteiros'],
      ['tjunina', 'Festa junina', 'Bandeirinhas e fogueira'],
      ['tinverno', 'Inverno', 'Neve nos telhados e no chão'],
      ['tpatria', 'Semana da Nação', 'Bandeiras e balões'],
    ],
    'quatro',
  )}<p class="linhas">A decoração chega sozinha em todos os blocos e sai no fim. Quem preferir pode desligar no próprio bloco.</p>`,

  `${topo('A cidade inteira muda junto', 'Ruas, prédios do centro e blocos, ao mesmo tempo para todos.')}${cartoes(
    'g2 fases',
    [
      ['cprimavera', 'Primavera', 'Um arco de flores na praça do Governo.'],
      ['cjunina', 'Festa junina', 'A fogueira grande e cordões nas ruas.'],
      ['cinverno', 'Inverno', 'Neve na cidade toda e a árvore gigante.'],
      ['cpatria', 'Semana da Nação', 'A bandeira grande e balões.'],
    ],
  )}`,

  `${topo('30 enfeites em 6 semanas: Festa junina', 'Cinco por semana. O último de cada semana pede uma meta com a cidade.')}${quadro(
    'j',
    JUNINA.map((l, i) => [`Semana ${i + 1}`, l]),
    'cincoc',
  )}`,

  `${topo('As outras três trilhas', 'Também com 30 enfeites cada, cinco por semana.')}${tab(
    ['', ...Object.keys(TRILHAS)],
    TRILHAS.Primavera.map((_, i) => [`<b>${i + 1}ª semana</b>`, ...Object.values(TRILHAS).map((l) => l[i])]),
    'trilhas',
  )}${lado(
    lista([
      'As metas do dia e da semana dão os pontos da trilha.',
      'Quem joga três dias por semana consegue os 30.',
    ]),
    lista([
      'O enfeite que faltou volta no ano seguinte.',
      'Se a cidade cumprir a meta de todos, a praça ganha um monumento que fica.',
    ]),
  )}`,

  `${topo('Quem para de jogar não perde nada', 'E a cidade não fica cheia de blocos parados perto do centro.')}${tab(
    ['Tempo fora', 'O que acontece', 'O que não acontece'],
    [
      ['<b>1 a 6 dias</b>', 'O cuidado cai 8 pontos por dia', 'Nada some, e o que ficou pronto espera'],
      [
        '<b>7 dias</b>',
        'O bloco dorme: o cuidado para de cair e ele sai da média da cidade',
        'Não puxa o índice dos outros para baixo',
      ],
      [
        '<b>30 dias</b>',
        'O bloco vai inteiro para a borda, e o lugar fica para outra pessoa',
        'Nenhuma construção, estoque ou enfeite se perde',
      ],
      [
        '<b>Quando volta</b>',
        'Encontra um resumo, um kit de volta e uma mudança grátis para mais perto',
        'Não paga nada para reativar',
      ],
    ],
    'lim',
  )}<h3 class="esp">Por que não tirar o bloco</h3><p>As regras do projeto já dizem que ausência não é punida. E quem volta e encontra tudo no lugar tem mais motivo para ficar.</p>`,

  dupla(
    'A mudança sem perder nada',
    'O mesmo cuidado da troca do mapa de 50 × 50.',
    `<h3>O que vai junto</h3>${lista(['Casa e nível, obra em andamento e tempo que falta.', 'Empresas, etapas, estoque, produção, funcionários e anúncios.', 'Enfeites, saldo, medalhas e carreira.'])}<h3>Como será feita</h3>${lista(
      [
        'O jogo entra em manutenção e guarda uma cópia do mapa.',
        'Você vê a conferência antes: quantas casas, empresas e produções, uma por uma.',
        'Depois da troca, o jogo conta tudo de novo. Qualquer diferença desfaz a mudança.',
        'Os prédios públicos vão para o centro no nível em que estão.',
      ],
    )}<h3>Quem fica perto do centro</h3><p>Quem já joga escolhe tamanho e lugar primeiro. A ordem é a do cadastro.</p>`,
    ['t-mudanca', 'aviso de que o bloco está pronto'],
  ),

  `${topo('O dinheiro da cidade', 'As contas de uma pessoa, com os valores de exemplo deste plano.')}${tab(
    ['Conta', 'Valor', 'O que significa'],
    [
      ['<b>Terreno médio</b>', `Đ${N(TAMANHOS[1][3])}`, 'Vai para o Tesouro, e volta inteiro na venda'],
      [
        '<b>Terreno grande</b>',
        `Đ${N(TAMANHOS[2][3])}`,
        `Em ${PARTES} partes, em cerca de um mês. Também volta na venda`,
      ],
      [
        '<b>Horta, olaria, ateliê e lojinha</b>',
        'Đ1.350',
        'Também vai para o Tesouro. Os Đ500 iniciais pagam o primeiro dia',
      ],
      [
        '<b>O bloco devolve, no máximo</b>',
        `Đ${DIA_D} por dia`,
        'Igual nos três tamanhos, para o grande não virar máquina de dinheiro',
      ],
      [
        '<b>500 pessoas no máximo</b>',
        `Đ${N(DIA_D * 500)} por dia`,
        'É o pior caso para o Tesouro. O simulador diz se ele aguenta antes de ligar',
      ],
    ],
    'curta',
  )}${lado(
    `<h3>O que protege a economia</h3>${lista([`O bloco tem o próprio limite: Đ${DIA_D} por dia, somado aos Đ300 do teto.`, 'Tijolo, muda e tinta não se vendem.', 'Não existe compra com dinheiro real.'])}`,
    `<h3>Antes de ligar</h3>${lista(['Simular 90 dias com 50 e com 500 pessoas, já com os salários das carreiras.', 'O bloco não paga IPI. As empresas continuam com os impostos de hoje.', 'A casa simples do kit, que hoje custa Đ500, sai de graça para quem chega.', 'Todos os valores ficam em Configuração.'])}`,
  )}`,

  `${topo('Aproximar ou tocar para baixar?', 'Os dois. O celular forte carrega ao chegar perto, e o simples carrega quando a pessoa toca.')}${tab(
    ['Jeito', 'O que é bom', 'O que é ruim'],
    [
      [
        '<b>Só aproximar, com cópia pronta no servidor</b>',
        'Não pede nada à pessoa. O mapa parece um só',
        'Celular simples trava quando muitos blocos aparecem',
      ],
      [
        '<b>Só tocar para baixar</b>',
        'Leve em qualquer celular',
        'Quem tem celular bom vê uma cidade apagada e precisa tocar o tempo todo',
      ],
      [
        '<b>Os dois, e o jogo escolhe</b> <span class="selo">Recomendado</span>',
        'Cada celular recebe o que aguenta, sem a pessoa configurar nada',
        'Precisa de teste nos dois tipos de aparelho',
      ],
    ],
    'lim',
  )}${lado(
    `<h3>O que pesa de verdade</h3>${lista([
      'Baixar é quase nada: um bloco médio cheio dá uns 500 bytes, e um grande, perto de 1 KB. Os prédios já vêm dentro do app.',
      `O que trava é <b>desenhar</b>. Um bloco médio completo pede ${Math.round(PESO.medio / PESO.silhueta)} vezes mais do celular do que uma silhueta.`,
    ])}`,
    `<h3>O que a cópia no servidor resolve</h3>${lista([
      'O servidor deixa cada bloco pronto para entrega e só refaz quando o dono muda algo.',
      'O celular guarda os blocos que já viu e só pede os que mudaram.',
      'Ajuda a abrir mais rápido, mas não alivia o desenho. Por isso não basta sozinha.',
    ])}`,
  )}`,

  dupla(
    'O mesmo mapa em dois celulares',
    'O bloco da pessoa aparece sempre completo. O que muda são os dos outros.',
    `${tab(
      ['', 'Forte', 'Simples'],
      [
        ['<b>Seu bloco</b>', 'Completo', 'Completo'],
        ['<b>Quem você segue</b>', 'Aparece ao chegar perto', 'Aparece ao tocar'],
        ['<b>Ao mesmo tempo</b>', 'Os mais perto, até o limite', 'Você e 1 vizinho'],
        ['<b>Resto do mapa</b>', 'Silhueta', 'Silhueta'],
        ['<b>Limite do desenho</b>', '150 mil', '100 mil'],
      ],
      'curta',
    )}<h3>Como o jogo escolhe</h3>${lista([
      'Ele mede se o movimento está fluido. O mapa de hoje já faz essa conta para as animações.',
      'Se começar a travar, passa para o leve sozinho e avisa.',
      'Com pouca bateria, também fica no leve.',
    ])}<p class="linhas">Em triângulos: o pequeno pesa 3 mil, o médio 17 mil e o grande 62 mil. No grande, as partes longe da tela também viram silhueta.</p>`,
    ['t-forte', 'o mapa num celular forte, com os blocos vizinhos completos', 'Celular forte'],
    ['t-leve', 'o mapa num celular simples, com o botão Mostrar este bloco', 'Celular simples'],
  ),

  `${topo('No celular forte, a cidade acompanha você', 'Ficam completos o seu bloco e os que estão mais perto de você.')}${cartoes(
    'g3 perto',
    [
      ['perto-1', '1. No seu bloco', 'Você e os vizinhos em volta.'],
      ['perto-2', '2. Uma rua depois', 'Os da frente já apareceram, e os de trás viram silhueta.'],
      ['perto-3', '3. Duas ruas depois', 'O seu continua pronto para a volta.'],
    ],
  )}${lado(
    lista([
      'O bloco seguinte é buscado enquanto você anda, antes de aparecer na tela.',
      'Neste desenho, a pessoa segue todos os vizinhos.',
    ]),
    lista([
      'Sem internet por um instante, vale a cópia guardada no celular.',
      'As ruas também ganham uma versão simples de longe. Sem isso, as cenas acima chegam a 170 mil.',
    ]),
  )}`,

  `<div class="item f1"><div>${topo('Seu celular não é a medida', 'O S25 Ultra aguenta tudo, então ele esconde o problema de quem tem um celular simples.')}<h3 class="esp">Como não errar por isso</h3>${lista(
    [
      '<b>Teste nos dois.</b> A etapa 1 só vai ao ar depois de rodar bem num Android simples, de verdade.',
      '<b>Você vê o mapa leve no seu.</b> Em Configurações, escolha <b>Leve</b> e use o jogo como os outros usam.',
      '<b>O jogo conta.</b> Um painel seu mostra quantos celulares ficaram no completo e quantos caíram no leve, sem dizer de quem são.',
      '<b>Os números se ajustam.</b> Se muita gente cair no leve, baixamos o limite de blocos completos, sem versão nova do app.',
    ],
  )}<h3>O que precisamos de você</h3><p>Um celular simples emprestado por um dia, ou dois jogadores com aparelho antigo que topem testar. Serve um com 3 ou 4 GB de memória.</p><h3>Escolha à mão</h3><p>Quem quiser manda: Completo ou Leve vale até a pessoa trocar.</p></div><figure>${img('t-ajuste', 'Tela de configuração do mapa', 'fone')}</figure></div>`,

  `<div class="item f1"><div>${topo('Quem você segue continua valendo', 'Seguir diz quem você pode ver. A distância e o celular dizem quando aparece.')}${img('silhueta', 'Dois blocos completos no meio de silhuetas', 'larga silh')}${tab(
    ['Bloco', 'O que aparece'],
    [
      ['<b>O seu, sempre</b>', 'Completo, com gente e animação'],
      ['<b>De quem você segue, por perto</b>', 'Completo ao chegar, ou ao tocar no celular simples'],
      ['<b>De quem você não segue</b>', 'Só a silhueta, com o botão Pedir para seguir'],
      ['<b>O centro e a costa</b>', 'Para todos, quando você está perto deles'],
    ],
    'curta',
  )}${lista([
    'O dono aceita o pedido, ou liga o aceite automático. Quem você já segue no Feed entra direto.',
  ])}</div><figure>${img('t-seguir', 'Tela com o botão Pedir para seguir', 'fone')}</figure></div>`,

  `${topo('O caminho em sete etapas', 'Cada uma vai ao ar sozinha e já melhora o jogo.')}${cartoes(
    'g4 rota',
    [
      ['centro', '1. Cidade nova', 'Centro, costa, quadras, mapa leve e a mudança.'],
      ['bloco-2', '2. Meu bloco', 'Três tamanhos, troca, construções e coleta.'],
      ['bonito', '3. Dois índices', 'Cuidado, Saúde e a média da cidade.'],
      ['visita', '4. Visitas', 'Seguir, curtir, ajudar e escolher quem entra.'],
      ['e-colonial', '5. Personalização', 'Estilos, cores, coleções e foto para o Feed.'],
      ['s-junina', '6. Metas e temporadas', 'Dia, semana, trilha e enfeites.'],
      ['cresce-3', '7. Cidade grande', 'Bloco da semana, monumentos e ajustes para 500 pessoas.'],
    ],
  )}`,

  `${topo('O roadmap em detalhe', 'Uma por vez: programar, simular, você testar, corrigir as falhas e só então a próxima.')}${tab(
    ['', 'Etapa', 'Depende de', 'Tamanho', 'Só avança quando'],
    [
      [
        1,
        'Cidade nova',
        'Nada',
        'Grande',
        'Todas as casas, empresas e produções conferem, e o mapa roda bem num celular simples',
      ],
      [
        2,
        'Meu bloco',
        '1',
        'Grande',
        'A simulação de 90 dias fecha, e vender e comprar não perde nem cria nada',
      ],
      [3, 'Dois índices', '2', 'Média', 'O efeito na produção fica dentro do previsto na simulação'],
      [4, 'Visitas', '2 e 3', 'Média', 'Ninguém consegue ganhar além do limite, nem ver nome escondido'],
      [5, 'Personalização', '2', 'Média', 'O bloco decorado abre tão rápido quanto antes'],
      [
        6,
        'Metas e temporadas',
        '3, 4 e 5',
        'Média',
        'Mais gente volta na semana seguinte do que antes da etapa',
      ],
      [7, 'Cidade grande', 'Todas', 'Média', 'Teste com 500 blocos cheios no celular'],
    ],
    'etapas',
  )}<p class="linhas esp">A etapa 1 muda o mapa de todos. As outras nascem desligadas, e você liga quando quiser. Cada envio ao ar pede a sua autorização.</p>`,

  `${topo('Como saber se deu certo', 'Medir o jogo de hoje por 14 dias antes da etapa 1, para ter com o que comparar.')}${tab(
    ['Pergunta', 'O que medir', 'Sinal de alerta'],
    [
      [
        '<b>As pessoas voltam?</b>',
        'Quem volta no dia seguinte, em 7 e em 30 dias',
        'Menos gente do que na medição inicial',
      ],
      ['<b>O começo prende?</b>', 'Quem constrói e coleta no primeiro dia', 'Menos da metade dos novatos'],
      [
        '<b>O tamanho agrada?</b>',
        'Quantos escolhem cada um e quantos trocam',
        'Muita gente no grande com o bloco largado',
      ],
      [
        '<b>As visitas acontecem?</b>',
        'Ajudas por pessoa e blocos que nunca receberam visita',
        'Sempre os mesmos blocos visitados',
      ],
      [
        '<b>A cidade continua coletiva?</b>',
        'Pessoas que ajudam nas obras do centro',
        'Queda depois que os blocos chegarem',
      ],
      [
        '<b>A economia aguenta?</b>',
        'Đ que entra e sai do Tesouro por dia',
        'Saída maior do que a da simulação',
      ],
    ],
    'lim',
  )}`,

  `${topo('Riscos e como cuidar deles', 'O que pode dar errado, na ordem em que me preocupa.')}${tab(
    ['Risco', 'Como cuidar'],
    [
      [
        '<b>Cada um se fecha no próprio bloco</b>',
        'Meta da semana ligada ao centro, e índice da cidade que rende para todos',
      ],
      [
        '<b>O celular simples não aguenta</b>',
        'Mapa leve e silhuetas desde a primeira etapa, e teste num aparelho simples de verdade',
      ],
      [
        '<b>Perder algo na mudança</b>',
        'Cópia do mapa, conferência antes e depois, e volta automática se algo não bater',
      ],
      [
        '<b>Quem chega só vê silhuetas</b>',
        'O centro aparece completo, e o jogo sugere três blocos com aceite automático para seguir no primeiro dia',
      ],
      [
        '<b>Gente demais no grande, sem cuidar</b>',
        'O jogo pergunta o tempo disponível antes, e trocar para um menor devolve o dinheiro',
      ],
      [
        '<b>Cidade vazia ou espalhada</b>',
        'Faixas que só abrem com 80% de ocupação, e os atalhos Meu bloco e Centro',
      ],
      [
        '<b>Contas falsas para ajudar a si mesmo</b>',
        'Prêmio pequeno, uma ajuda por bloco por dia e materiais que não se vendem',
      ],
      ['<b>Virar obrigação</b>', 'Nada estraga, nada zera, e 5 minutos por dia bastam'],
      ['<b>Cópia do Tapped Out</b>', 'Só o ritmo serve de inspiração. Desenhos, nomes e textos são nossos'],
    ],
    'risco',
  )}`,

  `${topo('O que preciso que você confirme', 'Os seis primeiros são novos. Os outros vêm das versões anteriores. Se concordar com tudo, basta dizer isso.')}${tab(
    ['Assunto', 'Recomendação', 'Resposta'],
    [
      ['1. Medida dos blocos', 'Em lotes: 2, 9 e 150 lotes.'],
      [
        '2. Preços',
        `Pequeno grátis, médio Đ${N(TAMANHOS[1][3])}, grande Đ${N(TAMANHOS[2][3])} em ${PARTES} partes de Đ${N(PARTE_D)}.`,
      ],
      ['3. Venda', 'O Estado devolve tudo o que foi pago pelo terreno.'],
      ['4. Na troca', 'Prédios, empresa e estoque vão juntos. O que não couber fica no depósito.'],
      ['5. Limite de trocas', 'Uma a cada 7 dias, e só com o Estado.'],
      ['6. Quem já joga', 'Médio de graça, ou Đ300 de desconto no grande.'],
      ['7. Temporadas', 'Quatro por ano, de 6 semanas, com 30 enfeites cada, grátis.'],
      ['8. Porto e aeroporto', 'O tamanho aumenta sozinho e é só visual.'],
      ['9. Pedido para seguir', 'O dono aceita, ou liga o aceite automático.'],
      ['10. Preço dos estilos', '1 tinta por prédio, ou 4 no bloco inteiro.'],
      ['11. Carregamento', 'Aproximar no celular forte, tocar no simples.'],
    ].map((d) => [...d, '<span class="cx"></span>Concordo &nbsp;&nbsp; <span class="cx"></span>Mudar']),
    'dec aperto',
  )}<p class="linhas esp">Continua valendo o que você já aprovou: materiais, queda do cuidado, 5% na empresa, Saúde 70/30, Đ${DIA_D} por dia fora do teto e uma etapa por vez.</p>`,
];

await grava(
  'Uma cidade, um bloco para cada cidadão',
  'Uma cidade, um bloco para cada cidadão · versão 4 · 01/01/2027',
  paginas,
);
