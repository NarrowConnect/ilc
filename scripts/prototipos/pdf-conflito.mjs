/* global process */
// PDF do plano do Conflito (doc 59): node scripts/prototipos/pdf-conflito.mjs <pasta das imagens> <saída.pdf>
// O plano único (doc 67) importa estas páginas; por isso só grava quando é chamado direto.
import { pathToFileURL } from 'node:url';
import * as T from './textos-conflito.mjs';
import { cartoes, conf, D, fones, grava, img, larga, lista, parte, tab, topo } from './pdf-kit.mjs';

const inf = T.tropa('infantaria');
const bli = T.tropa('blindada');
const dias = Math.round(T.ARVORE_XP / 80);

const SIT = { ja: 'Recomendo já', depois: 'Depois do teste', talvez: 'Talvez' };
const ideias = T.IDEIAS.flatMap((g) => g.itens).map(([nome, texto, sit, antiga], i) => ({
  n: i + 1,
  nome,
  texto,
  sit,
  antiga,
}));
const NUM_JA = ideias.filter((i) => i.sit === 'ja').map((i) => i.n);
/** Navios ou aviões em cartões, com a foto `<letra>-<id>`. */
const unidades = (l, letra) =>
  `<div class="g g3 tropas seis6">${l.map((t) => `<div>${img(`${letra}-${t.id}`, t.nome)}<h3>${t.nome}</h3><p>${t.faz}.</p><p class="fr"><b>Bom contra:</b> ${t.forte.toLowerCase()}<br><b>Cuidado com:</b> ${t.fraca.toLowerCase()}</p></div>`).join('')}</div>`;

export const paginas = [
  `<div class="capa">${img('capa')}<div><h1>Conflito: comande a sua própria tropa</h1><p class="sub">Plano para aprovar. Você treina pelotões, marcha pelo mapa e comanda a batalha ao vivo. Nada disto está no jogo ainda.</p></div></div>`,

  `${topo('O que mudou na versão 4', 'O plano da versão 3 continua inteiro. Entraram duas forças, e cada ideia foi destrinchada.')}<div class="partes3 partes4">${[
    ['h-batalha', 'O plano', 'Quartel, mapa, batalha e árvore, com os seus ajustes.', 'PARTE1'],
    ['x-junto', 'Marinha e Aeronáutica', 'Bases, navios, aviões, missões e árvore.', 'PARTE2'],
    [
      'i-7',
      `${ideias.length} ideias, uma por uma`,
      'Como funciona, o que dá, o cuidado e quando entra.',
      'PARTE3',
    ],
    ['r-depois', 'Etapas e escolhas', 'A ordem de fazer e o que depende de você.', 'PARTE4'],
  ]
    .map(([i, t, d, p]) => `<div>${img(i)}<h3>${t}</h3><p>${d}</p><p class="pag">${p}</p></div>`)
    .join(
      '',
    )}</div><p class="linhas"><b>Tem pouco tempo?</b> Veja só as partes 2 e 3. A folha para marcar as ideias está na página FOLHA.</p><p class="linhas">O novo conceito de jogo, com cidades e população, está em outro PDF: “O Conflito na nova Nação Digital”.</p>`,

  `${topo('O que você já decidiu', 'O plano inteiro parte destas respostas.')}${tab(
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
      ['Compra para treinar', 'Sem limite por dia', 'O limitador é o dinheiro. Vale só para a tropa'],
    ],
    'tres',
  )}<p class="nota">O que ainda depende de você aparece com ${conf}. São quinze pontos, reunidos nas duas últimas páginas.</p>`,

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
      ['Objetivos', 'Tomar a província', 'Doze, como explodir a ponte e prender o coronel'],
      ['Recursos', 'Só o material da nação', 'Pão, tábua, aço e máquinas das empresas'],
      ['Habilidades', `${T.JA_TEM}, em três ramos`, `${T.TOTAL_H}, em sete caminhos e ${T.VIRADAS_H} linhas`],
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
          'Guarda a tropa pronta, sem limite',
          'Libera os veículos',
          'Guarda o que será gasto',
          'Cura os feridos',
          'Mapa, missões e árvore',
        ],
      ],
      'curta seis',
    ),
  )}`,

  `${topo('O quartel cresce com você', 'A cada patente ele ganha prédios, veículos e vagas na batalha. Você vê a sua carreira no lugar.')}${cartoes(
    [
      ['q-1', 'Soldado', 'Cerca de madeira, uma barraca e um pelotão por batalha.'],
      ['q-2', 'Sargento', 'Muro de pedra, oficina e três por batalha.'],
      ['q-3', 'General', 'Quartel completo, com blindados, enfermaria e seis por batalha.'],
    ],
    'g3 altos',
  )}<p class="linhas">Quem anda pelo pátio são os pelotões que você treinou. Se a tropa volta ferida, a enfermaria enche.</p><p class="linhas">O quartel fica na aba Conflito e não ocupa o lote de ninguém no Mundo. ${conf}</p>`,

  `${topo('Os oito tipos de pelotão', 'Cada um tem um trabalho. Nenhum ganha de todos.')}<div class="g g4 tropas">${T.TROPAS.map((t) => `<div>${img(`u-${t.id}`)}<h3>${t.nome}</h3><p>${t.faz}.</p><p class="fr"><b>Bom contra:</b> ${t.forte.toLowerCase()}<br><b>Cuidado com:</b> ${t.fraca.toLowerCase()}</p></div>`).join('')}</div>`,

  fones(
    'Treinar a tropa',
    'Uma fila com tempo, como nos jogos de vila. A arte e as regras são nossas.',
    `${lista([
      'Você toca no <b>+</b> e o pelotão entra na fila.',
      'O campo de treino do quartel mostra eles treinando.',
      'Quando fica pronto, chega um aviso no celular.',
      'Falta pão ou aço? O jogo mostra o preço e compra no Mercado Nacional em um toque, sem limite por dia.',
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

  fones(
    'O limite é o seu dinheiro',
    'Você pediu mais espaço nas compras do dia, para treinar mais tropas.',
    `${tab(
      ['Recurso', 'Limite hoje, por dia', 'Para a tropa', 'Preço no Mercado'],
      Object.entries(T.COTA_HOJE).map(([p, n]) => [
        `<b>${T.PRODUTO[p][0].toUpperCase()}${T.PRODUTO[p].slice(1)}</b>`,
        n || 'Não vende',
        'Sem limite',
        D(T.noMercado(p)),
      ]),
      'curta',
    )}<p class="linhas">Com o limite de hoje, nem uma blindada por dia dava: ela pede ${bli.gasta.aco} de aço.</p><h3>Quanto dá para treinar com Đ 300</h3>${tab(
      ['Pelotão', 'Tudo comprado', 'Quantos'],
      [inf, T.tropa('engenheiros'), T.tropa('mecanizada'), bli].map((t) => [
        t.nome,
        D(T.custoMercado(t)),
        Math.floor(300_00 / T.custoMercado(t)),
      ]),
      'curta',
    )}<p class="linhas">O que sobra da batalha espera no alojamento. A patente só limita quantos vão em cada uma.</p><p class="linhas">A compra vai para o quartel, sem precisar de empresa, e não pode ser revendida. Assim ninguém usa a tropa para furar o limite das empresas, que continua como hoje.</p>`,
    ['s-comprar', 'Compra para a tropa'],
  ),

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
    'A tela da batalha',
    'Refeita a seu pedido. As ordens ficam no polegar, e o centro fica livre para o campo.',
    's-partes',
    `<ol class="partes">${[
      ['Mapa pequeno', 'você, o inimigo e o alvo'],
      ['Missão', 'quanto falta de cada objetivo'],
      ['Placar', 'força dos dois lados e o tempo'],
      ['Ritmo', 'acelerar ou pausar'],
      ['Rádio', 'a tropa avisa o que vê'],
      ['Pelotões', 'quantos restam e o que fazem'],
      ['Ordens', 'ação especial e três comuns'],
      ['Caminho', 'por onde vai e quanto demora'],
    ]
      .map(([a, b]) => `<li><b>${a}</b>${b}</li>`)
      .join('')}</ol>`,
    'tela',
  )}`,

  `${larga(
    'Tocar no inimigo mostra a sua chance',
    'Antes de mandar atacar, você sabe quem leva vantagem e quanto pode perder.',
    's-ordem',
    tab(
      ['Atacar', 'Cercar', 'Prender', 'Tocar no chão'],
      [
        [
          'Vai direto, pelo caminho mais curto',
          'Dá a volta e ataca de lado',
          'Só quando o inimigo está fraco ou cercado',
          'Manda o pelotão andar até ali',
        ],
      ],
      'curta igual',
    ),
    'tela',
  )}`,

  `${larga('Pausar para pensar', 'O campo para e perde a cor. As ordens entram numa lista, e todos agem juntos ao continuar.', 's-pausa', '<p class="linhas">Aqui a artilharia atinge a defesa enquanto os engenheiros contornam até o depósito.</p><p class="linhas">Sozinho, você pausa quando quiser. Isso também ajuda quem joga com uma mão ou no ônibus.</p>', 'tela')}`,

  `${larga(
    'Os momentos importantes aparecem',
    'Objetivo cumprido, perigo chegando e tropa caída têm aviso, som e vibração.',
    's-feito',
    tab(
      ['Conquista', 'Perigo', 'Na tropa', 'No campo'],
      [
        [
          'Faixa branca com estrela, por 2 segundos',
          'Aviso vermelho do lado de onde vem',
          'O cartão do pelotão pisca quando ele sofre',
          'Fumaça, poeira e destroços ficam até o fim',
        ],
      ],
      'curta igual',
    ),
    'tela',
  )}`,

  `${topo('Doze objetivos: os seis primeiros', 'Cada batalha sorteia um principal e um extra. O extra vale mais uma estrela.')}${cartoes(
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

  `${topo('Doze objetivos: os seis novos', 'Criados a seu pedido. Alguns pedem defesa, silêncio ou cuidado, e não só ataque.')}${cartoes(
    [
      ['o-defender', 'Defender a vila', 'Segure três ondas de ataque sem perder as casas.'],
      ['o-moradores', 'Retirar os moradores', 'Leve as famílias até o caminhão antes do fogo chegar.'],
      ['o-mapa', 'Buscar o mapa secreto', 'De noite, com batedores. A luz da torre não pode pegar você.'],
      ['o-montar', 'Montar a ponte', 'Os engenheiros trabalham, e o resto da tropa protege.'],
      ['o-parar', 'Parar o comboio inimigo', 'Bloqueie a estrada e cerque os caminhões na mata.'],
      ['o-artilharia', 'Calar a artilharia', 'Chegue por trás dos canhões que atingem a sua tropa.'],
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

  ...[
    [
      [
        'planicie',
        'Planície',
        'Sítio, plantações, cercas, morro e rio.',
        'A plantação esconde quem está a pé. Dá para cruzar pela ponte ou pelas pedras do raso.',
        'sítio, moinho e encontro de rios',
      ],
      [
        'montanha',
        'Montanha',
        'Dois platôs, ponte, neve e pedras soltas.',
        'Quem está no alto acerta mais longe. Uma explosão derruba pedras no caminho.',
        'garganta, mina e vila na encosta',
      ],
      [
        'floresta',
        'Floresta',
        'Trilhas, clareiras, riacho e troncos caídos.',
        'Fora da trilha, todos enxergam pouco. O tronco serve de ponte só para quem está a pé.',
        'clareiras, pântano e madeireira',
      ],
    ],
    [
      [
        'deserto',
        'Deserto',
        'Oásis, ruínas, paredões e dunas.',
        'Os paredões formam corredores. A tropa se recupera mais rápido perto da água.',
        'oásis, ruínas e desfiladeiro',
      ],
      [
        'cidade',
        'Cidade',
        'Ruas, praça, prédios e barricadas.',
        'A infantaria entra nos prédios. A blindada só passa pela rua e sofre nas esquinas.',
        'praça, estação e zona industrial',
      ],
      [
        'costa',
        'Costa',
        'Praia, barcos, trincheiras, cais e farol.',
        'Você começa nos barcos. Tomar o farol mostra a praia inteira.',
        'praia, porto e penhasco',
      ],
    ],
  ].map(
    (l, i) =>
      `${topo(i ? 'Os outros três terrenos por dentro' : 'O terreno muda por dentro, não só em volta', i ? 'Chuva, neblina e noite também mudam a batalha, porque todos enxergam menos.' : 'Cada um tem três campos diferentes, sorteados. São 18 no total.')}<div class="terr">${l
        .map(
          ([k, n, tem, muda, tres]) =>
            `<div>${img(`t-${k}`, n)}<div><h3>${n}</h3><p><b>O que tem:</b> ${tem}</p><p><b>Como muda:</b> ${muda}</p><p><b>Os três campos:</b> ${tres}.</p></div></div>`,
        )
        .join('')}</div>`,
  ),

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

  `${topo(`A árvore cresce de ${T.JA_TEM} para ${T.TOTAL_H} habilidades`, 'Sete caminhos, com quatro linhas em cada um. Os dois últimos são novos. Cada linha é um jeito de jogar.')}${img('s-arvorona', 'Árvore inteira', 'arvorona')}<p class="linhas">O último ícone, redondo, é a habilidade que <b>muda o jogo</b>. Só com contorno: já existe hoje, e quem tem continua com ela.</p>`,

  ...T.CAMINHOS.map(
    (c) =>
      `${topo(`Caminho ${c.nome}`, `${c.frase}. Você abre até duas destas quatro linhas.`)}${img(`s-cam-${c.id}`, c.nome, 'arvorona')}`,
  ),

  `${topo('Habilidades que mudam a batalha', `São ${T.VIRADAS_H} no fim das linhas, mais as que dão um botão novo. Seis exemplos do Exército.`)}${cartoes(
    [
      ['v-muro', 'Atravessar o muro', 'Blindados. O portão deixa de ser o único caminho.'],
      ['v-rio', 'Mudar o rio', 'Engenharia. Alaga um lado do campo e prende os veículos.'],
      ['v-base', 'Mestre de obras', 'Engenharia. A sua base nasce no meio da batalha.'],
      ['v-bonecos', 'Tropa de mentira', 'Inteligência. O inimigo ataca palha, e você chega de lado.'],
      ['v-balao', 'Balão de vigia', 'Inteligência. Mostra meio campo por 20 segundos.'],
      ['v-tunel', 'Túnel', 'Engenharia. Dois pelotões aparecem atrás do muro.'],
    ],
    'g3 objetivos',
  )}`,

  fones(
    'As regras da árvore',
    'Muita opção, com escolhas que contam.',
    `${lista([
      `Um ponto a cada ${T.XP_PONTO} XP militar, como hoje.`,
      `Em cada caminho, você abre <b>2 das 4 linhas</b>. As outras fecham.`,
      `Um caminho custa ${T.CAMINHO_PONTOS} pontos. Os sete pedem ${T.ARVORE_PONTOS}, ou cerca de ${dias} dias no teto de XP.`,
      'Você leva para cada batalha <b>duas</b> habilidades que mudam o jogo, e escolhe antes de sair.',
      `Uma troca de linha grátis por temporada. ${conf}`,
    ])}<h3>Quatro estilos, para dar uma ideia</h3>${tab(
      ['Estilo', 'Linhas', 'Como joga'],
      [
        ['Rolo', 'Assalto e Ponta de lança', 'Entra pelo muro, com todos juntos'],
        ['Sombra', 'Sombra e Captura', 'Vence sem alarme e sem destruir'],
        ['Fortaleza', 'Fortificação e Trincheira', 'Monta a base e espera o inimigo'],
        ['Raposa', 'Guerrilha e Engano', 'Aparece, engana e some'],
      ],
      'curta',
    )}`,
    ['s-arvore', 'Árvore no celular'],
  ),

  `${topo('O que cada patente abre', 'A patente limita quantos vão em cada batalha, não quantos você treina.')}${tab(
    ['Patente', 'Por batalha', 'Tropas novas', 'Missões novas'],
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

  parte(2, 'Marinha e Aeronáutica', 'Duas forças novas, com jeito próprio de jogar.', 'x-junto'),

  `${topo('Três forças, um mesmo jogo', 'Os controles são os mesmos: tocar na tropa e tocar no destino. Cada força traz uma dificuldade diferente.')}${tab(
    ['', 'Exército', 'Marinha', 'Aeronáutica'],
    [
      ['Onde luta', 'Campo, cidade e mata', 'Mar, costa e ilhas', 'Céu, por cima de tudo'],
      ['Casa', 'Quartel', 'Base naval', 'Base aérea'],
      [
        'O desafio',
        'Terreno e cobertura',
        'Navio vira devagar. O lado para onde ele aponta importa',
        'O combustível acaba. A rota precisa ser boa',
      ],
      ['Ritmo', 'Médio', 'Lento, para pensar', 'Rápido, com voos curtos'],
      [
        'Ajuda os outros',
        'Toma e segura o lugar',
        'Leva tropa e abre outra frente',
        'Mostra, protege e abastece',
      ],
      ['Patentes', ...T.FORCAS.map((f) => f[2].join(', '))],
    ],
    'hoje',
  )}<p class="linhas"><b>Como escolher:</b> todos começam no Exército, como hoje. Como Cabo, você pode escolher outra força. A patente é uma só e vale nas três. ${conf}</p>`,

  larga(
    'A base naval',
    'Onde os navios nascem, descansam e são consertados.',
    'n-base',
    tab(
      ['Estaleiro', 'Cais', 'Escola naval', 'Depósito', 'Farol'],
      [
        [
          'Constrói e conserta',
          'Guarda a sua frota',
          'Ensina e libera navios',
          'Guarda comida e aço',
          'Vê quem vem pelo mar',
        ],
      ],
      'curta igual',
    ) +
      '<p class="linhas">A base abre pela aba Conflito. No Mundo, ela aparece a leste do porto, em área pública, fora dos lotes dos cidadãos.</p>',
    'cena',
  ),

  `${topo('Cinco navios seus e um da nação', 'Cada um tem um trabalho. A lancha é a primeira, e é grátis.')}${unidades([...T.NAVIOS, T.PORTA], 'b')}`,

  larga(
    'A batalha no mar',
    'Mais espaço, menos pressa. Você pensa um pouco antes de cada curva.',
    'n-campo',
    tab(
      ['De lado', 'Vento e onda', 'Embaixo da água', 'Ilhas', 'Minas'],
      [
        [
          'Navio de lado acerta mais, e também é mais atingido',
          'A favor anda mais. Contra, gasta tempo',
          'O submarino some do mapa até atacar',
          'Escondem navios e servem de base',
          'Dê a volta ou mande o caça-minas',
        ],
      ],
      'curta igual',
    ),
    'cena',
  ),

  `${topo('Seis missões no mar', 'Entram no mesmo sorteio das missões do Exército.')}${cartoes(
    [
      ['mn-1', 'Escoltar o comboio', 'Dois cargueiros precisam chegar. Fique entre eles e o perigo.'],
      ['mn-2', 'Desembarcar na praia', 'Leve os pelotões até a areia e tome a costa.'],
      ['mn-3', 'Limpar as minas', 'Abra um caminho seguro antes do comboio passar.'],
      ['mn-4', 'Achar o submarino', 'Escute com o sonar, feche o cerco e faça ele subir.'],
      ['mn-5', 'Furar o bloqueio', 'Rompa a linha em um ponto só e passe a tropa.'],
      ['mn-6', 'Resgate no temporal', 'Salve quem está na água antes que o barco afunde.'],
    ],
    'g3 objetivos',
  )}`,

  larga(
    'A base aérea',
    'Pista, hangares e torre. Os aviões que você treinou ficam à vista.',
    'a-base',
    tab(
      ['Hangar', 'Oficina', 'Escola de voo', 'Torre', 'Pista'],
      [
        [
          'Guarda e pinta os aviões',
          'Conserta e troca peças',
          'Ensina e libera aviões',
          'Escolhe missão e rota',
          'Quanto maior, mais voos seguidos',
        ],
      ],
      'curta igual',
    ) +
      '<p class="linhas">A base abre pela aba Conflito. No Mundo, ela aparece a oeste do aeroporto, em área pública, fora dos lotes.</p>',
    'cena',
  ),

  `${topo('Seis aviões', 'O drone é o primeiro, e é grátis. Se um avião cai, a tripulação sempre se salva.')}${unidades(T.AVIOES, 'p')}`,

  larga(
    'A batalha no ar',
    'Você desenha a rota com o dedo. O avião segue a linha, age no alvo e volta.',
    'a-campo',
    tab(
      ['Rota', 'Combustível', 'Altura', 'Antiaérea', 'Pouso'],
      [
        [
          'Uma linha no mapa. Dá para mudar durante o voo',
          'Um anel em volta do avião. Acabou, ele volta',
          'Baixa acerta mais. Alta é mais segura',
          'Círculo vermelho. Dê a volta ou cale o canhão',
          'Descansa e fica pronto de novo em 40 s',
        ],
      ],
      'curta igual',
    ),
    'cena',
  ),

  `${topo('Seis missões no ar', 'Algumas são sozinhas. Outras ajudam uma batalha no chão.')}${cartoes(
    [
      ['ma-1', 'Vigiar a província', 'O drone mostra onde o inimigo está escondido.'],
      ['ma-2', 'Lançar suprimentos', 'Solte as caixas perto da tropa cercada. O vento empurra.'],
      ['ma-3', 'Resgatar o piloto', 'Chegue antes do inimigo e suba ele pelo cabo.'],
      ['ma-4', 'Escoltar o cargueiro', 'Fique por perto e afaste os caças.'],
      ['ma-5', 'Calar a antiaérea', 'Voe baixo, acerte e saia rápido.'],
      ['ma-6', 'Defender o céu', 'Ninguém pode chegar até a cidade.'],
    ],
    'g3 objetivos',
  )}`,

  fones(
    'No celular: construir e voar',
    'As duas telas seguem o desenho do quartel, para ninguém ter que aprender de novo.',
    `<h3>Estaleiro</h3>${lista([
      'Fila com tempo e aviso quando fica pronto.',
      'Os mesmos recursos da tropa: pão, tábua, aço e máquinas.',
      'O porta-aviões mostra quanto a nação já juntou.',
    ])}<h3>Preparar o voo</h3>${lista([
      'Altura, combustível e perigos em uma tela só.',
      'O jogo avisa se o combustível não dá para voltar.',
      'Dá para levar caças de escolta.',
    ])}`,
    ['s-estaleiro', 'Estaleiro'],
    ['s-voo', 'Preparar o voo'],
  ),

  `${topo('Quanto custa cada navio e avião', 'Valores de exemplo, com os mesmos preços de referência da tropa.')}${tab(
    ['', 'Gente', 'Tempo', 'Recursos', 'Soldo', 'Tudo em Đ', 'Abre como'],
    [...T.NAVIOS, ...T.AVIOES].map((t) => [
      t.nome,
      t.gente,
      T.tempo(t.min),
      T.gasto(t),
      D(t.soldo),
      `<b>${D(T.custo(t))}</b>`,
      T.PATENTES[t.patente][0],
    ]),
    'custos custos2',
  )}<p class="linhas">São mais caros que os pelotões, mas duram: o navio ou avião atingido volta para o conserto, e você paga só o dano. Como nos pelotões, a patente limita quantos vão em cada missão. ${conf}</p>`,

  `${topo('O que muda no mapa de guerra', 'O mapa é o mesmo. Mar e céu passam a valer alguma coisa.')}${tab(
    ['', 'Como funciona', 'O que a nação ganha'],
    [
      [
        'Três zonas de mar',
        'Ficam perto da Costa do Poente, a nossa única costa no mapa de guerra. Quem vence missões ali controla a zona',
        'O comboio passa, e dá para desembarcar em outra costa',
      ],
      [
        'Frente pelo mar',
        'O transporte leva pelotões até uma província inimiga com praia',
        'Um segundo lugar para atacar, longe da fronteira',
      ],
      [
        'Céu da província',
        'Missões de caça e vigia dão cobertura por 4 horas',
        'Todos veem o inimigo e lutam com menos risco',
      ],
      ['Comboio aéreo', 'O cargueiro leva comida até a frente', 'A tropa cansa menos na marcha'],
      ['Porta-aviões', 'Construído por todos, com doações', 'Uma base aérea que anda pelo mar'],
    ],
    'dupla',
  )}<p class="linhas">A regra de hoje continua: a capital nunca pode ser atacada, e guerra só começa com o Alto Comando.</p>`,

  larga(
    'A operação com as três forças',
    'O momento mais grandioso do Conflito. Uma vez por mês, se houver guerra.',
    'x-junto',
    tab(
      ['1. Ver', '2. Abrir', '3. Chegar', '4. Tomar', '5. Segurar'],
      [
        [
          'Drones mostram a praia',
          'Bombardeiros calam os canhões',
          'Transportes levam os pelotões',
          'O Exército toma a costa',
          'A frota protege até o reforço vir',
        ],
      ],
      'curta igual',
    ) +
      `<p class="linhas">Cada cidadão joga a parte da sua força, na hora que puder. Os resultados se somam. ${conf}</p>`,
    'cena',
  ),

  parte(
    3,
    `${ideias.length} ideias, uma por uma`,
    'As 20 da versão 3, agora destrinchadas, e 8 novas de mar e ar. Nenhuma entra sem você marcar.',
    'i-20',
  ),

  ...T.IDEIAS.flatMap((g, k) =>
    [0, 2].map(
      (m) =>
        `${topo(g.tema, g.sub)}<div class="destr">${ideias
          .slice(k * 4 + m, k * 4 + m + 2)
          .map((i) => {
            const [passos, da, cuidado, etapa] = T.DETALHE[i.n];
            return `<div><div>${img(`i-${i.n}`, i.nome)}<p class="sit ${i.sit}">${SIT[i.sit]}</p><p class="et">Entra na etapa ${etapa}, ${T.ETAPAS[etapa - 1][1].toLowerCase().replace('marinha', 'Marinha').replace('aeronáutica', 'Aeronáutica')}</p></div><div><h3><span>${i.n}</span>${i.nome}</h3><p>${i.texto}</p><ol>${passos.map((x) => `<li>${x}</li>`).join('')}</ol><p><b>O que dá:</b> ${da}</p><p><b>Cuidado:</b> ${cuidado}</p></div></div>`;
          })
          .join('')}</div>`,
    ),
  ),

  fones(
    'De perto: o pelotão com história',
    'Ideia 1. O mesmo pelotão luta, aprende e coleciona marcas.',
    `${lista([
      '<b>Nome e bandeira</b> são escolhidos por você, em listas prontas. Assim não há nome ofensivo.',
      '<b>Cinco níveis.</b> Cada batalha conta, e o ganho por nível é pequeno, até 10% no total.',
      '<b>O sargento</b> tem um jeito, bom e ruim ao mesmo tempo. Ele fala no rádio durante a batalha.',
      '<b>As marcas</b> lembram os seus feitos, como a ponte que caiu ou o coronel que você prendeu.',
      '<b>Se o pelotão cair,</b> o sargento sempre se salva e forma outro. A história continua.',
    ])}<h3>Seis jeitos de sargento</h3>${tab(
      ['Teimoso', 'Ligeiro', 'Cuidadoso'],
      [
        ['Segura mais, recua devagar', 'Anda mais, aguenta menos', 'Perde menos gente, ataca menos'],
        ['<b>Esperto</b>', '<b>Barulhento</b>', '<b>Paizão</b>'],
        [
          'Vê armadilha, erra mais tiro',
          'Assusta o inimigo, é visto de longe',
          'Feridos voltam antes, treino mais lento',
        ],
      ],
      'curta igual jeitos',
    )}`,
    ['s-pelotao', 'Ficha do pelotão'],
  ),

  `${topo('De perto: os seis coronéis', 'Ideia 5. Cada um luta de um jeito e pede uma resposta diferente.')}${cartoes(
    T.CORONEIS.map(([k, n, jeito, resp]) => [
      `k-${k}`,
      n,
      `${jeito}.<br><b>Como vencer:</b> ${resp.toLowerCase()}.`,
    ]),
    'g3 objetivos',
  )}`,

  fones(
    'De perto: ir atrás de um coronel',
    'Ele foge, volta mais forte e traz a sua bandeira junto.',
    `<ol class="passo4">${[
      ['Aparece', 'Entra em uma província e fica lá por alguns dias.'],
      ['Você descobre', 'Cada batalha contra ele revela um costume e, por fim, o ponto fraco.'],
      ['Ele foge', 'Se você vence sem cercar, ele escapa. Volta com mais tropa e fala do último encontro.'],
      ['Você prende', 'Aí ele sai da guerra por uma semana, e o quepe vai para os seus troféus.'],
    ]
      .map(([a, b]) => `<li><b>${a}</b>${b}</li>`)
      .join(
        '',
      )}</ol><p class="linhas">Cada cidadão tem a própria história com os coronéis. Prender um deles não tira a chance dos outros.</p><p class="linhas">Os coronéis são personagens inventados, sem ligação com pessoas reais.</p>`,
    ['s-coronel', 'Ficha do coronel'],
  ),

  fones(
    'De perto: a operação da semana',
    'Ideia 13. Uma história curta, que termina com um grande objetivo.',
    `${tab(
      ['O que você fez', 'O que muda depois'],
      [
        ['Explodiu a ponte', 'O reforço inimigo não chega, mas o seu comboio dá a volta'],
        ['Tomou o rádio', 'Você ouve o plano dele e vê as emboscadas'],
        ['Salvou os moradores', 'Eles abrem um atalho na última batalha'],
        ['Perdeu uma batalha', 'A operação segue, com o caminho mais difícil'],
      ],
      'curta',
    )}${lista([
      'São cinco batalhas, no seu ritmo, de segunda a domingo.',
      'Quem começa no meio da semana tem os mesmos dias para terminar.',
      'O prêmio é um troféu e um enfeite, sem Đ. As batalhas usam as mesmas três com prêmio por dia.',
    ])}`,
    ['s-operacao', 'Operação da semana'],
  ),

  `${topo('De perto: reconstruir a província', 'Ideia 16. A guerra acaba, e o lugar volta a ter vida.')}<div class="g g2 dois antes">${[
    ['r-antes', 'Logo depois da batalha'],
    ['r-depois', 'Quando todos ajudam'],
  ]
    .map(([i, t]) => `<div>${img(i, t)}<h3>${t}</h3></div>`)
    .join('')}</div>${tab(
    ['Quem ajuda', 'O que se vê', 'O que a nação ganha', 'Por que é bom'],
    [
      [
        'Todos os cidadãos doam tábua, aço e pão',
        'Casa, posto e escola voltam, um por um, com os moradores',
        'A província produz material para a próxima campanha',
        'Dá um destino útil aos recursos, mesmo em tempo de paz',
      ],
    ],
    'curta igual',
  )}`,

  parte(
    4,
    'Etapas e escolhas',
    'A ordem de fazer, o cuidado com celular simples e o que depende de você.',
    'r-depois',
  ),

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

  `${topo('Oito etapas, uma por vez', 'Cada uma termina jogável, para você testar antes da próxima.')}${tab(['', 'Etapa', 'O que entra', 'O que testar'], T.ETAPAS, 'etapas')}<p class="linhas">Cada etapa nasce desligada, e você abre quando quiser. A batalha vem antes do quartel. Se comandar não for divertido, ajustamos cedo, antes de construir o resto. ${conf}</p>`,

  `${topo('Quais ideias entram?', `Marque ou responda com os números. A minha sugestão para já: ${NUM_JA.slice(0, -1).join(', ')} e ${NUM_JA.at(-1)}.`)}<div class="folha">${[
    0, 14,
  ]
    .map(
      (a) =>
        `<table><tr><th></th><th>Ideia</th><th>Já</th><th>Depois</th><th>Não</th></tr>${ideias
          .slice(a, a + 14)
          .map(
            (i) =>
              `<tr class="${i.sit}"><td>${i.n}</td><td>${i.nome}</td>${'<td><span class="cx"></span></td>'.repeat(3)}</tr>`,
          )
          .join('')}</table>`,
    )
    .join(
      '',
    )}</div><p class="linhas"><b>Por que só ${NUM_JA.length}?</b> Cinco dão apego, um rival, um motivo para voltar e um destino para os recursos. As outras três chegam junto com a Marinha e a Aeronáutica.</p>`,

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
      ['Árvore', `De cada jogador, com ${T.TOTAL_H} habilidades. Abre 2 das 4 linhas por caminho`],
      ['Quartel', 'Dentro da aba Conflito, sem ocupar lote no Mundo'],
    ].map((d, i) => [i + 1, ...d, '<span class="cx"></span>Concordo &nbsp; <span class="cx"></span>Mudar']),
    'dec',
  )}<p class="linhas">Os números são de exemplo. Antes de ligar, passam pelo simulador, e eu mostro o que precisar mudar.</p>`,

  `${topo('Mais cinco, sobre Marinha e Aeronáutica', 'Continuação da página anterior. Também usei a minha sugestão em todos.')}${tab(
    ['', 'Assunto', 'O que está no plano', ''],
    [
      ['Patente', 'Uma só, que vale nas três forças, com nomes próprios em cada uma'],
      ['Escolha da força', 'Como Cabo. Dá para trocar uma vez por mês, sem perder navio nem avião'],
      ['Porta-aviões', 'É da nação. Os cidadãos doam, e os pilotos usam'],
      ['Navio ou avião vencido', 'A tripulação se salva, ele volta para o conserto, e você paga o dano'],
      ['Ordem', 'Marinha na etapa 7 e Aeronáutica na etapa 8, depois do Exército pronto'],
    ].map((d, i) => [i + 11, ...d, '<span class="cx"></span>Concordo &nbsp; <span class="cx"></span>Mudar']),
    'dec dec2',
  )}<h3>O que já está ajustado a seu pedido</h3>${lista([
    'Compra sem limite para a tropa, tela da batalha, 12 objetivos, terrenos por dentro e quatro linhas por caminho.',
    'As ideias destrinchadas, e as novas de Marinha e Aeronáutica.',
    'Nada fala mais em ilhas de cidadãos. As bases usam áreas públicas do Mundo.',
  ])}`,
];

const acha = (t) => paginas.findIndex((p) => p.includes(t)) + 1;
const p = [3, ...[2, 3, 4].map((n) => acha(`<p>Parte ${n}</p>`)), paginas.length + 1];
for (const n of [1, 2, 3, 4])
  paginas[1] = paginas[1].replace(`PARTE${n}`, `Páginas ${p[n - 1]} a ${p[n] - 1}`);
paginas[1] = paginas[1].replace('FOLHA', acha('<h2>Quais ideias entram?'));

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  await grava(
    paginas,
    'Conflito: comande a sua própria tropa',
    'Nação Digital · Conflito mais interativo · versão 4 · 01/01/2027',
  );
