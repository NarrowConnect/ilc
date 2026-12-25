// Plano das melhorias das empresas em linguagem simples (doc 47). Na ordem recomendada de entrega.
export const melhorias = [
  {
    tela: 'metas',
    nome: 'Metas e medalhas da empresa',
    frase: 'Um motivo a mais para voltar: sempre há uma conquista perto.',
    como: [
      'A empresa ganha uma lista de metas: 100 ciclos, primeiro Mestre, Đ10 mil em vendas, subir de nível.',
      'A tela mostra primeiro as que estão mais perto de sair.',
      'Meta cumprida vira medalha, que o dono pode mostrar no Feed.',
    ],
    exemplo: 'Faltam 1.860 pães para a medalha das 10 mil unidades. No ritmo da padaria, são 4 dias.',
    cuidado: 'A medalha não paga Đ. É só reconhecimento, como as medalhas de hoje.',
    tamanho: 'Pequeno',
  },
  {
    tela: 'painel',
    nome: 'Painel “Vale a pena?”',
    frase: 'O jogador entende se está ganhando e o que fazer em seguida.',
    como: [
      'Mostra o lucro dos últimos 7 dias e quanto sobra em cada unidade vendida.',
      'Compara vender agora ao Mercado com anunciar para outros cidadãos.',
      'Diz em quantos dias o próximo nível da empresa se paga.',
    ],
    exemplo: 'Subir para o nível II custa Đ2.500. Com Đ101 a mais por dia, se paga em cerca de 25 dias.',
    cuidado: 'São estimativas com base na semana. A tela avisa isso e não promete ganho.',
    tamanho: 'Pequeno',
  },
  {
    tela: 'ordens',
    nome: 'Anúncios com prazo e histórico de preços',
    frase: 'Vender para outro cidadão deixa de ser um chute.',
    como: [
      'Ao anunciar, o dono escolhe se vale por 1, 3 ou 7 dias, ou até vender.',
      'Um gráfico mostra o preço dos últimos 14 dias.',
      'Anúncio vencido sai sozinho, e o produto ou o dinheiro volta a ficar livre.',
    ],
    exemplo: 'O pão subiu de Đ1,20 para Đ1,30 em duas semanas. O dono anuncia 300 por Đ1,30.',
    cuidado: 'Quem comprou e quem vendeu não aparecem no histórico, só preço e quantidade.',
    tamanho: 'Pequeno',
  },
  {
    tela: 'encerrar',
    nome: 'Encerrar a empresa por vontade própria',
    frase: 'Quem escolheu a empresa errada pode recomeçar sem precisar falir.',
    como: [
      'A tela mostra, antes de confirmar, tudo o que a pessoa recebe e o que perde.',
      'O estoque é vendido com 30% de desconto, a mesma regra da falência.',
      'Metade do preço do lote volta para o dono.',
    ],
    exemplo: 'Com Đ640 no caixa e 200 pães no estoque, o dono recebe Đ812,14 na carteira.',
    cuidado: 'Só dá para abrir outra empresa depois de 7 dias, para ninguém ficar abrindo e fechando.',
    tamanho: 'Pequeno',
  },
  {
    tela: 'evolucao',
    nome: 'Empresa que cresce no mapa',
    frase: 'O progresso fica visível para a cidade inteira.',
    como: [
      'O prédio ganha andares e movimento quando a empresa sobe de nível.',
      'O dono escolhe a cor da placa e os enfeites.',
      'O nome da empresa aparece no letreiro.',
    ],
    exemplo:
      'No nível III, a padaria ganha o segundo andar e as mesinhas. No nível V, a torre e o letreiro dourado.',
    cuidado:
      'É só aparência: não produz mais nem custa Đ. Testamos antes em celular simples, para o mapa não ficar lento.',
    tamanho: 'Médio',
    larga: 'niveis-no-mapa',
  },
  {
    tela: 'encomendas',
    nome: 'Encomendas',
    frase: 'Um objetivo com começo, meio e fim, que paga mais do que o Mercado.',
    como: [
      'A escola, o quartel ou a população fazem um pedido com quantidade e prazo.',
      'O dono aceita e entrega aos poucos. Cada entrega é paga na hora.',
      'Se o prazo passar, o pedido só expira. Não há multa.',
    ],
    exemplo: '300 pães para a merenda rendem Đ370,50. No Mercado, os mesmos pães renderiam Đ314,92.',
    cuidado:
      'O governo só encomenda com parte dos impostos que já recolheu. Na simulação com 20 jogadores, isso paga cerca de 19 pedidos como este por mês, no país inteiro. Por isso a maior parte vem da população, pagando 10% a mais que o Mercado.',
    tamanho: 'Médio',
  },
  {
    tela: 'contratos',
    nome: 'Contratos entre empresas',
    frase: 'Uma empresa passa a depender da outra, e os jogadores se aproximam.',
    como: [
      'Dois donos combinam produto, quantidade por dia, preço e duração.',
      'A entrega e o pagamento acontecem sozinhos, uma vez por dia.',
      'Combina com o funcionário Automático: o insumo chega e o ciclo começa sozinho.',
    ],
    exemplo: 'A padaria recebe 190 kg de farinha por dia do moinho e economiza Đ48,45 por dia.',
    cuidado:
      'O preço precisa ficar na faixa que o Mercado já permite, para ninguém usar contrato para passar dinheiro.',
    tamanho: 'Grande',
  },
  {
    tela: 'vitrine',
    nome: 'Vitrine da empresa',
    frase: 'Um lugar para mostrar o que se construiu.',
    como: [
      'A empresa ganha uma página com prédio, nível, equipe e medalhas.',
      'Outros cidadãos visitam e curtem.',
      'O dono pode mandar a página no Feed ou no grupo.',
    ],
    exemplo: 'Quem toca na padaria pelo mapa vê a equipe, com um Mestre, e deixa uma curtida.',
    cuidado: 'Nasce desligada: só aparece se o dono publicar. Caixa e lucro nunca aparecem.',
    tamanho: 'Médio',
  },
  {
    tela: 'cadeia',
    nome: 'Marcenaria e fábrica de máquinas',
    frase: 'Tábua e aço passam a ter para onde ir além das obras.',
    como: [
      'A marcenaria transforma tábua em móvel.',
      'A fábrica transforma aço em máquina.',
      'Móveis enfeitam o terreno. Máquinas deixam os ciclos de outras empresas mais rápidos por 30 dias.',
    ],
    exemplo: 'A serraria vende tábuas para a marcenaria, que vende um banco para o terreno de outro cidadão.',
    cuidado:
      'Os preços ainda não existem. Saem do simulador e voltam para você aprovar antes de entrar no jogo.',
    tamanho: 'Médio',
  },
  {
    tela: 'emprego',
    nome: 'Cidadão empregado',
    frase: 'Quem ainda não tem empresa também participa da economia.',
    como: [
      'O dono abre uma vaga e diz quanto paga por turno.',
      'O turno é um mini jogo de cerca de 1 minuto, uma vez por dia.',
      'O pagamento sai do caixa da empresa, com o imposto de renda já descontado.',
    ],
    exemplo:
      'Um funcionário comum acrescenta cerca de Đ24 de lucro por dia. Para valer a pena pagar Đ30, o cidadão precisa produzir o dobro: perto de Đ47.',
    cuidado:
      'É a mudança mais delicada, por causa de contas falsas. Um emprego por pessoa, conta com 7 dias ou mais e nada de pagar sem turno.',
    tamanho: 'Grande',
  },
];
export const fases = [
  [
    '1',
    'Entender e comemorar',
    'Metas e medalhas; painel “Vale a pena?”',
    'Não mexe na economia. Pode começar durante os 7 dias de teste.',
  ],
  ['2', 'Vender melhor e recomeçar', 'Anúncios com prazo; encerrar a empresa', 'Muda pouco a economia.'],
  ['3', 'Ver crescer', 'Empresa que evolui no mapa', 'Só aparência. Pede teste em celular simples.'],
  ['4', 'Ter objetivos', 'Encomendas', 'Mexe na economia. Passa antes pelo simulador e por você.'],
  ['5', 'Jogar juntos', 'Contratos; vitrine', 'Funciona melhor com mais empresas abertas.'],
  [
    '6',
    'Ampliar',
    'Marcenaria e máquinas; cidadão empregado',
    'As duas maiores. Cada uma volta com valores para aprovar.',
  ],
];
export const decisoes = [
  ['Por onde começar', 'Fase 1 já; as outras depois dos 7 dias de teste.'],
  ['Medalhas da empresa', 'Só reconhecimento, sem pagar Đ.'],
  ['Encomenda da população', 'Paga 10% acima do que o Mercado paga.'],
  ['Encomenda do governo', 'Usa no máximo metade dos impostos dos últimos 30 dias.'],
  ['Encerrar a empresa', 'Devolve metade do lote, com espera de 7 dias para abrir outra.'],
  ['Aparência', 'De graça. Alguns enfeites se liberam pelo nível.'],
  ['Vitrine', 'Desligada até o dono publicar.'],
  ['Cidadão empregado', 'Produz o dobro de um funcionário comum e recebe de Đ10 a Đ40 por turno.'],
];
