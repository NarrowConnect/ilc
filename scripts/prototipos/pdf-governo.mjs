/* global console, document, process */
// PDF do plano da aba Governo (doc 61): node scripts/prototipos/pdf-governo.mjs. Rode antes governo.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as T from './textos-governo.mjs';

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
const img = (n) =>
  `data:image/jpeg;base64,${fs.readFileSync(`${raiz}/docs/assets/governo/${n}.jpg`).toString('base64')}`;
const conf = '<i class="conf">a confirmar</i>';
const tab = (cab, linhas, c = '') =>
  `<table class="${c}"><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr>${linhas.map((l) => `<tr>${l.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const lista = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const cab = (t, s) => `<h2>${t}</h2><p class="sub">${s}</p>`;
const fones = (t, s, texto, ...f) =>
  `<div class="item f${f.length}"><div>${cab(t, s)}${texto}</div>${f.map(([n, alt]) => `<img class="fone" src="${img(`tela-${n}`)}" alt="${alt}">`).join('')}</div>`;

const paginas = [
  `<img class="hero" src="${img('esplanada')}" alt="Esplanada com o Congresso e os ministérios"><div class="txt"><h1>Governo: um país que anda toda semana</h1><p class="sub">Plano para aprovar. O governo passa a andar sozinho, os ministérios ganham vida e o jogador vê o que ajudou a fazer. Nada disto está no jogo ainda.</p></div>`,
  `${cab('O que você já decidiu', 'O plano inteiro parte destas quatro respostas.')}${tab(['Assunto', 'Sua decisão', 'O que isso muda'], T.DECIDIU, 'neg')}<p class="nota">O que ainda depende de você aparece com ${conf}. São ${T.CONFIRMAR.length} pontos, reunidos na última página.</p>`,
  `<div class="item f1 hj"><div>${cab('Como está hoje', 'Abri a aba como um jogador comum, num ambiente de teste.')}${lista(['Abre numa tabela de dinheiro. Não há nada para fazer ali.', 'A Votação fica no fim das abas, fora da tela.', 'A votação da próxima obra mora em outro lugar, no Mundo.', 'Se a administração não abrir nada, Votação e Eventos ficam vazios.', 'Só Infraestrutura e Ciência usam a verba sozinhas. Nos outros ministérios, o dinheiro fica parado até a administração gastar.'])}</div><img class="larga" src="${img('hoje-antes')}" alt="Orçamento, Eventos e Votação de hoje"></div>`,
  fones(
    'Aba Hoje: o que fazer agora',
    'A primeira tela responde: o que está acontecendo e como eu ajudo?',
    `<h3>De seis abas para quatro</h3>${lista(['<b>Hoje:</b> a ação mais importante, com um botão só.', '<b>Votação:</b> pesquisas e obras juntas.', '<b>Ministérios:</b> com o orçamento e as despesas dentro.', '<b>Ciência:</b> como já é.'])}<h3>Nada some</h3>${lista(['Eventos entram no calendário da semana.', 'Projetos, Justiça e Constituição viram atalhos.', 'Links e avisos antigos continuam funcionando.', 'Sem votação aberta, o alto mostra a obra ou a pesquisa.'])}`,
    ['hoje', 'Aba Hoje'],
  ),
  fones(
    'Votação com foto e efeito',
    'Cada opção mostra a foto, o que o país ganha e quanto custa.',
    lista([
      'Primeiro aprovar, depois pôr em ordem: a regra de hoje não muda.',
      'A próxima obra aparece na mesma tela.',
      'O voto é secreto. A tela mostra só quantos já votaram.',
      'Depois de votar, a tela diz quando sai o resultado.',
    ]),
    ['cedula', 'Aprovar as pesquisas'],
    ['ordem', 'Pôr em ordem e votar na obra'],
  ),
  fones(
    'A semana anda sozinha',
    'O jogador sabe o dia de cada coisa. Você tem o controle na mão.',
    `${lista(['<b>Segunda:</b> a verba sai e a votação abre.', '<b>Quinta:</b> os aprovados vão para a ordem.', '<b>Sábado:</b> a mais votada começa.', '<b>Domingo:</b> sai o resumo da semana.'])}<p>${conf}</p><h3>No seu painel</h3>${lista(['Você vê antes o que vai acontecer.', 'Troca as opções, pula a semana ou pausa tudo.', 'Pode deixar só uma parte no automático.'])}`,
    ['semana', 'Calendário do jogador'],
    ['piloto', 'Painel da administração'],
  ),
  `${cab('De onde sai o dinheiro', 'O governo gasta só o que precisa, e nenhum Đ novo é criado.')}${tab(['', 'Como funciona'], T.VERBA, 'dois')}<p class="nota">${conf} Renda do cidadão e salários continuam saindo direto do Tesouro, como hoje.</p>`,
  `${cab('E se algo sair do comum?', 'As regras para o piloto não travar nem decidir o que não deve.')}${tab(['Se…', 'O jogo faz'], T.CASOS, 'dois')}<p class="nota">As obras do bairro já andam sozinhas hoje, e isso não muda.</p>`,
  fones(
    'Ministérios vivos',
    'Cada um vira um lugar, com o que fez, o que faz e como ajudar.',
    `${lista(['São sete: os seis da tela e a Defesa, logo abaixo.', 'Cada ministério tem uma meta por semana, feita por todos juntos.', 'A meta usa o que já existe: jogos, quizzes, Chamados e obras.', 'O botão leva direto ao jogo ou à obra.', 'As entregas ficam guardadas, com a foto de cada uma.'])}<p class="nota">Os jogos continuam pagando o de sempre, dentro do teto do dia. A meta não paga a mais. ${conf}</p>`,
    ['ministerios', 'Lista dos ministérios'],
    ['saude', 'Página da Saúde'],
  ),
  `${cab('O prédio cresce com as entregas', 'Obra pronta, pesquisa pronta ou meta cumprida: cada uma vale uma entrega.')}<div class="tres">${[
    ['nivel1', 'Nível I', 'Como o ministério começa'],
    ['nivel2', 'Nível II, com 3 entregas', 'Mais um andar, árvores e jardim'],
    ['nivel3', 'Nível III, com 6 entregas', 'Mais alto, com fonte, bandeiras e gente'],
  ]
    .map(([n, t, s]) => `<div><img src="${img(n)}" alt=""><h3>${t}</h3><p>${s}</p></div>`)
    .join(
      '',
    )}</div><p class="nota">Os níveis IV e V vêm com 12 e 24 entregas. O nível é só visual: não dá bônus na economia e nunca desce. ${conf}</p>`,
  fones(
    'As contas, num lugar só',
    'Orçamento e Despesas viram uma tela, dentro de Ministérios.',
    `${lista(['Mostra o Tesouro e para onde foi o dinheiro do mês.', 'Cada gasto aponta para o que ele virou: a obra ou a pesquisa, com foto.', 'Continua aberto a todos, sem expor o nome de ninguém.', 'O estado da economia e a inflação também ficam aqui.'])}<p class="nota">Os valores do desenho são exemplos.</p>`,
    ['contas', 'Contas do governo'],
  ),
  fones(
    'Domingo: o que a semana virou',
    'O jogador vê o antes e o depois, e a parte dele.',
    `${lista(['Mostra a obra ou a pesquisa mais importante da semana.', 'Compara os índices da cidade no começo e no fim.', 'A versão do Feed fala do país e não cita jogador.', '“A sua parte” só a própria pessoa vê.'])}<h3>Voto secreto de verdade</h3><p>O jogo guarda que você votou, mas não em quê. Por isso o resumo diz o que os cidadãos escolheram, e nunca “você venceu”.</p>`,
    ['resumo', 'Resumo da semana'],
  ),
  fones(
    'Medalhas e título no nome',
    'Reconhecimento para quem participa, sem Đ.',
    `${tab(['Medalha', 'Como ganhar', 'Título'], T.MEDALHAS, 'neg med')}<p class="nota">Conta quem votou, nunca em quê. Faltar uma semana não tira nada. ${conf}</p>`,
    ['perfil', 'Medalhas e título no perfil'],
  ),
  fones(
    'Ministros nomeados por você',
    'Dá rosto ao governo sem criar carreira nova.',
    `<h3>O ministro pode</h3>${lista(['Escolher a meta entre três opções do jogo.', 'Publicar uma vez por dia pelo ministério.'])}<h3>O ministro não pode</h3>${lista(['Mexer em dinheiro, obra ou votação.', 'Ter voto que valha mais.'])}<h3>O cargo</h3>${lista(['Você convida e a pessoa aceita.', 'Dura 30 dias. Você renova ou encerra.', 'Sem ministro, o jogo escolhe a meta.'])}<p>${conf}</p>`,
    ['ministro', 'Gabinete do ministro'],
    ['nomear', 'Nomear um ministro'],
  ),
  `${cab('Mais rápido e mais firme', 'O que achei no código e entra já na primeira etapa.')}${tab(['', 'Hoje', 'Como fica'], T.RAPIDO, 'neg')}<h3>Combina com os outros planos</h3>${lista(['<b>Cidade por blocos:</b> os índices do resumo são os mesmos da cidade. As obras do centro seguem por votação.', '<b>Conflito:</b> declarar guerra continua com o Alto Comando. O Ministério da Defesa cuida só de obras e pesquisas.', '<b>Pesquisa por aba:</b> a nota do Governo de antes serve para comparar com a de depois.'])}`,
  `${cab('Cinco etapas, uma por vez', 'Cada uma funciona sozinha, para você testar antes da próxima.')}${tab(['', 'Etapa', 'O que entra', 'O que testar'], T.ETAPAS, 'fases')}<p class="nota">As etapas que mexem na verba nascem desligadas, e você liga quando quiser. Antes, passam pelo simulador da economia. Nenhuma pede aplicativo novo.</p>`,
  `${cab('Oito pontos para você confirmar', 'Usei a minha sugestão em todos. É só dizer o número e o que mudar.')}${tab(
    ['', 'Assunto', 'O que está no plano', ''],
    T.CONFIRMAR.map((l, i) => [
      i + 1,
      ...l,
      '<span class="cx"></span>Concordo &nbsp; <span class="cx"></span>Mudar',
    ]),
    'dec',
  )}<p class="nota">Se concordar com tudo, responda “pode seguir” e eu começo pela etapa 1.</p>`,
];
const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Governo: um país que anda toda semana</title><style>${font}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0}body{font:400 13pt/1.45 A,sans-serif;color:#1b2230;-webkit-print-color-adjust:exact}
section{position:relative;width:297mm;height:210mm;padding:14mm 16mm 16mm;break-after:page;overflow:hidden;background:#fff}section:last-child{break-after:auto}
h1{font-size:33pt;line-height:1.08;font-weight:800;font-stretch:112%}h2{font-size:25pt;line-height:1.12;font-weight:800;font-stretch:108%}h3{font-size:13.5pt;margin:6mm 0 1mm}
.sub{margin:3mm 0 6mm;color:#475467;font-size:14.5pt}footer{position:absolute;left:16mm;right:16mm;bottom:7mm;display:flex;justify-content:space-between;color:#667085;font-size:9pt}
.capa{padding:0;background:#0b1018;color:#fff}.hero{display:block;width:100%;height:136mm;object-fit:cover}.capa .txt{padding:10mm 16mm}.capa .sub{color:#c3cbd8;max-width:225mm}.capa footer{color:#a3aebe}
.item{display:grid;gap:9mm}.f1{grid-template-columns:1fr 78mm}.f2{grid-template-columns:1fr 76mm 76mm}.fone{display:block;width:100%;border-radius:6mm}.hj{grid-template-columns:86mm 1fr}.larga{display:block;width:100%;border-radius:3mm;margin-top:4mm}
ul{padding-left:5mm}li{margin-top:1.6mm}p+h3,ul+h3{margin-top:6mm}
.tres{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm}.tres img{display:block;width:100%;border-radius:4mm}.tres h3{margin-top:4mm}
table{width:100%;border-collapse:collapse}td,th{padding:3.3mm 6mm 3.3mm 0;border-bottom:.25mm solid #d5dae2;text-align:left;vertical-align:top}th{font-size:10.5pt;color:#566174}
.neg td:first-child,.dois td:first-child{width:62mm;font-weight:700}.med td:first-child{width:46mm}.fases td:first-child{width:12mm;font-size:17pt;font-weight:800;line-height:1.1}.fases td:nth-child(2){font-weight:700;width:50mm}.fases td:nth-child(4){width:78mm}
.dec td{padding-top:2.7mm;padding-bottom:2.7mm}.dec td:first-child{width:9mm;font-weight:800}.dec td:nth-child(2){width:48mm;font-weight:700}.dec td:last-child{width:52mm;padding-right:0;white-space:nowrap}
.nota{margin-top:6mm;color:#475467}.conf{display:inline-block;padding:.3mm 2.4mm;border-radius:2mm;background:#fbe3a4;color:#4b3500;font-size:10pt;font-style:normal;font-weight:700;white-space:nowrap}p>.conf:only-child{margin-top:3mm}
.cx{display:inline-block;width:4mm;height:4mm;margin:0 1.5mm -.6mm 0;border:.45mm solid #1b2230;border-radius:1mm}
</style><body>${paginas.map((p, i) => `<section class="${i ? '' : 'capa'}">${p}<footer><span>Nação Digital · Plano da aba Governo · 30/12/2026</span><span>${i + 1} de ${paginas.length}</span></footer></section>`).join('')}</body></html>`;

const b = await chromium.launch();
const p = await b.newPage();
await p.setContent(html);
await p.evaluate(() => document.fonts.ready);
const sobra = await p.evaluate(() =>
  [...document.querySelectorAll('section')].map((s) =>
    Math.round(
      s.querySelector('footer').getBoundingClientRect().top -
        Math.max(
          ...[...s.children]
            .filter((c) => c.tagName !== 'FOOTER')
            .map((c) => c.getBoundingClientRect().bottom),
        ),
    ),
  ),
);
console.log('Folga acima do rodapé, em px:', sobra.join(' '));
await p.pdf({
  path: `${raiz}/docs/prototipo/Governo_que_anda_toda_semana.pdf`,
  preferCSSPageSize: true,
  printBackground: true,
  tagged: true,
});
await b.close();
if (sobra.some((s) => s < 0)) process.exit(1);
