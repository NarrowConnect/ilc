/* global console, document, process */
// PDF do plano de serviços da cidade (doc 57): node scripts/prototipos/pdf-cidade.mjs <pasta das imagens> <saída.pdf>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { PAGO } from './textos-evolucao.mjs';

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
const img = (n, alt, c = '') => {
  const aqui = `${pasta}/${n}.jpg`;
  const f = fs.existsSync(aqui) ? aqui : `${raiz}/docs/assets/evolucao/${n}.jpg`;
  return `<img class="${c}" alt="${alt}" src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}">`;
};
const lista = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const tab = (cab, linhas, c = '') =>
  `<table class="${c}"><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr>${linhas.map((l) => `<tr>${l.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const dupla = (titulo, sub, corpo, ...t) =>
  `<div class="item f${t.length}"><div><h2>${titulo}</h2><p class="sub">${sub}</p>${corpo}</div>${t.map(([n, a, l]) => `<figure>${img(n, a, 'fone')}${l ? `<figcaption>${l}</figcaption>` : ''}</figure>`).join('')}</div>`;
const cartoes = (c, l) =>
  `<div class="${c}">${l.map(([f, n, t]) => `<div>${img(f, n)}<p><b>${n}</b><br>${t}</p></div>`).join('')}</div>`;

/** [foto, nome, o que atende, tábuas, aço, dias, x, y no mapa] */
const obras = [
  ['p-reciclagem', 'Central de Reciclagem', 'Água e esgoto para mais 25 mil', 900, 700, 4, 32, 42],
  ['p-socorro', 'Pronto-socorro', 'Saúde para mais 25 mil', 900, 600, 4, 35, 14],
  ['p-terminal', 'Terminal de Ônibus', 'Lazer para mais 25 mil', 900, 900, 5, 13, 6],
  ['p-taxi', 'Ponto de Táxi', 'Lazer para mais 15 mil', 400, 200, 2, 18, 7],
];
const custo = (o) => o[3] * PAGO.tabua + o[4] * PAGO.aco;
const N = (v) => v.toLocaleString('pt-BR', { useGrouping: 'always' });
const mil = (v) => `Đ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
const total = obras.reduce((s, o) => s + custo(o), 0);
console.log('Custo das quatro obras', total.toFixed(0));

const pc = (v) => `${(((v + 1.5) / 53) * 100).toFixed(2)}%`;
const mapa = `<div class="planta">${img('planta', 'O mapa do bairro visto de cima')}${obras
  .map((o, i) => `<i style="left:${pc(o[6] + 1.2)};top:${pc(o[7] + 1)}">${i + 1}</i>`)
  .join('')}</div>`;

const decisoes = [
  ['Avião da faixa', 'Também muda com o nível: teco-teco, bimotor e jato grande.'],
  [
    'XP de quem era polícia ou bombeiro',
    'Vai inteiro para uma carreira civil que a pessoa escolher, sem prova.',
  ],
  ['Salário de quem trocar', 'Mantém o valor que já recebia, até a nova patente pagar mais.'],
  ['Prêmio dos jogos liberados', 'Đ20 por partida, dentro das cinco partidas pagas do dia que já existem.'],
  ['Chamados', 'Abertos a todos, com os quatro serviços novos.'],
  ['Nome do serviço de lixo', 'Coleta Nacional.'],
  ['Prédios e jogos novos', 'Quatro prédios, pela votação de obras, e oito jogos: dois por serviço.'],
  ['Posts automáticos', 'Pesquisa pronta, prédio pronto e subida de nível.'],
  ['O que já ficou pronto', 'Um post só, no primeiro dia, com o resumo da cidade até aqui.'],
  ['Quando começar', 'Já, uma etapa por vez, porque a Alpha está no fim.'],
];

const paginas = [
  `<div class="capa">${img('capa', 'Cidade com terminal de ônibus, ponto de táxi, pronto-socorro e central de reciclagem')}<div><h1>Novos serviços da cidade</h1><p class="sub">Aviões por nível, jogos de polícia e bombeiros para todos, quatro serviços novos e posts automáticos do governo. É um plano para você aprovar ou mudar: nada disto está no jogo ainda.</p></div></div>`,

  `<h2>O que mudou nesta versão</h2><p class="sub">Você pediu salário e um ritmo novo para as carreiras. O plano se ajustou a eles.</p>${tab(
    ['Assunto', 'Na primeira versão', 'Agora'],
    [
      [
        '<b>Quem era polícia ou bombeiro</b>',
        'Levava o XP para outra carreira',
        'Leva o XP e mantém o salário que já recebia, até a nova patente pagar mais',
      ],
      [
        '<b>Polícia e bombeiros no salário</b>',
        'Não existia salário',
        'Recebem de Đ50 a Đ350 por dia até a etapa 2. Depois, saem da tabela',
      ],
      [
        '<b>Serviços novos</b>',
        'Pagam por partida',
        'Continuam pagando por partida. Não têm salário, porque não são carreira',
      ],
      [
        '<b>Quando começar</b>',
        'Metade só depois dos 7 dias da Alpha',
        'Tudo em sequência, porque a Alpha está no fim',
      ],
      [
        '<b>Dinheiro do governo</b>',
        'Simular antes das etapas 2, 3 e 4',
        'Simular já com os salários, que gastam mais do Tesouro',
      ],
    ],
  )}<p class="linhas esp">Aviões, prédios, jogos e posts continuam como estavam. Para mudar algo, me diga o número da página.</p>`,

  `<h2>O que você pediu</h2><p class="sub">Quatro mudanças, com imagem e regra nas próximas páginas.</p>${cartoes(
    'g4 altos',
    [
      [
        'aeroporto-3',
        'Aeroporto que evolui de verdade',
        'Teco-teco no nível I, aviões melhores no II e aviões grandes no III.',
      ],
      [
        'ja-2',
        'Jogos para todos',
        'Polícia e bombeiros deixam de ser carreira. Os quatro jogos e as ocorrências abrem para qualquer cidadão.',
      ],
      [
        'p-reciclagem',
        'Serviços novos',
        'Coleta de lixo, saúde, ônibus e táxi: quatro prédios e oito jogos, sem carreira nova.',
      ],
      [
        'p-hospital',
        'O governo conta no Feed',
        'Pesquisa pronta e prédio novo viram post do ministério, com foto e resultado.',
      ],
    ],
  )}<h3 class="esp">O que não muda</h3><p>Ninguém perde Đ, empresa, terreno, medalha, XP nem salário. O limite de ganho com jogos por dia continua o mesmo. Não precisa de APK novo.</p>`,

  `<h2>Aeroporto: cada nível, seus aviões</h2><p class="sub">Hoje os três níveis mostram o mesmo jato. O avião parado no pátio passa a mostrar a evolução.</p>${cartoes(
    'g3 aero',
    [
      ['aeroporto-1', 'Nível I', 'Só teco-tecos coloridos. Um motor e pouca carga.'],
      ['aeroporto-2', 'Nível II', 'Bimotores e jatos médios, com o galpão de carga.'],
      ['aeroporto-3', 'Nível III', 'Jatos de quatro turbinas e cargueiros, com a segunda pista.'],
    ],
  )}<h3 class="esp">Como funciona</h3>${lista([
    'Quando a obra do nível termina, os aviões trocam sozinhos.',
    'Cada pedido aberto continua sendo um avião no pátio, que decola quando a carga sai.',
    'É só visual: preço, prazo e limite de envios ficam iguais.',
  ])}`,

  `<h2>Os aviões de perto</h2><p class="sub">Todos na mesma escala, para ver a diferença de tamanho.</p>${cartoes(
    'g5',
    [
      ['av-teco', 'Teco-teco', 'Nível I'],
      ['av-bimotor', 'Bimotor', 'Nível II'],
      ['av-jato', 'Jato médio', 'Nível II, o de hoje'],
      ['av-jatao', 'Jato grande', 'Nível III'],
      ['av-cargueiro', 'Cargueiro', 'Nível III'],
    ],
  )}<h3 class="esp">O avião que passa com a faixa também evolui</h3>${cartoes('g3 voo', [
    ['voo-1', 'Sem aeroporto ou no nível I', 'O teco-teco de hoje.'],
    ['voo-2', 'Nível II', 'O bimotor puxa a faixa.'],
    ['voo-3', 'Nível III', 'O jato grande puxa a faixa.'],
  ])}`,

  `<h2>Os jogos da polícia e dos bombeiros abrem para todos</h2><p class="sub">Os quatro já estão prontos. Só muda quem pode jogar e o que eles rendem.</p>${cartoes(
    'g4 jogos',
    [
      ['ja-0', 'Siga as Pistas', 'No Posto do xerife e na Delegacia'],
      ['ja-1', 'Trânsito Livre', 'No Posto do xerife e na Delegacia'],
      ['ja-2', 'Água na Fumaça', 'No Corpo de Bombeiros'],
      ['ja-3', 'Vistoria Segura', 'No Corpo de Bombeiros'],
    ],
  )}`,

  `<h2>O que muda nesses jogos</h2><p class="sub">Os prédios, as viaturas e o caminhão dos bombeiros continuam no mapa.</p>${tab(
    ['', 'Hoje', 'Com o plano'],
    [
      ['<b>Quem joga</b>', 'Só quem passou na prova da carreira', 'Qualquer cidadão'],
      [
        '<b>O que rende</b>',
        '20 XP de carreira, uma vez por dia em cada jogo',
        'Đ20 por partida, como os outros mini jogos',
      ],
      ['<b>Limite</b>', 'Não paga Đ', 'Entra nas cinco partidas pagas por dia que já existem'],
      ['<b>Ocorrências</b>', 'Só policiais e bombeiros atendem', 'Viram Chamados, abertos a todos'],
      [
        '<b>Prova e patentes</b>',
        'Xerife a Delegado e Brigadista a Comandante',
        'Saem do jogo. As perguntas ficam guardadas',
      ],
      [
        '<b>Carreiras no app</b>',
        'Oito',
        'Seis: cientista, engenheiro, industrial, economista, jurista e militar. Todas com salário',
      ],
    ],
  )}<p class="linhas esp">O limite de ganho com jogos por dia continua o mesmo. A pessoa só tem mais jogos para escolher.</p>`,

  dupla(
    'Quem já era polícia ou bombeiro',
    'A pessoa escolhe para onde leva o que conquistou.',
    `${tab(
      ['O que tinha', 'O que acontece'],
      [
        ['<b>XP</b>', 'Vai inteiro para uma carreira civil, à escolha'],
        ['<b>Entrada</b>', 'Direta, sem prova, se ainda não estiver nela'],
        ['<b>Pontos de habilidade</b>', 'Voltam junto com o XP'],
        ['<b>Patente</b>', 'Não passa. Fica no perfil: “Serviu como Investigador”'],
        ['<b>Salário</b>', 'Mantém o valor, até a nova patente pagar mais'],
        ['<b>Medalhas e Đ</b>', 'Não mudam'],
      ],
      'curta',
    )}<h3>Por que a entrada direta</h3><p>A carreira dá salário e a missão de Đ100 por dia. Sem a entrada direta, a pessoa perderia os dois até passar em outra prova.</p><h3>O cuidado</h3><p>A carreira Militar fica fora da escolha, porque a patente dela dá comando na guerra. A janela espera a pessoa decidir, sem prazo.</p><h3>Não sei quantos são</h3><p>Daqui não vejo os jogadores. Se o arquivo das provas nunca foi importado, ninguém entrou nessas carreiras e esta parte some.</p>`,
    ['t-carreira', 'escolher a carreira que recebe o XP'],
  ),

  dupla(
    'Chamados: a cidade pede ajuda',
    'As ocorrências de hoje, agora com seis serviços e para todos.',
    `${tab(
      ['Serviço', 'Exemplos de chamado', 'O que melhora'],
      [
        ['<b>Polícia</b>', 'Bicicleta perdida, trânsito parado', 'Segurança'],
        ['<b>Bombeiros</b>', 'Fumaça em uma casa, gato na árvore', 'Segurança'],
        ['<b>Coleta</b>', 'Lixo na praça, caminhão cheio', 'Água e esgoto'],
        ['<b>Saúde</b>', 'Plantão lotado, queda no parque', 'Saúde'],
        ['<b>Ônibus</b>', 'Ponto cheio, linha nova', 'Felicidade'],
        ['<b>Táxi</b>', 'Passageiro com pressa, troco errado', 'Felicidade'],
      ],
      'curta',
    )}<h3>Como funciona</h3>${lista([
      'O chamado aparece no mapa, com prazo. Tocar nele abre o jogo.',
      'Resolver soma 1 ponto ao índice até o fim do dia. Segurança segue com até 10; os outros, até 5.',
      'Vale como partida paga: Đ20, dentro das cinco do dia.',
      'No máximo quatro abertos ao mesmo tempo, para não encher o mapa.',
      'O aviso no celular começa desligado para quem não era dessas carreiras.',
    ])}<h3>O cuidado</h3><p>Sem ajuda, o chamado some. Nada estraga casa, empresa ou produção.</p>`,
    ['t-chamados', 'lista de chamados'],
  ),

  `<h2>Quatro prédios novos</h2><p class="sub">Entram na votação de obras, como os de hoje. Os jogadores escolhem e constroem juntos.</p><div class="g4 predios">${obras
    .map(
      (o) =>
        `<div>${img(o[0], o[1])}<p><b>${o[1]}</b><br>${o[2]}<br><span>${N(o[3])} tábuas, ${N(o[4])} kg de aço<br>${mil(custo(o))} · ${o[5]} dias ou mais</span></p></div>`,
    )
    .join('')}</div>${lista([
    'As quantidades são para 20 jogadores ativos e se ajustam sozinhas, como nas outras obras.',
    `As quatro juntas custam cerca de ${mil(total)} em material, pagos pelo Ministério da Infraestrutura aos jogadores.`,
    'O Ponto de Táxi pode vir desde o começo. Os outros três entram na fase Bairro, depois de sete obras.',
    'O Posto de saúde e o Hospital continuam. O Pronto-socorro é um prédio a mais.',
  ])}`,

  dupla(
    'Coleta Nacional',
    'O lixeiro da cidade, com caminhão na rua e reciclagem.',
    `${img('p-reciclagem', 'Central de Reciclagem', 'larga')}<h3>O nome</h3>${tab(
      ['Opção', 'Por quê'],
      [
        ['<b>Coleta Nacional</b> (recomendo)', 'Curto, e combina com Feira Nacional e Mercado Nacional'],
        ['Patrulha da Limpeza', 'Mais divertido, mas lembra polícia'],
        ['Cidade Limpa', 'Bom, mas parece campanha'],
      ],
      'curta',
    )}<p class="linhas">Evitei “dejetos” porque a palavra costuma indicar fezes. O termo certo para lixo é “resíduos”.</p><h3>Os jogos</h3><p><b>Coleta Nacional:</b> 90 segundos para recolher os sacos com pouco combustível. <b>Separação Certa:</b> 60 segundos para mandar cada item à lixeira da cor certa.</p>`,
    ['j-coleta', 'jogo Coleta Nacional', 'Coleta Nacional'],
    ['j-separacao', 'jogo Separação Certa', 'Separação Certa'],
  ),

  dupla(
    'Saúde: o médico',
    'O jogador cuida do plantão, sem precisar saber medicina.',
    `${img('p-socorro', 'Pronto-socorro com ambulâncias e heliponto', 'larga')}<h3>Os jogos</h3><p><b>Plantão Médico:</b> 90 segundos. Ler a ficha de três pacientes e chamar primeiro quem está pior.</p><p><b>Raio-X:</b> 60 segundos. Achar o osso quebrado em cinco imagens.</p><h3>Onde jogar</h3><p>No Pronto-socorro. Se o Posto de saúde ou o Hospital já estiver pronto, os jogos abrem lá antes.</p><h3>O cuidado</h3><p>Os casos são simples e de brincadeira. O jogo avisa que não é orientação médica.</p>`,
    ['j-plantao', 'jogo Plantão Médico', 'Plantão Médico'],
    ['j-raiox', 'jogo Raio-X', 'Raio-X'],
  ),

  dupla(
    'Transporte público',
    'Montar a linha e dirigir o ônibus.',
    `${img('p-terminal', 'Terminal de Ônibus com três plataformas', 'larga')}<h3>Os jogos</h3><p><b>Linha do Bairro:</b> 90 segundos. Desenhar o caminho que passa por todos os pontos e volta ao terminal, com um número certo de quadras.</p><p><b>Ponto a Ponto:</b> 60 segundos. Frear na hora certa para a porta parar na faixa. Freada brusca perde ponto.</p><h3>No mapa</h3><p>Ônibus de linha passam pelas ruas quando o terminal fica pronto.</p><h3>O que muda com o nível</h3><p>Mais pontos, ruas em obra e ônibus mais pesado para frear.</p>`,
    ['j-linha', 'jogo Linha do Bairro', 'Linha do Bairro'],
    ['j-ponto', 'jogo Ponto a Ponto', 'Ponto a Ponto'],
  ),

  dupla(
    'Táxi',
    'Prestar atenção no passageiro e acertar o troco.',
    `${img('p-taxi', 'Ponto de Táxi com dois carros amarelos', 'larga')}<h3>Os jogos</h3><p><b>Siga a Indicação:</b> 75 segundos. O passageiro explica o caminho por lugares da cidade, e o jogador escolhe a rua em cada esquina.</p><p><b>Troco Certo:</b> 60 segundos. Montar o troco com notas e moedas de Đ.</p><h3>No mapa</h3><p>Táxis amarelos passam a circular entre os prédios.</p><h3>O cuidado</h3><p>O dinheiro do Troco Certo é de brincadeira. Não sai nem entra na carteira do jogador.</p>`,
    ['j-taxi', 'jogo Siga a Indicação', 'Siga a Indicação'],
    ['j-troco', 'jogo Troco Certo', 'Troco Certo'],
  ),

  `<div class="mapa"><div><h2>Onde ficam no mapa</h2><p class="sub">Lugares livres no bairro de 50 × 50.</p><ol class="lugares">${[
    ['Central de Reciclagem', 'Na quadra Reserva, longe das casas.'],
    ['Pronto-socorro', 'Na quadra Saúde e feira, ao lado do Hospital.'],
    ['Terminal de Ônibus', 'Na quadra Escritórios, perto do Governo.'],
    ['Ponto de Táxi', 'Ao lado do terminal.'],
  ]
    .map(([a, b]) => `<li><b>${a}</b><br>${b}</li>`)
    .join(
      '',
    )}</ol><h3>O cuidado</h3><p>Conferi no desenho padrão do bairro, e os quatro cabem. Se você mudou algo ali pelo Construir, o lugar pode estar ocupado. A programação confere no mapa de verdade antes de reservar.</p><p class="linhas">Nenhum terreno de jogador sai do lugar.</p></div>${mapa}</div>`,

  dupla(
    'O governo conta no Feed',
    'Cada avanço da cidade vira um post, na hora.',
    `<h3>Quando sai</h3>${lista(['Uma pesquisa termina.', 'Um prédio da cidade fica pronto.', 'O porto ou o aeroporto sobe de nível.'])}<h3>O que o post mostra</h3>${lista(
      [
        'A foto do que mudou, no estilo do Mundo.',
        'O resultado em número: quanto a produção ou o índice subiu.',
        'Quantas pessoas ajudaram e o que vem depois.',
        'O botão Ver no mapa, que leva até o lugar.',
      ],
    )}<h3>Como se comporta</h3>${lista(['Aceita curtida e comentário, como qualquer post.', 'Vem com o selo Oficial e o nome do ministério.'])}`,
    ['t-pesquisa', 'post de pesquisa concluída', 'Pesquisa'],
    ['t-obra', 'post de prédio pronto', 'Prédio novo'],
  ),

  `<h2>Qual ministério assina</h2><p class="sub">Os ministérios são os que já existem no Orçamento.</p>${tab(
    ['Ministério', 'Pesquisas', 'Prédios'],
    [
      [
        '<b>Infraestrutura</b>',
        'Energia e infraestrutura',
        'Água, esgoto, reciclagem, ônibus, táxi, trem, porto e aeroporto',
      ],
      ['<b>Saúde</b>', 'Saúde', 'Posto, Pronto-socorro e Hospital'],
      ['<b>Educação</b>', 'Educação', 'Creche e Escola técnica'],
      ['<b>Desenvolvimento econômico</b>', 'Agricultura e indústria', 'Feira e Armazém'],
      ['<b>Ciência e tecnologia</b>', 'Computação e ciência', ''],
      ['<b>Defesa</b>', 'Defesa', 'Xerife, Delegacia, Bombeiros e Quartel'],
      ['<b>Esportes e cultura</b>', '', 'Coreto, Teatro e Estádio'],
    ],
    'curta min',
  )}<div class="g2 regras"><div><h3>Para não encher o Feed</h3>${lista(['Casa e empresa de jogador não geram post.', 'Cada pesquisa ou prédio aparece uma vez só.', 'Não manda aviso novo no celular: o de hoje já cobre.'])}</div><div><h3>O seu controle</h3>${lista(['Uma chave na Configuração desliga os posts automáticos.', 'Você pode remover qualquer um deles.', 'O texto é montado pelo jogo e nunca cita nome de jogador.'])}</div></div>`,

  `<h2>A ordem de entrega que recomendo</h2><p class="sub">Uma etapa por vez, cada uma pronta para jogar.</p>${tab(
    ['Etapa', '', 'O que entra', 'Tamanho'],
    [
      [1, 'Aviões e posts', 'Os cinco aviões por nível, o avião da faixa e os posts automáticos', 'Média'],
      [
        2,
        'Jogos para todos',
        'Fim das duas carreiras, troca do XP, quatro jogos abertos e Chamados',
        'Média',
      ],
      [3, 'Coleta e saúde', 'Central de Reciclagem, Pronto-socorro, quatro jogos e seus chamados', 'Grande'],
      [4, 'Ônibus e táxi', 'Terminal, Ponto de Táxi, quatro jogos e seus chamados', 'Grande'],
    ],
    'etapas',
  )}<h3 class="esp">Antes de cada envio</h3>${lista([
    'Os prédios e os chamados ajudam os índices, e índice alto aumenta a produção das empresas. As etapas 2, 3 e 4 passam pelo simulador de economia antes, já com os salários.',
    'Cada jogo tem três níveis, e a dificuldade é medida com jogador automático. O ajuste fino pede teste no celular.',
    'Cada etapa vai para o ar só com a sua autorização.',
  ])}`,

  `<h2>O que preciso que você decida</h2><p class="sub">Se concordar com tudo, basta responder “pode seguir”.</p>${tab(
    ['Assunto', 'Minha recomendação', 'Sua resposta'],
    decisoes.map((d) => [
      ...d,
      '<span class="cx"></span>Concordo &nbsp;&nbsp; <span class="cx"></span>Mudar',
    ]),
    'dec',
  )}<p class="linhas esp">Os valores ficam em Configuração, para você ajustar depois.</p>`,
];

const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Novos serviços da cidade</title><style>${font}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0}body{font:400 12.5pt/1.42 A,sans-serif;color:#1b2230;-webkit-print-color-adjust:exact}
section{position:relative;width:297mm;height:210mm;padding:13mm 16mm 16mm;break-after:page;overflow:hidden;background:#fff}section:last-child{break-after:auto}
img{display:block;object-fit:cover}h1{font-size:36pt;line-height:1.08;font-weight:800;font-stretch:112%}h2{font-size:25pt;line-height:1.12;font-weight:800;font-stretch:108%}h3{font-size:13pt;margin:4.5mm 0 1mm}
.sub{margin-top:2.5mm;color:#475467;font-size:14pt}footer{position:absolute;left:16mm;right:16mm;bottom:7mm;display:flex;justify-content:space-between;color:#667085;font-size:9pt}
section:has(.capa){padding:0;background:#0b1018;color:#fff}.capa img{width:100%;height:130mm}.capa>div{padding:10mm 16mm}.capa .sub{color:#c3cbd8;max-width:235mm}section:has(.capa) footer{color:#a3aebe}
.item{display:grid;gap:9mm}.f1{grid-template-columns:1fr 78mm}.f2{grid-template-columns:1fr 72mm 72mm;gap:7mm}.fone{width:100%;border-radius:6mm}figcaption{margin-top:2mm;text-align:center;font-weight:700}ul{padding-left:5mm}li{margin-top:1mm}p+p{margin-top:1.5mm}
.larga{width:100%;height:44mm;border-radius:4mm;margin-top:4mm}.linhas{margin-top:3mm;color:#344054}.esp{margin-top:7mm}
.g2,.g3,.g4,.g5{display:grid;gap:7mm;margin-top:6mm}.g2{grid-template-columns:1fr 1fr}.g3{grid-template-columns:repeat(3,1fr)}.g4{grid-template-columns:repeat(4,1fr);gap:6mm}.g5{grid-template-columns:repeat(5,1fr);gap:4mm}
.g3 img,.g4 img,.g5 img{width:100%;border-radius:4mm;margin-bottom:2.5mm}.altos img{height:62mm}.aero img{height:62mm}.g5 img{height:32mm}.voo img{height:27mm}.jogos img{height:129mm;object-position:50% 40%}.predios img{height:50mm;object-position:50% 40%}.predios span{color:#566174;font-size:11pt}.predios+ul{margin-top:7mm}.predios+ul li{margin-top:2mm}
table{width:100%;margin-top:6mm;border-collapse:collapse}td,th{padding:3.3mm 5mm 3.3mm 0;border-bottom:.25mm solid #d5dae2;text-align:left;vertical-align:top}th{font-size:10.5pt;color:#566174}
.curta{margin-top:3mm}h3+.curta{margin-top:0}.curta td,.curta th{padding-top:1.5mm;padding-bottom:1.5mm}.f2 .curta{font-size:11pt}.etapas td:first-child{width:12mm;font-size:17pt;font-weight:800;line-height:1}.etapas td:nth-child(2){width:52mm;font-weight:700}
.dec td,.dec th{padding-top:2.35mm;padding-bottom:2.35mm}.dec td:first-child{width:72mm;font-weight:700}.dec td:last-child{width:56mm;white-space:nowrap}.min td:first-child{width:70mm}.min td:nth-child(2){width:70mm}.regras{margin-top:2mm}
.cx{display:inline-block;width:4mm;height:4mm;margin:0 1.5mm -.6mm 0;border:.45mm solid #1b2230;border-radius:1mm}
.mapa{display:grid;grid-template-columns:1fr 172mm;gap:9mm}.planta{position:relative;height:172mm}.planta>img{width:100%;height:100%;border-radius:4mm}.planta>i{position:absolute;display:grid;place-items:center;width:10mm;height:10mm;margin:-5mm;border:.9mm solid #fff;border-radius:50%;background:#c0262d;color:#fff;font:800 13pt A;box-shadow:0 .6mm 2mm rgb(0 0 0/.5)}
.lugares{margin-top:5mm;padding-left:6mm}.lugares li{margin-top:2.5mm}.lugares li::marker{font-weight:800;color:#c0262d}</style><body>${paginas
  .map(
    (p, i) =>
      `<section>${p}<footer><span>Nação Digital · Novos serviços da cidade · versão 2, de 28/12/2026</span><span>${i + 1} de ${paginas.length}</span></footer></section>`,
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
await p.pdf({ path: saida, preferCSSPageSize: true, printBackground: true, tagged: true });
await b.close();
if (sobra.some((s) => s < 0)) process.exitCode = 1;
