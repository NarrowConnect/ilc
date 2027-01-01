import {
  alphaChecklist,
  alphaConfigDiff,
  answerSurvey,
  mySurvey,
  setAlphaCheck,
  surveyResults,
  tabSurveyResults,
} from '@nd/core';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/** Pesquisa por aba para os jogadores (doc 60). */
export async function surveyRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  app.get('/survey', { preHandler: ctx.guards.citizen }, async (req) => mySurvey(ctx.db, req.user!.id));
  app.post(
    '/survey',
    { preHandler: ctx.guards.citizen, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req) => {
      await answerSurvey(ctx.db, req.user!.id, req.body);
      return { ok: true };
    },
  );
}

/** Painéis da pesquisa por aba e da Alpha: resultado, respostas guardadas, checklist e valores fora dos documentos. Só administração. */
export async function alphaAdminRoutes(app: FastifyInstance, ctx: DomainContext) {
  app.get('/survey', async () => tabSurveyResults(ctx.db));
  app.get('/alpha', async () => ({
    survey: await surveyResults(ctx.db),
    checklist: await alphaChecklist(ctx.db),
    diff: await alphaConfigDiff(ctx.db),
  }));
  app.put('/alpha/checks/:item', async (req) => {
    const { item } = z.object({ item: z.string().max(40) }).parse(req.params);
    await setAlphaCheck(ctx.db, req.user!.id, item, req.body);
    return { ok: true };
  });
}
