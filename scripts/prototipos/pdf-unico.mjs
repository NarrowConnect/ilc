/* global process */
// PDF do plano único (doc 67): node scripts/prototipos/pdf-unico.mjs <pasta das imagens> <saída.pdf>
import { cartoes, conf, fones, grava, img, larga, lista, parte, tab, topo } from './pdf-kit.mjs';
import { NAVIOS, AVIOES, TROPAS, tempo } from './textos-conflito.mjs';
import { CONTAS, IMPOSTO, LIMITES, PESADOS, PRECO } from './textos-unico.mjs';

const linhas = (t) => `<p class="linhas">${t}</p>`;
const nota = (t) => `<p class="nota">${t}</p>`;
const ultimo = CONTAS.at(-1);
const [primeiro, , sargento, capitao] = CONTAS;
const d = (v) => `Đ ${v.toLocaleString('pt-BR')}`;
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
.ordem td:nth-child(2){width:58mm!important}.ordem td:nth-child(4){width:82mm!important}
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
const unidades = (l) =>
  l.map((t) => [
    t.nome,
    d(PRECO[t.id]),
    tempo(t.min),
    LIMITES[t.patente].nome + (PESADOS.includes(t.id) ? ', pesado' : ''),
  ]);

const paginas = [
  `${extra}<div class="capa">${img('capa-cc')}<div><h1>Nação Digital: o plano em um só lugar</h1><p class="sub">O bairro, o Conflito refinado e o Alto Comando com os ministérios, juntos. Plano para você validar. Nada disto está no jogo ainda.</p></div></div>`,

  `${topo('O jogo inteiro em uma página', 'Três partes que se ajudam. Cada uma tem quem cuida dela.')}
   <div class="tres3">${[
     [
       'vida',
       'Bairro e cidades',
       ['Você cuida do seu bloco.', 'Os blocos fazem a cidade crescer.', 'A cidade paga imposto.'],
     ],
     [
       'comandar',
       'Conflito',
       ['Você treina a sua tropa com Democratas.', 'Vence batalhas ao vivo.', 'A nação fica mais segura.'],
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

  `${topo('O que você pediu agora', 'E onde está neste PDF.')}
   ${tab(
     ['Você disse', 'O que fiz', 'Página'],
     [
       ['O novo conceito no bairro está interessante', 'Mantive e juntei o bloco com a cidade', '5 a 14'],
       [
         'No Conflito está estranho, refine um pouco',
         'Cortei o que complicava e separei o que é seu do que é da nação',
         '15 a 26',
       ],
       ['Tropa só com Democratas', 'Saíram pão, tábua, aço e máquina. Ficou um preço só', '18 e 19'],
       [
         'Limite por patente, balanceado',
         `De ${primeiro.vagas} a ${ultimo.vagas} pelotões. Nem o General passa de ${ultimo.maximo} pessoas`,
         '20 a 22',
       ],
       ['O que o Alto Comando pode fazer', 'Poderes, limites, painel, ministérios e impostos', '27 a 40'],
     ],
   )}
   ${nota('Você disse que ainda vai comentar o Conflito. Este refino é um primeiro passo: pode mudar tudo o que não gostar.')}`,

  `${topo('Como uma parte ajuda a outra', 'O dinheiro e o esforço dão a volta. Nenhum Democrata nasce no caminho.')}
   ${cartoes(
     [
       ['bloco', '1. Você cuida', 'Constrói, coleta e enfeita o seu bloco.'],
       ['cidade', '2. A cidade cresce', 'Chegam moradores, empresas e empregos.'],
       ['min-economia', '3. O imposto entra', 'E se divide entre cidade, estado e nação.'],
       ['h-5', '4. O governo investe', 'Hospital, escola, estrada e base militar.'],
       ['q3', '5. A Defesa se arma', 'Cada um treina a sua tropa.'],
       ['defesa', '6. O país fica seguro', 'O comércio anda, e a cidade cresce mais.'],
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
    ['t-cidade', 'Painel da cidade'],
  ),

  `${topo('Sete cidades, uma nação', 'São as sete províncias que já existem no mapa do Conflito.')}
   <div class="est">${img('nacao', 'As sete cidades')}</div>
   ${lista([
     `Três abrem primeiro: Capital Democrática, Campos do Leste e Costa do Poente. As outras andam sozinhas e abrem quando houver gente. ${conf}`,
     'Você mora em uma e pode visitar e vender para todas.',
   ])}`,

  parte(
    2,
    'O Conflito, refinado',
    'Mais simples: a sua tropa é sua, e o que é da nação fica com a nação.',
    'x-junto',
  ),

  `${topo('O que achei estranho e mudei', 'O plano anterior misturava a sua tropa com a economia do país inteiro.')}
   ${tab(
     ['', 'Como estava', 'Como fica'],
     [
       ['Para treinar', 'Pão, tábua, aço, máquinas e soldo', '<b>Só Democratas</b>'],
       ['Quantos você tem', 'Sem limite, guardados no alojamento', '<b>Limite por patente</b>'],
       ['Para marchar', 'Comida e, depois, combustível', 'Nada. É só ir'],
       ['Força do país', 'Cinco medidores', 'Três'],
       ['Empresas novas', 'Quatro fábricas só para a guerra', 'Nenhuma. As de hoje vendem para as obras'],
       ['Acelerador no treino', 'Valia', `Não vale. Só dinheiro e tempo ${conf}`],
     ],
     'tres',
   )}
   ${nota('O que você já tinha escolhido fica: tropa própria, batalha ao vivo com pausa, começar como Soldado e convidar só se quiser.')}`,

  `${topo('Três andares, cada um com a sua parte', 'Assim ninguém precisa entender tudo para jogar.')}
   <div class="tres3">${[
     ['treinar', 'Você', ['Treina os seus pelotões.', 'Comanda a batalha.', 'Sobe de patente.']],
     [
       'min-defesa',
       'A nação',
       [
         'Constrói bases e o porta-aviões.',
         'Move as divisões no mapa de guerra.',
         'Paga com o cofre da Defesa.',
       ],
     ],
     [
       'h-4',
       'O Alto Comando',
       ['Declara guerra e assina a trégua.', 'Escolhe a frente mais importante.', 'Não manda na sua tropa.'],
     ],
   ]
     .map(([f, t, l]) => `<div>${img(f, t)}<h3>${t}</h3>${lista(l)}</div>`)
     .join('')}</div>
   ${nota('A ligação entre os três: cada vitória sua enfraquece a frente inimiga, e a divisão da nação avança.')}`,

  `${topo('A tropa custa só Democratas', `Um preço por pelotão, sem comprar mais nada. Valores de exemplo. ${conf}`)}
   ${cartoes(
     TROPAS.map((t) => [
       `u-${t.id}`,
       `${t.nome}: ${d(PRECO[t.id])}`,
       `${t.gente} pessoas, ${tempo(t.min)}. Abre como ${LIMITES[t.patente].nome}.`,
     ]),
     'g4 sete',
   )}
   ${lista([
     'Os preços partem do que cada pelotão já custava, somando tudo e arredondando.',
     'O primeiro pelotão de infantaria é grátis.',
     `O dinheiro vai para o cofre da Defesa, que paga as obras militares. ${conf}`,
   ])}`,

  `${topo('Navios e aviões seguem a mesma regra', `Só Democratas, e ocupam as mesmas vagas. Valores de exemplo. ${conf}`)}
   <div class="duo"><div>${tab(['Marinha', 'Preço', 'Tempo', 'Abre como'], unidades(NAVIOS), 'precos')}</div><div>${tab(['Aeronáutica', 'Preço', 'Tempo', 'Abre como'], unidades(AVIOES), 'precos')}</div></div>
   <div class="g g4 sete">${['b-fragata', 'b-submarino', 'p-helicoptero', 'p-caca'].map((n) => `<div>${img(n)}</div>`).join('')}</div>
   ${linhas('Um General pode ter só infantaria, só navios ou um pouco de tudo. O total de vagas não muda. O porta-aviões é da nação e não ocupa vaga de ninguém.')}`,

  `${topo('O limite de cada patente', `Cada quadrado é uma vaga. Dourado é vaga usada por um pelotão pesado. ${conf}`)}
   <div class="pat">${CONTAS.map((c, i) => `<div>${img(`l-${i}`, c.nome)}<h3>${c.nome}: ${c.vagas} vagas</h3><p>Leva ${c.batalha} por batalha.${c.pesados ? ` Até ${c.pesados} pesados.` : ''}</p></div>`).join('')}
   <div class="txt">${lista([
     '<b>Pesados</b> são artilharia, mecanizada, blindada, fragata, submarino, avião-radar, caça e bombardeiro.',
     'O limite conta também quem está em treino ou ferido.',
     'Nenhuma habilidade, medalha ou compra aumenta as vagas. Só a patente.',
   ])}</div></div>`,

  `${topo('A conta do equilíbrio', 'Ninguém chega perto de 300, nem o General.')}
   ${tab(
     [
       'Patente',
       'Vagas',
       'Por batalha',
       'Pesados',
       'Máximo de pessoas',
       'Encher o quartel',
       'Gastando Đ 60 por dia',
     ],
     CONTAS.map((c) => [
       c.nome,
       c.vagas,
       c.batalha,
       c.pesados || 'Nenhum',
       c.maximo,
       d(c.encher),
       `${c.dias} dias`,
     ]),
     'lim',
   )}
   ${lista([
     `O General tem ${ultimo.vagas / primeiro.vagas} vezes as vagas do Soldado, e não cem vezes.`,
     'Quem tem muito dinheiro enche o quartel antes, mas para no mesmo limite dos outros.',
     'O inimigo da batalha acompanha o que você leva. Soldado também vence e ajuda a nação.',
     'Quem é civil ou empresário pode lutar como reservista, com o limite do Soldado. ' + conf,
   ])}
   ${linhas('“Encher o quartel” é um exemplo misturado, só com o Exército. Antes de ligar, o simulador confere se o preço está justo para quem ganha pouco.')}`,

  fones(
    'Na tela do celular',
    'As vagas ficam sempre à vista.',
    `<h3>Enquanto há vaga</h3>${lista(['Foto, gente, tempo e preço. Um toque e o pelotão entra em treino.', 'O que ainda não abriu mostra a patente que falta.'])}
     <h3>Quando enche</h3>${lista([
       'O jogo diz o motivo e o que dá para fazer.',
       `Dar baixa num pelotão libera a vaga e devolve metade do preço. ${conf}`,
       `O próximo passo aparece primeiro: subir de Sargento para Capitão leva de ${sargento.vagas} para ${capitao.vagas} vagas.`,
     ])}`,
    ['n-treino', 'Treinar'],
    ['n-cheio', 'Quartel cheio'],
  ),

  `${larga('A batalha continua como você escolheu', 'Ao vivo, com botão de pausa, de 3 a 5 minutos, contra o computador.', 'comandar', '', 'tela')}
   ${lista([
     'Você toca no pelotão e depois no destino. São doze objetivos, como explodir a ponte e prender o coronel.',
     'O terreno muda por dentro: planície, montanha, floresta, deserto, cidade e costa.',
   ])}`,

  `${topo('Depois da batalha', 'Perder dói um pouco, mas nunca tira o que você construiu.')}
   <div class="tres3">${[
     ['voltar', 'Quem volta', ['Os feridos se recuperam na enfermaria.', 'Os outros já podem sair de novo.']],
     [
       'u-infantaria',
       'Quem não volta',
       [
         'Você repõe só quem faltou.',
         `Perdeu 2 dos 8 da infantaria? Paga um quarto: Đ ${((PRECO.infantaria * 2) / 8).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
       ],
     ],
     [
       'defesa',
       'O que nunca se perde',
       ['Casa, bloco, empresa e estoque.', 'O dinheiro guardado, o XP e a patente.'],
     ],
   ]
     .map(([f, t, l]) => `<div>${img(f, t)}<h3>${t}</h3>${lista(l)}</div>`)
     .join('')}</div>
   ${nota(`A vitória dá XP, medalhas e peças, e não dá Democratas. Três batalhas por dia têm prêmio; depois é treino, sem perda. ${conf}`)}`,

  fones(
    'De onde vem a força do país',
    `Eram cinco medidores. Agora são três, fáceis de entender. ${conf}`,
    `${tab(
      ['Medidor', 'De onde vem', 'O que dá'],
      [
        ['<b>Cofre da Defesa</b>', 'Imposto e treino das tropas', 'Paga bases, reparos e o porta-aviões'],
        [
          '<b>Cidades e bases</b>',
          'Cidades que crescem e obras',
          'Base naval abre navios; base aérea, aviões',
        ],
        ['<b>Pesquisa</b>', 'Ciência e votação', 'Abre os modelos mais avançados'],
      ],
    )}
    ${lista([
      'Economia forte, indústria e tecnologia seguram a defesa, como no seu texto.',
      `As empresas continuam ganhando: vendem aço e tábua para as <b>obras</b> da Defesa, e não para a sua tropa. ${conf}`,
      'Medidor baixo atrasa coisa nova. Nunca tira o que você já tem.',
    ])}`,
    ['n-forca', 'Força da nação'],
  ),

  `${topo('Em tempo de paz, a tropa ajuda', `A maior parte do tempo não tem guerra, e tem muito o que fazer. ${conf}`)}
   ${cartoes(
     [
       ['paz1', 'Socorro na enchente', 'Tirar as famílias da água.'],
       ['paz2', 'Resgate no mar', 'Achar o barco na tempestade.'],
       ['paz3', 'Navio-hospital', 'Levar médicos a quem não tem hospital.'],
       ['paz4', 'Vigiar a fronteira', 'O drone passa, e o radar avisa.'],
       ['paz5', 'Levar comida', 'O avião chega onde a estrada não chega.'],
       ['paz6', 'Ajudar na obra', 'Engenheiros montam pontes e estradas.'],
     ],
     'g3 seis6',
   )}`,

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
    'Uma conversa por estado, com ofícios dentro dela.',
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

  `${topo('Como alguém se torna Alto Comando', 'Você disse que vai explicar. Deixei o lugar marcado, sem inventar a regra.')}
   <div class="marca">${[
     'Quem pode chegar lá?',
     'Quantas pessoas formam o Alto Comando?',
     'Quanto tempo dura o cargo, e como a pessoa sai?',
     'E prefeitos e governadores: eleição, nomeação ou carreira?',
   ]
     .map((t) => `<div><b>${t}</b><p>&nbsp;</p></div>`)
     .join('')}</div>
   ${nota('Até você definir, só os administradores de hoje usam o painel. A Constituição do jogo já reserva ao Alto Comando a defesa, a estratégia e a escolha dos ministros.')}`,

  `${topo('Onde o novo mexe com o que você já tinha decidido', 'Seis pontos, com o que recomendo em cada um.')}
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
         'ILC',
         'O Ministério da Verdade administra, e o ILC é privado',
         'O ministério cuida das regras e notícias. Não vê nem muda a nota de ninguém',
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
       ['4', 'Quartel', 'Treino só com Democratas e limite por patente', 'O preço está justo para o Soldado'],
       ['5', 'Meu bloco completo', 'Coleta, cuidado, índices, estilos e visitas', 'O jogo segue leve'],
       [
         '6',
         'Governo que anda',
         'Semana automática e painel do Alto Comando',
         'Você consegue pausar e mudar tudo',
       ],
       ['7', 'Ministérios', 'Os oito, com ministros, propostas e metas', 'Uma proposta vai do começo ao fim'],
       [
         '8',
         'Três cidades',
         'Prefeitos, governadores, ofícios e pedidos',
         'A regra dos cargos está definida',
       ],
       [
         '9',
         'Conflito completo',
         'Mapa vivo, árvore, bases, Marinha e Aeronáutica',
         'As batalhas estão equilibradas',
       ],
       ['10', 'Nação no mundo', 'Crises, tratados e território novo', 'Há mais de uma cidade viva'],
     ],
     'etapas ordem',
   )}
   ${linhas(`A ordem é minha sugestão. ${conf} Cada etapa nasce desligada, e só vai ao ar com a sua autorização.`)}`,

  `${topo('O que preciso que você confirme', 'Responda com os números que quer mudar. O que não citar segue a minha sugestão.')}
   ${tab(
     ['', 'Assunto', 'O que está no plano', ''],
     [
       ['1', 'Vagas', LIMITES.map((l) => `${l.nome} ${l.vagas}`).join(', ')],
       ['2', 'Por batalha', LIMITES.map((l) => `${l.nome} ${l.batalha}`).join(', ')],
       ['3', 'Preço da tropa', `De ${d(PRECO.infantaria)} na infantaria a ${d(PRECO.blindada)} na blindada`],
       ['4', 'Acelerador no treino', 'Não vale'],
       ['5', 'Dinheiro do treino', 'Vai para o cofre da Defesa'],
       ['6', 'Empresas', 'Vendem para as obras militares, e não para a tropa'],
       ['7', 'Reservista', 'Civil e empresário lutam com o limite do Soldado'],
       ['8', 'Imposto 40/25/35', 'Primeiro o imposto novo das cidades; depois o das empresas'],
       ['9', 'Estados', 'Três: Oeste, Centro e Leste'],
       ['10', 'Ministro e dinheiro', 'Propõe, o Alto Comando autoriza e o jogo paga'],
       ['11', 'Administrador e Alto Comando', 'Papéis separados'],
       ['12', 'Ordem', 'As dez etapas da página anterior'],
     ].map((l) => [...l, '<i class="cx"></i>Concordo <i class="cx"></i>Mudar']),
     'dec',
   )}
   ${nota('Com o seu sim, escrevo o guia em .md, com o bairro em detalhe e o caminho até a produção.')}`,
];

await grava(
  paginas,
  'Nação Digital: o plano em um só lugar',
  'Nação Digital · Plano único · versão 1 · 02/01/2027',
);
if (process.exitCode) process.stdout.write('\nAlguma página passou do rodapé.\n');
