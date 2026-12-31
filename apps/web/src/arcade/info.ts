import type { arcade } from '@nd/shared';

/** Instruções curtas da tela de entrada (doc 42). */
export const ARCADE_RULES: Record<arcade.ArcadeId, string[]> = {
  fronteira: [
    'Compare os dois papéis, linha por linha: a foto do passaporte com quem chegou, o nome e o número.',
    'Se algo quebra a regra do dia, recuse. Se está tudo certo, aprove.',
    'São 90 segundos para a fila toda. Vale quantas decisões você acerta.',
  ],
  obras: [
    'Toque para soltar o andar bem em cima do anterior. O que sobra para fora cai.',
    'Três encaixes perfeitos seguidos devolvem largura.',
    '20 andares valem a nota cheia.',
  ],
  feira: [
    'Deslize um produto e junte três iguais. Cumpra os objetivos da fase antes de acabarem as jogadas.',
    'Quatro em linha criam um carrinho, que limpa a linha ou a coluna. Em L ou T criam uma cesta, que recolhe em volta. Cinco em linha criam uma promoção, que recolhe todos os iguais.',
    'Troque duas peças especiais entre si para um efeito maior.',
  ],
  baloes: [
    'Arraste para mirar e solte. Três da mesma cor estouram, e os que ficarem soltos caem.',
    'Toque num balão da fila para atirar ele agora. Escolher não gasta tiro.',
    'Estoure 5 ou mais de uma vez para ganhar um balão especial. Com um especial no lançador, toque em outro da fila para juntar os dois.',
  ],
  corrida: [
    'Deslize para os lados para trocar de faixa, para cima para pular e para baixo para abaixar.',
    'Pegue jornais e passe pela caixa de correio para entregar.',
    'No terceiro tropeço, a corrida acaba. O coração no caminho devolve uma chance.',
  ],
  carga: [
    'Jogue com o celular deitado: volante na esquerda, pedais na direita.',
    'Siga a seta até a carga, pare na área marcada e leve ao destino.',
    'No medidor, verde é seguro. No amarelo, não freie forte; no vermelho, não faça curva fechada.',
  ],
  dados: [
    'São 90 segundos para todos os gráficos. Toque na barra que a pergunta pede.',
    'Pode ser a que não bate com a tabela, a que foge do padrão ou a maior mudança.',
    'Os números são de exercício, não estatística oficial.',
  ],
  rede: [
    'Toque nas peças para girar os canos.',
    'Leve a água do reservatório até as três casas.',
    'Cada ponta aberta com água é um vazamento e tira pontos.',
  ],
  bau: [
    'Toque na caixa para girar e arraste para dentro do baú.',
    'Escolha entre as três da calçada. Caixa solta não volta.',
    'Caixa frágil não aguenta peso. A sombra fica vermelha quando algo vai amassar, e dá para desfazer.',
  ],
  preco: [
    'Escolha o preço do pão em cada um dos 7 dias.',
    'Olhe o tempo, quantos pães há e o preço dos vizinhos.',
    'Caro demais sobra; barato demais acaba cedo. No fim do dia aparece o melhor preço. Não mexe na economia do jogo.',
  ],
  contradicao: [
    'Cinco depoimentos, cada um com suas provas.',
    'Toque na frase que não bate com o que as provas mostram.',
    'Frase sem prova sobre o assunto não é contradição.',
  ],
  campo: [
    'Abra um caminho de baixo até o abrigo. Toque abre, segurar marca.',
    'O número diz quantas minas há nas oito casas em volta.',
    'Dá para resolver sem chutar. No terceiro erro, a operação para.',
  ],
  mistura: [
    'Descubra a ordem secreta de quatro frascos com poucos testes.',
    'Embaixo de cada frasco testado: ✓ está no lugar certo, ↔ está na fórmula em outro lugar, ✕ não entra.',
    'As marcas seguem a ordem do teste. Toque num frasco da estante para tirar.',
  ],
  ponte: [
    'Toque numa viga para trocar a grossura, de 1 a 3, sem passar do material.',
    'Teste com o caminhão. Vermelha, engrosse; azul, pode afinar. A com ferrugem aguenta metade.',
    'São 4 testes. O botão Dica pisca a viga que mais precisa de você.',
  ],
  linha: [
    'As peças passam na esteira por 60 segundos, cada vez mais rápido.',
    'Deslize para o lado as que têm defeito. Deixe as boas passarem.',
    'Tirar uma peça boa também custa pontos.',
  ],
  banco: [
    'Em 8 rodadas, mantenha a inflação entre 2% e 5% e o emprego acima de 93%.',
    'Leia a notícia e escolha uma medida. As duas valem no fim da rodada.',
    'É uma simulação à parte: não mexe na economia do jogo.',
  ],
  acordo: [
    'Monte uma proposta com uma saída para cada assunto.',
    'A barra mostra quanto falta para cada vizinho aceitar e o que mais incomoda.',
    'O número de propostas é limitado: ache a que serve aos dois.',
  ],
  radar: [
    'Em 60 segundos, identifique cada contato: Amigo, Civil ou Desconhecido.',
    'Confira a senha, a velocidade e, na tela, se ele voa dentro do corredor azul.',
    'Se algo não bate com as regras do alto, é Desconhecido. Quando a senha muda, o aviso aparece no meio da tela.',
  ],
  pistas: [
    'Três casos. Leia as três pistas e toque no lugar que serve para todas.',
    'De primeira vale tudo. Cada tentativa a mais vale menos.',
    'Toque numa pista para ver no mapa o ponto de que ela fala. Só um lugar serve.',
  ],
  transito: [
    'Toque numa rua para abrir. As outras três esperam.',
    'Trocar de rua leva um instante. Com seis carros na fila, o próximo desiste.',
    'Ambulância passa na frente da fila: abra a rua dela logo.',
  ],
  fumaca: [
    'Toque numa janela para levar o jato até ela. Fogo sem água cresce e passa para a janela ao lado.',
    'Fogo apagado desliga a mangueira. Três apagados carregam o jato forte, que molha uma janela e as vizinhas.',
    'É uma casa de treino, vazia. Quanto antes apagar tudo, melhor a nota.',
  ],
  vistoria: [
    'Ache todos os riscos e toque neles.',
    'O que está em ordem não conta, e cada toque errado tira pontos.',
    'No fim, a tela explica por que cada um é perigoso.',
  ],
  coleta: [
    'Arraste o dedo pelas ruas, ou toque numa esquina, para levar o caminhão.',
    'Recolha todos os sacos antes que o combustível acabe. Cada quadra gasta 1.',
    'Rua com cavalete está em obra: procure outro caminho.',
  ],
  separacao: [
    'Toque na lixeira certa para o item que está na frente.',
    'Papel é azul, plástico é vermelho, vidro é verde, metal é amarelo e orgânico é marrom.',
    'Objeto novo passa mais devagar, para dar tempo de pensar. Item errado ou perdido desconta.',
  ],
  plantao: [
    'São 90 segundos. Em cada rodada, toque em quem precisa ser atendido primeiro.',
    'O caso com mais pressa vai antes. No empate, vai quem espera há mais tempo.',
    'É uma brincadeira, não orientação médica.',
  ],
  raiox: [
    'São 60 segundos para todas as imagens. Toque no osso quebrado.',
    'De primeira vale tudo. Cada tentativa a mais vale menos.',
    'É uma brincadeira, não orientação médica.',
  ],
  trajeto: [
    'Arraste do terminal dourado pelas ruas, passe por todos os pontos e volte ao terminal.',
    'O número de quadras é limitado. Volte o dedo pela linha, ou toque nela, para apagar.',
    'Nada anda enquanto você pensa. Sem voltar ao terminal, a linha perde nota.',
  ],
  ponto: [
    'Segure Acelerar para andar e Frear para parar. Sem tocar, o ônibus segue no embalo.',
    'Pare com a seta amarela, que marca a porta, dentro da faixa de cada ponto.',
    'Freou tarde, o ônibus dá um tranco e o ponto vale metade. Tarde demais, ele passa direto.',
  ],
  indicacao: [
    'O passageiro diz onde virar. Os cartões mostram cada passo, com a mesma placa que está na rua.',
    'Em cada esquina, escolha a rua antes de o táxi chegar. Sem escolher, ele segue em frente.',
    'Errou? Continue dali: a próxima esquina ainda vale.',
  ],
  troco: [
    'Some dinheiro ao valor da corrida até chegar no que o passageiro deu. Essa soma é o troco.',
    'Toque nas notas e moedas para montar o troco. Toque na bandeja para tirar.',
    'Troco errado desconta meio ponto. O dinheiro é de brincadeira: nada sai da sua carteira.',
  ],
};
/** O que muda nos níveis 4 e 5; a tela de entrada mostra quando a pessoa escolhe um deles. */
export const ARCADE_NEWS: Partial<Record<arcade.ArcadeId, string>> = {
  fronteira: 'o selo do passaporte precisa ser igual ao selo do dia, e ele troca no meio do turno.',
  obras: 'o prédio já começa mais estreito.',
  corrida: 'o percurso é mais longo e mais rápido.',
  carga: 'a carga pode ser de ovos, a mais frágil de todas.',
  dados: 'a pergunta pode ser o dia em que o valor mais subiu.',
  rede: 'a rede é maior.',
  bau: 'o baú é maior, com três caixas frágeis.',
  preco: 'pão que sobra custa dinheiro.',
  contradicao: 'um dos depoimentos é todo verdadeiro. Nele, toque em “Tudo bate”.',
  campo: 'o terreno tem mais minas.',
  mistura: 'você tem menos testes.',
  ponte: 'há mais vigas com ferrugem e menos material.',
  linha: 'aparecem peças amassadas, e a esteira corre mais.',
  banco: 'as notícias mexem mais com os preços e com o emprego.',
  acordo: 'só uma proposta serve aos dois.',
  radar: 'são mais contatos, e a senha troca no meio do turno.',
  pistas: 'há pistas novas: “na diagonal” e “a duas casas”.',
  transito: 'os ônibus demoram mais para passar e valem por três carros.',
  fumaca: 'o fogo cresce mais depressa e aparece em mais janelas.',
  vistoria: 'há mais riscos, e cada toque errado tira 20 pontos.',
  coleta: 'as ruas com placa azul são de mão única.',
  trajeto: 'as ruas com placa azul são de mão única.',
  separacao: 'as lixeiras trocam de lugar a cada oito itens.',
  plantao: 'na mesma pressa, criança, pessoa idosa e gestante passam na frente de quem espera.',
  raiox: 'em algumas imagens não há fratura, e são duas tentativas.',
  ponto: 'chove, e o ônibus demora mais para parar.',
  indicacao: 'o passageiro pode pedir a terceira esquina, e o táxi anda mais rápido.',
  troco: 'uma nota ou moeda acabou na gaveta: monte o troco com as outras.',
};
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** Resumo depois da partida, com os números que o servidor contou. */
export function arcadeSummary(id: arcade.ArcadeId, s: Record<string, number>): string {
  if (id === 'fronteira') return `${s.hits} de ${s.total} decisões certas`;
  if (id === 'obras')
    return `${s.floors} ${s.floors === 1 ? 'andar' : 'andares'}, ${s.perfects} ${s.perfects === 1 ? 'perfeito' : 'perfeitos'}`;
  if (id === 'feira' || id === 'baloes')
    return s.won
      ? `Fase ${s.phase} vencida em ${id === 'feira' ? plural(s.moves!, 'jogada') : plural(s.shots!, 'tiro')}`
      : `Fase ${s.phase}: ${s.goals} de ${s.total} ${s.total === 1 ? 'objetivo' : 'objetivos'}`;
  if (id === 'corrida') return `${s.distance} metros, ${s.deliveries} de ${s.boxes} entregas`;
  if (id === 'dados') return `${s.hits} de ${s.total} gráficos certos`;
  if (id === 'rede')
    return `${s.homes} de 3 casas com água, ${s.leaks ? `${s.leaks} ${s.leaks === 1 ? 'vazamento' : 'vazamentos'}` : 'sem vazamento'}`;
  if (id === 'bau')
    return `${s.fill}% do baú${s.broken ? `, ${s.broken} ${s.broken === 1 ? 'caixa amassada' : 'caixas amassadas'}` : ''}`;
  if (id === 'preco')
    return `${s.sold} pães vendidos, Đ ${(s.cash! / 100).toFixed(2).replace('.', ',')} no exercício`;
  if (id === 'contradicao') return `${s.hits} de ${s.total} contradições achadas`;
  if (id === 'campo')
    return `${s.through ? 'Caminho aberto' : 'O caminho não chegou ao abrigo'}, ${s.errors} ${s.errors === 1 ? 'erro' : 'erros'}`;
  if (id === 'mistura')
    return s.solved ? `Fórmula certa no teste ${s.solved}` : `A fórmula não saiu em ${s.tries} testes`;
  if (id === 'ponte')
    return s.held
      ? `A ponte aguentou no teste ${s.held}, com ${s.used}% do material`
      : `${s.sound} de 15 vigas firmes`;
  if (id === 'linha')
    return `${s.caught} de ${s.total} defeitos achados${s.wrong ? `, ${s.wrong} ${s.wrong === 1 ? 'peça boa perdida' : 'peças boas perdidas'}` : ''}`;
  if (id === 'banco') return `${s.good} de ${s.rounds} rodadas com tudo na faixa boa`;
  if (id === 'acordo')
    return s.done ? `Acordo fechado na proposta ${s.done}` : `Sem acordo em ${s.tries} propostas`;
  if (id === 'radar') return `${s.hits} de ${s.total} contatos certos`;
  if (id === 'pistas')
    return `${s.hits} de ${s.total} casos resolvidos${s.first ? `, ${s.first} de primeira` : ''}`;
  if (id === 'transito')
    return `${s.passed} de ${s.total} no trânsito livre${s.rush ? `, ${s.quick} de ${s.rush} ${s.rush === 1 ? 'ambulância' : 'ambulâncias'} a tempo` : ''}`;
  if (id === 'fumaca')
    return s.left
      ? `${s.left} ${s.left === 1 ? 'janela ficou' : 'janelas ficaram'} com fogo`
      : `Tudo apagado em ${s.seconds} segundos`;
  if (id === 'vistoria')
    return `${s.hits} de ${s.total} riscos achados${s.wrong ? `, ${s.wrong} ${s.wrong === 1 ? 'toque errado' : 'toques errados'}` : ''}`;
  if (id === 'coleta')
    return s.hits === s.total
      ? `Todos os ${s.total} sacos recolhidos${s.spare ? `, com ${s.spare} de combustível de sobra` : ''}`
      : `${s.hits} de ${s.total} sacos recolhidos`;
  if (id === 'separacao')
    return `${s.hits} itens no lugar certo${s.wrong ? `, ${plural(s.wrong, 'errado')}` : ''}${s.missed ? `, ${plural(s.missed, 'perdido')}` : ''}`;
  if (id === 'plantao') return `${s.hits} de ${s.total} rodadas certas`;
  if (id === 'trajeto')
    return `${s.hits} de ${s.total} pontos na linha${s.closed ? '' : ', sem voltar ao terminal'}`;
  if (id === 'ponto')
    return `${s.hits} de ${s.total} pontos atendidos, ${plural(s.people!, 'passageiro')}${s.hard ? `, ${s.hard === 1 ? 'uma freada brusca' : `${s.hard} freadas bruscas`}` : ''}`;
  if (id === 'indicacao') return `${s.hits} de ${s.total} esquinas certas`;
  if (id === 'troco')
    return `${s.hits === 1 ? 'Um troco certo' : `${s.hits} trocos certos`}${s.wrong ? `, ${plural(s.wrong, 'errado')}` : ''}`;
  if (id === 'raiox')
    return `${s.hits} de ${s.total} imagens certas${s.first ? `, ${s.first} de primeira` : ''}`;
  return s.delivered
    ? `${s.cargo}% da carga inteira, em ${s.seconds} segundos`
    : 'A carga não chegou ao destino';
}
