import { describe, expect, it } from 'vitest';
import {
  summarizeTabSurvey,
  SURVEY_TABS,
  tabSurveyDue,
  tabSurveySchema,
  type TabAnswer,
  type TabSurveyAnswers,
} from './tab-survey.js';

const blank: TabAnswer = { score: 7, likes: [], dislikes: [], idea: '' };
const answers = (
  over: Partial<TabSurveyAnswers> = {},
  tabs: Record<string, Partial<TabAnswer>> = {},
): TabSurveyAnswers => ({
  tabs: Object.fromEntries(SURVEY_TABS.map((t) => [t.id, { ...blank, ...tabs[t.id] }])),
  score: 8,
  first: null,
  idea: '',
  ...over,
});

describe('pesquisa por aba (doc 60)', () => {
  it('cada aba tem códigos únicos e textos que cabem num botão', () => {
    expect(new Set(SURVEY_TABS.map((t) => t.id)).size).toBe(SURVEY_TABS.length);
    for (const t of SURVEY_TABS)
      for (const list of [t.likes, t.dislikes]) {
        expect(new Set(list.map((o) => o.id)).size).toBe(list.length);
        expect(list.every((o) => o.label.length <= 26)).toBe(true);
      }
  });

  it('só a nota é obrigatória, e só vale opção da própria aba', () => {
    const ok = (v: unknown) => tabSurveySchema.safeParse(v).success;
    expect(ok(answers())).toBe(true);
    expect(ok(answers({}, { mundo: { score: null, dislikes: ['confuso'] } }))).toBe(true);
    expect(ok(answers({ score: 11 }))).toBe(false);
    expect(ok(answers({}, { mundo: { score: 4.5 } }))).toBe(false);
    expect(ok(answers({}, { mundo: { likes: ['stories'] } }))).toBe(false);
    const { mundo: _, ...rest } = answers().tabs;
    expect(ok({ ...answers(), tabs: rest })).toBe(false);
    // Opção repetida não conta duas vezes.
    const twice = tabSurveySchema.parse(answers({}, { mundo: { likes: ['cidade', 'cidade'] } }));
    expect(twice.tabs.mundo!.likes).toEqual(['cidade']);
  });

  it('convida uma vez, a partir do dia marcado', () => {
    expect(tabSurveyDue(9, 10, false)).toBe(false);
    expect(tabSurveyDue(10, 10, false)).toBe(true);
    expect(tabSurveyDue(40, 10, true)).toBe(false);
  });

  it('quem quase não usa a aba não puxa a média dela', () => {
    const s = summarizeTabSurvey([
      answers({ score: 9, first: 'conflito' }, { mundo: { score: 10, likes: ['cidade', 'jogos'] } }),
      answers({ score: 8, first: 'conflito' }, { mundo: { score: 7, likes: ['jogos'] } }),
      answers({ score: 8 }, { mundo: { score: null, dislikes: ['lento'] } }),
    ]);
    expect(s).toMatchObject({ people: 3, score: 8.3, first: [{ id: 'conflito', n: 2 }] });
    expect(s.tabs.find((t) => t.id === 'mundo')).toEqual({
      id: 'mundo',
      score: 8.5,
      rated: 2,
      unused: 1,
      likes: [
        { id: 'jogos', n: 2 },
        { id: 'cidade', n: 1 },
      ],
      dislikes: [{ id: 'lento', n: 1 }],
    });
    expect(summarizeTabSurvey([])).toMatchObject({ people: 0, score: null, first: [] });
  });
});
