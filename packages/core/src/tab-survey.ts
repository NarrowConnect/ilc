import { surveyAnswers, userDays, type Db } from '@nd/db';
import {
  summarizeTabSurvey,
  SURVEY_ID,
  SURVEY_TABS,
  TAB_SURVEY_ID,
  tabSurveyDue,
  tabSurveySchema,
  type TabSurveyAnswers,
} from '@nd/shared';
import { and, desc, eq, sql } from 'drizzle-orm';
import { DomainError } from './errors.js';
import type { Tx } from './ledger.js';
import { getSettings } from './settings.js';

/** Pesquisa por aba (doc 60): substitui o questionário da Alpha e usa a mesma tabela, com outro código. */

const IDEAS_SHOWN = 300;
const mine = (userId: string) =>
  and(eq(surveyAnswers.userId, userId), eq(surveyAnswers.survey, TAB_SURVEY_ID));

async function state(db: Db | Tx, userId: string) {
  const s = await getSettings(db, ['survey.tabs_open', 'survey.after_days']);
  const [days] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(userDays)
    .where(eq(userDays.userId, userId));
  const [done] = await db.select({ id: surveyAnswers.id }).from(surveyAnswers).where(mine(userId)).limit(1);
  const open = s['survey.tabs_open'] === 1;
  const playedDays = days?.n ?? 0;
  const afterDays = s['survey.after_days'] as number;
  return {
    open,
    playedDays,
    afterDays,
    answered: !!done,
    due: open && tabSurveyDue(playedDays, afterDays, !!done),
  };
}

/** O convite aparece no Início quando `due`; nunca bloqueia o jogo. */
export const mySurvey = (db: Db, userId: string) => state(db, userId);

/** Guarda a resposta, uma por pessoa. Não dá nem tira Đ, XP ou pontos cívicos. */
export async function answerSurvey(db: Db, userId: string, input: unknown): Promise<void> {
  const parsed = tabSurveySchema.safeParse(input);
  if (!parsed.success)
    throw new DomainError('BAD_SURVEY', 'Confira as notas de cada aba e envie de novo.', 400);
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'survey:' + userId}))`);
    const s = await state(tx, userId);
    if (!s.open) throw new DomainError('SURVEY_OFF', 'A pesquisa não está aberta agora.', 409);
    if (s.answered) throw new DomainError('SURVEY_DONE', 'Você já respondeu esta pesquisa. Obrigado!', 409);
    if (!s.due)
      throw new DomainError(
        'SURVEY_EARLY',
        'A pesquisa abre para você depois de mais alguns dias de jogo.',
        409,
      );
    await tx.insert(surveyAnswers).values({
      userId,
      survey: TAB_SURVEY_ID,
      usageDays: s.playedDays,
      answers: parsed.data,
    });
  });
}

/** Resultado para a administração: notas somadas e ideias sem o nome de quem escreveu. */
export async function tabSurveyResults(db: Db) {
  const rows = await db
    .select({ at: surveyAnswers.createdAt, answers: surveyAnswers.answers })
    .from(surveyAnswers)
    .where(eq(surveyAnswers.survey, TAB_SURVEY_ID))
    .orderBy(desc(surveyAnswers.id));
  const [alpha] = await db
    .select({
      score: sql<number | null>`round(avg((${surveyAnswers.answers}->>'nota')::numeric), 1)::float`,
      total: sql<number>`count(*)::int`,
    })
    .from(surveyAnswers)
    .where(eq(surveyAnswers.survey, SURVEY_ID));
  const all = rows.map((r) => ({ day: r.at.toISOString(), a: r.answers as unknown as TabSurveyAnswers }));
  const ideas = all.flatMap(({ day, a }) =>
    [{ tab: null as string | null, text: a.idea }]
      .concat(SURVEY_TABS.map((t) => ({ tab: t.id, text: a.tabs[t.id]?.idea ?? '' })))
      .filter((i) => i.text)
      .map((i) => ({ ...i, day })),
  );
  return {
    ...summarizeTabSurvey(all.map((x) => x.a)),
    alpha: { score: alpha?.score ?? null, total: alpha?.total ?? 0 },
    ideasTotal: ideas.length,
    ideas: ideas.slice(0, IDEAS_SHOWN),
  };
}
