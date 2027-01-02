/* global process */
// PDF do plano único (doc 67): node scripts/prototipos/pdf-unico.mjs <pasta das imagens> <saída.pdf>
import { cartoes, conf, fones, grava, img, larga, lista, parte, tab, topo } from './pdf-kit.mjs';
import { CONTAS, IMPOSTO } from './textos-unico.mjs';
import { conflito, fora } from './unico-conflito.mjs';

const linhas = (t) => `<p class="linhas">${t}</p>`;
const nota = (t) => `<p class="nota">${t}</p>`;
const ultimo = CONTAS.at(-1);
const [primeiro] = CONTAS;
const extra = `<style>
.sete img{height:33mm}.sete{gap:4mm 6mm!important;margin-top:5mm}.sete p{font-size:11.5pt}
.pat{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm 7mm;margin-top:5mm}.pat img{width:100%;height:52mm;border-radius:4mm}.pat h3{margin:2mm 0 0;font-size:15pt}.pat p{font-size:12pt}.pat .txt{align-self:center;font-size:13pt}.pat .txt li{margin-top:2.5mm}
.tres3{display:grid;grid-template-columns:repeat(3,1fr);gap:7mm;margin-top:6mm}.tres3 img{width:100%;height:62mm;border-radius:4mm}.tres3 h3{margin:3mm 0 1mm;font-size:16pt}.tres3 ul{margin-top:1mm}.tres3 li{margin-top:1mm}
.imp{display:flex;height:22mm;margin-top:7mm;border-radius:4mm;overflow:hidden;color:#fff;font-weight:800;font-size:20pt}.imp span{display:grid;place-items:center}
.imp3{display:grid;grid-template-columns:repeat(3,1fr);gap:8mm;margin-top:5mm}.imp3 h3{margin:0 0 1mm;font-size:15pt}
.oito{display:grid;grid-template-columns:repeat(4,1fr);gap:5mm 6mm;margin-top:5mm}.oito img{width:100%;height:38mm;border-radius:4mm}.oito h3{margin:2mm 0 .5mm}.oito p{font-size:11.5pt;line-height:1.34}
.marca{display:grid;gap:5mm;margin-top:7mm}.marca div{padding:5mm 6mm;border:.5mm dashed #8b96a8;border-radius:4mm}.marca b{display:block}.marca p{margin-top:5mm;border-bottom:.25mm solid #8b96a8;color:#667085}
.est{position:relative;margin-top:5mm}.est img{width:100%;height:118mm;border-radius:4mm;object-fit:fill}.est svg{position:absolute;inset:0;width:100%;height:100%}
.poder td{padding-top:2.5mm;padding-bottom:2.5mm;font-size:12.3pt}.poder td:first-child{width:64mm;font-weight:700}.poder td:nth-child(2){width:128mm}
.mapa td:first-child{font-weight:700;width:56mm}.mapa td{padding-top:2.5mm;padding-bottom:2.5mm;font-size:12.3pt}
.choque td{padding-top:2.6mm;padding-bottom:2.6mm;font-size:12pt}.choque td:first-child{width:40mm;font-weight:700}.choque td:nth-child(2){width:96mm}
.pediu{margin-top:4mm}.pediu td{padding-top:2.5mm;padding-bottom:2.5mm}.pediu td:last-child{white-space:nowrap;padding-right:0}.ordem{margin-top:4mm}.ordem td{padding-top:1.4mm!important;padding-bottom:1.4mm!important}.ordem td:nth-child(2){width:58mm!important}.ordem td:nth-child(4){width:82mm!important}
.precos td{padding-top:1.7mm;padding-bottom:1.7mm}.duo{display:grid;grid-template-columns:1fr 1fr;gap:10mm}
.lim td{padding-top:3.2mm;padding-bottom:3.2mm;font-size:14pt}.lim td:first-child{font-weight:700}
.seis6 img{height:44mm}.larga.baixa6{height:98mm}.dec{margin-top:3mm!important}.dec td{padding-top:1.75mm!important;padding-bottom:1.75mm!important}.dec td:nth-child(2){width:62mm!important}</style>`;

const CAMINHO = [
  ['h-1', '1. Prefeito', 'Vê que falta um hospital e manda o ofício ao estado.'],
  ['h-2', '2. Governador', 'Confere o cofre do estado e entra com uma parte.'],
  ['h-3', '3. Ministério da Saúde', 'Analisa a necessidade e dá o parecer.'],
  ['h-4', '4. Alto Comando', 'Autoriza o que falta, ou devolve com o motivo.'],
  ['h-5', '5. Prefeitura', 'Recebe o dinheiro no cofre da obra e constrói.'],
  ['h-6', 'Pronto', 'A Saúde da cidade sobe, e chega mais gente.'],
];
const MINISTERIOS = [
  ['economia', 'Economia', 'Impostos, orçamento, empresas e mercado.'],
  ['defesa', 'Defesa', 'Bases, obras militares e operações.'],
  ['ciencia', 'Ciência e Tecnologia', 'Árvore de pesquisas e investimento científico.'],
  ['infra', 'Infraestrutura', 'Estradas, trem, porto, aeroporto e grandes obras.'],
  ['educacao', 'Educação', 'Escolas, Academia Nacional e formação.'],
  ['saude', 'Saúde', 'Hospitais, postos e o índice da população.'],
  ['exterior', 'Relações Exteriores', 'Tratados, alianças e comércio com as outras nações.'],
  ['verdade', 'Ministério da Verdade', 'Notícias oficiais e o ILC, pelas regras do jogo.'],
];
const paginas = [
  `${extra}<div class="capa">${img('capa-cc')}<div><h1>Nação Digital: o plano em um só lugar</h1><p class="sub">O bairro, o Conflito, o Alto Comando com os ministérios, as conversas e os esquadrões, juntos. Plano para você validar. Nada disto está no jogo ainda.</p></div></div>`,

  `${topo('O jogo inteiro em uma página', 'Três partes que se ajudam. As conversas e os esquadrões juntam as pessoas em todas elas.')}
   <div class="tres3">${[
     [
       'vida',
       'Bairro e cidades',
       ['Você cuida do seu bloco.', 'Os blocos fazem a cidade crescer.', 'A cidade paga imposto.'],
     ],
     [
       'comandar',
       'Conflito',
       [
         'Você treina a sua tropa com Democratas.',
         'Vence batalhas ao vivo.',
         'Ajuda a nação a ganhar a guerra.',
       ],
     ],
     [
       'esplanada',
       'Alto Comando',
       ['Escolhe a prioridade do país.', 'Autoriza as grandes obras.', 'Nunca joga no lugar dos outros.'],
     ],
   ]
     .map(([f, t, l]) => `<div>${img(f, t)}<h3>${t}</h3>${lista(l)}</div>`)
     .join('')}</div>
   ${nota(`Onde aparece ${conf} a ideia é minha e espera o seu sim. Se estranhar algo que não tem esse selo, diga também: nada está fechado.`)}`,

  `${topo('O que você pediu', 'E onde está neste PDF.')}
   ${tab(
     ['Você disse', 'O que fiz', 'Página'],
     [
       ['O novo conceito no bairro está interessante', 'Mantive e juntei o bloco com a cidade', 'PG_BAIRRO'],
       [
         'O Conflito até a versão 4 estava muito legal. O encaixe com o novo conceito ficou estranho',
         'A versão 4 voltou inteira, e o encaixe saiu',
         'PG_CONFLITO',
       ],
       ['Tropa só com Democratas', 'Saíram pão, tábua, aço e máquina. Ficou um preço só', 'PG_PRECO'],
       [
         'Limite por patente, balanceado',
         `De ${primeiro.vagas} a ${ultimo.vagas} pelotões. Nem o General passa de ${ultimo.maximo} pessoas`,
         'PG_LIMITE',
       ],
       ['O que o Alto Comando pode fazer', 'Poderes, limites, painel, ministérios e impostos', 'PG_ALTO'],
       [
         'Alto Comando: um pelo .env, outros pela administração, e uma parte por eleição',
         'Três caminhos, cinco cadeiras e a eleição passo a passo',
         'PG_CARGO',
       ],
       [
         'Chat de amigos e seguidores, chat do esquadrão e esquadrões mais visíveis',
         'Parte 4, nova nesta versão',
         'PG_GRUPO',
       ],
     ],
     'pediu',
   )}
   ${nota('<b>Para comentar:</b> diga o número da página, que está no rodapé, e o que mudar. Pode ser por partes, na ordem que quiser.')}`,

  `${topo('Como uma parte ajuda a outra', 'O dinheiro e o esforço dão a volta. Nenhum Democrata nasce no caminho.')}
   ${cartoes(
     [
       ['bloco', '1. Você cuida', 'Constrói, coleta e enfeita o seu bloco.'],
       ['cidade', '2. A cidade cresce', 'Chegam moradores, empresas e empregos.'],
       ['min-economia', '3. O imposto entra', 'E se divide entre cidade, estado e nação.'],
       ['h-5', '4. O governo investe', 'Hospital, escola, estrada e base militar.'],
       ['q-3', '5. Você treina a tropa', 'Com os Democratas que ganhou no jogo.'],
       ['g-novo', '6. A nação avança', 'Cada vitória sua enfraquece a frente inimiga.'],
     ],
     'g3 seis6',
   )}`,

  parte(
    1,
    'O bairro e as cidades',
    'O seu bloco, a cidade em volta dele e a nação de sete cidades.',
    'capa-bairro',
  ),

  `${larga('Você escolhe o quanto quer cuidar', 'Três tamanhos, em lotes no próprio mundo. Sem ilhas.', 'tamanhos', '', 'baixa6')}
   ${tab(
     ['Bloco', 'Cuidado por dia', 'Preço', 'Para quem'],
     [
       ['<b>Pequeno, 1 × 2</b>', '1 tarefa, 1 minuto', `Grátis ${conf}`, 'Quem entra rápido'],
       ['<b>Médio, 3 × 3</b>', '3 tarefas, 5 minutos', `Đ 300 ${conf}`, 'Quem joga todo dia'],
       [
         '<b>Grande, 10 × 15</b>',
         '6 tarefas, 15 minutos',
         `Đ 4.000, em dez partes ${conf}`,
         'Quem quer muita coisa para brincar',
       ],
     ],
     'curta',
   )}
   ${linhas('O tamanho dá espaço, e não poder. O limite de Đ 50 por dia é igual nos três.')}`,

  fones(
    'Quer mais espaço? Venda e compre outro',
    'A casa, a empresa e os enfeites vão junto.',
    `<div class="g g2">${img('troca1', 'Bloco médio')}${img('troca2', 'Bloco grande')}</div>
     ${lista([
       `O Estado compra o seu bloco pelo mesmo valor que você pagou. ${conf}`,
       'Empresa, estoque e produção nunca se perdem na mudança.',
       `O que não couber fica guardado no depósito. ${conf}`,
       `Dá para trocar uma vez a cada 7 dias. ${conf}`,
     ])}`,
    ['t-tamanho', 'Escolha do tamanho'],
    ['t-troca', 'Troca de bloco'],
  ),

  fones(
    'Um dia no seu bloco',
    'Entrar, coletar, cuidar e construir.',
    `<h3>O que você faz</h3>${lista([
      '<b>Coleta</b> tijolo, muda, tinta e até Đ 50 por dia.',
      '<b>Cuida</b>: varre, rega e conserta.',
      '<b>Constrói</b> casa, horta, oficina, postinho e mais.',
      '<b>Enfeita</b> com mais de 40 peças.',
    ])}<h3>O que o bloco devolve</h3>${lista([
      'Nota 70 ou mais: a sua empresa produz 5% a mais.',
      'Abaixo de 40: fica feio e rende 5% a menos.',
      'Ficou 30 dias fora? Ele vai para a borda do mapa, com tudo guardado.',
    ])}`,
    ['t-bloco', 'O bloco no celular'],
    ['t-construir', 'Construir'],
  ),

  `${topo('O bloco fica com a sua cara', 'Seis estilos. Cada prédio pode ter o seu.')}
   ${cartoes(
     ['Clássico', 'Colonial', 'Campo', 'Praia', 'Moderno', 'Futuro'].map((n, i) => [`est${i}`, n, '']),
     'g3 seis6',
   )}
   ${linhas('O estilo muda só o visual. Ninguém ganha vantagem por ter um prédio mais bonito.')}`,

  fones(
    'Visitar quem você segue',
    'Olhar, curtir e ajudar. Nunca estragar.',
    `${img('visita', 'Visita a um bloco', 'larga v')}
     ${lista([
       'Você ajuda até 5 blocos por dia.',
       'O celular só carrega por inteiro o bloco de quem você segue. Os outros aparecem como silhueta, e o jogo fica leve.',
       'Toque na silhueta para pedir para seguir.',
     ])}`,
    ['t-visita', 'Visita no celular'],
  ),

  `${larga('O centro é de todos', 'Oito quadras com os prédios públicos, os jogos e as pesquisas.', 'centro', '', 'media')}
   ${lista([
     'O centro tem 4 × 2 quadras, com lugar para obras futuras. Os blocos dos cidadãos ficam em volta.',
     'O porto e o aeroporto ficam na costa, ao sul, e aumentam quando a cidade cresce.',
     'Quando entra mais gente, o mapa ganha quadras novas.',
   ])}`,

  `${topo('De povoado a metrópole', 'A mesma cidade, conforme chegam moradores. Eles são do sistema, não precisam de jogador.')}
   ${cartoes(
     [
       ['povoado', 'Povoado', 'Até 1.999 moradores.'],
       ['vila', 'Vila', 'De 2.000 a 9.999.'],
       ['cidade', 'Cidade', 'De 10.000 a 39.999.'],
       ['metropole', 'Metrópole', `40.000 ou mais. ${conf}`],
     ],
     'g2 fases',
   )}`,

  fones(
    'O que faz a cidade crescer',
    'Oito fatores, os do seu texto. O mais fraco aparece primeiro.',
    `${tab(
      ['Fator', 'Como você ajuda'],
      [
        ['Moradia', 'Construir e melhorar casas'],
        ['Emprego', 'Abrir empresa e contratar'],
        ['Saúde', 'Postinho no bloco e obra do hospital'],
        ['Educação', 'Escolinha, Biblioteca e provas'],
        ['Segurança', 'Obras e Chamados da cidade'],
        ['Infraestrutura', 'Levar material para as obras'],
        ['Qualidade de vida', 'Cuidar e enfeitar o bloco'],
        ['Economia', 'Produzir, vender e exportar'],
      ],
      'curta',
    )}
    ${linhas(`Sem prefeito, a administração automática mantém o básico, até 55 de 100. ${conf}`)}`,
    ['f-cidade', 'Painel da cidade'],
  ),

  `${topo('Sete cidades, uma nação', 'São as sete províncias que já existem no mapa do Conflito.')}
   <div class="est">${img('nacao', 'As sete cidades')}</div>
   ${lista([
     `Três abrem primeiro: Capital Democrática, Campos do Leste e Costa do Poente. As outras andam sozinhas e abrem quando houver gente. ${conf}`,
     'Você mora em uma e pode visitar e vender para todas.',
   ])}`,

  ...conflito,

  parte(
    3,
    'O Alto Comando e os ministérios',
    'Quem cuida do país inteiro, sem jogar no lugar de ninguém.',
    'esplanada',
  ),

  `${topo('Três esferas de governo', 'Cada uma tem o seu território e o seu cofre.')}
   <div class="tres3">${[
     [
       'cidade',
       'Prefeitura',
       [
         'Cuida de uma cidade.',
         'Obras, serviços, empresas e empregos.',
         'Pede ajuda quando o dinheiro não dá.',
       ],
     ],
     [
       'h-2',
       'Governo do estado',
       [
         'Cuida de um grupo de cidades.',
         'Divide o investimento entre elas.',
         'Analisa os pedidos das prefeituras.',
       ],
     ],
     [
       'h-4',
       'Alto Comando',
       ['Cuida da nação.', 'Define prioridades e grandes projetos.', 'Coordena os oito ministérios.'],
     ],
   ]
     .map(([f, t, l]) => `<div>${img(f, t)}<h3>${t}</h3>${lista(l)}</div>`)
     .join('')}</div>
   ${nota('O cofre de cada esfera é público. Ele nunca se mistura com a carteira de quem está no cargo.')}`,

  `${topo('Três estados para sete cidades', `O seu texto pede estados, e o mapa só tem cidades. Esta é a minha sugestão. ${conf}`)}
   <div class="est">${img('nacao', 'Os três estados')}<svg viewBox="0 0 1700 859" preserveAspectRatio="none"><g stroke-width="7" fill-opacity=".2"><ellipse cx="300" cy="455" rx="215" ry="285" fill="#2f6fd0" stroke="#2f6fd0"/><ellipse cx="820" cy="450" rx="205" ry="345" fill="#d99a1c" stroke="#d99a1c" transform="rotate(-27 820 450)"/><ellipse cx="1290" cy="420" rx="355" ry="200" fill="#c0504d" stroke="#c0504d" transform="rotate(17 1290 420)"/></g><g font-family="A" font-size="46" font-weight="800" fill="#fff" stroke="#1b2230" stroke-width="10" paint-order="stroke" text-anchor="middle"><text x="300" y="470">Oeste</text><text x="775" y="470">Centro</text><text x="1270" y="470">Leste</text></g></svg></div>
   ${lista([
     '<b>Oeste:</b> Costa do Poente e Serra da Aliança. <b>Centro:</b> Capital Democrática e Vale Cívico. <b>Leste:</b> Campos do Leste, Bosque da União e Passo do Norte.',
     'Cada estado começa com uma cidade aberta aos jogadores.',
   ])}`,

  `${topo('O que o Alto Comando pode fazer', 'As oito funções do seu PDF, transformadas em botões no jogo.')}
   ${tab(
     ['Função', 'No jogo', 'Hoje já existe?'],
     [
       ['Prioridades nacionais', `Escolhe uma área por 30 dias. Ela recebe verba primeiro ${conf}`, 'Não'],
       ['Coordenar ministérios', 'Nomeia e encerra ministros, e vê o que cada um entregou', 'Não'],
       ['Orçamento nacional', 'Divide a parte do Tesouro entre os ministérios', 'Sim, na administração'],
       ['Grandes investimentos', 'Autoriza ou devolve os pedidos, sempre com motivo', 'Em parte'],
       ['Estados e cidades', 'Vê os índices de todos e quem precisa de ajuda', 'Não'],
       ['Crises nacionais', 'Declara a crise e abre uma missão para todos', 'Não'],
       ['Diretrizes', 'Declara guerra, assina trégua e, depois, faz tratados', 'Guerra e trégua, sim'],
       ['Resultados', 'Publica o relatório do mês', 'Não'],
     ],
     'poder',
   )}`,

  `${topo('O que o Alto Comando não pode', `Estes limites protegem o jogo e quem joga. ${conf}`)}
   ${tab(
     ['Não pode', 'Por quê'],
     [
       ['Criar Democratas', 'Isso é do Banco Central, que é independente'],
       ['Passar dinheiro público para uma pessoa', 'O cofre só paga obra, pesquisa e serviço'],
       ['Mexer no bloco, na empresa ou na tropa de alguém', 'São do jogador'],
       ['Mudar ou ver o voto de alguém', 'O voto é secreto. Obras e pesquisas seguem com o povo'],
       ['Mudar o ILC de alguém na mão', 'O ILC segue as regras e os recursos que já existem'],
       ['Ter mais tropa ou ganhar mais Democratas', 'O cargo dá responsabilidade, não vantagem'],
       ['Decidir escondido', 'Toda decisão tem motivo, fica registrada e aparece para todos'],
     ],
     'mapa',
   )}
   ${nota(`Separei dois papéis. <b>Administrador</b> cuida do aplicativo: preços, contas e moderação. <b>Alto Comando</b> é um cargo dentro do jogo. Hoje você tem os dois. ${conf}`)}`,

  fones(
    'O painel do Alto Comando',
    'O do seu PDF, no estilo do jogo.',
    `${lista([
      '<b>Em cima</b>, a situação do país em seis números.',
      '<b>No meio</b>, o que espera a sua decisão, com prazo.',
      '<b>Embaixo</b>, os botões de comando.',
    ])}
    <h3>Ao abrir um pedido</h3>${lista([
      'Quanto custa, quem já entrou com quanto e quanto falta.',
      'O parecer do ministério.',
      'Quanto sobra no Tesouro depois.',
      'O motivo é obrigatório, e todos podem ler.',
    ])}
    ${linhas('Acima de Đ 5.000, duas pessoas aprovam, como já é hoje nas despesas do governo. Os valores das telas são exemplos.')}`,
    ['n-painel', 'Painel'],
    ['n-pedido', 'Pedido de investimento'],
  ),

  `${topo('Para onde vai o imposto', 'A sua divisão, feita sozinha pelo jogo a cada imposto pago.')}
   <div class="imp">${IMPOSTO.map(([, v, c]) => `<span style="width:${v}%;background:${c}">${v}%</span>`).join('')}</div>
   <div class="imp3">${[
     'Ruas, escola, posto, coleta e obras da cidade.',
     'Ajuda as cidades menores e as obras entre elas.',
     'Ministérios, defesa, ciência e grandes projetos.',
   ]
     .map(
       (t, i) =>
         `<div><h3>${IMPOSTO[i][0]}</h3><p>${t}</p><p><b>De cada Đ 1.000: Đ ${IMPOSTO[i][1] * 10}</b></p></div>`,
     )
     .join('')}</div>
   <h3>Cuidado antes de ligar</h3>${lista([
     'Hoje todo o imposto vai para o Tesouro, que também paga a renda do cidadão, os salários e os prêmios.',
     'Com 35%, pode faltar. Por isso o simulador roda 90 dias antes, e você vê o resultado.',
     `Começa valendo só para o imposto novo, o dos moradores da cidade. Se fechar a conta, entra o das empresas. ${conf}`,
     'Os três números ficam na Configuração, para você ajustar.',
   ])}`,

  `${topo('Os oito ministérios', 'Cada um cuida de um setor do país.')}
   <div class="oito">${MINISTERIOS.map(([f, t, s]) => `<div>${img(`min-${f}`, t)}<h3>${t}</h3><p>${s}</p></div>`).join('')}</div>
   ${linhas(`Hoje o orçamento do jogo tem dez divisões. Renda do cidadão, salários e reserva entram na Economia. Esportes e Cultura entra na Educação. ${conf}`)}`,

  fones(
    'O que o ministro faz',
    'Propõe e acompanha. Quem paga é o jogo.',
    `${lista([
      'Escolhe a meta da semana do seu setor.',
      'Propõe obras e campanhas, e diz por quê.',
      'Dá o parecer nos pedidos das cidades.',
      'Publica no Feed pelo ministério.',
    ])}
    <h3>E o dinheiro?</h3>
    <p>Você tinha decidido que ministro <b>não mexe em dinheiro</b>. O PDF novo diz que o ministério <b>executa os investimentos autorizados</b>. Dá para ter os dois:</p>
    ${lista([
      `O ministro propõe, o Alto Comando autoriza, e o jogo paga direto a obra. ${conf}`,
      'O dinheiro nunca passa pela carteira do ministro.',
    ])}`,
    ['n-proposta', 'Gabinete do ministro'],
    ['t-saude', 'Página do ministério'],
  ),

  `${topo('Na prática: a cidade precisa de um hospital', 'O exemplo do seu PDF, passo a passo.')}
   ${cartoes(CAMINHO, 'g3 seis6')}
   ${linhas('Se a prefeitura tem dinheiro, os passos 2, 3 e 4 nem acontecem: ela constrói direto.')}`,

  fones(
    'Como as esferas conversam',
    'Uma conversa por estado, com ofícios dentro dela. A dos amigos e a do esquadrão estão na Parte 4.',
    `${tab(
      ['Ferramenta', 'Para que serve'],
      [
        ['<b>Conversa</b>', 'Falar rápido entre prefeitos, governador e ministério'],
        ['<b>Ofício</b>', 'Pedir ou responder algo oficial, com número e prazo'],
        ['<b>Pedido de investimento</b>', 'Ofício que já leva a conta da obra'],
        ['<b>Relatório</b>', 'Montado pelo jogo no fim do mês'],
        ['<b>Diretriz</b>', 'Prioridade do Alto Comando, que todos veem'],
      ],
      'curta',
    )}
    ${lista([
      'Só quem está no cargo entra na conversa. As decisões são públicas.',
      `Pedido sem resposta em 3 dias segue pela regra automática, para nada travar. ${conf}`,
      'As conversas têm denúncia e moderação, como no Feed.',
    ])}`,
    ['n-conversa', 'Conversa do estado'],
    ['n-prioridade', 'Prioridade nacional'],
  ),

  `${topo('Quando vem uma crise', `O Alto Comando chama, e todos podem ajudar. ${conf}`)}
   <div class="tres3">${[
     [
       'paz1',
       '1. O aviso',
       ['Enchente, seca, doença ou ataque.', 'O Alto Comando declara a crise e explica.'],
     ],
     [
       'paz5',
       '2. A ajuda',
       ['Militares resgatam e levam comida.', 'Empresas entregam material. Civis atendem nos jogos.'],
     ],
     ['paz6', '3. A volta', ['A cidade se recupera aos poucos.', 'Quem ajudou ganha medalha.']],
   ]
     .map(([f, t, l]) => `<div>${img(f, t)}<h3>${t}</h3>${lista(l)}</div>`)
     .join('')}</div>
   ${lista([
     'Crise nunca destrói bloco, casa, empresa ou estoque de um cidadão. Ela baixa um índice da cidade por alguns dias.',
     'No máximo uma por mês, e com fim marcado, para não cansar.',
   ])}`,

  fones(
    'E se ninguém estiver no cargo?',
    'O país não para. Foi um pedido seu.',
    `${tab(
      ['Cargo vazio', 'O jogo faz sozinho'],
      [
        ['<b>Prefeito</b>', 'Mantém os serviços básicos da cidade'],
        ['<b>Governador</b>', 'Ajuda a cidade com o índice mais baixo'],
        ['<b>Ministro</b>', 'Escolhe a meta da semana do setor'],
        ['<b>Alto Comando</b>', 'Segue a divisão normal da verba e mantém a paz'],
      ],
    )}
    ${lista([
      'O automático faz o básico, e sempre um pouco pior que uma pessoa.',
      'Ele nunca declara guerra, nem autoriza gasto extraordinário.',
      `Quem ficar 7 dias fora do cargo dá lugar ao automático até voltar. ${conf}`,
    ])}`,
    ['t-auto', 'Administração automática'],
  ),

  `${topo('Como alguém se torna Alto Comando', 'Três caminhos, como você definiu.')}
   <div class="tres3">${[
     [
       'ac-1',
       '1. Definido por você',
       [
         'Você escreve o e-mail da pessoa no <b>.env</b>, na variável HIGH_COMMAND_EMAIL.',
         'Vale quando ela entra no jogo.',
         'É uma pessoa só, e a cadeira não vence.',
       ],
     ],
     [
       'ac-2',
       '2. Nomeado pela administração',
       [
         'O administrador escolhe um cidadão e escreve o motivo.',
         'A pessoa aceita ou recusa.',
         'A administração também pode tirar do cargo.',
       ],
     ],
     [
       'ac-3',
       '3. Eleito pelo povo',
       ['O cidadão se candidata.', 'Todos votam, em segredo.', 'Os mais votados tomam posse.'],
     ],
   ]
     .map(([f, t, l]) => `<div>${img(f, t)}<h3>${t}</h3>${lista(l)}</div>`)
     .join('')}</div>
   ${nota('O e-mail fica só no servidor, como já é com os administradores. Ele nunca vai para o código nem aparece no jogo.')}`,

  `${larga('Cinco cadeiras', `Número ímpar, para nunca empatar. ${conf}`, 'ac-4', '', 'baixa6')}
   ${tab(
     ['Cadeira', 'Quantas', 'Quanto dura', 'Como sai'],
     [
       ['<b>Definida no .env</b>', '1', 'Sem prazo', 'Você troca o e-mail no servidor'],
       ['<b>Nomeada</b>', '2', '90 dias, e pode renovar', 'Renúncia ou decisão da administração, com motivo'],
       [
         '<b>Eleita</b>',
         '2',
         '60 dias, até duas vezes seguidas',
         'Renúncia, fim do prazo ou punição na Justiça',
       ],
     ],
     'curta',
   )}
   ${linhas('Cada um cuida do dia a dia sozinho. <b>Guerra, trégua, crise e gasto acima de Đ 5.000</b> pedem três votos das cinco cadeiras. Com menos de três pessoas no cargo, a administração confirma.')}`,

  fones(
    'Nomear, pela administração',
    'Uma tela só, com as cadeiras e o motivo.',
    `${lista([
      'Mostra quem está em cada cadeira, como chegou e quanto falta.',
      'O motivo é obrigatório e fica no registro público.',
      'O nomeado recebe um aviso e tem 3 dias para aceitar.',
      'Tirar alguém do cargo também pede motivo.',
    ])}
    <h3>O que o cargo não dá</h3>${lista([
      'Não vira administrador do aplicativo.',
      'Não vê dados privados de ninguém.',
      'Não ganha Democratas nem tropa a mais.',
    ])}`,
    ['n-nomear', 'Nomear'],
  ),

  `${topo('A eleição, passo a passo', `Dez dias, a cada 60. O jogo abre, conta e dá posse sozinho. ${conf}`)}
   ${cartoes(
     [
       ['h-1', '1. Inscrição, 3 dias', 'Quem cumpre os requisitos se candidata e escolhe uma prioridade.'],
       [
         'centro',
         '2. Campanha, 4 dias',
         'Cada candidato tem uma página. Todos aparecem igual, em ordem sorteada.',
       ],
       ['ac-3', '3. Votação, 3 dias', 'Cada cidadão tem um voto, secreto. Chega aviso no celular.'],
       ['ac-4', '4. Posse', 'Os dois mais votados assumem, e a notícia sai no Feed.'],
     ],
     'g4 passos',
   )}
   ${lista([
     'Empate: entra quem é cidadão há mais tempo.',
     'Com menos de três candidatos, a inscrição fica aberta por mais 3 dias. Se ainda faltar, a cadeira espera a próxima eleição.',
     'Se um eleito sair antes, entra o próximo mais votado.',
   ])}`,

  fones(
    'Votar e se candidatar',
    'Na aba Governo, junto das outras votações.',
    `<h3>Para votar</h3>${lista(['Cadastro completo e 7 dias de cidadania.', 'Um toque no nome e a confirmação.'])}
     <h3>Para se candidatar ${conf}</h3>${lista([
       '30 dias de cidadania.',
       'Ter jogado em 15 dos últimos 30 dias.',
       'Não ter advertência valendo na Justiça.',
       'Qualquer carreira pode, e não custa nada.',
     ])}`,
    ['n-eleicao', 'Votação'],
    ['n-candidato', 'Candidatura'],
  ),

  `${topo('Para a eleição ser justa', 'O que pode dar errado e como o jogo evita.')}
   ${tab(
     ['Risco', 'O que o jogo faz'],
     [
       ['Conta falsa para votar', 'Só vota quem tem 7 dias de cidadania e cadastro confirmado'],
       ['Comprar voto', 'O voto é secreto, não rende nada, e ninguém consegue provar em quem votou'],
       ['Ganhar quem tem mais dinheiro', 'Não existe propaganda paga. Riqueza e patente não dão peso'],
       ['Seguir a maioria', 'Durante a votação só aparece quantas pessoas votaram'],
       ['Ofensa na campanha', 'O texto é curto, pode ser denunciado e passa pela moderação'],
       ['Sempre os mesmos', 'No máximo duas vezes seguidas na cadeira eleita'],
     ],
     'mapa',
   )}
   ${nota(`Prefeitos e governadores ainda não foram definidos por você. A mesma eleição pode servir para eles depois, com voto só de quem mora no lugar. ${conf}`)}`,

  parte(
    4,
    'Conversas e esquadrões',
    'Falar com os amigos, combinar com o grupo e mostrar a todos o que ele fez.',
    'sq-praca',
  ),

  fones(
    'Três conversas em um lugar só',
    'Um botão de conversa no alto do Início, com o número de mensagens novas.',
    `${tab(
      ['Conversa', 'Quem participa', 'Para que serve'],
      [
        ['<b>Amigos</b>', 'Você e uma pessoa', 'Conversar, chamar para a batalha e pedir ajuda no bloco'],
        ['<b>Esquadrão</b>', 'Até 10 pessoas do grupo', 'Combinar a ação da semana'],
        ['<b>Governo</b>', 'Quem está no cargo', 'A conversa entre as esferas, que já estava no plano'],
      ],
      'curta',
    )}
    ${lista([
      'O visual é um só. Quem aprende uma, sabe usar as três.',
      'Quem não tem cargo nem vê a aba Governo.',
      `O botão também fica na folha Mais. ${conf}`,
    ])}`,
    ['n-conversas', 'Conversas'],
  ),

  fones(
    'Amigos e seguidores',
    'O jogo já tem Seguir. O chat usa isso.',
    `<h3>Amigo é quem você segue e segue você ${conf}</h3><p>Entre amigos, a conversa abre direto.</p>
     <h3>Seguidor manda um pedido</h3>${lista([
       'Ele escreve uma mensagem só, e você aceita ou recusa.',
       'Enquanto você não aceita, ele não pode mandar outra.',
       'Quem não segue você não consegue escrever.',
     ])}
     <h3>Mais do que texto</h3><p>Dá para mandar um convite de batalha, o seu bloco ou uma obra. A pessoa toca e vai direto para lá.</p>`,
    ['n-amigo', 'Conversa com um amigo'],
    ['n-pedidos', 'Pedidos'],
  ),

  fones(
    'O chat do esquadrão',
    'O grupo combina ali e age dali mesmo.',
    `${lista([
      'No alto fica presa a <b>ação da semana</b>, com quanto falta.',
      'O jogo avisa na conversa quando alguém ajuda.',
      'Um chamado, uma obra ou uma batalha aparecem com o botão para entrar.',
      'Quem entra no grupo vê a conversa só a partir daquele dia.',
      'Quem lidera pode apagar mensagem e silenciar alguém por um dia.',
    ])}
    <h3>Aviso no celular</h3><p>Cada conversa pode ser silenciada. O aviso diz só “Mensagem nova no seu esquadrão”, sem nome e sem texto.</p>`,
    ['n-sqchat', 'Chat do esquadrão'],
  ),

  `${topo('Conversar com segurança', `Chat é o que mais pede cuidado em um jogo. Isto entra junto, no primeiro dia. ${conf}`)}
   ${tab(
     ['Cuidado', 'Como funciona'],
     [
       ['Bloquear', 'Um toque. A pessoa não escreve mais e não fica sabendo'],
       ['Denunciar', 'Vai para a moderação que já existe, com as mensagens que você escolher'],
       ['Filtro de palavras', 'O mesmo do Feed, antes de a mensagem sair'],
       ['Quem lê', 'A equipe só abre o que for denunciado, e a abertura fica registrada'],
       ['Mensagem demais', 'Limite por minuto e por dia, contra propaganda e robô'],
       ['Só texto no começo', 'Sem foto, áudio ou link de fora'],
       ['Dinheiro e golpe', 'Não dá para mandar Democratas pelo chat. Negócio é só no Mercado'],
       ['Tempo guardado', 'Mensagens somem depois de 90 dias'],
     ],
     'mapa',
   )}
   ${nota('O chat não é secreto como o do WhatsApp: as mensagens ficam no servidor do jogo. Isso será dito à pessoa na primeira vez.')}`,

  `${topo('Os esquadrões hoje e com o plano', 'Hoje o esquadrão quase não aparece. Ele fica escondido dentro da aba Cidadão.')}
   ${tab(
     ['', 'Hoje', 'Com o plano'],
     [
       [
         'Onde aparece',
         'Uma tela em Cidadão e na folha Mais',
         'No Mundo, no Feed, nas obras, no Conflito e no perfil',
       ],
       ['O que conta', 'Só dias completos no plano do dia', 'Também obras, chamados, batalhas e visitas'],
       ['Identidade', 'Um nome', 'Nome, bandeira e cor, de listas prontas'],
       ['Para quem é de fora', 'Nome e números, e só dos abertos', 'Uma página com o que o grupo fez'],
       ['Conversa', 'Não tem', 'Chat do esquadrão'],
       ['Prêmio', 'Aceleradores pela meta da semana', 'O mesmo, mais placas e enfeites. Sem Đ'],
     ],
     'tres hoje',
   )}
   ${nota('Continua igual: até 10 pessoas, um esquadrão por cidadão, aberto ou com código.')}`,

  `${topo('Ações em que o esquadrão ajuda', 'Tudo isto já existe ou já está no plano. O que muda é o grupo aparecer.')}
   ${cartoes(
     [
       ['sq-obra', 'Obras da cidade', 'O grupo leva material e vê a barra subir.'],
       ['paz3', 'Chamados e crises', 'Saúde, coleta, transporte e socorro.'],
       ['h-batalha', 'Frente de guerra', 'As vitórias de todos se somam na mesma província.'],
       ['r-depois', 'Reconstrução', 'Depois da guerra, as casas voltam.'],
       ['sq-bloco', 'Cuidar de blocos', 'Visitar e ajudar quem está precisando.'],
       ['min-ciencia', 'Projetos nacionais', 'Contribuir com pesquisa e grandes projetos.'],
     ],
     'g3 seis6',
   )}
   ${linhas('Ninguém precisa jogar na mesma hora. Cada um faz a sua parte quando pode, e o grupo soma.')}`,

  fones(
    'O esquadrão aparece na obra',
    'Hoje a obra mostra as pessoas que ajudam. Agora mostra também o grupo.',
    `${lista([
      'Ao tocar na obra, a pessoa vê os esquadrões que já ajudaram.',
      '<b>Ajudar com o meu esquadrão</b> já conta para os dois.',
      'Quem joga sozinho aparece na soma dos cidadãos.',
      'A <b>placa</b> da obra pronta, que já existe, passa a trazer os esquadrões.',
    ])}
    <h3>A página do esquadrão</h3>${lista([
      'Mostra as ações da semana e as placas.',
      'Qualquer pessoa pode abrir, a partir da obra, do Feed ou do perfil.',
      'Os nomes dos membros só aparecem para o grupo, como hoje.',
    ])}`,
    ['n-sqobra', 'Obra'],
    ['n-esquadrao', 'Página do esquadrão'],
  ),

  `${larga('A Praça dos Esquadrões', `Um lugar no centro da cidade, com as bandeiras dos grupos que mais variaram as ações na semana. ${conf}`, 'sq-praca', '', 'media')}
   ${lista([
     'Cinco bandeiras por semana. Tocar em uma abre a página do grupo.',
     'Quem esteve em uma semana dá lugar a outro na seguinte, para todos terem a vez.',
     'Não é um ranking de quem tem mais: vale fazer coisas diferentes, e um grupo de três pessoas também chega lá.',
   ])}`,

  fones(
    'Onde mais ele aparece',
    'Sem encher a tela de ninguém.',
    `${tab(
      ['Lugar', 'O que mostra'],
      [
        ['<b>Início</b>', 'Uma linha com a ação da semana e quanto falta'],
        ['<b>Feed</b>', 'Uma publicação por dia, no máximo, quando o grupo termina algo grande'],
        ['<b>Mundo</b>', 'Bandeira na obra, placa no prédio e a Praça'],
        ['<b>Conflito</b>', 'Bandeira na província em que o grupo está lutando'],
        ['<b>Perfil</b>', 'Nome e cor do esquadrão, se a pessoa permitir'],
        ['<b>Mais</b>', 'Lista do que os esquadrões acabaram de fazer'],
      ],
      'curta',
    )}
    ${lista(['Quem lidera decide se o grupo aparece para fora. Esquadrão fechado começa escondido.'])}`,
    ['n-esquadroes', 'Esquadrões'],
  ),

  `${topo('A ação da semana', `Toda segunda, o grupo escolhe em que vai ajudar. ${conf}`)}
   <div class="tres3">${[
     [
       'sq-praca',
       '1. Escolher',
       ['O jogo sugere três ações, conforme o que a cidade precisa.', 'Os membros votam até o fim do dia.'],
     ],
     [
       'sq-obra',
       '2. Ajudar',
       ['Cada ajuda soma, grande ou pequena.', 'A meta depende de quantas pessoas estão ativas.'],
     ],
     [
       'sq-bloco',
       '3. Comemorar',
       ['Quem ajudou recebe uma parcela de acelerador.', 'O grupo ganha a placa e enfeites para a bandeira.'],
     ],
   ]
     .map(([f, t, l]) => `<div>${img(f, t)}<h3>${t}</h3>${lista(l)}</div>`)
     .join('')}</div>
   ${lista([
     'A meta de 15 dias completos continua, com o mesmo prêmio.',
     'Não completou? Ninguém perde nada, e o que foi entregue já ajudou a cidade.',
     'Nenhum esquadrão ataca ou atrapalha outro.',
   ])}`,

  `${topo('Onde o novo mexe com o que você já tinha decidido', 'Oito pontos, com o que recomendo em cada um.')}
   ${tab(
     ['Assunto', 'O choque', 'Recomendo'],
     [
       [
         'Tropa',
         'Antes, compra sem limite de recursos. Agora, só Democratas e com limite',
         'Vale o de agora',
       ],
       [
         'Impostos',
         'O plano das cidades dizia 80% para a cidade. O seu texto diz 40, 25 e 35',
         'Vale o seu, depois de simular',
       ],
       [
         'Ministros',
         'Não mexem em dinheiro, mas o ministério executa',
         'Ministro propõe, Alto Comando autoriza, jogo paga',
       ],
       [
         'Votação',
         'O povo escolhe a obra, e o Alto Comando autoriza a verba',
         'O voto escolhe qual. O Alto Comando só libera a parte que falta',
       ],
       [
         'Eleição',
         'A Constituição do jogo deixa nomeações e sucessão fora do voto popular',
         'Escrever no texto que as cadeiras eleitas são a exceção',
       ],
       [
         'ILC',
         'O Ministério da Verdade administra, e o ILC é privado',
         'O ministério cuida das regras e notícias. Não vê nem muda a nota de ninguém',
       ],
       [
         'Esquadrão',
         'Nasceu sem conversa, sem aparecer para fora e sem ranking',
         'Ganha chat e página pública. Segue sem ranking, e com os nomes só para o grupo',
       ],
       [
         'Administração',
         'Você tinha deixado para um plano separado, depois',
         'O desenho entra aqui. Programar fica mais para o fim',
       ],
     ],
     'choque',
   )}`,

  `${topo('Em que ordem fazer', 'Uma etapa por vez, para testar e ajustar antes da próxima.')}
   ${tab(
     ['', 'Etapa', 'O que entra', 'Só avança quando'],
     [
       [
         '1',
         'Protótipo da cidade',
         'Uma cidade fora do jogo: gente, emprego, imposto 40/25/35',
         'A conta de 90 dias fecha',
       ],
       [
         '2',
         'Primeira batalha',
         'Um campo, tutorial e pelotões emprestados',
         'Comandar é divertido no celular simples',
       ],
       ['3', 'Cidade nova', 'Centro, costa, três tamanhos de bloco e a mudança', 'Ninguém perdeu nada'],
       [
         '4',
         'Conversas e esquadrões',
         'Chats, página do esquadrão, ação da semana e placas',
         'A moderação dá conta',
       ],
       ['5', 'Quartel', 'Treino só com Democratas e limite por patente', 'O preço está justo para o Soldado'],
       ['6', 'Meu bloco completo', 'Coleta, cuidado, índices, estilos e visitas', 'O jogo segue leve'],
       [
         '7',
         'Governo que anda',
         'Semana automática, painel e Alto Comando pelo .env e por nomeação',
         'Você consegue pausar e mudar tudo',
       ],
       [
         '8',
         'Ministérios',
         'Os oito, com ministros e metas. Primeira eleição do Alto Comando',
         'Uma proposta vai do começo ao fim',
       ],
       [
         '9',
         'Três cidades',
         'Prefeitos, governadores, ofícios e pedidos',
         'Você definiu como se escolhem prefeito e governador',
       ],
       [
         '10',
         'Conflito completo',
         'Mapa vivo, árvore, bases, Marinha e Aeronáutica',
         'As batalhas estão equilibradas',
       ],
       ['11', 'Nação no mundo', 'Crises, tratados e território novo', 'Há mais de uma cidade viva'],
     ],
     'etapas ordem',
   )}
   ${linhas(`A ordem é minha sugestão. ${conf} Cada etapa nasce desligada, e só vai ao ar com a sua autorização.`)}`,

  `${topo('Governo e ordem: pontos 21 a 30', 'Os pontos 1 a 20 são do Conflito, nas páginas PG_PONTOS. Responda só o que quer mudar.')}
   ${tab(
     ['', 'Assunto', 'O que está no plano', ''],
     [
       ['21', 'Imposto 40/25/35', 'Primeiro o imposto novo das cidades; depois o das empresas'],
       ['22', 'Estados', 'Três: Oeste, Centro e Leste'],
       ['23', 'Ministro e dinheiro', 'Propõe, o Alto Comando autoriza e o jogo paga'],
       ['24', 'Administrador e Alto Comando', 'Papéis separados'],
       ['25', 'Ordem', 'As onze etapas da página anterior'],
       ['26', 'Cadeiras', 'Cinco: uma do .env, duas nomeadas e duas eleitas'],
       ['27', 'Tempo no cargo', 'O do .env não vence. Nomeado, 90 dias. Eleito, 60 dias'],
       ['28', 'Candidato', '30 dias de cidadania, 15 dias jogados no mês e sem advertência'],
       ['29', 'Eleição', 'A cada 60 dias, em dez dias: inscrição, campanha e voto'],
       ['30', 'Guerra e gasto grande', 'Pedem três das cinco cadeiras'],
     ].map((l) => [...l, '<i class="cx"></i>Concordo <i class="cx"></i>Mudar']),
     'dec',
   )}`,

  `${topo('Conversas e esquadrões: pontos 31 a 36', 'Os últimos. Responda só o que quer mudar.')}
   ${tab(
     ['', 'Assunto', 'O que está no plano', ''],
     [
       ['31', 'Amigo', 'Quem você segue e segue você. Seguidor manda um pedido'],
       ['32', 'Regras do chat', 'Só texto, 90 dias guardado, e a equipe só lê o que for denunciado'],
       ['33', 'Esquadrão para fora', 'Mostra as ações e a bandeira. Os nomes, só para o grupo'],
       ['34', 'Praça dos Esquadrões', 'Cinco por semana, em rodízio e sem ranking'],
       ['35', 'Ação da semana', 'O grupo escolhe entre três, e todos que ajudam ganham'],
       ['36', 'Prêmio do esquadrão', 'Acelerador, placa e enfeite. Nunca Đ'],
     ].map((l) => [...l, '<i class="cx"></i>Concordo <i class="cx"></i>Mudar']),
     'dec dec2',
   )}
   ${nota('Com o seu sim, escrevo o guia em .md, com o bairro em detalhe e o caminho até a produção.')}`,
];

// Os números das páginas saem da posição de cada uma.
const acha = (t) => {
  const i = paginas.findIndex((p) => p.includes(`<h1>${t}`) || p.includes(`<h2>${t}`));
  if (i < 0) throw new Error(`página não achada: ${t}`);
  return i + 1;
};
const [bairro, guerra, alto] = ['O bairro e as cidades', 'O Conflito, na versão 4', 'O Alto Comando e'].map(
  acha,
);
const limite = acha('O limite de cada patente');
const pontos = acha('Conflito: pontos 1 a 10');
const PG = {
  PG_BAIRRO: `${bairro} a ${guerra - 1}`,
  PG_CONFLITO: `${guerra} a ${alto - 1}`,
  PG_PRECO: `${acha('Quanto custa cada pelotão')} e ${acha('Quanto custa cada navio')}`,
  PG_LIMITE: `${limite} a ${limite + 2}`,
  PG_ALTO: `${alto} a ${acha('E se ninguém estiver')}`,
  PG_CARGO: `${acha('Como alguém se torna')} a ${acha('Para a eleição ser justa')}`,
  PG_GRUPO: `${acha('Conversas e esquadrões')} a ${acha('A ação da semana')}`,
  PG_PONTOS: `${pontos} e ${pontos + 1}`,
};
for (const [i, p] of paginas.entries()) paginas[i] = p.replace(/PG_[A-Z]+/g, (k) => PG[k] ?? k);
process.stdout.write(`Da versão 4 ficaram de fora: ${fora.map((f) => f.join(' ')).join('; ')}\n`);

await grava(
  paginas,
  'Nação Digital: o plano em um só lugar',
  'Nação Digital · Plano único · versão 3 · 01/01/2027',
);
if (process.exitCode) process.stdout.write('\nAlguma página passou do rodapé.\n');
