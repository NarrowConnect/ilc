// Valores de exemplo do plano da cidade com um bloco por cidadão (doc 58). Fonte única do PDF e das telas.
/** Parcelas pagas, da terceira à nona: preço em Đ, tijolos e horas de obra. */
export const PARCELAS = [
  [100, 10, 2],
  [200, 20, 6],
  [350, 30, 12],
  [500, 45, 24],
  [700, 60, 36],
  [950, 80, 48],
  [1200, 100, 72],
];
export const TOTAL_D = PARCELAS.reduce((s, p) => s + p[0], 0);
export const TOTAL_T = PARCELAS.reduce((s, p) => s + p[1], 0);
/** Uma olaria rende 6 tijolos a cada 8 horas. */
export const TIJOLOS = 6;
/** O que uma pessoa pode receber por dia do bloco, com casa grande e lojinha. */
export const DIA_D = 50;
/** Ilhas que cabem com `n` faixas em volta do centro, que ocupa 3 × 2 posições (três lados; o sul é a costa). */
export const cabem = (n) => (3 + 2 * n) * (2 + n) - 6;
/** Moradores que cada construção traz e pessoas que cada serviço atende, no exemplo das telas. */
export const EXEMPLO = {
  moradores: [
    ['Casa grande', 12],
    ['Empresa com duas etapas', 12],
    ['Lojinha', 2],
  ],
  atende: [
    ['Postinho', 10],
    ['Pracinha', 6],
    ['Dois jardins', 4],
  ],
  cuidado: 82,
  obrasSaude: 74,
  blocosSaude: 61,
};
const soma = (l) => l.reduce((s, x) => s + x[1], 0);
export const SAUDE = Math.round((soma(EXEMPLO.atende) / soma(EXEMPLO.moradores)) * 100);
export const NOTA = Math.round((SAUDE + EXEMPLO.cuidado) / 2);
export const SAUDE_CIDADE = Math.round(EXEMPLO.obrasSaude * 0.7 + EXEMPLO.blocosSaude * 0.3);

/** Tamanhos do porto e do aeroporto: [faixas, porto, aeroporto]. */
export const COSTA = [
  [1, '1 berço', 'Pista curta e 2 aviões pequenos'],
  [3, '2 berços', 'Terminal cheio e 3 aviões'],
  [5, '3 berços e armazéns', '2 terminais, hangar e 6 aviões'],
  [8, '5 berços e 7 armazéns', '2 pistas, 3 terminais e 10 aviões'],
];
/** Exemplo de soma na produção de uma padaria, em %. O nome de cada parte é o que o jogo já usa. */
export const SOMA = [
  ['Você jogou hoje', 20, '#1f3a68', 'Qualquer atividade concluída no dia', 'Você', '20%'],
  ['Sua equipe', 40, '#2f8a5a', 'Funcionários, treino e habilidades', 'Você', '60%'],
  [
    'Pesquisas votadas',
    12,
    '#7a5cc0',
    'Automação industrial 8% e Hidrelétricas 4%',
    'Todos, pelo voto',
    'Cresce com a árvore',
  ],
  ['Sua carreira', 6, '#c9572f', 'Habilidade que você escolheu', 'Você', '10%'],
  ['A cidade', 4, '#3a8fb8', 'Dois índices em 70 ou mais, 2% cada', 'Todos', '12%'],
  ['O seu bloco', 5, '#c9952a', 'Nota 70 ou mais. É a parte nova', 'Você e quem ajuda', '5%'],
];
export const SOMA_T = SOMA.reduce((s, x) => s + x[1], 0);
/** Os 30 enfeites do bloco, por onde vêm: [imagem, nome]. */
export const ENFEITES = [
  [
    'Com mudas',
    'arco Arco de flores|girassol Girassóis|coelho Coelho de folhas|cacto Cacto no vaso|bambu Bambuzal|labirinto Labirinto verde',
  ],
  [
    'Com tijolos',
    'poco Poço|churrasqueira Churrasqueira|ponte Ponte de pedra|portal Portal|casinha Casa do cachorro|espelho Espelho d’água',
  ],
  [
    'Com tintas',
    'mural Mural|amarelinha Amarelinha|guardasol Guarda-sol|correio Caixa de correio|bicicleta Bicicleta|passarinho Casa de passarinho',
  ],
  [
    'Com medalhas e coleções',
    'trofeu Troféu|livro Livro aberto|telescopio Telescópio|xadrez Xadrez gigante|trigo Trigo dourado|robo Robô jardineiro',
  ],
  [
    'Com viagens e cidade',
    'aviaozinho Aviãozinho|barco Veleiro|ancora Âncora|trenzinho Trenzinho|balao Balão|neve Globo de neve',
  ],
].map(([t, l]) => [t, l.split('|').map((x) => [x.slice(0, x.indexOf(' ')), x.slice(x.indexOf(' ') + 1)])]);
/** Trilha da Festa junina: cinco enfeites por semana. */
export const JUNINA = [
  'bandeirinhas Bandeirinhas|fogueirinha Fogueirinha|balaozinho Balão de enfeite|chapeu Chapéu de palha|milho Cesta de milho',
  'pipoca Pipoca|doces Maçã do amor|quitutes Mesa de quitutes|lampiao Lampião|feno Fardos de feno',
  'pescaria Pescaria|argolas Jogo de argolas|palhaco Boca do palhaço|sebo Pau de sebo|saco Corrida do saco',
  'sanfona Sanfona|zabumba Zabumba|palquinho Palquinho|som Caixas de som|quadrilha Casal da quadrilha',
  'carroca Carroça|espantalho Espantalho|cerquinha Cerca enfeitada|pocofesta Poço enfeitado|chita Portal de chita',
  'carrossel Carrossel|rodagigante Roda-gigante|fogueirona Fogueira grande|mastro Mastro da festa|coretofesta Coreto da festa',
].map((l) => l.split('|').map((x) => [x.slice(0, x.indexOf(' ')), x.slice(x.indexOf(' ') + 1)]));
/** As outras três temporadas: 30 enfeites cada, cinco por semana. */
export const TRILHAS = {
  Primavera: [
    'Tulipas, vaso de lavanda, regador, ninho, placa de flores',
    'Borboletário, colmeia, bebedouro de pássaros, joaninha, trilha de pétalas',
    'Cerejeira grande, ipê amarelo, ipê roxo, banco florido, balanço de flores',
    'Barraca de flores, carrinho de mudas, estufa pequena, vaso gigante, cerca viva',
    'Fonte florida, ponte de flores, arco de rosas, relógio de flores, mesa de chá',
    'Pavão de folhas, coreto florido, moinho de flores, lago de lótus, árvore da primavera',
  ],
  Inverno: [
    'Boneco de neve, pinheiro com luzes, trenó, gorro gigante, monte de neve',
    'Cachecol na cerca, lareira de fora, lenha, caneca de chocolate, luminária de gelo',
    'Pinguim, urso de neve, iglu, raposa, coruja branca',
    'Pista de patinação, patins, esqui, castelo de neve, teleférico',
    'Barraca de sopa, barraca de fondue, carrinho de chocolate, mesa com mantas, sino',
    'Arco de luzes, rena de luzes, estrela grande, fonte congelada, palácio de gelo',
  ],
  'Semana da Nação': [
    'Bandeira grande, flâmulas, balões, roseta, placa da data',
    'Tambor, corneta, estante de partitura, palco da banda, caixa de som',
    'Busto do cidadão, livro da Constituição, urna do voto, brasão, tocha',
    'Miniatura do Palácio, do Congresso, da Escola, do Hospital, do Porto',
    'Carro do desfile, avião do desfile, trem do desfile, arquibancada, tapete azul',
    'Arco da Nação, coluna dourada, globo da Nação, jardim azul e dourado, monumento dos cidadãos',
  ],
};
