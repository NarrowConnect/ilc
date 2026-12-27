/* global console, document, process */
// PDF do bairro que evolui (doc 52): node scripts/prototipos/pdf-evolucao.mjs
// Usa as fotos de docs/assets/evolucao (evolucao-3d.mjs e evolucao.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  andando,
  avisos,
  avisosDeHoje,
  cadeias,
  carreiras,
  decisoes,
  etapas,
  kit,
  niveis,
  niveisTransporte,
  obras,
  PAGO,
  pesquisas,
  quadras,
  usos,
} from './textos-evolucao.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = path.join(import.meta.dirname, '../..');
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
  `<img class="${c}" alt="${alt}" src="data:image/jpeg;base64,${fs.readFileSync(`${raiz}/docs/assets/evolucao/${n}.jpg`).toString('base64')}">`;
const D = (v, casas = 0) =>
  `Đ${v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}`;
const N = (v) => v.toLocaleString('pt-BR', { useGrouping: 'always' });
const custo = (o) => o[3] * PAGO.tabua + o[4] * PAGO.aco;
const liq = (v) => v * 0.95; // imposto da venda (IC) de 5%
const todas = obras.flatMap(([, l]) => l);
const total = todas.reduce((s, o) => s + custo(o), 0);
const dias = todas.reduce((s, o) => s + o[5], 0);
console.log('Obras:', todas.length, 'custo', total.toFixed(2), 'dias', dias);
if (pesquisas.length !== 9 || quadras.length !== 25) throw new Error('faltou área ou quadra');

const lista = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const tab = (cab, linhas, c = '') =>
  `<table class="${c}"><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr>${linhas.map((l) => `<tr>${l.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const fones = (...t) => t.map(([n, a]) => img(`tela-${n}`, `Desenho da tela: ${a}`, 'fone')).join('');
const dupla = (titulo, sub, corpo, ...t) =>
  `<div class="item f${t.length}"><div><h2>${titulo}</h2><p class="sub">${sub}</p>${corpo}</div>${fones(...t)}</div>`;

const grade = (l) =>
  l
    .map(
      (o) =>
        `<div>${img(`p-${o[0]}`, o[1])}<p><b>${o[1]}</b><br>${o[2]}<br><span>${N(o[3])} tábuas, ${N(o[4])} kg de aço<br>${D(custo(o))} · ${o[5]} dias ou mais</span></p></div>`,
    )
    .join('');
// A foto de cima cobre de -1,5 a 51,5 lotes; cada quadra tem 9 lotes entre as ruas.
const pc = (v) => `${(((v + 1.5) / 53) * 100).toFixed(2)}%`;
const mapa = `<div class="planta">${img('planta', 'O mapa novo visto de cima, com as 25 quadras')}${quadras
  .map(([n, u], i) => {
    const [c, l] = [i % 5, Math.floor(i / 5)];
    const x = c * 10 + (c ? 1 : 0);
    const y = l * 10 + (l ? 1 : 0);
    return `<div style="left:${pc(x)};top:${pc(y)};width:${((c ? 9 : 10) / 53) * 100}%;height:${((l ? 9 : 10) / 53) * 100}%;border-color:${usos[u][1]}"><b style="background:${usos[u][1]}">${i + 1}</b><span>${n}</span></div>`;
  })
  .join('')}</div>`;

const paginas = [
  `<div class="capa">${img('capa', 'O bairro como Metrópole, com porto, trem, aeroporto e avião com faixa')}<div><h1>O bairro que cresce com os jogadores</h1><p class="sub">Terceira versão, com os avisos novos, quem anda no mapa e as 37 pesquisas desenhadas. Nenhum jogador perde terreno, empresa ou produção. Nada disto está no jogo ainda: é um plano para você aprovar ou mudar.</p></div></div>`,

  `<h2>O que entrou nesta versão</h2><p class="sub">Os pedidos de hoje, com imagem e regra nas próximas páginas.</p><div class="g3 novo oito">${[
    [
      'troca-2',
      'Mapa maior e troca segura',
      'De 16 para 25 quadras. Terrenos, empresas e produções continuam.',
    ],
    ['educacao', 'Educação', 'Creche, escola técnica e um atributo próprio.'],
    ['movimento', 'Movimento no mapa', 'Viaturas, bombeiros, ônibus, coleta, trem e aviões.'],
    ['pq-irrigacao', 'Pesquisas no mapa', 'As 37 de hoje, cada uma com o seu desenho.'],
    ['p-delegacia', 'Xerife e polícia', 'O xerife sobe até delegado, e o posto vira Delegacia.'],
    ['p-bombeiros', 'Bombeiros', 'Carreira e prédio próprios, com ocorrências para atender.'],
    ['p-trataesgoto', 'Esgoto e saneamento', 'Rede debaixo das ruas e estação de tratamento.'],
    ['quartel', 'Quartel', 'A casa dos militares no bairro, com entrada para o Conflito.'],
  ]
    .map(([f, n, t]) => `<div>${img(f, n)}<p><b>${n}</b><br>${t}</p></div>`)
    .join('')}</div>`,

  `<div class="mapa"><div><h2>O mapa novo</h2><p class="sub">50 × 50 lotes, em 25 quadras.</p>
  <h3>Como li o seu pedido</h3><p>O mapa do jogo hoje tem 40 × 40 lotes, e não 12 × 12. De 12 para 15 é crescer um quarto em cada lado, então 40 vira 50.</p>
  <h3>O que muda</h3>${lista(['De 16 para 25 quadras: 9 novas, a leste e ao sul.', 'Ruas e prédios de hoje ficam no mesmo lugar.', 'De 31 para 106 lotes de cidadãos no bairro inicial.'])}
  <h3>Cores</h3><p class="cores">${Object.values(usos)
    .map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`)
    .join('')}</p></div>${mapa}</div>`,

  `<div class="lado larg"><div><h2>A quadra padrão</h2><p class="sub">Toda quadra nova nasce com os mesmos itens.</p><div class="kit">${kit.map(([a, b]) => `<p><b>${a}</b><br>${b}</p>`).join('')}</div>
  <h3>O bairro completo tem</h3><p>Governo, saúde, água e esgoto, comida, educação, segurança, quartel, lazer, empresas, porto, trem e aeroporto. Cada um já tem a quadra reservada, mesmo antes da obra.</p></div><div>${img('quadra', 'Uma quadra com ruas, postes, hidrantes, praça, casas e lotes')}</div></div>`,

  `<h2>Trocar o bairro sem perder nada</h2><p class="sub">Só muda o que é público. O que é de jogador vai junto para o mapa novo.</p><div class="g2 troca">
  <div>${img('troca-1', 'O bairro de hoje, com os terrenos de jogadores marcados')}<p><b>Antes</b> · 40 × 40, com 12 terrenos de jogadores no exemplo.</p></div>
  <div>${img('troca-2', 'O bairro novo, com os mesmos terrenos')}<p><b>Depois</b> · 50 × 50, com os mesmos 12 terrenos.</p></div></div>
  <div class="g2 regras"><div><h3><i style="background:#e0a92c"></i>Dourado: fica no mesmo lugar</h3><p>É a regra. O mapa cresce para os lados, sem mexer em quem já está nele.</p></div><div><h3><i style="background:#d8433c"></i>Vermelho: vai para a Recepção</h3><p>Só quem está onde entra um prédio novo. A quadra 17 fica ao lado do Comércio.</p></div></div>
  <p class="linhas"><b>Continuam sem parar:</b> produções, obras de casas, estoque, funcionários, anúncios no Mercado, nível da casa e da empresa.</p>`,

  dupla(
    'Depois, cada um escolhe onde ficar',
    'A troca é conferida antes, e a mudança é do jogador.',
    `<h3>Na hora da troca</h3>${lista([
      'Você vê antes quantos terrenos, empresas e produções existem.',
      'O jogo guarda uma cópia do mapa de hoje.',
      'Se faltar um só item na conferência, a troca é desfeita na hora.',
    ])}<h3>A mudança</h3>${lista([
      'Cada terreno e cada empresa ganha uma mudança grátis, sem prazo.',
      'Vale para todos, não só para quem foi para a Recepção.',
      'O dono toca em um lote livre e confirma. Produção e obra continuam contando.',
    ])}<h3>Hoje</h3><p>O jogo se recusa a trocar o bairro quando há terreno com dono. Essa trava só sai quando a troca segura estiver pronta e testada.</p>`,
    ['trocar', 'conferência antes da troca'],
    ['mudar', 'escolher o novo lugar'],
  ),

  `<h2>Como tudo se liga</h2><p class="sub">O que um jogador faz ajuda o bairro, e o bairro melhor ajuda todos os jogadores.</p>
  <div class="ciclo">${[
    [
      'empresa-3',
      'Empresas produzem',
      'Trigo vira farinha, que vira pão. Madeira vira tábua. Minério vira aço.',
    ],
    ['obra-2', 'Jogadores constroem', 'Votam na obra, entregam material e somam o trabalho do dia.'],
    ['nivel-3', 'O bairro evolui', 'Os seis atributos sobem, e o mapa muda.'],
    ['porto', 'O país vende para fora', 'Navios e aviões compram com prazo e pagam mais.'],
  ]
    .map(([f, t, s]) => `<div>${img(f, t)}<h3>${t}</h3><p>${s}</p></div>`)
    .join('')}</div>
  <h3 class="esp">O que você já decidiu</h3><p class="linhas">Os jogadores votam na próxima obra. A ajuda é com material e trabalho do dia. Atributo baixo atrapalha as empresas. O dono da fazenda amplia a própria empresa. As exportações têm fundo próprio, com limite por dia. A programação começa assim que você aprovar.</p>`,

  `<h2>O bairro em quatro fases</h2><p class="sub">Cada obra pronta fica no mapa para sempre. O bairro nunca volta de fase.</p><div class="g2 fases">${niveis
    .map(
      ([f, n, t], i) => `<div>${img(f, n)}<p><b>${['I', 'II', 'III', 'IV'][i]} · ${n}</b><br>${t}</p></div>`,
    )
    .join('')}</div>`,

  dupla(
    'Os seis atributos do bairro',
    'Seis números de 0 a 100, iguais para todos.',
    `<h3>Como sobem e descem</h3>${lista([
      'O número diz quantos habitantes o bairro atende. Se atende 80 mil de 106 mil, marca 75.',
      'A população cresce sozinha, 2% a cada 4 dias. Sem obra nova, os números caem devagar.',
      'Água e esgoto contam metade cada um.',
      'Felicidade é metade a média dos outros cinco e metade lazer.',
      'As pesquisas de saúde que já existem somam pontos na Saúde.',
    ])}<h3>O que fazem com todas as empresas</h3>${tab(
      ['Número', 'Efeito de cada atributo', 'Os seis juntos'],
      [
        ['70 ou mais', '+2% de produção', '+12%'],
        ['De 40 a 69', 'Nenhum', 'Nenhum'],
        ['Abaixo de 40', '−3% de produção', '−18%'],
      ],
      'curta',
    )}<h3>O cuidado</h3><p>Todos começam em 50. Sem nenhuma obra, levaria cerca de 48 dias para cair abaixo de 40. O jogo avisa antes, e a empresa nunca para.</p>`,
    ['bairro', 'os seis atributos'],
  ),

  `<h2>Dá para ver no mapa quando falta algo</h2><p class="sub">Quem abre o jogo entende a situação sem ler nenhum número.</p><div class="g2 par">
  <div>${img('atributo-baixo', 'Rua seca e vazia')}<p><b>Atributos baixos</b><br>Grama seca, árvores sem folhas, poucas pessoas na rua.</p></div>
  <div>${img('atributo-alto', 'Rua verde e movimentada')}<p><b>Atributos altos</b><br>Ruas verdes e floridas, movimento, carros e serviços à vista.</p></div></div>
  <p class="linhas esp">Cada atributo tem o próprio sinal: sem água, a grama seca; sem comida, as bancas ficam vazias; sem saúde, há fila no posto; sem segurança, as luzes ficam apagadas; sem lazer, a praça fica deserta.</p>`,

  dupla(
    'O bairro vota e constrói junto',
    'Uma obra por vez, para a ajuda não se espalhar.',
    `<h3>A votação</h3>${lista(['Você libera até três opções, e a votação fica aberta por 2 dias.', 'Um voto por pessoa, secreto. A mais votada começa na hora.'])}
    <h3>A obra</h3>${lista([
      'Quem tem empresa entrega tábua e aço. O governo paga na hora, pelo preço do Mercado Nacional.',
      'Quem não tem ajuda com o trabalho: a missão da carreira vale um dia de obra.',
      'Fica pronta quando fecham o material, o trabalho e o tempo mínimo.',
      'Quem ajudou ganha XP da carreira e o nome na placa da obra.',
    ])}<h3>O cuidado</h3><p>As quantidades se ajustam ao número de jogadores ativos. A obra só abre se o Ministério da Infraestrutura já tiver o dinheiro separado.</p>`,
    ['votacao', 'votação da próxima obra'],
    ['obra', 'obra em andamento'],
  ),

  `<h2>A obra cresce aos olhos de todos</h2><p class="sub">Três fases no mapa, no mesmo lugar, com gente trabalhando.</p><div class="g3 fasesobra">${[
    ['obra-1', 'Fundação', 'Terreno cercado, guindaste e material chegando.'],
    ['obra-2', 'Estrutura', 'Aparece quando metade do material foi entregue.'],
    ['obra-3', 'Pronta', 'Festa no lugar, placa com os nomes e avião com o aviso.'],
  ]
    .map(([f, n, t]) => `<div>${img(f, n)}<p><b>${n}</b><br>${t}</p></div>`)
    .join('')}</div>`,

  `<h2>As 20 obras propostas</h2><p class="sub">Quantidades pensadas para 20 jogadores ativos. O valor é o que o governo paga pelo material.</p><div class="obras"><h3>${obras[0][0]}</h3><div class="linha5 l4">${grade(obras[0][1])}</div></div>`,

  `<h2>As obras de Cidade e de Metrópole</h2><div class="obras">${obras
    .slice(1)
    .map(([fase, l]) => `<h3>${fase}</h3><div class="linha5">${grade(l)}</div>`)
    .join('')}</div>`,

  dupla(
    'Educação',
    'Estudar passa a ajudar o bairro inteiro.',
    `${img('educacao', 'Creche, escola, universidade e escola técnica na mesma rua', 'larga cena')}<h3>Os prédios</h3>${lista(
      [
        'A creche está entre as sete primeiras obras, e a escola técnica vem na fase Cidade.',
        'A Escola e a Academia de hoje continuam com os quizzes e as provas.',
      ],
    )}<h3>O que o jogador faz</h3>${lista([
      'Cada 10 quizzes terminados no bairro somam 1 ponto de Educação, até 10 por dia.',
      'Vale qualquer quiz: diário, constitucional ou da carreira.',
    ])}<h3>O que o bairro ganha</h3><p>Acima de 70, as empresas produzem mais. Crianças, ônibus e professores aparecem na rua.</p>`,
    ['escola', 'educação do bairro'],
  ),

  `<h2>Do xerife à polícia</h2><p class="sub">O posto do xerife vem primeiro. Na fase Cidade, ele vira a Delegacia, com viaturas na rua.</p>
  ${img('seguranca', 'Delegacia e Corpo de Bombeiros lado a lado, com viaturas e equipes', 'larga rua')}
  <div class="carreiras">${carreiras
    .map(
      ([n, f, l]) =>
        `<div>${img(`p-${f}`, n)}<div><h3>${n}</h3><ol>${l.map((p) => `<li>${p}</li>`).join('')}</ol></div></div>`,
    )
    .join('')}</div>
  <p class="linhas">São duas carreiras novas, com prova de entrada, XP, missões, exame e vagas, como as seis de hoje. Quem já tem outra carreira pode entrar também: uma não tira da outra.</p>`,

  dupla(
    'Polícia e bombeiros em ação',
    'As ocorrências aparecem no mapa, com tempo para atender.',
    `<h3>O que acontece</h3>${tab(
      ['Polícia', 'Bombeiros'],
      [
        ['Ronda pelas ruas', 'Fumaça em uma casa'],
        ['Bicicleta perdida', 'Gato na árvore'],
        ['Trânsito parado', 'Vistoria nas empresas'],
      ],
      'curta',
    )}<h3>Como funciona</h3>${lista([
      'Cada ocorrência é um desafio curto, de até 1 minuto.',
      'Quem é da carreira ganha XP e cumpre a missão do dia.',
      'Cada uma resolvida soma 1 ponto de Segurança até o fim do dia, no máximo 10.',
      'Se ninguém atender, ela some sozinha.',
    ])}<h3>O cuidado</h3><p>Nenhuma ocorrência estraga casa, empresa ou produção. A polícia não prende, não multa e não vê dados de jogador: punição continua só na Justiça.</p>`,
    ['policia', 'carreira de polícia'],
    ['ocorrencia', 'ocorrências do bairro'],
  ),

  `<h2>Esgoto e saneamento básico</h2><p class="sub">A rede passa debaixo das ruas e leva tudo para tratamento antes de voltar ao mar.</p>
  ${img('esgoto', 'Corte do chão: canos das casas até a estação de tratamento e a água limpa', 'larga corte')}
  <div class="g3 textos"><div><h3>1. Rede de esgoto</h3><p>Obra da fase Bairro. As ruas ganham valas durante a obra e tampas depois.</p></div><div><h3>2. Estação de tratamento</h3><p>Obra da fase Cidade, ao lado do tratamento de água, perto do mar.</p></div><div><h3>3. No atributo</h3><p>Água e esgoto valem metade cada um. Com a caixa d’água e sem a rede de esgoto, o número fica perto de 62.</p></div></div>
  <p class="linhas">Sem rede, a água na beira do bairro fica escura e aparecem poças. Com a rede e a pesquisa Saneamento básico, que já existe, ela volta a ficar limpa.</p>`,

  `<div class="lado larg"><div><h2>O quartel</h2><p class="sub">A carreira militar ganha uma casa no bairro.</p>${lista(
    [
      'Tocar no prédio abre a tela Quartel, que hoje só existe dentro do Conflito.',
      'O pátio mostra quantos militares estão ativos no dia.',
      'Quando alguém sobe de patente, a tropa se forma e um avião passa com o aviso.',
      'As pesquisas de Defesa aparecem ali: rádio, radar e pátio novo.',
      'Vale Segurança para mais 10 mil habitantes.',
    ],
  )}<h3>O cuidado</h3><p>É outro lugar para entrar, não outra regra: patentes, serviços, guerra e recompensas ficam iguais.</p></div><div>${img('quartel', 'Quartel com alojamentos, tropa em formação e jipes')}</div></div>`,

  `<h2>O bairro se mexe</h2><p class="sub">Hoje só andam carros e pessoas de enfeite. Com o plano, cada veículo novo mostra algo que aconteceu no jogo.</p>
  ${img('movimento', 'Cruzamento com viatura, bombeiros, ambulância, ônibus, coleta, trem e avião', 'larga anda')}
  <div class="g3 textos"><div><h3>Dá para tocar</h3><p>A viatura e o caminhão dos bombeiros abrem a ocorrência. O trem abre a carga. O avião abre a novidade.</p></div><div><h3>Vem do jogo</h3><p>Sem ocorrência aberta, os bombeiros ficam no prédio deles. Sem produção, não sai caminhão de carga.</p></div><div><h3>Não pesa no celular</h3><p>O limite de hoje continua: até 34 veículos e 84 pessoas. No modo economia, aparecem menos.</p></div></div>`,

  `<h2>Quem vai andar no mapa</h2><p class="sub">Doze tipos novos, além do trem, dos navios e dos aviões.</p><div class="linha5 l4 andando">${andando
    .map(([f, n, t]) => `<div>${img(`a-${f}`, n)}<p><b>${n}</b><br>${t}</p></div>`)
    .join('')}</div>`,

  `<h2>Do trigo à padaria, na mesma empresa</h2><p class="sub">O dono da fazenda constrói o moinho e depois a padaria, sem precisar de outro lote.</p><div class="g3 empresas">${[
    ['empresa-1', 'Fazenda', '100 kg de trigo', PAGO.trigo * 100, 'É a empresa de hoje.'],
    [
      'empresa-2',
      'Fazenda e moinho',
      '80 kg de farinha',
      PAGO.farinha * 80,
      `Custa ${D(2500)}, com obra de 24 horas.`,
    ],
    [
      'empresa-3',
      'Fazenda, moinho e padaria',
      '200 pães',
      PAGO.pao * 200,
      `Custa mais ${D(4500)}, com obra de 48 horas.`,
    ],
  ]
    .map(
      ([f, n, q, v, t]) =>
        `<div>${img(f, n)}<p><b>${n}</b><br>${t}</p><p class="valor">${D(liq(v), 2)}</p><p>por 100 kg de trigo, vendidos como ${q}</p></div>`,
    )
    .join(
      '',
    )}</div><p class="linhas esp">Valores no Mercado Nacional, já sem o imposto da venda. Trabalhando sem parar, o moinho se paga em cerca de ${Math.round(2500 / (liq(PAGO.farinha * 240) - liq(PAGO.trigo * 300)))} dias, e a padaria, em cerca de ${Math.round(4500 / (liq(PAGO.pao * 600) - liq(PAGO.farinha * 240)))}, antes do imposto sobre o lucro.</p>`,

  dupla(
    'O jogador escolhe como produzir',
    'A empresa vira uma pequena linha de produção.',
    `<h3>Como funciona</h3>${lista([
      'Cada etapa trabalha sozinha com o que a anterior entrega.',
      'O dono decide quanto segue adiante e quanto vende no caminho.',
      'A última etapa ganha receitas. O pão especial demora mais e vale mais no porto.',
      'Quem já tem padaria também pode construir o moinho e a fazenda.',
    ])}<h3>Exemplo</h3><p>Uma fazenda com moinho e padaria transforma 300 kg de trigo em 600 pães por dia.</p>
    <h3>O cuidado</h3><p>Com muita gente fazendo tudo sozinha, sobra pão. Por isso a venda ao país continua com limite por dia, e o porto e as obras dão outro destino ao material.</p>`,
    ['ampliar', 'ampliar a empresa'],
    ['configurar', 'como produzir'],
  ),

  `<h2>Três cadeias completas</h2><p class="sub">Todas passam a ter três etapas.</p><div class="cadeias">${cadeias
    .map(
      ([n, l, nota]) =>
        `<div class="cadeia"><h3>${n}</h3>${l.map(([f, a, p]) => `<div>${img(`p-${f}`, a)}<p><b>${a}</b><br>${p}</p></div>`).join('<i></i>')}<p class="nota">${nota}</p></div>`,
    )
    .join(
      '',
    )}</div><p class="linhas">Os móveis podem enfeitar os terrenos, e as máquinas podem deixar outras empresas mais rápidas. Os preços dos dois saem do simulador antes de entrar no jogo.</p>`,

  dupla(
    'Porto: navios com hora para sair',
    'Outros países pedem, e o relógio corre.',
    `<h3>Como funciona</h3>${lista([
      'Um navio pede um produto, com quantidade e prazo de 1 a 3 dias.',
      'Vários jogadores enchem o mesmo navio. Cada empresa leva no máximo um quarto.',
      'Paga 25% a mais que o Mercado Nacional, na hora do embarque.',
      'O navio parte quando enche ou quando o tempo acaba. Não há multa.',
    ])}<h3>Exemplo</h3><p>300 pães rendem ${D(liq(1.38 * 300), 2)} no porto. No Mercado Nacional seriam Đ314,92.</p>
    <h3>O cuidado</h3><p>O jogo só abre um navio se já houver dinheiro para pagar a carga inteira.</p>`,
    ['porto', 'navios no porto'],
    ['navio', 'carregar o navio'],
  ),

  `<div class="lado"><div><h2>De onde vem o dinheiro</h2><p class="sub">Nenhum Đ é criado do nada para pagar as exportações.</p>${lista(
    [
      'A Reserva do Banco Central abre o fundo com Đ100 mil, uma única vez.',
      'O porto e o aeroporto gastam no máximo Đ2 mil por dia, somados.',
      'O fundo se enche de novo quando os jogadores compram produtos de fora, como enfeites raros para a casa e o terreno.',
      'O imposto de cada venda continua indo para o Tesouro.',
    ],
  )}<h3>A conta</h3><p>No limite todos os dias e sem nenhuma compra de fora, o fundo dura 50 dias. Se esvaziar, o porto espera: ninguém perde nada.</p><h3>O cuidado</h3><p>Com 20 jogadores, Đ2 mil por dia são cerca de Đ100 para cada um. Você pode mudar o limite em Configuração.</p></div><div>${img('navio', 'Navios no porto')}</div></div>`,

  dupla(
    'Trem: a carga vai sozinha',
    'Liga as empresas ao porto, com três viagens por dia.',
    `<h3>Como funciona</h3>${lista([
      'O jogador marca o que quer mandar às 8h, às 14h e às 20h.',
      'O trem leva até 200 unidades por viagem, mesmo com o jogo fechado.',
      'Ele escolhe quanto guardar sempre no estoque.',
      'Sem navio pedindo aquele produto, a carga não sai.',
    ])}<h3>No mapa</h3><p>O trem passa de verdade nos horários marcados, com os vagões cheios do que os jogadores mandaram.</p>
    <h3>O que já existe</h3><p>A pesquisa Ferrovias modernas passa a liberar esta obra. O desconto que ela já dá nos insumos continua.</p>${img('trem', 'Trem de carga saindo da estação', 'larga')}`,
    ['trem', 'viagens do trem'],
  ),

  dupla(
    'Aeroporto: pouco, rápido e bem pago',
    'Para quem está com o jogo aberto na hora certa.',
    `<h3>Como funciona</h3>${lista([
      'Pedidos pequenos, com prazo de 3 a 6 horas.',
      'Pagam 40% a mais que o Mercado Nacional.',
      'Cada pedido é de uma empresa só: quem aceitar primeiro.',
      'No máximo um voo por jogador por dia.',
    ])}<h3>Exemplo</h3><p>60 kg de aço rendem ${D(liq(2.77 * 60), 2)} pelo avião. No Mercado Nacional seriam ${D(liq(PAGO.aco * 60), 2)}.</p>${img('aeroporto', 'Aeroporto com pista, terminal e aviões', 'larga baixo')}`,
    ['aeroporto', 'pedidos do aeroporto'],
  ),

  `<h2>Porto e aeroporto evoluem com pesquisa</h2><p class="sub">Cada nível pede a pesquisa e depois uma obra dos jogadores. O mapa muda a cada um.</p>${niveisTransporte
    .map(
      ([f, nome, l]) =>
        `<div class="g3 nivt">${l
          .map(
            ([p, nova, t], i) =>
              `<div>${img(`${f}-${i + 1}`, `${nome} no nível ${i + 1}`)}<p><b>${nome} ${['I', 'II', 'III'][i]}</b> · pesquisa ${p} (${nova})<br>${t}</p></div>`,
          )
          .join('')}</div>`,
    )
    .join('')}
  <p class="linhas">Cada obra de nível II ou III pede o mesmo material da primeira. As quatro juntas custam cerca de ${D(Math.round((2 * todas.filter((o) => ['porto', 'aeroporto'].includes(o[0])).reduce((a, o) => a + custo(o), 0)) / 1000))} mil, além das 20 obras. O limite de Đ2 mil por dia do fundo não sobe sozinho.</p>`,

  dupla(
    'Aviões com avisos no céu',
    'O bairro conta as novidades sem abrir nenhuma janela.',
    `<h3>O que aparece na faixa</h3>${lista(['Votação aberta e obra pronta.', 'Navio perto de sair ou pedido novo no aeroporto.', 'Pesquisa terminada.', 'Uma mensagem sua, escrita na administração.'])}
    <h3>Como funciona</h3>${lista(['Tocar no avião abre a tela do assunto.', 'Passa um avião por vez, no máximo a cada 5 minutos.', 'Quem prefere menos movimento vê só o aviso parado.'])}
    <h3>Pode vir antes</h3><p>Os aviões passam desde o começo. O aeroporto só é preciso para os pedidos com pressa.</p>${img('aviao', 'Avião com faixa sobre o centro do bairro', 'larga alto')}`,
    ['mundo', 'o Mundo com o avião e os atributos'],
  ),

  `<h2>As pesquisas mudam o bairro</h2><p class="sub">A mesma rua, antes e depois.</p><div class="g2 par"><div>${img('pesquisa-antes', 'Rua antes das pesquisas')}<p><b>Antes</b><br>Casas, um posto de saúde e a caixa d’água.</p></div><div>${img('pesquisa-depois', 'Rua depois das pesquisas')}<p><b>Depois</b><br>Turbinas, painéis solares, hospital, antena, estufas, iluminação e trem.</p></div></div>
  <p class="linhas esp">Os efeitos de hoje continuam iguais. A novidade é aparecer no mapa. Pesquisa que já terminou muda o bairro no primeiro dia.</p>`,

  dupla(
    'Tocar no mapa mostra a pesquisa',
    'O jogador vê o resultado e entende de onde veio.',
    `<h3>Durante a pesquisa</h3>${lista([
      'A tela da pesquisa mostra como o bairro vai ficar.',
      'No lugar onde ela vai aparecer, fica uma placa com o quanto falta.',
    ])}<h3>Quando termina</h3>${lista([
      'A peça aparece no mapa, e um avião passa com o nome da pesquisa.',
      'Quem ligou o assunto recebe o aviso no celular.',
      'Tocar na peça abre o balão com a pesquisa e o que ela faz.',
    ])}<h3>As que já terminaram</h3><p>Entram no mapa no primeiro dia, sem ninguém precisar fazer nada.</p>`,
    ['pesquisa', 'pesquisa em andamento'],
    ['peca', 'balão da pesquisa no mapa'],
  ),

  ...[
    ['As 37 pesquisas no mapa', pesquisas.slice(0, 5)],
    ['As 37 pesquisas no mapa, continuação', pesquisas.slice(5)],
  ].map(
    ([t, areas]) =>
      `<h2>${t}</h2><div class="linha5 pq">${areas
        .flatMap(([, area, l]) =>
          l.map(
            ([id, n, m]) =>
              `<div>${img(`pq-${id}`, n)}<p><span>${area}</span><br><b>${n}</b><br>${m}</p></div>`,
          ),
        )
        .join('')}</div>`,
  ),

  dupla(
    'Avisos novos no celular',
    'Cinco assuntos, cada um com a sua chave para desligar.',
    `${tab(
      ['Assunto', 'Quando chega', 'Para quem'],
      avisos.map(([a, b, c]) => [`<b>${a}</b>`, b, c]),
      'curta avis',
    )}`,
    ['bloqueio', 'avisos na tela bloqueada'],
    ['avisos', 'escolher os assuntos'],
  ),

  `<h2>As regras dos avisos</h2><p class="sub">Avisar o que importa, sem encher a tela de ninguém.</p>
  <div class="g2 regrasav"><div><h3>No celular</h3>${lista([
    'Vale o mesmo limite de hoje: silêncio das 22h às 8h e até 8 avisos por dia, somando tudo.',
    'Com 3 ou mais esperando, sai um só, com o resumo.',
    'Tocar no aviso abre o lugar certo: a obra, o navio, a ocorrência ou o terreno.',
    'O aviso perde a validade junto com o prazo. Ninguém recebe um voo que já saiu.',
    'Nunca mostra saldo, valor nem texto de outra pessoa.',
  ])}</div><div><h3>Dentro do jogo</h3>${lista([
    'Avião com faixa: votação, obra pronta, pesquisa e recado seu.',
    'Balão no mapa: ocorrência aberta, navio no cais e obra sem material.',
    'Para você hoje: votar, ajudar na obra, atender ocorrência e carregar o navio.',
    'Número no menu quando há algo esperando.',
  ])}</div></div>
  <h3>Três assuntos de hoje passam a avisar mais</h3>${tab(['Assunto', 'O que ganha'], avisosDeHoje, 'curta')}
  <h3>O que falta da sua parte</h3><p>Os avisos no celular só saem depois das chaves do Firebase no Easypanel. Um APK gerado sem o Firebase precisa ser gerado de novo, uma vez. É a mesma pendência de hoje, e os avisos dentro do jogo não dependem dela.</p>`,

  `<h2>A ordem de entrega que recomendo</h2><p class="sub">Uma etapa por vez, cada uma pronta para jogar.</p>${tab(
    ['Etapa', '', 'O que entra', 'Tamanho'],
    etapas.map((e, i) => [i + 1, ...e]),
    'etapas',
  )}<p class="linhas esp">As etapas 2, 5, 6, 7 e 8 mexem na economia e passam pelo simulador antes de entrar. Como a programação começa junto com o teste da Alpha, vou registrar a data de cada etapa para você separar o que veio de cada mudança.</p>
  <p class="linhas">As 20 obras custam cerca de ${D(Math.round(total / 1000))} mil em material e levam pelo menos ${dias} dias, uma depois da outra. Esse dinheiro precisa ser distribuído ao Ministério da Infraestrutura na tela Governo.</p>`,

  `<h2>O que preciso que você decida</h2><p class="sub">Se concordar com tudo, basta responder “pode seguir”.</p>${tab(
    ['Assunto', 'Minha recomendação', 'Sua resposta'],
    decisoes.map((d) => [
      ...d,
      '<span class="cx"></span>Concordo &nbsp;&nbsp; <span class="cx"></span>Mudar',
    ]),
    'dec',
  )}<p class="linhas esp">Todos os valores ficam em Configuração, para você ajustar depois.</p>`,
];
const TOTAL = paginas.length;
const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>O bairro que cresce com os jogadores</title><style>${font}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0}body{font:400 12.5pt/1.42 A,sans-serif;color:#1b2230;-webkit-print-color-adjust:exact}
section{position:relative;width:297mm;height:210mm;padding:13mm 16mm 16mm;break-after:page;overflow:hidden;background:#fff}section:last-child{break-after:auto}
img{display:block;object-fit:cover}h1{font-size:36pt;line-height:1.08;font-weight:800;font-stretch:112%;max-width:240mm}h2{font-size:25pt;line-height:1.12;font-weight:800;font-stretch:108%}h3{font-size:13pt;margin:5mm 0 1mm}
.sub{margin-top:2.5mm;color:#475467;font-size:14pt}footer{position:absolute;left:16mm;right:16mm;bottom:7mm;display:flex;justify-content:space-between;color:#667085;font-size:9pt}
section:has(.capa){padding:0;background:#0b1018;color:#fff}.capa img{width:100%;height:126mm}.capa>div{padding:10mm 16mm}.capa .sub{color:#c3cbd8;max-width:235mm}section:has(.capa) footer{color:#a3aebe}
.item{display:grid;gap:9mm}.f1{grid-template-columns:1fr 78mm}.f2{grid-template-columns:1fr 74mm 74mm;gap:6mm}.fone{width:100%;border-radius:6mm}ul{padding-left:5mm}li{margin-top:1mm}
.larga{width:100%;height:50mm;border-radius:4mm;margin-top:5mm}.baixo{object-position:50% 100%}.alto{object-position:50% 12%}.linhas{margin-top:3mm;color:#344054}.esp{margin-top:7mm}
.g2,.g3,.ciclo{display:grid;gap:7mm;margin-top:6mm}.g2{grid-template-columns:1fr 1fr}.g3{grid-template-columns:repeat(3,1fr)}.ciclo{grid-template-columns:repeat(4,1fr);gap:6mm}
.g2 img,.g3 img,.ciclo img{width:100%;border-radius:4mm;margin-bottom:2.5mm}.fases{gap:4mm 7mm}.fases img{height:59mm}.par img{height:86mm}.g3 img{height:74mm}.ciclo img{height:56mm}.ciclo h3{margin-top:0}
.valor{margin-top:4mm;font-size:25pt;font-weight:800;line-height:1.1}
.obras h3{margin:3.2mm 0 1.6mm}.linha5{display:grid;grid-template-columns:repeat(5,1fr);gap:4.5mm}.l4{grid-template-columns:repeat(4,1fr);gap:6mm}.l4 img{height:36mm!important}.l4 p{font-size:11pt!important}.linha5 img{width:100%;height:23.5mm;border-radius:3mm;margin-bottom:1.2mm}.linha5 p{font-size:9.6pt;line-height:1.3}.linha5 b{font-size:10.6pt}.linha5 span{color:#566174}
.cadeia{display:grid;grid-template-columns:24mm 56mm 9mm 56mm 9mm 56mm 1fr;align-items:center;gap:2.5mm;margin-top:4mm}.cadeia h3{margin:0;font-size:15pt}.cadeia>div{display:grid;gap:1.2mm}.cadeia img{width:100%;height:30mm;border-radius:4mm}.cadeia i{width:0;height:0;margin:-10mm auto 0;border:3.4mm solid transparent;border-left:5mm solid #c9952a;border-right:0}.cadeia .nota{color:#566174;font-size:11pt}
.lado{display:grid;grid-template-columns:1fr 118mm;gap:12mm}.lado img{width:100%;height:160mm;border-radius:5mm;object-position:62% 50%}.lado ul{margin-top:5mm}.lado li{margin-top:2mm}
.pesq{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm 6mm;margin-top:4mm}.pesq img{width:100%;height:21mm;border-radius:3mm}.pesq h3{margin:1.2mm 0 .4mm;font-size:12pt}.pesq p{font-size:9.6pt;line-height:1.3}.pesq p b{font-weight:640}
table{width:100%;margin-top:6mm;border-collapse:collapse}td,th{padding:3.3mm 5mm 3.3mm 0;border-bottom:.25mm solid #d5dae2;text-align:left;vertical-align:top}th{font-size:10.5pt;color:#566174}
.curta{margin-top:1mm}.curta td,.curta th{padding-top:1.7mm;padding-bottom:1.7mm}.etapas td:first-child{width:12mm;font-size:17pt;font-weight:800;line-height:1}.etapas td:nth-child(2){width:58mm;font-weight:700}.dec td:first-child{width:62mm;font-weight:700}.dec td:last-child{width:60mm;white-space:nowrap}
.cx{display:inline-block;width:4mm;height:4mm;margin:0 1.5mm -.6mm 0;border:.45mm solid #1b2230;border-radius:1mm}

.novo{gap:5mm 7mm;margin-top:5mm}.novo img{height:50mm}.mapa{display:grid;grid-template-columns:1fr 176mm;gap:9mm}.planta{position:relative;height:176mm}.planta>img{width:100%;height:100%;border-radius:4mm}.planta>div{position:absolute;border:.7mm solid;border-radius:1mm}.planta b{position:absolute;left:0;top:0;min-width:6mm;padding:.2mm 1mm;color:#fff;font-size:9.5pt;text-align:center;border-radius:0 0 1mm 0}.planta span{position:absolute;left:0;right:0;bottom:0;padding:.4mm .6mm;background:rgb(255 255 255/.92);font-size:8.6pt;font-weight:700;line-height:1.15;text-align:center}
.cores span{display:flex;align-items:center;gap:2mm}.cores i,.regras i{display:inline-block;width:4mm;height:4mm;border-radius:50%;flex:none}.regras i{margin-right:2mm}.regras{margin-top:0}.regras h3{margin-top:2mm}.troca{margin-top:5mm}.troca img{height:78mm}
.larg{grid-template-columns:1fr 142mm}.kit{display:grid;grid-template-columns:1fr 1fr;gap:3mm 5mm;margin-top:5mm;line-height:1.3}.cena{height:62mm}.rua{height:75mm}.corte{height:88mm;object-position:100% 45%}.textos{margin-top:2mm}
.carreiras{display:grid;grid-template-columns:1fr 1fr;gap:8mm;margin-top:5mm}.carreiras>div{display:grid;grid-template-columns:58mm 1fr;gap:5mm;align-items:center}.carreiras img{width:100%;height:41mm;border-radius:4mm}.carreiras h3{margin:0}.carreiras ol{padding-left:6mm}
.dec td,.dec th{padding-top:2.1mm;padding-bottom:2.1mm}.dec{margin-top:4mm}.etapas td{padding-top:2.6mm;padding-bottom:2.6mm}
.anda{height:96mm}.andando{margin-top:5mm;gap:4mm 6mm}.andando img{object-position:50% 8%;height:26mm!important}.andando p{font-size:10.4pt!important}.pq{margin-top:4mm;gap:3mm 4.5mm}.pq img{height:22mm!important}.pq p{font-size:9pt!important;line-height:1.25!important}.pq span{font-size:8.4pt}.avis td{font-size:10.6pt;line-height:1.3;padding-right:3mm}.avis td:first-child{width:27mm}.avis td:last-child{width:24mm}.regrasav{margin-top:2mm}
.dec td,.dec th{padding-top:1.55mm;padding-bottom:1.55mm}.dec+.esp{margin-top:3mm}.novo.oito{grid-template-columns:repeat(4,1fr)}.novo.oito img{height:44mm}.nivt{gap:6mm;margin-top:4mm}.nivt img{height:47mm;margin-bottom:1.5mm}.nivt p{font-size:10.8pt;line-height:1.32}</style><body>${paginas
  .map(
    (p, i) =>
      `<section>${p}<footer><span>Nação Digital · O bairro que cresce · plano de 27/12/2026</span><span>${i + 1} de ${TOTAL}</span></footer></section>`,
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
console.log('Folga acima do rodapé, em px:', sobra.join(' '));
await p.pdf({
  path: `${raiz}/docs/prototipo/Bairro_que_cresce.pdf`,
  preferCSSPageSize: true,
  printBackground: true,
  tagged: true,
});
await b.close();
if (sobra.some((s) => s < 0)) process.exit(1);
