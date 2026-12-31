import {
  auditLog,
  createDb,
  prepareTestDatabase,
  seedDefaults,
  settings,
  surveyAnswers,
  userDays,
  users,
  xpEvents,
} from '@nd/db';
import { SURVEY_TABS } from '@nd/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  answerSurvey,
  balanceOf,
  bootstrapState,
  citizenAccountId,
  completeOnboarding,
  mySurvey,
  tabSurveyResults,
} from './index.js';

const baseUrl = process.env.TEST_DATABASE_URL;
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok').catch((e: { code?: string }) => e.code);

describe.skipIf(!baseUrl)('Pesquisa por aba (integração)', () => {
  let db: ReturnType<typeof createDb>['db'];
  let pool: ReturnType<typeof createDb>['pool'];
  let n = 0;
  const T0 = new Date('2026-12-29T15:00:00Z');
  /** Cidadão que jogou em `days` dias, um sim e um não: conta o uso, não o calendário. */
  async function citizen(days: number) {
    const [u] = await db
      .insert(users)
      .values({ email: `pa${++n}@teste.dev` })
      .returning({ id: users.id });
    await completeOnboarding(
      db,
      u!.id,
      {
        name: 'T',
        nickname: `pa${n}`,
        bio: '',
        interests: [],
        trajectory: 'cidadao',
        birthDate: '1990-01-01',
      },
      { tz: 'America/Sao_Paulo', now: T0 },
    );
    await db.delete(userDays).where(eq(userDays.userId, u!.id));
    for (let i = 0; i < days; i++)
      await db
        .insert(userDays)
        .values({ userId: u!.id, day: new Date(Date.UTC(2026, 10, 1 + i * 2)).toISOString().slice(0, 10) });
    return u!.id;
  }
  const form = (score: number, mundo: object = {}) => ({
    tabs: Object.fromEntries(
      SURVEY_TABS.map((t) => [
        t.id,
        { score: 7, likes: [], dislikes: [], idea: '', ...(t.id === 'mundo' ? mundo : {}) },
      ]),
    ),
    score,
    first: 'conflito',
    idea: '',
  });

  beforeAll(async () => {
    const url = await prepareTestDatabase(baseUrl!, 'tab_survey');
    ({ db, pool } = createDb(url));
    await seedDefaults(db);
    await bootstrapState(db);
  });
  afterAll(() => pool.end());

  it('abre com dez dias jogados e aceita uma resposta só, sem dar nem tirar nada', async () => {
    const early = await citizen(9);
    expect(await mySurvey(db, early)).toMatchObject({ due: false, playedDays: 9, afterDays: 10 });
    expect(await codeOf(answerSurvey(db, early, form(8)))).toBe('SURVEY_EARLY');

    const u = await citizen(10);
    expect((await mySurvey(db, u)).due).toBe(true);
    // A tela antiga, ainda aberta no aparelho, manda o formato da Alpha.
    expect(await codeOf(answerSurvey(db, u, { diversao: 'Sim', nota: 9 }))).toBe('BAD_SURVEY');
    const wallet = (await citizenAccountId(db, u))!;
    const before = await balanceOf(db, wallet);
    const twice = await Promise.all([1, 2].map(() => codeOf(answerSurvey(db, u, form(8)))));
    expect(twice.sort()).toEqual(['SURVEY_DONE', 'ok']);
    await db.insert(userDays).values({ userId: u, day: '2026-12-29' });
    expect(await mySurvey(db, u)).toMatchObject({ due: false, answered: true });
    expect(await codeOf(answerSurvey(db, u, form(8)))).toBe('SURVEY_DONE');
    expect(await balanceOf(db, wallet)).toBe(before);
    expect(await db.select().from(xpEvents).where(eq(xpEvents.userId, u))).toHaveLength(0);
  });

  it('quem respondeu a Alpha responde de novo, e o painel compara as duas notas sem nomes', async () => {
    const u = await citizen(12);
    await db
      .insert(surveyAnswers)
      .values({ userId: u, survey: 'alpha-1.0', usageDays: 2, answers: { nota: 8 } });
    await answerSurvey(db, u, form(9, { score: null, dislikes: ['lento'], idea: ' Mais árvores ' }));
    const r = await tabSurveyResults(db);
    expect(r).toMatchObject({ people: 2, score: 8.5, alpha: { score: 8, total: 1 }, ideasTotal: 1 });
    expect(r.ideas[0]).toMatchObject({ tab: 'mundo', text: 'Mais árvores' });
    expect(r.tabs.find((t) => t.id === 'mundo')).toMatchObject({ score: 7, rated: 1, unused: 1 });
    expect(JSON.stringify(r)).not.toContain(u);
  });

  it('a administração desliga e muda os dias', async () => {
    const u = await citizen(3);
    await db.update(settings).set({ value: 3 }).where(eq(settings.key, 'survey.after_days'));
    expect((await mySurvey(db, u)).due).toBe(true);
    await db.update(settings).set({ value: 0 }).where(eq(settings.key, 'survey.tabs_open'));
    expect((await mySurvey(db, u)).due).toBe(false);
    expect(await codeOf(answerSurvey(db, u, form(8)))).toBe('SURVEY_OFF');
    // Banco novo não tem os parâmetros antigos, então a troca não deixa registro.
    expect(await db.select().from(auditLog).where(eq(auditLog.action, 'setting.retired'))).toHaveLength(0);
  });
});
