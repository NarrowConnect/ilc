import {
  careersOverview,
  claimMission,
  joinCareer,
  libraryComplete,
  learnCareerSkill,
  libraryList,
  libraryOpen,
  missionsToday,
  moveCareer,
  promoteCareer,
  setCareerStatus,
} from '@nd/core';
import { CAREER_IDS, CAREER_SKILL_IDS } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/**
 * Carreiras e XP (doc 21). As provas e o Quiz Profissional usam as rotas de atividades
 * (`/activities/carreira.*` e `/sessions/:id/finish`); aqui ficam ingresso, promoção e status.
 */
export async function careerRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  const idOf = (req: { params: unknown }) => z.object({ id: z.enum(CAREER_IDS) }).parse(req.params).id;

  app.get('/careers', citizen, async (req) => careersOverview(ctx.db, req.user!.id, ctx.tz));
  app.post('/careers/:id/join', citizen, async (req) => joinCareer(ctx.db, req.user!.id, idOf(req)));
  app.post('/careers/:id/move', citizen, async (req) => moveCareer(ctx.db, req.user!.id, idOf(req), ctx.tz));
  app.post('/careers/:id/promote', citizen, async (req) => promoteCareer(ctx.db, req.user!.id, idOf(req)));
  app.post('/careers/:id/status', citizen, async (req) => {
    const { status } = z.object({ status: z.enum(['licenca', 'saiu']) }).parse(req.body);
    return setCareerStatus(ctx.db, req.user!.id, idOf(req), status);
  });

  app.post('/careers/skills', citizen, async (req) => {
    const { skill } = z.object({ skill: z.enum(CAREER_SKILL_IDS) }).parse(req.body);
    return learnCareerSkill(ctx.db, req.user!.id, skill);
  });

  // Biblioteca: abrir marca o relógio; concluir exige o tempo mínimo e a resposta certa.
  app.get('/careers/:id/library', citizen, async (req) => libraryList(ctx.db, req.user!.id, idOf(req)));
  app.get('/library/:itemId', citizen, async (req) => {
    const { itemId } = z.object({ itemId: z.uuid() }).parse(req.params);
    return libraryOpen(ctx.db, req.user!.id, itemId);
  });
  app.post('/library/:itemId/complete', citizen, async (req) => {
    const { itemId } = z.object({ itemId: z.uuid() }).parse(req.params);
    const { answer } = z.object({ answer: z.string().max(200) }).parse(req.body);
    return libraryComplete(ctx.db, req.user!.id, itemId, answer, ctx.tz);
  });

  // Missões diárias: o servidor confere o progresso no banco.
  app.get('/careers/:id/missions', citizen, async (req) =>
    missionsToday(ctx.db, req.user!.id, idOf(req), ctx.tz),
  );
  app.post('/missions/:missionId/claim', citizen, async (req) => {
    const { missionId } = z.object({ missionId: z.string().max(60) }).parse(req.params);
    return claimMission(ctx.db, req.user!.id, missionId, ctx.tz);
  });
}
