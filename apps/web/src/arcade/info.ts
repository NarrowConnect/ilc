import type { arcade } from '@nd/shared';

/** Instruções curtas da tela de entrada (doc 42). */
export const ARCADE_RULES: Record<arcade.ArcadeId, string[]> = {
  fronteira: [
    'Compare o passaporte, o pedido de entrada e a pessoa no balcão.',
    'Se algo quebra a regra do dia, recuse. Se está tudo certo, aprove.',
    'São 7 pessoas em 90 segundos. Vale quantas decisões você acerta.',
  ],
  obras: [
    'Toque para soltar o andar bem em cima do anterior. O que sobra para fora cai.',
    'Três encaixes perfeitos seguidos devolvem largura.',
    '20 andares valem a nota cheia.',
  ],
  feira: [
    'Deslize um produto para o lado e junte três iguais.',
    'Quatro criam um carrinho, que limpa a linha. Cinco criam uma promoção, que recolhe todos os iguais.',
    'Complete os três pedidos em 25 jogadas.',
  ],
  baloes: [
    'Arraste para mirar e solte. Três da mesma cor estouram, e os que ficarem soltos caem.',
    'A cada 6 tiros sem estourar, o teto desce.',
    'São 30 balões. Bata a meta ou limpe o mural.',
  ],
  corrida: [
    'Deslize para os lados para trocar de faixa, para cima para pular e para baixo para abaixar.',
    'Pegue jornais e passe pela caixa de correio para entregar.',
    'No terceiro tropeço, a corrida acaba.',
  ],
  carga: [
    'Jogue com o celular deitado: volante na esquerda, pedais na direita.',
    'Siga a seta até a carga, pare na área marcada e leve ao destino.',
    'Batida, freada forte e curva fechada em velocidade estragam a carga.',
  ],
  dados: [
    'Seis gráficos em 90 segundos. Toque na barra que a pergunta pede.',
    'Pode ser a que não bate com a tabela, a que foge do padrão ou a maior queda.',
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
    'Nada pode ficar em cima de caixa frágil.',
  ],
  preco: [
    'Escolha o preço do pão em cada um dos 7 dias.',
    'Olhe o tempo, quantos pães há e o preço dos vizinhos.',
    'Caro demais sobra; barato demais acaba cedo. Não mexe na economia do jogo.',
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
};
/** Resumo depois da partida, com os números que o servidor contou. */
export function arcadeSummary(id: arcade.ArcadeId, s: Record<string, number>): string {
  if (id === 'fronteira') return `${s.hits} de ${s.total} decisões certas`;
  if (id === 'obras')
    return `${s.floors} ${s.floors === 1 ? 'andar' : 'andares'}, ${s.perfects} ${s.perfects === 1 ? 'perfeito' : 'perfeitos'}`;
  if (id === 'feira') return `${s.orders} de 3 pedidos, em ${s.moves} jogadas`;
  if (id === 'baloes') return `${s.popped} balões estourados em ${s.shots} tiros`;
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
  return s.delivered
    ? `${s.cargo}% da carga inteira, em ${s.seconds} segundos`
    : 'A carga não chegou ao destino';
}
