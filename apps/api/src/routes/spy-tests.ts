import {
  createTesterTicket,
  createTestLink,
  openTestLink,
  revokeTestLink,
  roomsOnline,
  sendTestReport,
  setTestReportDone,
  spyTestOverview,
} from '@nd/core';
import { testerNameSchema, testerSchema, testLinkSchema, testReportSchema } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

const token = z.string().min(20).max(100);

/**
 * Teste do jogo dos espiões (doc 39, seção 0.1). As rotas `/spy/teste` não têm conta: o link de teste
 * só serve para pegar bilhete das salas e mandar relato. Ele não cria sessão nem cidadão.
 */
export async function spyTestRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const admin = { preHandler: ctx.guards.admin };
  const limit = (max: number) => ({ config: { rateLimit: { max, timeWindow: '1 minute' } } });
  const id = (req: { params: unknown }) => z.object({ id: z.uuid() }).parse(req.params).id;

  app.post('/spy/teste', limit(30), async (req) => {
    const link = await openTestLink(ctx.db, z.object({ token }).parse(req.body).token);
    return { label: link.label, online: await roomsOnline(ctx.db) };
  });
  app.post('/spy/teste/ticket', limit(60), async (req) =>
    createTesterTicket(ctx.db, testerSchema.parse(req.body)),
  );
  app.post('/spy/teste/reports', limit(10), async (req) => {
    const b = z.object({ token, name: testerNameSchema, report: testReportSchema }).parse(req.body);
    await sendTestReport(ctx.db, { token: b.token, name: b.name }, b.report);
    return { ok: true };
  });

  app.post('/spy/reports', { preHandler: ctx.guards.citizen, ...limit(10) }, async (req) => {
    await sendTestReport(ctx.db, { userId: req.user!.id }, testReportSchema.parse(req.body));
    return { ok: true };
  });

  app.get('/admin/spy-tests', admin, async () => spyTestOverview(ctx.db));
  app.post('/admin/spy-tests/links', admin, async (req) => {
    const b = testLinkSchema.parse(req.body);
    return createTestLink(ctx.db, req.user!.id, b.label, b.days);
  });
  app.delete('/admin/spy-tests/links/:id', admin, async (req) => {
    await revokeTestLink(ctx.db, req.user!.id, id(req));
    return { ok: true };
  });
  app.patch('/admin/spy-tests/reports/:id', admin, async (req) => {
    const { done } = z.object({ done: z.boolean() }).parse(req.body);
    await setTestReportDone(ctx.db, req.user!.id, id(req), done);
    return { ok: true };
  });
}
