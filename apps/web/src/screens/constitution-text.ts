/**
 * O que se lê na aba Constituição, em Governo (doc 51). Resumo por assunto, tirado só do que o projeto já
 * aprovou (doc 01): artigo só aparece quando a fonte o cita. Cobre tudo o que o Quiz Constitucional
 * pergunta, e o teste confere. O texto oficial, de 104 artigos, entra aqui quando o dono enviar.
 */
export interface Chapter {
  id: string;
  title: string;
  about: string;
  /** Artigos citados pela fonte. */
  articles?: string;
  parts: { title: string; items: string[] }[];
}

export const CONSTITUTION: Chapter[] = [
  {
    id: 'principios',
    title: 'Princípios e cidadania',
    about: 'O que a nação garante a cada cidadão',
    parts: [
      {
        title: 'O lema',
        items: ['A cidadania é livre. A carreira é opcional. A evolução é conquistada.'],
      },
      {
        title: 'Princípios',
        items: [
          'A Constituição está acima de todas as leis, atos e regulamentos.',
          'Nenhuma carreira, jogo ou atividade militar é condição para ser cidadão. Ficar parado não é punido.',
          'Promoção vem de conhecimento, experiência, desempenho e tempo de serviço.',
          'Cada órgão cuida só do que é da sua competência.',
        ],
      },
      {
        title: 'Garantias',
        items: [
          'Direito de defesa, privacidade e igualdade de acesso.',
          'Opinião, crença, manifestação pacífica e crítica ao governo não são infrações e não geram advertência.',
          'Direitos básicos e voto não dependem de riqueza, título ou popularidade.',
        ],
      },
      {
        title: 'O começo de cada um',
        items: ['Cada cidadão recebe Đ500 e um terreno registrado em seu nome.'],
      },
    ],
  },
  {
    id: 'poder',
    title: 'Quem decide o quê',
    about: 'Voto popular, Alto Comando e ministérios',
    articles: 'Arts. 10, 11 e 39 a 41',
    parts: [
      {
        title: 'O voto popular (arts. 39 a 41)',
        items: [
          'Os projetos levados à população passam por duas etapas.',
          'Na primeira, cada projeto é aprovado ou rejeitado por maioria simples dos votos válidos.',
          'Na segunda, os cidadãos escolhem a ordem de prioridade dos aprovados.',
          'O voto é livre. Riqueza e mérito não dão mais peso, e quem não vota não é punido.',
        ],
      },
      {
        title: 'O que é do Alto Comando (art. 41)',
        items: [
          'Defesa nacional.',
          'Direção estratégica, tratada também no art. 10.',
          'Nomeação de ministros.',
          'Sucessão do Líder Supremo.',
        ],
      },
      {
        title: 'Pesquisa (art. 11)',
        items: ['A nação promove a pesquisa.'],
      },
      {
        title: 'Ministério da Verdade',
        items: [
          'Supervisiona o ILC 2.0, que é uma instituição vinculada a ele, e não um ministério independente.',
          'Define diretrizes e publica regulamentos, mas não decide recursos de cidadãos.',
        ],
      },
    ],
  },
  {
    id: 'moeda',
    title: 'Moeda e Banco Central',
    about: 'O Democrata e quem pode emitir',
    articles: 'Arts. 93 e 94',
    parts: [
      {
        title: 'O Democrata',
        items: [
          'É a moeda oficial da Democracia Gerenciada. O símbolo é Đ, e o código é DMC.',
          'Existe só no mundo virtual: não pode ser sacado nem trocado por dinheiro real.',
        ],
      },
      {
        title: 'Economia (art. 93)',
        items: [
          'Reconhece a livre iniciativa e a propriedade privada com função social.',
          'O Estado participa como regulador.',
        ],
      },
      {
        title: 'Emissão (art. 94)',
        items: [
          'Só o Banco Central Democrata (BCD) emite Democratas e conduz a política monetária, com autonomia técnica.',
          'Ninguém cria moeda por conta própria. O administrador do aplicativo não é autoridade monetária.',
        ],
      },
      {
        title: 'Quem cuida do dinheiro público',
        items: [
          'O Tesouro Nacional arrecada e paga.',
          'O Tribunal Nacional de Contas faz a fiscalização externa da gestão financeira e do patrimônio público.',
        ],
      },
    ],
  },
  {
    id: 'renda',
    title: 'Renda do cidadão',
    about: 'O que todos recebem por dia',
    parts: [
      {
        title: 'Renda Básica Cidadã (PRBC)',
        items: [
          'Renda garantida: Đ10 por dia, pagos mesmo com o cidadão desconectado.',
          'Renda complementar: mais Đ10 no dia em que ele conclui uma atividade de livre escolha.',
          'Qualquer atividade vale: quiz, jogo, tarefa de carreira ou evento.',
        ],
      },
    ],
  },
  {
    id: 'tributos',
    title: 'Impostos e propriedade',
    about: 'Alíquotas de referência, terrenos e imóveis',
    parts: [
      {
        title: 'Impostos',
        items: [
          'IC, sobre vendas de produtos e serviços: 5%.',
          'ILE, sobre o lucro das empresas: 10%.',
          'IPI, sobre imóveis que não são isentos: 0,5% ao mês. A primeira residência é isenta.',
          'IR, sobre a renda do trabalho: cresce com a renda, e a parcela até Đ1.000 por mês é isenta.',
        ],
      },
      {
        title: 'Imóveis',
        items: [
          'O Cadastro Nacional de Propriedades (CNP) registra cada imóvel e impede que ele tenha dois donos.',
          'Valores de referência: casa simples, nível I, Đ500; residência familiar, Đ2.500; alto padrão, Đ10.000; mansão, nível IV, Đ50.000.',
          'Ninguém perde o imóvel por ficar parado nem por ter pontuação cívica baixa.',
        ],
      },
    ],
  },
  {
    id: 'conduta',
    title: 'Conduta e advertências',
    about: 'ILC, classes e as três advertências',
    parts: [
      {
        title: 'Registro cívico (ILC)',
        items: [
          'Todo cidadão começa com 100 pontos.',
          'Classe A, de 90 a 100: Excelência.',
          'Classe B, de 75 a 89: Regularidade.',
          'Classe C, de 50 a 74: Atenção.',
          'Classe D, de 25 a 49: Irregularidade.',
          'Classe E, de 0 a 24: Situação crítica.',
        ],
      },
      {
        title: 'Infrações (SARC)',
        items: [
          'São cinco categorias, de I (leve) a V (gravíssima).',
          'Nenhuma punição existe sem notificação, prova e defesa.',
          'A categoria V pode ir direto ao processo, mas também exige notificação, prova e defesa.',
        ],
      },
      {
        title: 'As três advertências',
        items: [
          'Primeira: orientação, com aviso formal e chance de corrigir.',
          'Segunda: reincidência, com novo aviso e nova chance.',
          'Terceira: advertência final, a última chance antes do processo.',
        ],
      },
    ],
  },
  {
    id: 'recursos',
    title: 'Defesa e recomeço',
    about: 'Prazos para recorrer e recuperar pontos',
    parts: [
      {
        title: 'Recursos (SRR)',
        items: [
          'O Sistema de Recursos e Reabilitação julga os recursos e cuida da reabilitação.',
          'Contestar uma advertência: até 15 dias.',
          'Contestar perda de pontos ou classificação fiscal: até 30 dias.',
          'Revisão por novas provas: a qualquer momento.',
          'Enquanto o recurso é julgado, a perda de pontos fica suspensa até a decisão definitiva.',
          'Recorrer ou reclamar nunca é infração.',
        ],
      },
      {
        title: 'Reabilitação (PNR)',
        items: [
          'Os pontos voltam depois de um período sem repetir a falta, contado a partir da regularização.',
          'Categoria I, 30 dias. Categoria II, 60. Categoria III, 90. Categoria IV, 180. Categoria V, 365.',
        ],
      },
    ],
  },
  {
    id: 'merito',
    title: 'Mérito e situação fiscal',
    about: 'PMC, títulos, ICF e rankings',
    parts: [
      {
        title: 'Mérito Cívico (SRMC)',
        items: [
          'O lema é Honra, Serviço, Excelência.',
          'Pontos de Mérito Cívico (PMC) não podem ser comprados, vendidos, transferidos nem trocados por Democratas.',
        ],
      },
      {
        title: 'Títulos',
        items: [
          'De 25 a 49 PMC: Cidadão de Mérito.',
          'De 50 a 99: Cidadão Distinto.',
          'De 100 a 199: Cidadão Exemplar.',
          'De 200 a 349: Benemérito da Nação.',
          'De 350 a 499: Comendador da Democracia.',
          'A partir de 500: Grande Benemérito da Democracia.',
          'Título é honraria: não dá autoridade política, imunidade nem privilégio.',
          'A condecoração máxima é a Ordem Nacional do Mérito Democrático, dada por uma comissão, sem depender do PMC.',
        ],
      },
      {
        title: 'Situação fiscal (SIFT)',
        items: [
          'O SIFT acompanha os impostos pelo Índice de Conformidade Fiscal (ICF).',
          'Falta de dinheiro, por si só, não é fraude.',
        ],
      },
      {
        title: 'Cada indicador é independente',
        items: [
          'Problema fiscal não baixa o ILC, e mérito não apaga infração.',
          'Os rankings também são separados e opcionais. Não existe ranking único de melhor cidadão.',
        ],
      },
    ],
  },
];
