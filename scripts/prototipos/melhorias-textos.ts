/** Textos do protótipo das melhorias dos jogos: o que muda em cada um. */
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
    dificil: 'Mapa maior e pistas novas, como “só pela quina” e “a dois passos”.',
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
