import { z } from 'zod';

/**
 * Pesquisa por aba (doc 60): nota de 0 a 10, o que gostou, o que não gostou e uma ideia para cada aba do
 * menu. Cada pessoa responde uma vez, depois de alguns dias de jogo.
 *
 * As respostas guardam só os códigos. Texto pode ser melhorado à vontade; código nunca muda de sentido.
 * Abas ou opções diferentes pedem um `TAB_SURVEY_ID` novo, que abre outra rodada para todos.
 */
export const TAB_SURVEY_ID = 'abas-1';

export interface SurveyOption {
  id: string;
  label: string;
}
export interface SurveyTab {
  id: string;
  label: string;
  /** Lembra o que existe na aba, para a pessoa saber o que está avaliando. */
  about: string;
  likes: readonly SurveyOption[];
  dislikes: readonly SurveyOption[];
}

/** Iguais em todas as abas, para dar para comparar uma com a outra. */
const COMMON: readonly SurveyOption[] = [
  { id: 'confuso', label: 'Não entendi o que fazer' },
  { id: 'achar', label: 'Difícil achar as coisas' },
  { id: 'lento', label: 'Lento ou travando' },
];
const opts = (o: Record<string, string>): SurveyOption[] =>
  Object.entries(o).map(([id, label]) => ({ id, label }));

export const SURVEY_TABS: readonly SurveyTab[] = [
  {
    id: 'inicio',
    label: 'Início',
    about: 'O Feed, os stories e o seu plano de hoje.',
    likes: opts({
      posts: 'Posts dos cidadãos',
      stories: 'Stories',
      governo: 'Publicações do governo',
      plano: 'Plano do dia',
      conversa: 'Curtir e comentar',
    }),
    dislikes: [
      ...opts({
        vazio: 'Pouca gente postando',
        repetido: 'Assuntos repetidos',
        cheio: 'Coisa demais na tela',
      }),
      ...COMMON,
    ],
  },
  {
    id: 'mundo',
    label: 'Mundo',
    about: 'A cidade em 3D, seu terreno, as empresas e os jogos dos prédios.',
    likes: opts({
      cidade: 'Visual da cidade',
      terreno: 'Construir no terreno',
      empresas: 'Ter empresa',
      mercado: 'Comprar e vender',
      jogos: 'Jogos dos prédios',
    }),
    dislikes: [
      ...opts({
        demora: 'Obras demoram demais',
        lucro: 'Ganho pouco dinheiro',
        pouco: 'Pouca coisa para fazer',
      }),
      ...COMMON,
    ],
  },
  {
    id: 'conflito',
    label: 'Conflito',
    about: 'O mapa de guerra, as tropas e os serviços militares.',
    likes: opts({
      mapa: 'Mapa de guerra',
      servicos: 'Serviços militares',
      patentes: 'Subir de patente',
      habilidades: 'Árvore de habilidades',
      comando: 'Comandar tropas',
    }),
    dislikes: [
      ...opts({
        parado: 'Pouca ação',
        demora: 'Serviços demoram demais',
        efeito: 'O que eu faço muda pouco',
      }),
      ...COMMON,
    ],
  },
  {
    id: 'governo',
    label: 'Governo',
    about: 'Votações, ciência, eventos, orçamento e Constituição.',
    likes: opts({
      votacao: 'Votar',
      ciencia: 'Pesquisas da ciência',
      eventos: 'Eventos',
      orcamento: 'Ver o orçamento',
      constituicao: 'Constituição e hino',
    }),
    dislikes: [
      ...opts({ texto: 'Texto demais', efeito: 'Meu voto muda pouco', parado: 'Poucas novidades' }),
      ...COMMON,
    ],
  },
  {
    id: 'cidadao',
    label: 'Cidadão',
    about: 'Sua carteira, sua pontuação, carreiras, medalhas e esquadrão.',
    likes: opts({
      carreiras: 'Carreiras',
      carteira: 'Carteira e renda',
      medalhas: 'Medalhas',
      esquadrao: 'Esquadrão',
      pontuacao: 'Minha pontuação',
    }),
    dislikes: [
      ...opts({ demora: 'Demoro a evoluir', siglas: 'Números que não entendo', provas: 'Provas difíceis' }),
      ...COMMON,
    ],
  },
  {
    id: 'mais',
    label: 'Mais',
    about: 'Jogos, Infiltrados, Copa, projetos e configurações.',
    likes: opts({
      jogos: 'Lista de jogos',
      infiltrados: 'Infiltrados',
      copa: 'Copa de Inteligência',
      projetos: 'Projetos nacionais',
      ajustes: 'Ajustes e avisos',
    }),
    dislikes: [
      ...opts({
        repetido: 'Jogos repetitivos',
        dificil: 'Jogos difíceis demais',
        gente: 'Falta gente para jogar',
      }),
      ...COMMON,
    ],
  },
];

export const SURVEY_IDEA_MAX = 600;

export interface TabAnswer {
  /** Nota de 0 a 10. Nulo é "quase não uso esta aba": não entra na média, mas conta à parte. */
  score: number | null;
  likes: string[];
  dislikes: string[];
  idea: string;
}
export interface TabSurveyAnswers {
  tabs: Record<string, TabAnswer>;
  /** A mesma pergunta da Alpha, para dar para comparar. */
  score: number;
  /** Aba que deve melhorar primeiro; nulo se a pessoa preferiu não escolher. */
  first: string | null;
  idea: string;
}

const score = z.number().int().min(0).max(10);
const idea = z.string().trim().max(SURVEY_IDEA_MAX).default('');
const picks = (list: readonly SurveyOption[]) =>
  z
    .array(z.enum(list.map((o) => o.id) as [string, ...string[]]))
    .default([])
    .transform((v) => [...new Set(v)]);

export const tabSurveySchema: z.ZodType<TabSurveyAnswers> = z.strictObject({
  tabs: z.strictObject(
    Object.fromEntries(
      SURVEY_TABS.map((t) => [
        t.id,
        z.strictObject({
          score: score.nullable(),
          likes: picks(t.likes),
          dislikes: picks(t.dislikes),
          idea,
        }),
      ]),
    ),
  ),
  score,
  first: z
    .enum(SURVEY_TABS.map((t) => t.id) as [string, ...string[]])
    .nullable()
    .default(null),
  idea,
}) as never;

/** Hora de convidar? `playedDays` são os dias em que a pessoa abriu o jogo. */
export const tabSurveyDue = (playedDays: number, afterDays: number, answered: boolean) =>
  !answered && playedDays >= Math.max(1, afterDays);

export interface TabSurveySummary {
  people: number;
  /** Média da nota geral, com uma casa; nulo sem resposta. */
  score: number | null;
  tabs: {
    id: string;
    score: number | null;
    /** Quantos deram nota e quantos quase não usam. */
    rated: number;
    unused: number;
    likes: { id: string; n: number }[];
    dislikes: { id: string; n: number }[];
  }[];
  first: { id: string; n: number }[];
}

const mean = (v: number[]) =>
  v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;

/** Soma as respostas: médias e o que mais apareceu, do maior para o menor, sem o que ninguém marcou. */
export function summarizeTabSurvey(all: readonly TabSurveyAnswers[]): TabSurveySummary {
  const rank = (ids: string[], picked: string[]) =>
    ids
      .map((id) => ({ id, n: picked.filter((p) => p === id).length }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n);
  return {
    people: all.length,
    score: mean(all.map((a) => a.score)),
    tabs: SURVEY_TABS.map((t) => {
      const rows = all.flatMap((a) => a.tabs[t.id] ?? []);
      const scores = rows.flatMap((r) => (r.score === null ? [] : [r.score]));
      return {
        id: t.id,
        score: mean(scores),
        rated: scores.length,
        unused: rows.length - scores.length,
        likes: rank(
          t.likes.map((o) => o.id),
          rows.flatMap((r) => r.likes),
        ),
        dislikes: rank(
          t.dislikes.map((o) => o.id),
          rows.flatMap((r) => r.dislikes),
        ),
      };
    }),
    first: rank(
      SURVEY_TABS.map((t) => t.id),
      all.flatMap((a) => a.first ?? []),
    ),
  };
}
