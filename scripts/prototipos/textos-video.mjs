// Roteiros dos vídeos do bairro (doc 58) e do novo conceito (doc 65): a fala de cada cena e a legenda que fica na tela.
// Na fala, os números vão por extenso, para a voz ler certo.
const BAIRRO = [
  {
    cena: 'cidade',
    titulo: 'O novo bairro',
    sub: 'O centro é de todos. Em volta, cada um tem o seu bloco.',
    fala: 'Este é o novo bairro da Nação Digital. O centro é de todos. Em volta, cada cidadão cuida do seu próprio bloco.',
  },
  {
    cena: 'tamanhos',
    titulo: 'Escolha o tamanho',
    sub: 'Quanto maior o bloco, mais coisas para cuidar.',
    fala: 'Você começa escolhendo o tamanho. O pequeno tem dois lotes. O médio tem nove. E o grande tem cento e cinquenta, para quem quer muita coisa para brincar.',
  },
  {
    cena: 'construir',
    titulo: 'Construa do seu jeito',
    sub: 'Casa, empresa, horta, olaria, lojinha e muito mais.',
    fala: 'No seu bloco, você constrói a casa, a empresa, a horta, a olaria, a lojinha e muito mais. Uma construção de cada vez.',
  },
  {
    cena: 'coleta',
    titulo: 'Volte e colete',
    sub: 'Tijolos, mudas, tintas e até Đ50 por dia.',
    fala: 'As construções trabalham sozinhas. Você volta e coleta tijolos, mudas, tintas, e até cinquenta Democratas por dia.',
  },
  {
    cena: 'cuidado',
    titulo: 'Cuide todo dia',
    sub: 'Bem cuidado rende mais. Largado, rende menos.',
    fala: 'Regue, limpe e conserte. Bloco bem cuidado faz a empresa render mais. Largado, ele fica feio e rende menos. Mas nada se perde: é só voltar a cuidar.',
  },
  {
    cena: 'visita',
    titulo: 'Receba visitas',
    sub: 'Os amigos olham, curtem e ajudam. Ninguém estraga nada.',
    fala: 'Moradores e carros andam pelas ruas. Seus amigos também podem visitar. Eles curtem, regam as plantas e ajudam, sem estragar nada.',
  },
  {
    cena: 'estilos',
    titulo: 'Deixe com a sua cara',
    sub: 'Seis estilos, e cada prédio pode ter o seu.',
    fala: 'Mude o estilo quando quiser. Campo, praia, moderno ou futuro. E cada prédio pode ter um estilo diferente.',
  },
  {
    cena: 'troca',
    titulo: 'Quer mais espaço?',
    sub: 'Venda o seu bloco e compre outro maior.',
    fala: 'Quer mais espaço? Venda o seu bloco e compre outro maior. A casa, a empresa e o estoque vão junto com você. Depois, o terreno novo abre aos poucos.',
  },
  {
    cena: 'cresce',
    titulo: 'A cidade cresce junto',
    sub: 'Mais cidadãos, mais quadras. O porto e o aeroporto também aumentam.',
    fala: 'Quando chega gente nova, a cidade ganha mais quadras. E o porto e o aeroporto crescem junto com ela.',
  },
  {
    cena: 'fim',
    titulo: 'Cada um cuida do seu bloco. Todos fazem a cidade.',
    sub: 'Nação Digital',
    nota: 'Plano para aprovação. Os desenhos e valores podem mudar.',
    fala: 'Cada um cuida do seu bloco, e todos juntos fazem a cidade. Esse é o novo bairro da Nação Digital.',
    folga: 1.8,
  },
];

const CONCEITO = [
  {
    cena: 'c-nacao',
    titulo: 'Uma nação viva',
    sub: 'Sete cidades, cada uma com a sua vocação.',
    fala: 'Este é o novo conceito da Nação Digital. Uma nação viva, com sete cidades ligadas entre si.',
  },
  {
    cena: 'c-areas',
    titulo: 'Escolha o seu caminho',
    sub: 'Quatro áreas. Dá para mudar quando quiser.',
    fala: 'Cada pessoa escolhe o seu caminho. Vida civil, empresa, carreira militar ou administração pública. E pode mudar depois.',
  },
  {
    cena: 'c-fases',
    titulo: 'De povoado a metrópole',
    sub: 'A fase depende do número de moradores.',
    fala: 'As cidades começam pequenas, e crescem com os moradores. Primeiro, um povoado. Depois vila, cidade, e por fim, metrópole.',
  },
  {
    cena: 'c-moradores',
    titulo: 'Milhares de moradores',
    sub: 'Criados pelo jogo, mesmo com poucos jogadores.',
    fala: 'Os moradores são criados pelo próprio jogo. Eles moram, trabalham, fazem compras e pagam impostos.',
  },
  {
    cena: 'c-bairro',
    titulo: 'O bairro novo fica aqui',
    sub: 'O seu bloco faz parte de uma cidade de verdade.',
    fala: 'E o bairro novo fica aqui dentro. Você tem o seu bloco, do tamanho que escolheu, no meio de uma cidade que cresce em volta dele.',
  },
  {
    cena: 'c-ajuda',
    titulo: 'O seu bloco ajuda todos',
    sub: 'Cada construção melhora um ponto da cidade.',
    fala: 'Tudo o que você constrói ajuda a cidade. Casa traz moradia, empresa traz emprego, e o postinho melhora a saúde. Cidade boa atrai mais gente.',
  },
  {
    cena: 'c-ciclo',
    titulo: 'Tudo se liga',
    sub: 'O dinheiro dá a volta e a cidade cresce.',
    fala: 'O governo investe. As empresas produzem e dão emprego. A população trabalha e compra. E os impostos voltam, para novas obras.',
  },
  {
    cena: 'c-auto',
    titulo: 'A cidade não para',
    sub: 'Sem prefeito, o jogo cuida do básico.',
    fala: 'E quando não há ninguém conectado? A cidade não para. Uma administração automática mantém a escola, a saúde, a coleta e as empresas básicas.',
  },
  {
    cena: 'c-defesa',
    titulo: 'Economia forte, nação forte',
    sub: 'A cidade sustenta a ciência e a defesa.',
    fala: 'Com a economia forte, a ciência avança, e a defesa também. Marinha, Força Aérea e Exército crescem junto com as cidades.',
  },
  {
    cena: 'c-fim',
    titulo: 'Cada um com o seu caminho. Todos na mesma nação.',
    sub: 'Nação Digital',
    nota: 'Plano para aprovação. Os desenhos e números podem mudar.',
    fala: 'Cada um segue o seu caminho, e todos constroem a mesma nação.',
    folga: 2.2,
  },
];
export const ROTEIROS = { bairro: BAIRRO, conceito: CONCEITO };
