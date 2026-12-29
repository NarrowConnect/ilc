/* global console, document, process */
// PDF do plano da cidade com um bloco por cidadão (doc 58): node scripts/prototipos/pdf-blocos.mjs <pasta das imagens> <saída.pdf>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  cabem,
  COSTA,
  DIA_D,
  ENFEITES,
  EXEMPLO,
  JUNINA,
  NOTA,
  PARCELAS,
  SAUDE,
  SAUDE_CIDADE,
  SOMA,
  SOMA_T,
  TIJOLOS,
  TOTAL_D,
  TOTAL_T,
  TRILHAS,
} from './textos-blocos.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = path.join(import.meta.dirname, '../..');
const [pasta, saida] = process.argv.slice(2);
const fontes = `${raiz}/apps/web/node_modules/@fontsource-variable/archivo/files`;
const font = fs
  .readdirSync(fontes)
  .filter((f) => /latin(-ext)?-wdth-normal/.test(f))
  .map(
    (f) =>
      `@font-face{font-family:A;font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${fs.readFileSync(`${fontes}/${f}`).toString('base64')}) format('woff2');${/ext/.test(f) ? 'unicode-range:U+0100-02FF,U+1E00-1EFF' : ''}}`,
  )
  .join('');
const img = (n, alt, c = '') =>
  `<img class="${c}" alt="${alt}" src="data:image/jpeg;base64,${fs.readFileSync(`${pasta}/${n}.jpg`).toString('base64')}">`;
const lista = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const tab = (cab, linhas, c = '') =>
  `<table class="${c}"><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr>${linhas.map((l) => `<tr>${l.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const topo = (t, s) => `<h2>${t}</h2><p class="sub">${s}</p>`;
const dupla = (titulo, sub, corpo, ...t) =>
  `<div class="item f${t.length}"><div>${topo(titulo, sub)}${corpo}</div>${t.map(([n, a, l]) => `<figure>${img(n, a, 'fone')}${l ? `<figcaption>${l}</figcaption>` : ''}</figure>`).join('')}</div>`;
const cartoes = (c, l) =>
  `<div class="${c}">${l.map(([f, n, t]) => `<div>${img(f, n)}<p><b>${n}</b>${t ? `<br>${t}` : ''}</p></div>`).join('')}</div>`;
const N = (v) => v.toLocaleString('pt-BR', { useGrouping: 'always' });
const lado = (a, b) => `<div class="g2 regras"><div>${a}</div><div>${b}</div></div>`;

/** Tiras largas com o nome ao lado. */
const tiras = (l, c = '') =>
  `<div class="tiras ${c}">${l.map(([f, n, t]) => `<div><p><b>${n}</b>${t ? `<br>${t}` : ''}</p>${img(f, n)}</div>`).join('')}</div>`;
const PREDIOS =
  'Da esquerda para a direita: casa, empresa, lojinha, olaria, ateliê, postinho, escolinha e horta.';
/** Fileiras de miniaturas com um título à esquerda. */
const quadro = (pre, l, c) =>
  `<div class="quadro ${c}">${l.map(([t, x]) => `<h3>${t}</h3>${x.map(([f, n]) => `<figure>${img(`${pre}-${f}`, n)}<figcaption>${n}</figcaption></figure>`).join('')}`).join('')}</div>`;

const paginas = [
  `<div class="capa">${img('capa', 'A cidade nova: o centro de todos, as ilhas dos cidadãos em volta ligadas por pontes, o aeroporto e o porto na costa')}<div><h1>Uma cidade, um bloco para cada cidadão</h1><p class="sub">O centro é de todos, cada pessoa cuida da própria ilha, e pontes ligam tudo. É um plano para você aprovar ou mudar: nada disto está no jogo ainda.</p></div></div>`,

  `${topo('O que você já decidiu', 'Suas respostas e comentários de 29/12/2026. O plano inteiro parte deles.')}${tab(
    ['Assunto', 'Decisão'],
    [
      ['Centro da cidade', '4 × 2 quadras, com lugar para pesquisas e construções futuras'],
      ['Bloco de cada um', 'Uma quadra inteira, de 9 × 9 lotes, de graça, <b>agora numa ilha só dela</b>'],
      ['Ligação entre os blocos', '<b>Pontes estaiadas, com água separando um jogador do outro</b>'],
      ['Crescimento', 'O bloco abre aos poucos, e o mapa ganha blocos quando entra gente'],
      ['Índices', 'Dois níveis: o bloco de cada um e a cidade'],
      ['Casas e empresas de hoje', 'Vão inteiras para o bloco do dono. Ninguém perde nada'],
      [
        'Venda e ausência',
        'O bloco não se vende nem se perde. Depois de 30 dias fora, ele vai para a borda, com tudo guardado',
      ],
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
      ['cresce-2', 'A cidade cresce com gente', 'Cada pessoa nova ocupa uma ilha, e abre uma ponte.'],
    ],
  )}<h3 class="esp">O ciclo que faz a pessoa voltar</h3><p class="ciclo"><b>Coletar</b><i></i><b>Cuidar</b><i></i><b>Construir</b><i></i><b>Abrir parcela</b><i></i><b>Mostrar e visitar</b></p><p>Cada volta leva de 2 a 5 minutos. A vista muda um pouco a cada dia, no bloco e na cidade.</p>`,

  `${topo('O que muda em relação a hoje', 'O jogo atual já tem muita coisa pronta. O plano aproveita quase tudo.')}${tab(
    ['Assunto', 'Hoje', 'Com o plano'],
    [
      [
        '<b>Mapa</b>',
        '50 × 50 lotes, com prédios públicos espalhados',
        'O centro numa ilha grande e uma ilha por cidadão, com pontes',
      ],
      ['<b>Terreno</b>', '1 lote por pessoa', '81 lotes por pessoa, abertos em nove partes'],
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

  `<div class="larg">${topo('A cidade vista de cima', `Neste desenho, o centro e três faixas de ilhas: ${cabem(3)} lugares para cidadãos.`)}${img('planta', 'Mapa visto de cima, com as oito quadras do centro numeradas')}<p class="linhas"><b>1</b> Governo · <b>2</b> Ministérios e segurança · <b>3</b> Educação · <b>4</b> Pesquisas · <b>5</b> Lazer e jogos · <b>6</b> Saúde e saneamento · <b>7</b> Economia e transporte · <b>8</b> Construções futuras</p></div>`,

  `<div class="larg c2">${topo('Cada cidadão tem a sua ilha', 'Água dos quatro lados e uma ponte estaiada para cada vizinho, como em Nova York.')}${img('ponte', 'Duas ilhas vizinhas ligadas por uma ponte estaiada')}${lado(
    lista([
      'A ilha guarda o bloco de 9 × 9 lotes, com a rua e a praia em volta. Nada do que você aprovou muda por dentro.',
      'A água tem 5 lotes de largura. Dá para ver onde acaba um jogador e começa o outro.',
    ]),
    lista([
      'As pontes são da cidade: ninguém paga, fecha ou derruba.',
      'As pontes do centro são maiores, com duas torres. O porto e o aeroporto ficam na ilha da costa.',
    ]),
  )}</div>`,

  `${topo('Chegou um vizinho, abre uma ponte', 'A ligação aparece com as pessoas, e a cidade nunca mostra uma ponte para o nada.')}${cartoes(
    'g3 abre',
    [
      ['abre-1', '1. Ilha vaga', 'Só árvores, sem rua e sem ponte.'],
      ['abre-2', '2. Alguém chegou', 'A ilha ganha a casa do kit, e a ponte entra em obra.'],
      ['abre-3', '3. Ponte aberta', 'No dia seguinte dá para atravessar e visitar.'],
    ],
  )}${lado(
    lista([
      'Os vizinhos das duas pontas recebem o aviso da inauguração.',
      'Quem fica 30 dias fora vai com a ilha para a borda. O lugar vira ilha vaga até chegar outra pessoa.',
    ]),
    lista([
      'Com a água, o mapa fica cerca de 70% mais comprido para cada lado.',
      'Por isso entram dois atalhos: <b>Minha ilha</b> e <b>Centro</b>, sempre à mão.',
    ]),
  )}`,

  `<div class="larg c2">${topo('As ilhas têm vida', 'Carros vão e vêm pelas pontes, e os moradores andam pelo bloco de cada um.')}${img('vida', 'Ilhas com moradores andando e carros nas ruas e na ponte')}${lado(
    lista([
      'Os moradores saem de casa, passeiam na pracinha e trabalham na horta e na empresa.',
      'Quanto mais a ilha evolui, mais gente e carros. Largada, ela fica vazia.',
    ]),
    lista([
      'Carros atravessam as pontes, a pé também dá para cruzar, e barcos passam embaixo.',
      'No mapa leve, a sua ilha continua viva, com menos gente. Silhuetas não têm movimento.',
    ]),
  )}</div>`,

  `<div class="larg c2">${topo('O centro 4 × 2', 'Todos os prédios públicos de hoje, juntos e com folga.')}${img('centro', 'As oito quadras do centro com os nomes')}${lado(
    lista([
      'São 8 quadras e 648 lotes. Os prédios de hoje e as obras previstas ocupam 242, cerca de 37%.',
      'As quadras 4 e 8 guardam o espaço das pesquisas e das próximas obras.',
    ]),
    lista([
      'Os mini jogos continuam dentro dos prédios de sempre.',
      'A praça do Governo vira a vitrine da cidade: obra em andamento, placas de quem ajudou e bloco da semana.',
    ]),
  )}</div>`,

  `<div class="larg c2 costa">${topo('Porto e aeroporto ficam na costa', 'Fora do centro, como você pediu, e sempre perto dele.')}${img('costa', 'Aeroporto e porto na costa, com a cidade atrás')}${lado(
    `<h3>Como fica</h3>${lista(['Os três níveis, os navios, os aviões, o trem e os pedidos continuam.', 'Os dois aumentam junto com a cidade, como mostra a próxima página.', 'A estação de trem e as turbinas também ficam na faixa da costa.'])}`,
    `<h3>O que isso muda no mapa</h3>${lista(['A costa é uma ilha comprida ao sul, com duas pontes para o centro. A cidade cresce para os outros três lados.', 'Sem isso, o porto teria de mudar de lugar cada vez que a cidade crescesse.'])}`,
  )}</div>`,

  `${topo('O porto e o aeroporto crescem com a cidade', 'Cada marco de faixas abre um tamanho novo, e a obra aparece no mapa de todos.')}${tiras(
    COSTA.map(([n, p, a], i) => [
      `costa-${i + 1}`,
      `${n} ${n > 1 ? 'faixas' : 'faixa'}, ${cabem(n)} pessoas`,
      `${p}. ${a}`,
    ]),
    'mar',
  )}${lado(
    lista([
      'A ilha da costa estica: o aeroporto para um lado e o porto para o outro. Nada sai do lugar.',
      'O tamanho vem sozinho, sem custo para ninguém.',
    ]),
    lista([
      'Os níveis I, II e III continuam por pesquisa e obra. São eles que mudam os aviões e quanto o porto compra.',
      'O tamanho é só visual, para não gastar o caixa do porto mais rápido.',
    ]),
  )}`,

  `${topo('A cidade cresce com as pessoas', 'Quando 80% das ilhas têm dono, abre uma faixa nova na borda.')}${cartoes(
    'g3 cresce',
    [
      ['cresce-1', '1 faixa', `${cabem(1)} cidadãos`],
      ['cresce-2', '3 faixas', `${cabem(3)} cidadãos`],
      ['cresce-3', '5 faixas', `${cabem(5)} cidadãos`],
    ],
  )}${lado(
    tab(
      ['Faixas', 'Ilhas', 'De lado a lado'],
      [1, 3, 5, 8, 11, 15].map((n) => [n, N(cabem(n)), `${3 + 2 * n} × ${2 + n} ilhas`]),
      'curta',
    ),
    `<h3>Como funciona</h3>${lista([
      'Quem chega ganha a ilha livre mais perto do centro, ou ao lado de um amigo.',
      'Ilha sem dono fica verde, com árvores, à espera de alguém.',
      `Com 15 faixas cabem ${cabem(15)} pessoas, acima da meta de 500.`,
      'A faixa nova vira notícia: avião com faixa e post do governo.',
    ])}`,
  )}`,

  `${topo('Cada um por si e todos juntos', 'Os limites que deixam a pessoa livre sem estragar a cidade dos outros.')}${tab(
    ['Quem', 'Pode', 'Não pode'],
    [
      [
        '<b>Dono do bloco</b>',
        'Construir, mover, decorar, cuidar, coletar e escolher quem vê o nome dele',
        'Construir fora da ilha ou fechar a ponte',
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

  `<div class="item f1 parc"><div>${topo('O bloco por dentro', 'Nove parcelas de 3 × 3 lotes. Duas já vêm abertas.')}<div class="dentro">${img('parcelas', 'Bloco visto de cima com as nove parcelas numeradas')}${tab(
    ['Parcela', 'Đ', 'Tijolos', 'Obra'],
    [
      ['1 e 2', 'Grátis', '', 'Já abertas'],
      ...PARCELAS.map(([d, t, h], i) => [`${i + 3}ª`, N(d), t, `${h} h`]),
      ['<b>Total</b>', `<b>${N(TOTAL_D)}</b>`, `<b>${TOTAL_T}</b>`, ''],
    ],
    'curta',
  )}</div>${lista([
    'A parcela fechada é mato com cerca. Abrir limpa o terreno.',
    'Quem chega ganha um kit com a casa simples e 10 tijolos. Dá para abrir a terceira parcela no primeiro dia.',
    'Dentro do que está aberto, tudo pode mudar de lugar, de graça.',
    `Coletando duas vezes por dia, o bloco inteiro abre em cerca de um mês.`,
  ])}</div><figure>${img('t-parcela', 'Tela para abrir uma parcela', 'fone')}</figure></div>`,

  `${topo('O bloco evolui aos olhos de todos', 'O mesmo bloco em quatro fases. A fase nunca volta.')}${cartoes(
    'g2 fases',
    [
      ['bloco-1', 'Sítio', '2 ou 3 parcelas. A casa, a empresa e muito mato.'],
      ['bloco-2', 'Vila', '4 ou 5 parcelas. Horta e pracinha.'],
      ['bloco-3', 'Bairro', '6 a 8 parcelas. Olaria, ateliê e postinho.'],
      ['bloco-4', 'Minicidade', 'As 9 parcelas. Pomar, lojinha e empresa completa.'],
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
    )}<h3>Para que serve</h3>${lista(['<b>Tijolos</b> abrem parcelas e fazem prédios.', '<b>Mudas</b> fazem jardins e árvores.', '<b>Tintas</b> mudam estilos e cores.'])}<h3>O cuidado</h3>${lista(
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
    `<h3>O que sobe</h3>${lista(['Regar, limpar e consertar: três tarefas por dia, 5 pontos cada uma.', 'Ajuda de visitante: 2 pontos, até 5 ajudas por dia.'])}`,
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
      ['e-moderno', 'Moderno', 'Fase Bairro'],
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

  `${topo('Os primeiros 30 dias de um jogador', 'Sempre existe um próximo passo perto. Conta para quem coleta duas vezes por dia.')}${tab(
    ['Quando', 'O que acontece', 'O que a pessoa sente'],
    [
      [
        '<b>10 primeiros minutos</b>',
        'Ganha o bloco, põe a casa do kit, faz a olaria e abre a terceira parcela',
        'Isto aqui é meu',
      ],
      ['<b>Fim do dia 1</b>', 'Primeira coleta na horta e na olaria', 'Já rendeu'],
      ['<b>Dia 3</b>', 'Quarta parcela: o bloco vira Vila', 'Cresceu, e deu para ver'],
      ['<b>Semana 1</b>', 'Quinta parcela, primeiras visitas e primeira ajuda recebida', 'Tem gente aqui'],
      [
        '<b>Semana 2</b>',
        'Sexta parcela: o bloco vira Bairro. Ateliê e o primeiro estilo',
        'Ficou com a minha cara',
      ],
      ['<b>Semana 3</b>', 'Sétima e oitava parcelas', 'O meu está entre os bonitos'],
      ['<b>Dia 30</b>', 'Nona parcela em obra: o bloco vira Minicidade', 'Consegui'],
    ],
    'jornada',
  )}<p class="linhas esp">Depois da nona parcela continuam as temporadas, as coleções, os estilos e as obras do centro.</p>`,

  dupla(
    'O que faz voltar',
    'Um motivo para hoje, um para a semana e um para a temporada.',
    `${tab(
      ['Ritmo', 'Motivo', 'Tempo'],
      [
        ['<b>Hoje</b>', 'Coletar, três tarefas de cuidado e duas ajudas', '5 min'],
        ['<b>Semana</b>', 'Uma meta com a cidade, uma no bloco e uma com o esquadrão', '15 min'],
        ['<b>Temporada</b>', 'Trilha de 30 enfeites em 6 semanas, 5 por semana', 'Sem pressa'],
        ['<b>Longo prazo</b>', 'Minicidade, coleções e a cidade virar Metrópole', 'Meses'],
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
    )}<h3>Quem fica perto do centro</h3><p>Quem já joga escolhe primeiro. A ordem é a do cadastro.</p>`,
    ['t-mudanca', 'aviso de que o bloco está pronto'],
  ),

  `${topo('O dinheiro da cidade', 'As contas de uma pessoa, com os valores de exemplo deste plano.')}${tab(
    ['Conta', 'Valor', 'O que significa'],
    [
      ['<b>Abrir as nove parcelas</b>', `Đ${N(TOTAL_D)}`, 'Vai para o Tesouro, em cerca de um mês'],
      [
        '<b>Horta, olaria, ateliê e lojinha</b>',
        'Đ1.350',
        'Também vai para o Tesouro. Os Đ500 iniciais pagam o primeiro dia',
      ],
      [
        '<b>O bloco devolve, no máximo</b>',
        `Đ${DIA_D} por dia`,
        `Leva ${Math.round((TOTAL_D + 1350) / DIA_D)} dias para devolver o que a pessoa pagou`,
      ],
      [
        '<b>500 pessoas no máximo</b>',
        `Đ${N(DIA_D * 500)} por dia`,
        'É o pior caso para o Tesouro. O simulador diz se ele aguenta antes de ligar',
      ],
    ],
    'lim',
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
        'Celular simples trava quando muitas ilhas aparecem',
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
      'Baixar é quase nada: uma ilha cheia dá uns 500 bytes, e a lista de 555 ilhas, uns 6 KB. Os prédios já vêm dentro do app.',
      'O que trava é <b>desenhar</b>. Uma ilha completa pede 175 vezes mais do celular do que uma silhueta.',
    ])}`,
    `<h3>O que a cópia no servidor resolve</h3>${lista([
      'O servidor deixa cada ilha pronta para entrega e só refaz quando o dono muda algo.',
      'O celular guarda as ilhas que já viu e só pede as que mudaram.',
      'Ela abre mais rápido, mas não alivia o desenho. Por isso não basta sozinha.',
    ])}`,
  )}`,

  dupla(
    'O mesmo mapa em dois celulares',
    'A ilha da pessoa aparece sempre completa. O que muda são as dos outros.',
    `${tab(
      ['', 'Forte', 'Simples'],
      [
        ['<b>Sua ilha</b>', 'Completa', 'Completa'],
        ['<b>Quem você segue</b>', 'Aparece ao chegar perto', 'Aparece ao tocar'],
        ['<b>Ao mesmo tempo</b>', 'Você e 4 vizinhos', 'Você e 1 vizinho'],
        ['<b>Resto do mapa</b>', 'Silhueta', 'Silhueta'],
        ['<b>Peso no desenho</b>', '117 mil', '27 mil, ou 48 mil com 1 aberta'],
      ],
      'curta',
    )}<h3>Como o jogo escolhe</h3>${lista([
      'Ele mede se o movimento está fluido. O mapa de hoje já faz essa conta para as animações.',
      'Se começar a travar, passa para o leve sozinho e avisa.',
      'Com pouca bateria, também fica no leve.',
    ])}<p class="linhas">O peso é em triângulos, a medida do desenho 3D. O limite do projeto é 150 mil.</p>`,
    ['t-forte', 'o mapa num celular forte, com as ilhas vizinhas completas', 'Celular forte'],
    ['t-leve', 'o mapa num celular simples, com o botão Mostrar esta ilha', 'Celular simples'],
  ),

  `${topo('No celular forte, a cidade acompanha você', 'As ilhas completas são sempre a sua, aquela em que você está e as ligadas a ela.')}${cartoes(
    'g3 perto',
    [
      ['perto-1', '1. Na sua ilha', 'Você e os quatro vizinhos.'],
      ['perto-2', '2. Uma ponte depois', 'As da frente já apareceram, e as de trás viram silhueta.'],
      ['perto-3', '3. Duas pontes depois', 'A sua continua pronta para a volta.'],
    ],
  )}${lado(
    lista([
      'A ilha seguinte é buscada enquanto você atravessa. A água dá tempo de ela chegar.',
      'Neste desenho, a pessoa segue todos os vizinhos.',
    ]),
    lista([
      'Sem internet por um instante, vale a cópia guardada no celular.',
      'De longe, cada ponte também fica simples: 132 triângulos, contra 888 de perto.',
    ]),
  )}`,

  `<div class="item f1"><div>${topo('Seu celular não é a medida', 'O S25 Ultra aguenta tudo, então ele esconde o problema de quem tem um celular simples.')}<h3 class="esp">Como não errar por isso</h3>${lista(
    [
      '<b>Teste nos dois.</b> A etapa 1 só vai ao ar depois de rodar bem num Android simples, de verdade.',
      '<b>Você vê o mapa leve no seu.</b> Em Configurações, escolha <b>Leve</b> e use o jogo como os outros usam.',
      '<b>O jogo conta.</b> Um painel seu mostra quantos celulares ficaram no completo e quantos caíram no leve, sem dizer de quem são.',
      '<b>Os números se ajustam.</b> Se muita gente cair no leve, baixamos de 4 vizinhos para 2, sem versão nova do app.',
    ],
  )}<h3>O que precisamos de você</h3><p>Um celular simples emprestado por um dia, ou dois jogadores com aparelho antigo que topem testar. Serve um com 3 ou 4 GB de memória.</p><h3>Escolha à mão</h3><p>Quem quiser manda: Completo ou Leve vale até a pessoa trocar.</p></div><figure>${img('t-ajuste', 'Tela de configuração do mapa', 'fone')}</figure></div>`,

  `<div class="item f1"><div>${topo('Quem você segue continua valendo', 'Seguir diz quem você pode ver. A distância e o celular dizem quando aparece.')}${img('silhueta', 'Duas ilhas completas no meio de silhuetas', 'larga silh')}${tab(
    ['Ilha', 'O que aparece'],
    [
      ['<b>A sua, sempre</b>', 'Completa, com gente e animação'],
      ['<b>De quem você segue, por perto</b>', 'Completa ao chegar, ou ao tocar no celular simples'],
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
      ['centro', '1. Cidade nova', 'Centro, costa, ilhas, pontes, mapa leve e a mudança.'],
      ['bloco-2', '2. Meu bloco', 'Parcelas, construções e coleta.'],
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
        'A simulação de 90 dias fecha, e a maioria abre a terceira parcela no primeiro dia',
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
      [
        '<b>O começo prende?</b>',
        'Quem abre a terceira parcela no primeiro dia',
        'Menos da metade dos novatos',
      ],
      ['<b>O bloco evolui?</b>', 'Parcelas abertas por semana', 'Muita gente parada na mesma parcela'],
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
        '<b>Cidade vazia ou espalhada</b>',
        'Faixas que só abrem com 80% de ocupação, e os atalhos Minha ilha e Centro',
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

  `${topo('Suas respostas e o que falta', 'As escolhas fechadas em cima, e cinco que esperam a sua resposta.')}${tab(
    ['Assunto', 'Como ficou', 'Situação'],
    [
      [
        'Costa, começo do bloco e materiais',
        'Costa ao sul, duas parcelas com kit, e tijolo, muda e tinta que não se vendem.',
        'Você concordou',
      ],
      [
        'Preço das parcelas',
        `De Đ100 a Đ1.200, Đ${N(TOTAL_D)} no total. O bloco inteiro abre em cerca de um mês.`,
        'Você concordou',
      ],
      [
        'Cuidado, empresa e Saúde da cidade',
        '8 pontos por dia, 5% a mais ou a menos, e 70% com 30%.',
        'Você concordou',
      ],
      ['Đ do bloco', `Até Đ${DIA_D} por dia, fora do teto de Đ300.`, 'Você mudou'],
      ['Ordem', 'Uma etapa por vez, para achar as falhas e testar.', 'Você concordou'],
      ['Ilhas e pontes', 'Uma ilha por pessoa e uma ponte estaiada para cada vizinho.', 'Você pediu'],
    ].concat(
      [
        ['Temporadas', 'Quatro por ano, de 6 semanas, com 30 enfeites cada, sempre grátis.'],
        [
          'Tamanho do porto e do aeroporto',
          'Aumenta sozinho e é só visual. O que rende continua vindo dos níveis.',
        ],
        ['Pedido para seguir', 'O dono aceita, ou liga o aceite automático.'],
        ['Preço dos estilos', '1 tinta por prédio, ou 4 no bloco inteiro.'],
        ['Carregamento', 'Aproximar no celular forte, tocar no simples, e o jogo escolhe.'],
      ].map((d) => [...d, '<span class="cx"></span>Concordo &nbsp;&nbsp; <span class="cx"></span>Mudar']),
    ),
    'dec aperto',
  )}<p class="linhas esp">Os valores são ponto de partida. O simulador pode pedir ajuste, e eu mostro antes de mudar.</p>`,
];

const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Uma cidade, um bloco para cada cidadão</title><style>${font}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0}body{font:400 12.5pt/1.42 A,sans-serif;color:#1b2230;-webkit-print-color-adjust:exact}
section{position:relative;width:297mm;height:210mm;padding:13mm 16mm 16mm;break-after:page;overflow:hidden;background:#fff}section:last-child{break-after:auto}
img{display:block;object-fit:cover}h1{font-size:34pt;line-height:1.08;font-weight:800;font-stretch:112%}h2{font-size:25pt;line-height:1.12;font-weight:800;font-stretch:108%}h3{font-size:13pt;margin:4.5mm 0 1mm}
.sub{margin-top:2.5mm;color:#475467;font-size:14pt}footer{position:absolute;left:16mm;right:16mm;bottom:7mm;display:flex;justify-content:space-between;color:#667085;font-size:9pt}
section:has(.capa){padding:0;background:#0b1018;color:#fff}.capa img{width:100%;height:130mm}.capa>div{padding:10mm 16mm}.capa .sub{color:#c3cbd8;max-width:235mm}section:has(.capa) footer{color:#a3aebe}
.item{display:grid;gap:9mm}.f1{grid-template-columns:1fr 78mm}.f2{grid-template-columns:1fr 72mm 72mm;gap:7mm}.fone{width:100%;border-radius:6mm}figcaption{margin-top:2mm;text-align:center;font-weight:700}ul{padding-left:5mm}li{margin-top:1mm}
.linhas{margin-top:4mm;color:#344054}.esp{margin-top:7mm}
.larg>img{width:100%;height:133mm;margin-top:4mm;border-radius:4mm;object-position:50% 40%}.c2>img{height:112mm}.costa>img{height:88mm}.baixa>img{height:86mm}
.g2,.g3,.g4,.g6{display:grid;gap:7mm;margin-top:6mm}.g2{grid-template-columns:1fr 1fr}.g3{grid-template-columns:repeat(3,1fr)}.g4{grid-template-columns:repeat(4,1fr);gap:6mm}.g6{grid-template-columns:repeat(6,1fr);gap:5mm 4mm}
.g2>div>img,.g3 img,.g4 img,.g6 img{width:100%;border-radius:4mm;margin-bottom:2.5mm}.altos img{height:58mm}.temp img{height:48mm}.cresce img{height:40mm;object-position:50% 100%}.fases{gap:4mm 7mm;margin-top:4mm}.fases img{height:58mm;object-position:50% 45%}.cuidado img{height:80mm}.estilos{gap:4mm 6mm;margin-top:5mm}.estilos img{height:56mm}.rota{gap:5mm 6mm}.rota img{height:42mm}.g6 img{height:34mm}.g6 p{font-size:11.5pt;line-height:1.35}
.regras{margin-top:3mm;gap:10mm}.regras .curta{margin-top:2mm}
.ciclo{display:flex;align-items:center;gap:4mm;margin:3mm 0 3mm;font-size:14pt}.ciclo i{flex:1;height:.6mm;background:#1f3a68;position:relative}.ciclo i::after{content:'';position:absolute;right:-.4mm;top:-1.2mm;border:1.5mm solid transparent;border-left:2.6mm solid #1f3a68;border-right:0}
table{width:100%;margin-top:6mm;border-collapse:collapse}td,th{padding:3.3mm 5mm 3.3mm 0;border-bottom:.25mm solid #d5dae2;text-align:left;vertical-align:top}th{font-size:10.5pt;color:#566174}
.curta{margin-top:4mm}.curta td,.curta th{padding-top:1.5mm;padding-bottom:1.5mm}.f2 .curta{font-size:11.5pt}.f1 .curta td:last-child{white-space:nowrap}
.etapas td:first-child{width:12mm;font-size:17pt;font-weight:800;line-height:1}.etapas td:nth-child(2){width:50mm;font-weight:700}.etapas td:nth-child(3){width:30mm}.etapas td:nth-child(4){width:26mm}
.dec td,.dec th{padding-top:2.05mm;padding-bottom:2.05mm}.dec td:first-child{width:72mm;font-weight:700}.dec td:last-child{width:56mm;white-space:nowrap}.aperto{margin-top:4mm;font-size:11.8pt}.aperto td,.aperto th{padding-top:1.45mm;padding-bottom:1.45mm}.duas td:last-child{width:auto;white-space:normal}.duas{margin-top:4mm}.duas td,.duas th{padding-top:2.3mm;padding-bottom:2.3mm}
.min td:first-child{width:62mm}.min td:nth-child(2){width:98mm}.min td{padding-top:3mm;padding-bottom:3mm}.lim td:first-child{width:66mm}.lim td:nth-child(2){width:110mm}.jornada td:first-child{width:58mm}.jornada td:last-child{width:72mm}.risco td:first-child{width:92mm}
.dentro{display:grid;grid-template-columns:78mm 1fr;gap:7mm;margin-top:5mm}.dentro img{width:78mm;height:78mm;border-radius:4mm}.dentro table{margin:0}.dentro td,.dentro th{padding-top:1.1mm;padding-bottom:1.1mm;padding-right:3mm}.dentro+ul{margin-top:4mm}
.larga{width:100%;height:58mm;border-radius:4mm;margin-top:4mm}
.tiras{display:grid;gap:3.5mm;margin-top:5mm}.tiras>div{display:grid;grid-template-columns:42mm 1fr;gap:5mm;align-items:center}.tiras p{font-size:11.5pt;line-height:1.35}.tiras img{width:100%;border-radius:3mm;height:33.5mm}.mar img{height:29.5mm}.mar{gap:2.5mm;margin-top:4mm}.tres{gap:6mm;margin-top:8mm}.tres>div{grid-template-columns:27mm 1fr}.tres p{font-size:14pt}.tres img{height:36.5mm}
.quadro{display:grid;align-items:center;margin-top:4mm}.quadro h3{margin:0;font-size:12.5pt;line-height:1.25}.quadro img{width:100%;border-radius:2.5mm}.quadro figcaption{margin-top:.6mm;font-size:10.5pt;font-weight:500;line-height:1.2;text-align:left}.seisc{grid-template-columns:31mm repeat(6,1fr);gap:2.2mm 4mm}.seisc img{height:23.5mm}.cincoc{grid-template-columns:27mm repeat(5,1fr);gap:1.8mm 5mm}.cincoc img{height:19.5mm}
.barra{display:flex;height:15mm;margin-top:3mm;border-radius:3mm;overflow:hidden;color:#fff;font-weight:700}.barra span{display:grid;place-items:center;flex-basis:0!important}.cor{display:inline-block;width:3.6mm;height:3.6mm;margin-right:2.5mm;border-radius:1mm}.soma{margin-top:4mm}.soma td,.soma th{padding-top:2.2mm;padding-bottom:2.2mm}.trilhas{font-size:11.5pt;margin-top:4mm}.trilhas td,.trilhas th{padding-top:2.2mm;padding-bottom:2.2mm}.trilhas td:first-child{width:28mm;white-space:nowrap}
.selo{display:inline-block;margin-top:1mm;padding:.3mm 2.5mm;border-radius:2mm;background:#1f3a68;color:#fff;font-size:10pt;font-weight:700}.abre img{height:70mm}.perto img{height:74mm}.mist{height:98mm}.silh{height:56mm}.item .silh~ul{margin-top:3mm}.cx{display:inline-block;width:4mm;height:4mm;margin:0 1.5mm -.6mm 0;border:.45mm solid #1b2230;border-radius:1mm}</style><body>${paginas
  .map(
    (p, i) =>
      `<section>${p}<footer><span>Nação Digital · Uma cidade, um bloco para cada cidadão · versão 3 · 29/12/2026</span><span>${i + 1} de ${paginas.length}</span></footer></section>`,
  )
  .join('')}</body></html>`;

const b = await chromium.launch();
const p = await b.newPage();
await p.setContent(html);
await p.evaluate(() => document.fonts.ready);
const sobra = await p.evaluate(() =>
  [...document.querySelectorAll('section')].map((s) => {
    const baixo = [...s.querySelectorAll(':scope > :not(footer), :scope > :not(footer) *')].map(
      (c) => c.getBoundingClientRect().bottom,
    );
    return Math.round(s.querySelector('footer').getBoundingClientRect().top - Math.max(...baixo));
  }),
);
console.log('Folga acima do rodapé, em px:', sobra.map((x, i) => `${i + 1}:${x}`).join(' '));
await p.pdf({ path: saida, preferCSSPageSize: true, printBackground: true, tagged: true });
await b.close();
if (sobra.some((s) => s < 0)) process.exitCode = 1;
