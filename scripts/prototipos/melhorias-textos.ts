/** Textos do protótipo das melhorias dos jogos: o que mudou depois da avaliação de 31/12/2026. */
export interface Melhoria {
  id: string;
  grupo: 'Cidade' | 'Carreiras' | 'Perguntas e cartas';
  /** Muda em todos os níveis. */
  sempre?: string;
  /** Muda só nos níveis 4 e 5. */
  dificil: string;
}
export const MELHORIAS: Melhoria[] = [
  {
    id: 'fronteira',
    grupo: 'Cidade',
    dificil:
      'O passaporte ganha um selo, que precisa ser igual ao selo do dia. O selo troca no meio do turno.',
  },
  {
    id: 'obras',
    grupo: 'Cidade',
    sempre: 'O acerto perfeito ficou justo também com o guindaste rápido.',
    dificil: 'O prédio já começa mais estreito.',
  },
  {
    id: 'corrida',
    grupo: 'Cidade',
    sempre: 'Um coração no caminho devolve uma chance.',
    dificil: 'O percurso é mais longo e mais rápido.',
  },
  { id: 'carga', grupo: 'Cidade', dificil: 'Entra a carga de ovos, a mais frágil de todas.' },
  {
    id: 'pistas',
    grupo: 'Cidade',
    sempre: 'Uma história nova: achar o dono da encomenda.',
    dificil: 'Mapa maior e pistas novas, como “na diagonal” e “a duas casas”.',
  },
  {
    id: 'transito',
    grupo: 'Cidade',
    dificil: 'Passam ônibus: demoram mais e valem por três carros. Há mais ambulâncias.',
  },
  {
    id: 'fumaca',
    grupo: 'Cidade',
    sempre: 'Três focos apagados carregam o jato forte, que molha a janela mirada e as vizinhas.',
    dificil: 'O fogo cresce mais depressa e em mais janelas.',
  },
  {
    id: 'vistoria',
    grupo: 'Cidade',
    dificil: 'São cinco ou seis riscos, no lugar de quatro, e o toque errado tira mais pontos.',
  },
  { id: 'coleta', grupo: 'Cidade', dificil: 'Aparecem ruas de mão única, com placa azul.' },
  { id: 'separacao', grupo: 'Cidade', dificil: 'As lixeiras trocam de lugar a cada oito itens.' },
  {
    id: 'plantao',
    grupo: 'Cidade',
    sempre: 'São 32 casos diferentes, no lugar de 16.',
    dificil: 'Na mesma pressa, criança, pessoa idosa e gestante passam na frente.',
  },
  {
    id: 'raiox',
    grupo: 'Cidade',
    dificil: 'Às vezes não há fratura nenhuma: toque em “Está tudo inteiro”. São duas tentativas.',
  },
  { id: 'trajeto', grupo: 'Cidade', dificil: 'Aparecem ruas de mão única, com placa azul.' },
  { id: 'ponto', grupo: 'Cidade', dificil: 'Chove, e o ônibus demora mais para parar.' },
  {
    id: 'indicacao',
    grupo: 'Cidade',
    dificil: 'O passageiro pode pedir a terceira esquina, e o táxi anda mais rápido.',
  },
  {
    id: 'troco',
    grupo: 'Cidade',
    dificil: 'Uma nota ou moeda acabou na gaveta: monte o troco com as outras.',
  },
  { id: 'dados', grupo: 'Carreiras', dificil: 'Pergunta nova: em que dia o valor mais subiu.' },
  { id: 'rede', grupo: 'Carreiras', dificil: 'A rede de canos é maior.' },
  { id: 'bau', grupo: 'Carreiras', dificil: 'O baú é maior, com três caixas frágeis.' },
  { id: 'preco', grupo: 'Carreiras', dificil: 'Pão que sobra custa dinheiro.' },
  {
    id: 'contradicao',
    grupo: 'Carreiras',
    dificil: 'Um depoimento é todo verdadeiro: toque em “Tudo bate”.',
  },
  { id: 'campo', grupo: 'Carreiras', dificil: 'O terreno é maior e tem mais minas.' },
  { id: 'mistura', grupo: 'Carreiras', dificil: 'Há menos testes para achar a fórmula.' },
  { id: 'ponte', grupo: 'Carreiras', dificil: 'Há mais vigas com ferrugem e menos material para reforçar.' },
  { id: 'linha', grupo: 'Carreiras', dificil: 'Aparecem peças amassadas, e a esteira corre mais.' },
  { id: 'banco', grupo: 'Carreiras', dificil: 'As notícias mexem mais com os preços e com o emprego.' },
  { id: 'acordo', grupo: 'Carreiras', dificil: 'Só uma proposta serve aos dois lados.' },
  { id: 'radar', grupo: 'Carreiras', dificil: 'Há mais contatos, e a senha troca no meio do turno.' },
  {
    id: 'quiz',
    grupo: 'Perguntas e cartas',
    sempre:
      'Vale para os três quizzes: a pergunta que você viu há pouco não volta, e os acertos seguidos aparecem na tela. O Quiz Diário vai de 42 para cerca de 100 perguntas.',
    dificil: '',
  },
  {
    id: 'despacho',
    grupo: 'Perguntas e cartas',
    sempre: 'O pedido vira um papel que leva carimbo, com cerca de 15 casos novos.',
    dificil: 'Uma terceira resposta: “Falta documento”.',
  },
  {
    id: 'memoria',
    grupo: 'Perguntas e cartas',
    sempre: 'As cartas viram de verdade, cada emblema ganha uma cor e há níveis, de 8 a 16 cartas.',
    dificil: 'Duas cartas trocam de lugar durante a partida.',
  },
];
export const EXTRAS: Record<string, string> = { quiz: 'Quizzes', despacho: 'Despacho', memoria: 'Memória' };

/** O que o dono pediu e o que mudou. Primeiro os que ele marcou para mudar, depois os aprovados com ajuste. */
export interface Pedido {
  id: string;
  tipo: 'mudar' | 'ajuste';
  /** Nível em que a mudança aparece melhor. */
  nivel: number;
  pediu: string;
  mudou: string[];
}
export const PEDIDOS: Pedido[] = [
  {
    id: 'indicacao',
    tipo: 'mudar',
    nivel: 1,
    pediu: 'Movimento do táxi estranho e orientações confusas',
    mudou: [
      'O táxi faz a curva por inteiro, freia e arranca macio, com a seta piscando.',
      'As falas ficaram curtas. Cartões mostram cada passo, com a mesma placa que está na rua.',
      'Mais tempo para ler e para escolher a rua.',
    ],
  },
  {
    id: 'separacao',
    tipo: 'mudar',
    nivel: 1,
    pediu: 'Mais tempo para aprender os objetos, e sinais que animem',
    mudou: [
      'Objeto novo passa bem mais devagar, e os objetos chegam aos poucos.',
      'Nos níveis 1 e 2, a lixeira certa pisca se a pessoa demora.',
      'Acertos seguidos soltam confete e aparecem no placar.',
    ],
  },
  {
    id: 'troco',
    tipo: 'mudar',
    nivel: 1,
    pediu: 'Cálculos muito difíceis',
    mudou: [
      'Só valores inteiros nos níveis 1 e 2. Os centavos entram depois, só de 50 em 50.',
      'Até o nível 3, uma barra faz a soma enquanto você monta o troco.',
    ],
  },
  {
    id: 'dados',
    tipo: 'mudar',
    nivel: 1,
    pediu: 'Número acima do dia da semana, direto na barra',
    mudou: ['O valor fica grande no pé de cada barra, logo acima do dia da semana.'],
  },
  {
    id: 'bau',
    tipo: 'mudar',
    nivel: 2,
    pediu: 'Difícil de controlar, e um tutorial para as caixas frágeis',
    mudou: [
      'A sombra mostra onde a caixa cai: verde pode, vermelha amassa.',
      'O dedo não faz mais a caixa pular de lugar, e há o botão Desfazer.',
      'Na primeira caixa frágil, o tempo para e o jogo ensina onde colocar.',
    ],
  },
  {
    id: 'preco',
    tipo: 'mudar',
    nivel: 1,
    pediu: 'Confuso, e difícil de ganhar estrela',
    mudou: [
      'Barras mostram quantas pessoas vêm e quantos pães há com o preço escolhido.',
      'No fim do dia aparecem a nota e o melhor preço.',
      'Ficar perto do melhor preço já dá nota alta.',
    ],
  },
  {
    id: 'mistura',
    tipo: 'mudar',
    nivel: 1,
    pediu: 'Marcas na mesma ordem do teste, e voltar de nível ao errar muito',
    mudou: [
      'Cada frasco testado mostra a própria marca: no lugar, troque de lugar ou não entra.',
      'Três derrotas seguidas oferecem o nível anterior.',
    ],
  },
  {
    id: 'ponte',
    tipo: 'mudar',
    nivel: 1,
    pediu: 'Muito difícil, talvez com dicas',
    mudou: [
      'O botão Dica pisca a viga que mais precisa de reforço.',
      'Nos três primeiros níveis, a viga vermelha diz a grossura que resolve.',
      'São 4 testes, com mais material e menos ferrugem.',
    ],
  },
  {
    id: 'banco',
    tipo: 'mudar',
    nivel: 1,
    pediu: 'Aprimorar o visual',
    mudou: [
      'Um padeiro e um operário comemoram ou se preocupam conforme a economia.',
      'A reserva virou uma pilha de moedas na mesa, e cada notícia e medida tem seu desenho.',
      'Uma linha colorida mostra como foi cada rodada.',
    ],
  },
  {
    id: 'radar',
    tipo: 'mudar',
    nivel: 4,
    pediu: 'Aviso no meio da tela quando algo muda',
    mudou: ['A troca de senha aparece grande no centro, da antiga para a nova, com som e vibração.'],
  },
  {
    id: 'fronteira',
    tipo: 'ajuste',
    nivel: 2,
    pediu: 'Refinar as identificações: a foto confundia',
    mudou: [
      'Dois retratos do mesmo tamanho, lado a lado: a foto e quem chegou, com a mesma roupa.',
      'Nome e número ficam na mesma linha nos dois papéis.',
    ],
  },
  {
    id: 'obras',
    tipo: 'ajuste',
    nivel: 1,
    pediu: 'Mais sinais visuais ao acertar',
    mudou: [
      'Encaixe perfeito solta faíscas e um anel de luz, maiores a cada acerto seguido.',
      'O vigésimo andar tem festa.',
    ],
  },
  {
    id: 'corrida',
    tipo: 'ajuste',
    nivel: 1,
    pediu: 'Voltar ao nível anterior se a pessoa falhar muito',
    mudou: ['Vale agora para todos os mini jogos: três derrotas seguidas oferecem o nível anterior.'],
  },
  {
    id: 'carga',
    tipo: 'ajuste',
    nivel: 2,
    pediu: 'Medidor de velocidade e de mudanças bruscas',
    mudou: [
      'Velocímetro com zonas: verde é seguro, amarelo não freie forte, vermelho não faça curva fechada.',
      'Com a carga no caminhão, uma barra mostra o quanto ela balança antes de quebrar.',
    ],
  },
  {
    id: 'pistas',
    tipo: 'ajuste',
    nivel: 2,
    pediu: 'Nunca deixar mais de uma resposta certa',
    mudou: [
      'Cada caso é conferido por dois jeitos de ler a pista, e só entra se um único lugar servir.',
      'Tocar na pista acende no mapa o ponto de que ela fala.',
      'Um pouco mais fácil, com frases mais claras.',
    ],
  },
  {
    id: 'transito',
    tipo: 'ajuste',
    nivel: 2,
    pediu: 'Cuidar das batidas e dar mais diversão',
    mudou: [
      'Cada veículo guarda distância de quem vai na frente, e ninguém mais dá ré.',
      'A ambulância vem pelo meio, ao lado da fila.',
      'Avisos e faíscas ao salvar a ambulância e ao esvaziar a rua.',
    ],
  },
  {
    id: 'fumaca',
    tipo: 'ajuste',
    nivel: 3,
    pediu: 'Mais difícil, e desligar a mangueira ao apagar',
    mudou: [
      'Os focos vêm em levas de dois a quatro, crescem e se espalham mais depressa.',
      'Apagou, a mangueira desliga sozinha.',
      'O jato forte vai direto ao maior fogo e molha as janelas vizinhas.',
    ],
  },
  {
    id: 'coleta',
    tipo: 'ajuste',
    nivel: 1,
    pediu: 'Muito difícil, e o aviso escondia o caminhão',
    mudou: [
      'Mais combustível, menos sacos e nota mais generosa.',
      'O aviso subiu para o alto e some no primeiro movimento.',
    ],
  },
];
