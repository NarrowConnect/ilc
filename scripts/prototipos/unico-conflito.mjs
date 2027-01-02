// Parte do Conflito no plano único (doc 67): a versão 4 inteira, só com o que o dono mudou depois dela.
import { paginas as V4 } from './pdf-conflito.mjs';
import { conf, D, fones, img, lista, parte, tab, topo } from './pdf-kit.mjs';
import { AVIOES, NAVIOS, PATENTES, TROPAS, tempo } from './textos-conflito.mjs';
import { CONTAS, LIMITES, PESADOS, PRECO } from './textos-unico.mjs';

const d = (v) => `Đ ${v.toLocaleString('pt-BR')}`;
const linhas = (t) => `<p class="linhas">${t}</p>`;
const ultimo = CONTAS.at(-1);
const [primeiro, , sargento, capitao] = CONTAS;

/** Página da versão 4 pelo título, com trocas de texto. Falha se o título ou o texto sumir de lá. */
const v4 = (titulo, trocas = []) => {
  const i = V4.findIndex((p) => p.includes(`<h2>${titulo}`) || p.includes(`<h1>${titulo}`));
  if (i < 0) throw new Error(`página não achada na versão 4: ${titulo}`);
  let p = V4[i];
  usadas.add(i);
  for (const [a, b] of trocas) {
    if (!p.includes(a)) throw new Error(`texto não achado em “${titulo}”: ${a}`);
    p = p.replace(a, b);
  }
  return p;
};
const usadas = new Set();
const foto = (n) => img(n).match(/src="[^"]+"/)[0];
/** Todas as páginas da versão 4 entre dois títulos, sem mudança. */
const trecho = (de, ate) => {
  const acha = (t) => V4.findIndex((p) => p.includes(`<h2>${t}`));
  const [a, b] = [acha(de), acha(ate)];
  if (a < 0 || b < a) throw new Error(`trecho não achado: ${de} / ${ate}`);
  return V4.slice(a, b + 1).map((p, k) => (usadas.add(a + k), p));
};
const precos = (l, nome, gente) =>
  tab(
    [nome, ...(gente ? ['Gente'] : []), 'Tempo', 'Preço', 'Abre como'],
    l.map((t) => [
      t.nome,
      ...(gente ? [t.gente] : []),
      tempo(t.min),
      `<b>${d(PRECO[t.id])}</b>`,
      LIMITES[t.patente].nome + (PESADOS.includes(t.id) ? ', pesado' : ''),
    ]),
    'precos',
  );

export const conflito = [
  parte(
    2,
    'O Conflito, na versão 4',
    'O plano de que você gostou, inteiro. Mudam só as duas coisas que você pediu.',
    'x-junto',
  ),

  `${topo('O que fica, o que muda e o que sai', 'O Conflito volta a ser o da versão 4. O encaixe com o novo conceito saiu.')}
   <div class="tres3">${[
     [
       'h-batalha',
       'Fica igual',
       [
         'Quartel, mapa vivo e convite.',
         'Batalha ao vivo, 12 objetivos e 18 campos.',
         'Árvore, coronéis, Marinha, Aeronáutica e as 28 ideias.',
       ],
     ],
     [
       'q-2',
       'Muda, a seu pedido',
       [
         'A tropa custa <b>só Democratas</b>.',
         'Cada patente tem um <b>limite</b> de pelotões.',
         'O resto do plano só se ajusta a isso.',
       ],
     ],
     [
       'ciclo-industria',
       'Sai',
       [
         'Medidores de força do país.',
         'Alistamento de moradores e fábricas de guerra.',
         'Combustível e base que depende do tamanho da cidade.',
       ],
     ],
   ]
     .map(([f, t, l]) => `<div>${img(f, t)}<h3>${t}</h3>${lista(l)}</div>`)
     .join('')}</div>
   <p class="nota">Cada página tem número no rodapé. Para comentar, basta dizer a página e o que mudar.</p>`,

  v4('O que você já decidiu', [
    ['Compra para treinar</td><td>Sem limite por dia', 'Custo da tropa</td><td>Só Democratas'],
    [
      'O limitador é o dinheiro. Vale só para a tropa',
      'Sem comprar pão, tábua, aço ou máquina</td></tr><tr><td>Quantidade</td><td>Limite por patente</td><td>Ninguém junta 300 unidades',
    ],
    [
      'São quinze pontos, reunidos nas duas últimas páginas.',
      'Os pontos do Conflito estão no fim desta parte.',
    ],
  ]),
  v4('Como fica o jogo, em quatro passos', [
    ['você gasta comida e aço para formar pelotões', 'você gasta Democratas para formar pelotões'],
  ]),
  v4('Hoje e com o plano', [
    [
      'Recursos</td><td>Só o material da nação</td><td>Pão, tábua, aço e máquinas das empresas',
      'Custo</td><td>Só o material da nação</td><td>A sua tropa custa só Democratas',
    ],
  ]),
  v4('O seu quartel', [
    ['Guarda a tropa pronta, sem limite', 'Guarda a tropa, até o limite da patente'],
    ['Guarda o que será gasto', 'Guarda peças e enfeites'],
  ]),
  v4('O quartel cresce com você'),
  v4('Os oito tipos de pelotão'),

  fones(
    'Treinar a tropa',
    'Uma fila com tempo, como nos jogos de vila. A arte e as regras são nossas.',
    `${lista([
      'Você toca no <b>+</b>, paga em Democratas, e o pelotão entra na fila.',
      'O campo de treino do quartel mostra eles treinando.',
      'Quando fica pronto, chega um aviso no celular.',
      'As vagas da sua patente ficam sempre à vista.',
      'Os seus aceleradores encurtam o treino. Dentro da batalha, não valem.',
    ])}<h3>Tempos ${conf}</h3><p>De ${tempo(TROPAS[0].min)} na infantaria a ${tempo(TROPAS.at(-1).min)} na blindada. Os longos são para deixar treinando enquanto você está fora.</p>`,
    ['s-quartel', 'Quartel no celular'],
    ['n-treino', 'Fila de treino'],
  ),

  `${topo('Quanto custa cada pelotão', `Um preço só, em Democratas. Valores de exemplo. ${conf}`)}${precos(TROPAS, 'Pelotão', true).replace('"precos"', '"custos"')}
   ${linhas('O primeiro pelotão de infantaria é grátis. O dinheiro vai para o Tesouro da nação.')}
   ${linhas(`Os preços partem do que cada pelotão custava na versão 4, somando tudo e arredondando.`)}
   ${linhas(`Depois da batalha, você só repõe quem se perdeu. Se 2 dos 8 da infantaria não voltaram, paga um quarto: ${D((PRECO.infantaria * 100 * 2) / 8)}. ${conf}`)}`,

  `${topo('O limite de cada patente', `Cada quadrado é uma vaga. Dourado é vaga usada por um pelotão pesado. ${conf}`)}
   <div class="pat">${CONTAS.map((c, i) => `<div>${img(`l-${i}`, c.nome)}<h3>${c.nome}: ${c.vagas} vagas</h3><p>Leva ${c.batalha} por batalha.${c.pesados ? ` Até ${c.pesados} pesados.` : ''}</p></div>`).join('')}
   <div class="txt">${lista([
     '<b>Pesados</b> são artilharia, mecanizada, blindada, fragata, submarino, avião-radar, caça e bombardeiro.',
     'O limite soma Exército, Marinha e Aeronáutica, e conta quem está em treino ou ferido.',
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
   ])}
   ${linhas('“Encher o quartel” é um exemplo misturado, só com o Exército. Antes de ligar, o simulador confere se o preço está justo para quem ganha pouco.')}`,

  fones(
    'Quando o quartel enche',
    'O jogo diz o motivo e o que dá para fazer.',
    `${lista([
      '<b>Subir de patente</b> abre mais vagas. De ' +
        `Sargento para Capitão, vai de ${sargento.vagas} para ${capitao.vagas}.`,
      `<b>Dar baixa</b> num pelotão libera a vaga e devolve metade do preço. ${conf}`,
      '<b>Ir para a batalha</b> com o que já tem.',
    ])}<h3>Por que isso deixa o jogo melhor</h3>${lista([
      'Você escolhe o time, e não só acumula.',
      'O pelotão com história vale mais do que um novo.',
      'Quem começa hoje consegue alcançar quem joga há meses.',
    ])}`,
    ['n-cheio', 'Quartel cheio'],
  ),

  v4('O mapa ganha movimento'),
  v4('A marcha tem escolhas', [
    ['Consertar com tábuas ou contornar', 'Consertar com engenheiros ou contornar'],
    ['Dar pão e ganhar uma dica do campo, ou seguir', 'Parar e ganhar uma dica do campo, ou seguir'],
    [foto('s-mapa'), foto('s-mapa-so')],
  ]),
  v4('Mobilizar é uma tela só', [
    ['a marcha, a comida gasta e a dificuldade', 'a marcha, a duração e a dificuldade'],
    [foto('s-mobilizar'), foto('s-mobilizar-so')],
  ]),
  ...trecho('Convidar alguém, se quiser', 'As regras da árvore'),
  v4('O que cada patente abre', [
    [
      'A patente limita quantos vão em cada batalha, não quantos você treina.',
      `A patente limita quantos vão em cada batalha e quantos cabem no quartel: ${LIMITES.map((l) => l.vagas)
        .join(', ')
        .replace(/, (\d+)$/, ' e $1')}.`,
    ],
  ]),
  v4('O tutorial, assim que a tropa pode sair'),

  v4('Marinha e Aeronáutica', [['<p>Parte 2</p>', '<p>Conflito, versão 4</p>']]),
  v4('Três forças, um mesmo jogo'),
  v4('A base naval', [['Guarda comida e aço', 'Guarda peças de conserto']]),
  ...trecho('Cinco navios seus e um da nação', 'Seis missões no ar'),
  v4('No celular: construir e voar', [
    [
      'Os mesmos recursos da tropa: pão, tábua, aço e máquinas.',
      'Só Democratas, e o navio ocupa uma vaga da sua patente.',
    ],
    [foto('s-estaleiro'), foto('s-estaleiro-so')],
  ]),
  `${topo('Quanto custa cada navio e avião', `Um preço só, em Democratas. Valores de exemplo. ${conf}`)}
   <div class="duo"><div>${precos(NAVIOS, 'Marinha')}</div><div>${precos(AVIOES, 'Aeronáutica')}</div></div>
   <div class="g g4 sete">${['b-fragata', 'b-submarino', 'p-helicoptero', 'p-caca'].map((n) => `<div>${img(n)}</div>`).join('')}</div>
   ${linhas('São mais caros que os pelotões, mas duram: o navio ou avião atingido volta para o conserto, e você paga só o dano.')}
   ${linhas('Um General pode ter só infantaria, só navios ou um pouco de tudo. O total de vagas não muda. O porta-aviões é da nação e não ocupa vaga de ninguém.')}`,
  ...trecho('O que muda no mapa de guerra', 'A operação com as três forças'),

  v4('28 ideias, uma por uma', [['<p>Parte 3</p>', '<p>Conflito, versão 4</p>']]),
  ...trecho('A sua tropa', 'De perto: reconstruir a província'),

  `${topo('Onde o Conflito encosta no resto do jogo', 'São só estes quatro pontos. Ninguém precisa entender a cidade ou o governo para jogar.')}
   ${tab(
     ['Com quem', 'O que acontece', 'O que não acontece'],
     [
       [
         'Seu bolso',
         'Você paga o treino com os Democratas que ganhou no jogo',
         'A batalha não paga Democratas',
       ],
       [
         'Alto Comando',
         'Declara guerra, assina trégua e escolhe a frente',
         'Não mexe na sua tropa nem ganha tropa a mais',
       ],
       [
         'Empresas',
         `Vendem aço, tábua e máquinas para quem doa ao porta-aviões e à reconstrução ${conf}`,
         'Não entram no preço da sua tropa',
       ],
       [
         'Sua cidade',
         'Comemora as vitórias no Feed e no Mundo',
         'Não trava a sua tropa, nem perde prédio em batalha',
       ],
     ],
     'mapa',
   )}
   <p class="nota">Se até isto parecer demais, diga qual linha tirar.</p>`,

  v4('Tem que rodar em celular simples'),
  v4('Oito etapas, uma por vez', [
    ['Oito etapas, uma por vez', 'O Conflito em oito etapas'],
    [
      'fila de treino, gasto de recursos e pelotão com história',
      'fila de treino, limite por patente e pelotão com história',
    ],
    ['O gasto está justo?', 'O preço está justo?'],
  ]),
  v4('Quais ideias entram?'),
  v4('Dez pontos para você confirmar', [
    ['Dez pontos para você confirmar', 'Conflito: pontos 1 a 10'],
    [
      'Comida, tábua, aço, máquinas e um pouco de Đ',
      `Só Democratas: de ${d(PRECO.infantaria)} a ${d(PRECO.blindada)}`,
    ],
  ]),
  `${topo('Conflito: pontos 11 a 20', 'Os cinco da Marinha e da Aeronáutica, e os cinco do novo limite.')}${tab(
    ['', 'Assunto', 'O que está no plano', ''],
    [
      ['Patente', 'Uma só, que vale nas três forças, com nomes próprios em cada uma'],
      ['Escolha da força', 'Como Cabo. Dá para trocar uma vez por mês, sem perder navio nem avião'],
      ['Porta-aviões', 'É da nação. Os cidadãos doam material, e os pilotos usam'],
      ['Navio ou avião vencido', 'A tripulação se salva, ele volta para o conserto, e você paga o dano'],
      ['Ordem', 'Marinha na etapa 7 e Aeronáutica na etapa 8, depois do Exército pronto'],
      ['Vagas', LIMITES.map((l) => `${l.nome} ${l.vagas}`).join(', ')],
      ['Por batalha', `${LIMITES.map((l) => `${l.nome} ${l.batalha}`).join(', ')}, como na versão 4`],
      ['Pesados', `Capitão até ${capitao.pesados}, General até ${ultimo.pesados}`],
      ['Dar baixa', 'Libera a vaga e devolve metade do preço'],
      ['Empresas', 'Vendem para as doações, e não para a tropa'],
    ].map((l, i) => [i + 11, ...l, '<span class="cx"></span>Concordo &nbsp; <span class="cx"></span>Mudar']),
    'dec',
  )}`,
];

if (PATENTES.some((p, i) => p[1] !== LIMITES[i].batalha))
  throw new Error('por batalha diferente da versão 4');
/** Páginas da versão 4 que ficaram de fora, para conferir a cada geração. */
export const fora = V4.map((p, i) => [i + 1, p.match(/<h[12]>(.*?)<\/h[12]>/)[1]]).filter(
  ([n]) => !usadas.has(n - 1),
);
