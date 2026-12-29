/* global console, document, process */
// PDF do plano do Conflito (doc 59): node scripts/prototipos/pdf-conflito.mjs <pasta das imagens> <saída.pdf>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as T from './textos-conflito.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [pasta, saida] = process.argv.slice(2);
const fontes = path.join(
  import.meta.dirname,
  '../../apps/web/node_modules/@fontsource-variable/archivo/files',
);
const font = fs
  .readdirSync(fontes)
  .filter((f) => /latin(-ext)?-wdth-normal/.test(f))
  .map(
    (f) =>
      `@font-face{font-family:A;font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${fs.readFileSync(`${fontes}/${f}`).toString('base64')}) format('woff2');${/ext/.test(f) ? 'unicode-range:U+0100-02FF,U+1E00-1EFF' : ''}}`,
  )
  .join('');
const img = (n, alt = '', c = '') =>
  `<img class="${c}" src="data:image/jpeg;base64,${fs.readFileSync(`${pasta}/${n}.jpg`).toString('base64')}" alt="${alt}">`;
const topo = (t, sub) => `<h2>${t}</h2><p class="sub">${sub}</p>`;
const tab = (cab, linhas, c = '') =>
  `<table class="${c}"><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr>${linhas.map((l) => `<tr>${l.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const lista = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const cartoes = (l, c) =>
  `<div class="g ${c}">${l.map(([n, t, d]) => `<div>${img(n, t)}<h3>${t}</h3><p>${d}</p></div>`).join('')}</div>`;
/** Página com texto à esquerda e um ou dois celulares à direita. */
const fones = (t, sub, corpo, ...telas) =>
  `<div class="item f${telas.length}"><div>${topo(t, sub)}${corpo}</div>${telas.map(([n, a]) => `<figure>${img(n, a, 'fone')}</figure>`).join('')}</div>`;
const larga = (t, sub, n, corpo, c = '') => `${topo(t, sub)}${img(n, '', `larga ${c}`)}${corpo}`;
const conf = '<span class="selo">a confirmar</span>';
const nome = (i) => i[0].replace('*', '');
const D = (c) => T.reais(c);
const inf = T.tropa('infantaria');
const bli = T.tropa('blindada');
const dias = Math.round(T.ARVORE_XP / 80);
const arvoreTexto = (cs) =>
  `<div class="caminhos">${cs
    .map(
      (c) =>
        `<div><h3 style="border-color:${c.cor}">${c.nome}<small>${c.frase}</small></h3><dl>${c.itens
          .map(
            (i, k) =>
              `<div><dt>${nome(i)}${i[0].endsWith('*') ? ' <em>já existe</em>' : ''}${k === 3 || k === 4 ? ' <em class="ou">escolha</em>' : ''}</dt><dd>${i[2]}</dd></div>`,
          )
          .join('')}</dl></div>`,
    )
    .join('')}</div>`;

const paginas = [
  `<div class="capa">${img('capa')}<div><h1>Conflito: comande a sua própria tropa</h1><p class="sub">Plano para aprovar. Você treina pelotões, marcha pelo mapa e comanda a batalha ao vivo. Nada disto está no jogo ainda.</p></div></div>`,

  `${topo('O que você já decidiu', 'O plano inteiro parte destas quatro respostas.')}${tab(
    ['Assunto', 'Sua decisão', 'O que isso muda'],
    [
      [
        'De quem é a tropa',
        'Cada um tem a sua',
        'As divisões da nação continuam no mapa. A sua vitória ajuda elas',
      ],
      [
        'Como é a batalha',
        'Ao vivo, com botão de pausa',
        'De 3 a 5 minutos. Toque no pelotão e depois no destino',
      ],
      ['Quando começa', 'Já como Soldado', 'Um pelotão pequeno e um tutorial. Cada patente abre mais'],
      [
        'Contra quem',
        'O computador, sozinho ou em grupo',
        'Na hora de mobilizar, você escolhe se convida alguém. O convidado recebe um aviso no celular',
      ],
    ],
    'tres',
  )}<p class="nota">O que ainda depende de você aparece com ${conf}. São dez pontos, reunidos na última página.</p>`,

  `${topo('Como fica o jogo, em quatro passos', 'Hoje a tropa anda sozinha. No plano, você faz cada parte.')}${cartoes(
    [
      ['q-2', '1. Treinar', 'No seu quartel, você gasta comida e aço para formar pelotões.'],
      ['m-frente', '2. Mobilizar', 'Escolhe quem vai, a missão e se convida alguém. A tropa marcha no mapa.'],
      ['h-batalha', '3. Comandar', 'Move cada pelotão no campo e cumpre os objetivos.'],
      ['o-coronel', '4. Voltar', 'Traz XP, peças e prisioneiros. A frente da nação fica mais forte.'],
    ],
    'g4 passos',
  )}<h3>Quanto tempo leva</h3>${tab(
    ['Tem 2 minutos', 'Tem 10 minutos', 'Tem meia hora'],
    [
      [
        'Põe um pelotão para treinar e faz um serviço militar',
        'Mobiliza e joga uma batalha',
        'Joga as três batalhas com prêmio do dia e mexe na árvore',
      ],
    ],
    'curta igual',
  )}`,

  `${topo('Hoje e com o plano', 'Nada do que funciona hoje é jogado fora.')}${tab(
    ['', 'Hoje', 'Com o plano'],
    [
      ['Tropas', 'Só as divisões da nação', 'As da nação e os seus pelotões'],
      ['Quem comanda', 'De Sargento em diante', 'Todos, desde Soldado'],
      ['Batalha', 'Resolvida sozinha, a cada 30 minutos', 'Você comanda, em 3 a 5 minutos'],
      ['Objetivos', 'Tomar a província', 'Seis, como explodir a ponte e prender o coronel'],
      ['Recursos', 'Só o material da nação', 'Pão, tábua, aço e máquinas das empresas'],
      ['Habilidades', `${T.JA_TEM}, em três ramos`, `${T.TOTAL_H}, em cinco caminhos, com escolhas`],
      ['Serviços e mini jogos', '20 serviços', 'Continuam, e dão XP para a árvore'],
    ],
    'tres hoje',
  )}<p class="nota">No jogo, “Esquadrão” já é o grupo de amigos. Por isso a sua tropa se chama <b>pelotão</b> neste plano.</p>`,

  `${larga(
    'O seu quartel',
    'Um lugar só seu, dentro da aba Conflito. Cada parte abre uma função.',
    'quartel',
    tab(
      ['Campo de treino', 'Alojamento', 'Oficina', 'Depósito', 'Enfermaria', 'Sala de comando'],
      [
        [
          'Forma os pelotões',
          'Define quantos cabem',
          'Libera os veículos',
          'Guarda o que será gasto',
          'Cura os feridos',
          'Mapa, missões e árvore',
        ],
      ],
      'curta seis',
    ),
  )}`,

  `${topo('O quartel cresce com você', 'A cada patente ele ganha prédios, veículos e vagas. Você vê a sua carreira no lugar.')}${cartoes(
    [
      ['q-1', 'Soldado', 'Cerca de madeira, uma barraca e um pelotão.'],
      ['q-2', 'Sargento', 'Muro de pedra, oficina e três pelotões.'],
      ['q-3', 'General', 'Quartel completo, com blindados, enfermaria e seis pelotões.'],
    ],
    'g3 altos',
  )}<p class="linhas">Quem anda pelo pátio são os pelotões que você treinou. Se a tropa volta ferida, a enfermaria enche.</p><p class="linhas">O quartel fica na aba Conflito e não depende do plano das ilhas. ${conf}</p>`,

  `${topo('Os oito tipos de pelotão', 'Cada um tem um trabalho. Nenhum ganha de todos.')}<div class="g g4 tropas">${T.TROPAS.map((t) => `<div>${img(`u-${t.id}`)}<h3>${t.nome}</h3><p>${t.faz}.</p><p class="fr"><b>Bom contra:</b> ${t.forte.toLowerCase()}<br><b>Cuidado com:</b> ${t.fraca.toLowerCase()}</p></div>`).join('')}</div>`,

  fones(
    'Treinar a tropa',
    'Uma fila com tempo, como nos jogos de vila. A arte e as regras são nossas.',
    `${lista([
      'Você toca no <b>+</b> e o pelotão entra na fila.',
      'O campo de treino do quartel mostra eles treinando.',
      'Quando fica pronto, chega um aviso no celular.',
      'Falta pão ou aço? O jogo mostra o preço e compra no Mercado Nacional em um toque.',
      'Os seus aceleradores encurtam o treino. Dentro da batalha, não valem.',
    ])}<h3>Tempos ${conf}</h3><p>De ${T.tempo(inf.min)} na infantaria a ${T.tempo(bli.min)} na blindada. Os longos são para deixar treinando enquanto você está fora.</p>`,
    ['s-quartel', 'Quartel no celular'],
    ['s-treino', 'Fila de treino'],
  ),

  `${topo('Quanto custa cada pelotão', 'Valores de exemplo, com os preços de referência do Mercado Nacional.')}${tab(
    ['Pelotão', 'Gente', 'Treino', 'Recursos', 'Soldo', 'Tudo em Đ', 'Abre como'],
    T.TROPAS.map((t) => [
      t.nome,
      t.gente,
      T.tempo(t.min),
      T.gasto(t),
      D(t.soldo),
      `<b>${D(T.custo(t))}</b>`,
      T.PATENTES[t.patente][0],
    ]),
    'custos',
  )}<p class="linhas">O primeiro pelotão de infantaria é grátis. O soldo vai para o Tesouro da nação.</p><p class="linhas">Depois da batalha, você só repõe quem se perdeu. Se 2 dos 8 da infantaria não voltaram, paga um quarto: ${D(T.custo(inf) / 4)}. ${conf}</p>`,

  `${topo('Por que gastar recursos', 'A tropa vira cliente das empresas, e a economia ganha com o Conflito.')}<div class="cadeia">${[
    ['Empresas produzem', 'Padaria, serraria, siderúrgica e fábrica de máquinas vendem para quem treina.'],
    ['Você treina', 'O pelotão gasta o que está no seu estoque ou o que você compra.'],
    ['Você vence', 'A defesa inimiga cai, e você ganha XP, peças e enfeites.'],
    ['A nação avança', 'Província tomada soma território e material para todos.'],
  ]
    .map(([t, d], i) => `<div><b class="num">${i + 1}</b><h3>${t}</h3><p>${d}</p></div>`)
    .join('')}</div>${tab(
    ['Recurso', 'De onde vem', 'Para que serve na tropa'],
    [
      ['Pão', 'Padaria', 'Treinar todos e alimentar a marcha'],
      ['Tábua', 'Serraria', 'Barracas, pontes e reparos no caminho'],
      ['Aço', 'Siderúrgica', 'Carga dos engenheiros e proteção dos veículos'],
      ['Máquina', 'Fábrica de máquinas', 'Motorizada, artilharia, mecanizada e blindada'],
    ],
    'curta tres',
  )}<p class="linhas">Quem não tem empresa compra no Mercado. Antes de ligar, o simulador confere se sobra pão para os cidadãos.</p>`,

  `${topo('O mapa ganha movimento', 'O mapa é o mesmo do jogo. O que muda é ver a sua tropa nele.')}<div class="g g2 dois"><div>${img('g-hoje')}<h3>Hoje</h3><p>A peça troca de lugar, e o resultado chega pronto.</p></div><div>${img('g-novo')}<h3>Com o plano</h3><p>A coluna marcha com gente e veículos, levanta poeira e mostra quanto falta.</p></div></div>`,

  fones(
    'A marcha tem escolhas',
    'De 5 a 15 minutos entre o quartel e a frente, conforme a distância.',
    `<h3>No caminho pode acontecer</h3>${tab(
      ['Situação', 'Suas opções'],
      [
        ['Ponte caída', 'Consertar com tábuas ou contornar'],
        ['Moradores pedindo ajuda', 'Dar pão e ganhar uma dica do campo, ou seguir'],
        ['Emboscada', 'Recuar um pouco ou enfrentar'],
        ['Chuva forte', 'Esperar ou marchar mais devagar'],
      ],
      'curta',
    )}<p class="linhas">No máximo uma situação por marcha. Se você não responder, a tropa escolhe o caminho seguro.</p><p class="linhas">Quando ela chega, a batalha <b>espera por você</b>. Ninguém perde por estar longe do celular.</p>`,
    ['s-mapa', 'Tropa em marcha no celular'],
  ),

  fones(
    'Mobilizar é uma tela só',
    'Quem vai, qual missão e com quem.',
    `${lista([
      'Você marca os pelotões. O jogo avisa se falta alguém bom para a missão.',
      'Cada frente oferece duas missões, que mudam todo dia.',
      '<b>Ir sozinho</b> já vem marcado. Convidar é sempre uma escolha.',
      'Antes de confirmar, aparecem a marcha, a comida gasta e a dificuldade.',
    ])}<h3>Três batalhas com prêmio por dia</h3><p>Depois delas, você joga como treino, sem prêmio e sem perder ninguém. ${conf}</p>`,
    ['s-mobilizar', 'Tela de mobilizar'],
  ),

  fones(
    'Convidar alguém, se quiser',
    'Até duas pessoas, e nunca é obrigatório.',
    `${lista([
      'A pessoa recebe um aviso no celular. Ao tocar, cai direto na preparação da batalha.',
      'Ela tem até a tropa chegar para entrar.',
      'Se não entrar, a batalha começa sem ela.',
      'Cada um leva e comanda os seus pelotões.',
    ])}<p class="linhas">O aviso não mostra o nome de ninguém na tela bloqueada, como nos outros avisos do jogo. Quem não quiser receber convites desliga esse assunto nos ajustes.</p>`,
    ['s-convite', 'Convite'],
    ['s-aviso', 'Avisos no celular'],
  ),

  `${larga('O campo de batalha', 'Você vê a região inteira de cima: rio, ponte, muro, torres e os seus pelotões.', 'campo', '<p class="linhas">Dourado é você, vermelho é o inimigo e branco é objetivo. O campo muda conforme a província do mapa.</p>', 'alta')}`,

  `${larga(
    'Comandar com o dedo',
    'O celular fica deitado, como no Infiltrados. O exemplo é de uma patente alta.',
    's-batalha',
    tab(
      ['Mover', 'Atacar', 'Ação especial', 'Proteger', 'Recuar'],
      [
        [
          'Toque no pelotão e depois no lugar',
          'Toque no pelotão e depois no inimigo',
          'Cada tipo tem a sua. A dos engenheiros é a carga',
          'Fica parado e sofre menos',
          'Sai do campo e se salva',
        ],
      ],
      'curta igual',
    ),
    'tela',
  )}`,

  `${larga('Pausar para pensar', 'O campo para, e você dá ordens com calma. Ao continuar, todos agem juntos.', 's-pausa', '<p class="linhas">Aqui a artilharia vai atingir a defesa, enquanto os engenheiros contornam até o depósito.</p><p class="linhas">Sozinho, você pausa quando quiser. Isso também ajuda quem joga com uma mão ou no ônibus.</p>', 'tela')}`,

  `${topo('Seis tipos de objetivo', 'Cada batalha sorteia um principal e um extra. O extra vale mais uma estrela.')}${cartoes(
    [
      ['o-destruir', 'Destruir o depósito', 'Quebre a defesa e acerte o depósito até cair.'],
      ['o-explodir', 'Explodir a ponte', 'Os engenheiros armam a carga por 12 segundos. Proteja eles.'],
      [
        'o-coronel',
        'Prender o coronel',
        'Ache, cerque e leve de volta. Prender um inimigo comum é igual, e mais fácil.',
      ],
      ['o-resgatar', 'Resgatar aliados', 'Abra caminho e traga os soldados até o caminhão.'],
      ['o-radio', 'Tomar o rádio', 'Segure o lugar por 40 segundos. O reforço inimigo atrasa.'],
      ['o-escoltar', 'Escoltar o comboio', 'Leve dois caminhões até o fim da estrada.'],
    ],
    'g3 objetivos',
  )}`,

  `${topo('Prender o coronel, passo a passo', 'A missão mais difícil, aberta para Capitão.')}${cartoes(
    [
      ['c-1', '1. Achar', 'Os batedores chegam escondidos e mostram onde ele está.'],
      ['c-2', '2. Cercar', 'Dois lados ao mesmo tempo. Se sobrar saída, ele foge.'],
      ['c-3', '3. Render', 'Sem guarda por perto, a infantaria cerca por 8 segundos.'],
      ['c-4', '4. Levar', 'Ele anda até o caminhão, e o inimigo tenta resgatar.'],
    ],
    'g2 coronel',
  )}<p class="linhas">Preso, o coronel dá uma informação do mapa ou é trocado por material para a nação. Ninguém é ferido depois de se render. ${conf}</p>`,

  `${topo('Seis terrenos, seis jeitos de jogar', 'São os mesmos terrenos que o mapa de guerra já usa.')}${cartoes(
    [
      ['t-planicie', 'Planície', 'Campo aberto. Veículos correm mais.'],
      ['t-montanha', 'Montanha', 'Passagem estreita. Quem está no alto acerta mais longe.'],
      ['t-floresta', 'Floresta', 'Todos enxergam pouco. Batedores brilham.'],
      ['t-deserto', 'Deserto', 'Sem lugar para se esconder. Fumaça ajuda.'],
      ['t-cidade', 'Cidade', 'Prédios protegem a infantaria. Blindados passam mal.'],
      ['t-costa', 'Costa', 'Um lado é mar. A defesa espera na praia.'],
    ],
    'g3 objetivos',
  )}`,

  `${larga(
    'Batalha com convidado',
    'Os pelotões azuis são de quem você chamou. Cada um manda só nos seus.',
    's-dupla',
    tab(
      ['Inimigo', 'Pausa', 'Conversa', 'Prêmio', 'Se alguém cair'],
      [
        [
          'Mais forte a cada pessoa',
          'Vale para todos. Cada um tem duas',
          'Frases prontas, em um toque',
          'Cada um recebe o seu inteiro',
          'Os pelotões dele se defendem até ele voltar',
        ],
      ],
      'curta igual',
    ),
    'tela',
  )}`,

  fones(
    'O resultado',
    'De uma a três estrelas, com a conta aberta.',
    `${tab(
      ['', 'Vitória', 'Derrota'],
      [
        ['XP militar', '20 a 60, dentro do teto de 80 por dia', '5, por ter tentado'],
        ['Peças e enfeites', 'Sim', 'Não'],
        ['Medalhas', 'Sim, por feitos', 'Não'],
        ['Pelotões', 'Perde poucos, e os feridos voltam', 'Perde parte da tropa enviada'],
        ['Đ guardado', 'Não muda', 'Nunca perde'],
        ['XP e patente', 'Sobem', 'Nunca descem'],
      ],
      'curta result',
    )}<p class="linhas">A batalha não paga Đ, então não mexe no teto de Đ300 por dia. ${conf}</p><p class="linhas">Com as peças, você equipa os pelotões: capacete, rádio, mochila e pintura.</p><p class="linhas">Quem recua a tempo salva os pelotões. Desistir também é uma boa jogada.</p>`,
    ['s-resultado', 'Resultado da batalha'],
  ),

  `${topo('A sua vitória muda a guerra', 'Cada cidadão enfraquece um pouco. Juntos, abrem a frente.')}<div class="item f0"><div>${lista(
    [
      'Cada província inimiga tem uma defesa de 100 pontos.',
      'A sua vitória tira de 1 a 3, conforme as estrelas.',
      'Os pontos de todos se somam. Quanto menor a defesa, mais fácil fica para a divisão da nação.',
      'Quem toma a província continua sendo a divisão. O feito aparece no Feed, com quantos cidadãos ajudaram.',
      'Há um limite por dia em cada frente, para ninguém decidir a guerra em uma tarde.',
    ],
  )}<h3>E quando há paz? ${conf}</h3>${lista(['Exercícios contra outra nação, com regras de treino.', 'Missões de fronteira, como escolta e resgate.', 'Declarar guerra continua com o Alto Comando.'])}</div>${img('g-novo', '', 'lado')}</div>`,

  `${topo(`A árvore cresce de ${T.JA_TEM} para ${T.TOTAL_H} habilidades`, 'Cinco caminhos. Onde aparece “ou”, você escolhe um lado e deixa o outro.')}${img('s-arvorona', 'Árvore inteira', 'arvorona')}<p class="linhas">Ícone só com contorno é habilidade que já existe hoje. Quem tem, continua com ela.</p>`,

  `${topo('O que cada habilidade faz', 'Os três primeiros caminhos. “Escolha” marca as duas que se excluem.')}${arvoreTexto(T.CAMINHOS.slice(0, 3))}`,

  `<div class="cinco">${topo('O que cada habilidade faz', 'Os dois últimos caminhos e as regras da árvore.')}</div><div class="caminhos junto">${arvoreTexto(T.CAMINHOS.slice(3)).replace(/^<div class="caminhos">|<\/div>$/g, '')}<div><h3 style="border-color:#1b2230">As regras<small>Muita opção, fácil de entender</small></h3>${lista(
    [
      `Um ponto a cada ${T.XP_PONTO} XP militar, como hoje.`,
      `Um caminho inteiro custa ${T.CAMINHO_PONTOS} pontos.`,
      `A árvore toda pede ${T.ARVORE_PONTOS} pontos, ou cerca de ${dias} dias no teto de XP.`,
      'Ninguém tem tudo: em cada caminho, uma escolha fecha a outra.',
      'Uma troca de escolha grátis por temporada.',
      `É a sua árvore. A nação continua com as pesquisas dela. ${conf}`,
    ],
  )}</div></div>`,

  fones(
    'A árvore no celular',
    'Um caminho por vez, com o mesmo desenho da visão inteira.',
    `${lista([
      'Colorida: você já tem. Com contorno: pode aprender agora. Apagada: a sua escolha fechou.',
      'Tocar mostra o efeito antes de gastar o ponto.',
      'No quartel, cada habilidade aparece: a fumaça vira uma caixa verde ao lado do pelotão.',
    ])}<h3>Três estilos, para dar uma ideia</h3>${tab(
      ['Estilo', 'Caminhos', 'Como joga'],
      [
        ['Assalto', 'Infantaria e Blindados', 'Entra rápido e rompe a linha'],
        ['Sombra', 'Inteligência e Engenharia', 'Chega sem ser visto e explode o alvo'],
        ['Resistência', 'Retaguarda e Infantaria', 'Perde pouco e gasta menos'],
      ],
      'curta',
    )}`,
    ['s-arvore', 'Árvore no celular'],
  ),

  `${topo('O que cada patente abre', 'As patentes e o XP são os que já existem.')}${tab(
    ['Patente', 'Pelotões', 'Tropas novas', 'Missões novas'],
    T.PATENTES.map((p) => [p[0], `<span class="pts">${'<i></i>'.repeat(p[1])}</span> ${p[1]}`, p[2], p[3]]),
    'patentes',
  )}<p class="linhas">De Sargento em diante, a pessoa continua comandando também as divisões da nação, como hoje.</p>`,

  `${larga(
    'O tutorial, assim que a tropa pode sair',
    'Um pelotão grátis, um campo de treino e cinco passos. Leva 3 minutos.',
    's-tutorial',
    tab(
      ['1. Treinar', '2. Mover', '3. Atacar', '4. Pausar', '5. Cumprir'],
      [
        [
          'Forma a primeira infantaria, na hora',
          'Leva o pelotão até a ponte',
          'Ataca com vantagem',
          'Para o tempo e dá duas ordens',
          'Derruba o depósito e vê as estrelas',
        ],
      ],
      'curta igual',
    ),
    'tela',
  )}<p class="linhas">Dá para pular e rever depois. Tropa nova ganha uma dica curta na primeira vez.</p>`,

  `${topo('Tem que rodar em celular simples', 'O seu S25 Ultra não serve de medida, então cada etapa passa por um Android simples.')}${tab(
    ['', 'Celular forte', 'Celular simples'],
    [
      ['Soldados por pelotão', 'Até 8 desenhados', '3 desenhados, com o número ao lado'],
      ['Árvores e enfeites', 'Completos', 'Um terço'],
      ['Sombra e fumaça', 'Ligadas', 'Desligadas'],
      ['Regras da batalha', 'Iguais', 'Iguais'],
    ],
    'tres hoje',
  )}<h3>Justo para todos</h3>${lista([
    'O jogo escolhe a qualidade sozinho, e a pessoa pode trocar.',
    'O servidor confere a batalha e calcula o prêmio. O celular nunca diz quanto ganhou.',
    'Se a internet cair, a batalha pausa e espera até 2 minutos. Em grupo, os pelotões se defendem.',
  ])}`,

  `${topo('Seis etapas, uma por vez', 'Cada uma termina jogável, para você testar antes da próxima.')}${tab(['', 'Etapa', 'O que entra', 'O que testar'], T.ETAPAS, 'etapas')}<p class="linhas">Cada etapa nasce desligada, e você abre quando quiser. A primeira já dá motivo para gastar recursos, e a segunda mostra se a batalha é divertida.</p>`,

  `${topo('Dez pontos para você confirmar', 'Usei a minha sugestão em todos. É só dizer o número e o que mudar.')}${tab(
    ['', 'Assunto', 'O que está no plano', ''],
    [
      ['Custo do treino', 'Comida, tábua, aço, máquinas e um pouco de Đ'],
      ['Tempo do treino', `De ${T.tempo(inf.min)} a ${T.tempo(bli.min)}, com fila e aviso`],
      ['Aceleradores', 'Valem no treino e nunca na batalha'],
      ['Derrota', 'Perde parte da tropa. Nunca perde Đ guardado, XP ou patente'],
      ['Vitória', 'XP, peças, medalhas e enfeites, sem Đ. Três com prêmio por dia'],
      ['Coronel preso', 'Vira informação ou troca por material, sem violência'],
      ['Efeito na guerra', 'Cada vitória tira de 1 a 3 pontos da defesa da província'],
      ['Tempo de paz', 'Exercícios e fronteira. Guerra só com o Alto Comando'],
      ['Árvore', `De cada jogador, com ${T.TOTAL_H} habilidades e escolhas que se excluem`],
      ['Quartel', 'Dentro da aba Conflito, sem depender das ilhas'],
    ].map((d, i) => [i + 1, ...d, '<span class="cx"></span>Concordo &nbsp; <span class="cx"></span>Mudar']),
    'dec',
  )}<p class="linhas">Os números são de exemplo. Antes de ligar, passam pelo simulador, e eu mostro o que precisar mudar.</p>`,
];

const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Conflito: comande a sua própria tropa</title><style>${font}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0}body{font:400 13pt/1.42 A,sans-serif;color:#1b2230;-webkit-print-color-adjust:exact}
section{position:relative;width:297mm;height:210mm;padding:13mm 16mm 16mm;break-after:page;overflow:hidden;background:#fff}section:last-child{break-after:auto}
img{display:block;object-fit:cover}h1{font-size:36pt;line-height:1.08;font-weight:800;font-stretch:112%}h2{font-size:25pt;line-height:1.12;font-weight:800;font-stretch:108%}h3{font-size:13.5pt;line-height:1.25;margin:5mm 0 1mm}
.sub{margin-top:2.5mm;color:#475467;font-size:14pt}footer{position:absolute;left:16mm;right:16mm;bottom:7mm;display:flex;justify-content:space-between;color:#667085;font-size:9pt}
section:has(.capa){padding:0;background:#0b1018;color:#fff}.capa img{width:100%;height:130mm}.capa>div{padding:11mm 16mm}.capa .sub{color:#c3cbd8;max-width:235mm}section:has(.capa) footer{color:#a3aebe}
ul{padding-left:5mm;margin-top:4mm}li{margin-top:1.8mm}h3+ul{margin-top:1mm}.linhas,.nota{margin-top:4mm;color:#344054}.nota{margin-top:7mm}
.item{display:grid;gap:9mm}.f1{grid-template-columns:1fr 80mm}.f2{grid-template-columns:1fr 74mm 74mm;gap:7mm}.f0{grid-template-columns:1fr 125mm;margin-top:3mm}.fone{width:100%;border-radius:6mm}.lado{width:100%;height:87.5mm;border-radius:4mm;margin-top:4mm}
.g{display:grid;gap:7mm;margin-top:6mm}.g2{grid-template-columns:1fr 1fr}.g3{grid-template-columns:repeat(3,1fr)}.g4{grid-template-columns:repeat(4,1fr);gap:6mm}.g img{width:100%;border-radius:4mm}.g h3{margin:2.5mm 0 .5mm}.g p{font-size:12pt;line-height:1.36}
.passos img{height:62mm}.passos>div:nth-child(2) img{object-position:50% 40%}.altos img{height:70mm}.tropas{gap:5mm 6mm;margin-top:5mm}.tropas img{height:35mm}.tropas p{font-size:11pt}.tropas .fr{margin-top:1mm;color:#344054}.dois img{height:90mm}.objetivos{gap:4mm 7mm;margin-top:5mm}.objetivos img{height:51mm}.objetivos p,.coronel p{font-size:11.5pt}.coronel{gap:5mm 7mm;margin-top:5mm}.coronel>div{display:grid;grid-template-columns:86mm 1fr;grid-template-rows:auto 1fr;column-gap:4mm}.coronel img{grid-row:1/3;height:54mm}.coronel h3{margin-top:0}
.larga{width:100%;height:112mm;margin-top:5mm;border-radius:4mm}.larga.alta{height:128mm}.larga.tela{width:242mm;height:112mm;margin-left:auto;margin-right:auto}.arvorona{width:100%;height:133mm;margin-top:5mm;border-radius:4mm}
table{width:100%;margin-top:6mm;border-collapse:collapse}td,th{padding:3.6mm 6mm 3.6mm 0;border-bottom:.25mm solid #d5dae2;text-align:left;vertical-align:top}th{font-size:10.5pt;color:#566174}
.curta{margin-top:4mm;font-size:12pt}.curta td,.curta th{padding-top:1.8mm;padding-bottom:1.8mm}.igual,.seis{table-layout:fixed}.igual td,.seis td{border:0;line-height:1.35}.igual th,.seis th{font-size:12pt;color:#1b2230}.seis{font-size:11.5pt}
.tres td:first-child{width:62mm;font-weight:700}.tres td:nth-child(2){width:84mm}.hoje td{padding-top:3.1mm;padding-bottom:3.1mm}.hoje td:nth-child(2){color:#475467}.custos td{padding-top:2.9mm;padding-bottom:2.9mm}.custos td:first-child{font-weight:700}.custos td:nth-child(n+5){white-space:nowrap}.result td:first-child{width:38mm;font-weight:700}
.cadeia{display:grid;grid-template-columns:repeat(4,1fr);gap:8mm;margin-top:6mm}.cadeia h3{margin:2mm 0 .5mm}.cadeia p{font-size:12pt;line-height:1.36}.num{display:grid;place-items:center;width:10mm;height:10mm;border-radius:50%;background:#1f3a68;color:#fff;font-size:14pt}
.caminhos{display:grid;grid-template-columns:repeat(3,1fr);gap:9mm;margin-top:4mm}.caminhos h3{margin:0;padding-bottom:1.5mm;border-bottom:1.2mm solid}.caminhos small{display:block;color:#475467;font-size:11pt;font-weight:400}.caminhos dl>div{padding:1.6mm 0;border-bottom:.25mm solid #d5dae2}.caminhos dt{font-weight:700;font-size:12pt;line-height:1.25}.caminhos dd{margin:0;font-size:11.5pt;line-height:1.3;color:#344054}.caminhos em{margin-left:1mm;color:#566174;font-size:9.5pt;font-style:normal;font-weight:600}.caminhos em.ou{color:#a63d3a}.caminhos ul{margin-top:1mm;font-size:12pt}
.patentes td{padding-top:5mm;padding-bottom:5mm;font-size:14pt}.patentes td:first-child{font-weight:700;width:40mm}.patentes td:nth-child(2){width:58mm;white-space:nowrap}.pts{display:inline-flex;gap:1.2mm;margin-right:1.5mm}.pts i{width:4.6mm;height:4.6mm;border-radius:1.2mm;background:#d99a1c}
.etapas td:first-child{width:12mm;font-size:17pt;font-weight:800;line-height:1}.etapas td:nth-child(2){width:52mm;font-weight:700}.etapas td:nth-child(4){width:76mm}
.dec{margin-top:4mm;font-size:12.3pt}.dec td,.dec th{padding-top:2.35mm;padding-bottom:2.35mm}.dec td:first-child{width:10mm;font-weight:800}.dec td:nth-child(2){width:46mm;font-weight:700}.dec td:last-child{width:54mm;white-space:nowrap;padding-right:0}
.selo{display:inline-block;padding:.2mm 2.2mm;border-radius:2mm;background:#ffe9b8;color:#5c3d00;font-size:10pt;font-weight:700;white-space:nowrap}.cx{display:inline-block;width:4mm;height:4mm;margin:0 1.5mm -.6mm 0;border:.45mm solid #1b2230;border-radius:1mm}</style><body>${paginas
  .map(
    (p, i) =>
      `<section>${p}<footer><span>Nação Digital · Conflito mais interativo · 29/12/2026</span><span>${i + 1} de ${paginas.length}</span></footer></section>`,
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
