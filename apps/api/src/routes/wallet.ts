import { budgetPortal, economyStatus, myIncomeTax, myPropertyTax, statement, walletSummary } from '@nd/core';
import { announcements } from '@nd/db';
import { desc } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import { ApiError } from '../errors.js';
import type { AuthGuards } from '../plugins/auth.js';

export async function walletRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  app.get('/wallet', { preHandler: ctx.guards.citizen }, async (req) => {
    const s = await walletSummary(ctx.db, req.user!.id, ctx.tz);
    if (!s) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Conta cidadã não encontrada');
    // Certificados chegam com o SRMC (Fase 4).
    return { ...s, certificates: [] };
  });

  app.get('/wallet/statement', { preHandler: ctx.guards.citizen }, async (req) => {
    const q = z
      .object({
        cursor: z.coerce.number().int().positive().optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
      })
      .parse(req.query);
    const s = await walletSummary(ctx.db, req.user!.id, ctx.tz);
    if (!s) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Conta cidadã não encontrada');
    return statement(ctx.db, s.accountId, q);
  });

  /** IR: renda profissional do período, valor estimado e demonstrativos (doc 40, etapa 2). */
  app.get('/wallet/income-tax', { preHandler: ctx.guards.citizen }, async (req) =>
    myIncomeTax(ctx.db, req.user!.id, ctx.tz),
  );

  /** IPI: imóveis, valor por período e comprovantes (doc 16, F5-9). */
  app.get('/wallet/property-tax', { preHandler: ctx.guards.citizen }, async (req) =>
    myPropertyTax(ctx.db, req.user!.id, ctx.tz),
  );

  /** Portal da Transparência: orçamento por ministério e despesas pagas, sem dados pessoais. */
  app.get('/budget', { preHandler: ctx.guards.authenticate }, async () => budgetPortal(ctx.db));

  /** Selo "Economia: Estável…" para todos (doc 16, F5-11). */
  app.get('/economy/status', { preHandler: ctx.guards.authenticate }, async () => economyStatus(ctx.db));

  app.get('/announcements', { preHandler: ctx.guards.authenticate }, async () => {
    const rows = await ctx.db.select().from(announcements).orderBy(desc(announcements.publishedAt)).limit(10);
    return { items: rows.map((r) => ({ ...r, publishedAt: r.publishedAt.toISOString() })) };
  });
}
