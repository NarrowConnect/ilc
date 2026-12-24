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
};
/** Resumo depois da partida, com os números que o servidor contou. */
export function arcadeSummary(id: arcade.ArcadeId, s: Record<string, number>): string {
  if (id === 'fronteira') return `${s.hits} de ${s.total} decisões certas`;
  if (id === 'obras')
    return `${s.floors} ${s.floors === 1 ? 'andar' : 'andares'}, ${s.perfects} ${s.perfects === 1 ? 'perfeito' : 'perfeitos'}`;
  if (id === 'feira') return `${s.orders} de 3 pedidos, em ${s.moves} jogadas`;
  if (id === 'baloes') return `${s.popped} balões estourados em ${s.shots} tiros`;
  if (id === 'corrida') return `${s.distance} metros, ${s.deliveries} de ${s.boxes} entregas`;
  return s.delivered
    ? `${s.cargo}% da carga inteira, em ${s.seconds} segundos`
    : 'A carga não chegou ao destino';
}
