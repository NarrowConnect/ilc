/**
 * Acervo inicial da Biblioteca (doc 21): leitura curta ou artigo com uma pergunta de compreensão.
 * A primeira alternativa é a correta; o motor embaralha. O admin amplia o acervo depois.
 */
export interface LibrarySeed {
  career: string;
  kind: 'leitura' | 'artigo' | 'exercicio' | 'material' | 'modulo';
  title: string;
  body: string;
  question: string;
  options: [string, string, string, string];
  explanation: string;
}

export const LIBRARY_BANK: LibrarySeed[] = [
  {
    career: 'cientista',
    kind: 'leitura',
    title: 'O método científico',
    body: 'O método científico começa com uma pergunta, propõe uma hipótese, testa com experimentos controlados e analisa os resultados. Se os dados contrariam a hipótese, ela é revista: errar faz parte de pesquisar.',
    question: 'O que acontece quando os dados contrariam a hipótese?',
    options: [
      'Ela é revista ou descartada',
      'Os dados são apagados',
      'A hipótese vira lei',
      'O experimento é proibido',
    ],
    explanation: 'A ciência avança corrigindo hipóteses com evidências.',
  },
  {
    career: 'cientista',
    kind: 'artigo',
    title: 'Por que repetir experimentos',
    body: 'Um resultado só é confiável quando outros pesquisadores conseguem repeti-lo e chegar à mesma conclusão. A reprodutibilidade protege contra erros de medida, acaso e até fraudes. Por isso bons artigos descrevem o método em detalhes.',
    question: 'Para que serve a reprodutibilidade?',
    options: [
      'Confirmar que o resultado se repete',
      'Deixar o artigo mais curto',
      'Aumentar o custo da pesquisa',
      'Evitar a revisão por pares',
    ],
    explanation: 'Resultados repetidos por outros grupos ganham confiança.',
  },
  {
    career: 'engenheiro',
    kind: 'leitura',
    title: 'Cargas e estruturas',
    body: 'Toda estrutura recebe cargas: o peso próprio, o peso de quem usa e forças como vento. O engenheiro calcula essas cargas e escolhe materiais e formas que as levem até o solo com segurança, sempre com uma margem de folga.',
    question: 'Por que se usa margem de segurança?',
    options: [
      'Para suportar mais do que o previsto',
      'Para gastar mais material',
      'Para atrasar a obra',
      'Para evitar o cálculo',
    ],
    explanation: 'A folga cobre incertezas de carga e de material.',
  },
  {
    career: 'engenheiro',
    kind: 'artigo',
    title: 'Planejar antes de construir',
    body: 'Uma obra bem-sucedida começa no projeto: levantamento do terreno, desenho, orçamento e cronograma. Mudar o projeto no papel custa pouco; mudar depois de erguida a parede custa muito. Por isso o planejamento economiza tempo e dinheiro.',
    question: 'Quando é mais barato corrigir um erro de projeto?',
    options: ['Antes de construir', 'Depois de pronta a obra', 'Só na inauguração', 'Nunca muda o custo'],
    explanation: 'Quanto mais cedo o erro aparece, menor o custo.',
  },
  {
    career: 'industrial',
    kind: 'leitura',
    title: 'Gargalos na produção',
    body: 'Em uma linha de produção, a etapa mais lenta define o ritmo de todas. Acelerar as outras etapas não aumenta a produção total: é preciso encontrar o gargalo e melhorá-lo primeiro.',
    question: 'Como aumentar a produção total de uma linha?',
    options: [
      'Melhorando o gargalo',
      'Acelerando só a etapa mais rápida',
      'Parando a linha',
      'Aumentando o estoque final',
    ],
    explanation: 'O gargalo limita o conjunto.',
  },
  {
    career: 'industrial',
    kind: 'artigo',
    title: 'Qualidade custa menos que retrabalho',
    body: 'Produtos com defeito geram devolução, desperdício e perda de confiança. Verificar a qualidade durante o processo, e não só no final, encontra o problema mais cedo e reduz o retrabalho. Fábricas eficientes tratam qualidade como parte da produção.',
    question: 'Por que verificar a qualidade durante o processo?',
    options: [
      'Encontra problemas mais cedo',
      'Atrasa a entrega de propósito',
      'Elimina a necessidade de matéria-prima',
      'Substitui os operadores',
    ],
    explanation: 'Defeitos encontrados cedo custam menos.',
  },
  {
    career: 'economista',
    kind: 'leitura',
    title: 'Preços e escassez',
    body: 'Preços informam o que é escasso. Quando um bem fica raro, o preço tende a subir e estimula mais produção e menos consumo; quando sobra, o preço cai. Controlar preços à força costuma esconder a escassez em vez de resolvê-la.',
    question: 'O que o preço de um bem informa?',
    options: [
      'Quanto ele é escasso em relação à procura',
      'A cor do produto',
      'Quem é o fabricante',
      'A quantidade de lojas',
    ],
    explanation: 'Preços sinalizam escassez e orientam decisões.',
  },
  {
    career: 'economista',
    kind: 'artigo',
    title: 'Inflação e poder de compra',
    body: 'Quando os preços sobem de forma geral, cada moeda compra menos. Isso corrói salários que não acompanham a alta. Bancos centrais usam juros e controle da moeda para manter a inflação em uma faixa estável, como a faixa de referência da Nação Digital.',
    question: 'O que a inflação faz com o poder de compra?',
    options: ['Reduz', 'Aumenta', 'Não altera', 'Zera'],
    explanation: 'Com preços mais altos, a mesma moeda compra menos.',
  },
  {
    career: 'jurista',
    kind: 'leitura',
    title: 'Devido processo',
    body: 'Ninguém deve ser punido sem processo justo: acusação clara, direito de defesa, provas e decisão fundamentada. Na Democracia Gerenciada, nenhuma sanção é aplicada sem defesa, e nenhuma decisão punitiva é só automática.',
    question: 'Qual garantia vale antes de qualquer sanção?',
    options: ['O direito de defesa', 'A decisão por sorteio', 'O sigilo da acusação', 'A pena automática'],
    explanation: 'Sem defesa não há processo justo.',
  },
  {
    career: 'jurista',
    kind: 'artigo',
    title: 'Hierarquia das normas',
    body: 'A Constituição está no topo: leis, decretos e regulamentos precisam respeitá-la. Quando uma norma inferior contraria a superior, ela perde a validade. Essa hierarquia dá segurança jurídica a quem precisa saber quais regras valem.',
    question: 'O que ocorre com uma norma que contraria a Constituição?',
    options: ['Perde a validade', 'Passa a valer mais', 'Vira costume', 'É ignorada pelo juiz sem motivo'],
    explanation: 'A norma superior prevalece.',
  },
  {
    career: 'militar',
    kind: 'leitura',
    title: 'Suprimento vence batalhas',
    body: 'Uma divisão longe da capital só luta bem se o suprimento chegar. No Conflito, ele passa por províncias da própria nação ligadas entre si até a capital. Quando a ligação é cortada, a tropa perde organização e força, mesmo sem combate. Por isso proteger o caminho é tão importante quanto avançar.',
    question: 'O que acontece com a tropa cercada, sem ligação com a capital?',
    options: ['Perde organização e força', 'Fica mais forte', 'Troca de nação', 'Nada muda'],
    explanation: 'Sem suprimento, a organização cai a cada ciclo.',
  },
  {
    career: 'militar',
    kind: 'artigo',
    title: 'Defender não é ficar parado',
    body: 'Quem defende escolhe o terreno, fortifica e guarda uma reserva. Montanhas e cidades somam muito à defesa; o deserto, quase nada. Como só parte das divisões luta de cada vez, a reserva entra quando a linha da frente se desorganiza. Recuar a tempo preserva a divisão para o próximo combate.',
    question: 'Para que serve a reserva na defesa?',
    options: [
      'Substituir quem se desorganiza na frente',
      'Enfeitar o mapa',
      'Aumentar a frente sem limite',
      'Declarar guerra',
    ],
    explanation: 'A frente tem limite; a reserva mantém a linha.',
  },
];
