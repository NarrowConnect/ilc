import {
  accelerateRun,
  acceleratorBalance,
  companyConfig,
  fireStaff,
  hireStaff,
  marketToday,
  moveCompanyMoney,
  myCompanies,
  openCompany,
  reactivateStaff,
  startRun,
  tradeWithMarket,
  upgradeCompany,
} from '@nd/core';
import { ACCELERATOR_KINDS, ACTIVITY_IDS, PRODUCT_IDS, type ActivityId, type ProductId } from '@nd/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DomainContext } from '../context.js';
import type { AuthGuards } from '../plugins/auth.js';

/**
 * Empresas (CNE), produção e Mercado Nacional — doc 14. O cliente só escolhe o que fazer;
 * preços, quantidades, cotas e prazos são do servidor.
 */
export async function companyRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  const citizen = { preHandler: ctx.guards.citizen };
  const limited = { ...citizen, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } };
  const opts = () => ({ tz: ctx.tz });
  const idParam = z.object({ id: z.uuid() });

  /** Tudo que a tela de empresas precisa: as empresas do cidadão, a configuração pública e o Mercado do dia. */
  app.get('/companies', citizen, async (req) => {
    const cfg = await companyConfig(ctx.db);
    return {
      companies: await myCompanies(ctx.db, req.user!.id, opts()),
      market: await marketToday(ctx.db, opts()),
      accelerators: await acceleratorBalance(ctx.db, req.user!.id),
      config: {
        lotPriceCents: cfg.lotPriceCents,
        maxPerCitizen: cfg.maxPerCitizen,
        levels: cfg.levels,
        recipes: cfg.recipes,
        activeBonusPct: cfg.activeBonusPct,
        population: cfg.population,
        icBps: cfg.icBps,
        ileBps: cfg.ileBps,
      },
    };
  });

  app.post('/companies', limited, async (req) => {
    const body = z
      .object({
        name: z.string().max(80),
        activity: z.enum(ACTIVITY_IDS as [ActivityId, ...ActivityId[]]),
        objectId: z.uuid().nullish(),
      })
      .parse(req.body ?? {});
    return openCompany(ctx.db, req.user!.id, body);
  });

  app.post('/companies/:id/runs', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    return startRun(ctx.db, req.user!.id, id, opts());
  });

  app.post('/runs/:id/accelerate', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    const { kind, units } = z
      .object({ kind: z.enum(ACCELERATOR_KINDS), units: z.number().int().min(1).max(15) })
      .parse(req.body ?? {});
    return accelerateRun(ctx.db, req.user!.id, id, kind, units);
  });

  app.post('/companies/:id/upgrade', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    return upgradeCompany(ctx.db, req.user!.id, id, opts());
  });

  app.post('/companies/:id/market', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    const body = z
      .object({
        side: z.enum(['venda', 'compra']),
        product: z.enum(PRODUCT_IDS as [ProductId, ...ProductId[]]),
        qty: z.number().int().min(1).max(1_000_000),
      })
      .parse(req.body ?? {});
    return tradeWithMarket(ctx.db, req.user!.id, { companyId: id, ...body }, opts());
  });

  app.post('/companies/:id/money', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    const { direction, amountCents } = z
      .object({ direction: z.enum(['aportar', 'retirar']), amountCents: z.number().int().min(1) })
      .parse(req.body ?? {});
    await moveCompanyMoney(ctx.db, req.user!.id, id, direction, amountCents, opts());
    return { ok: true };
  });

  app.post('/companies/:id/staff', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    return hireStaff(ctx.db, req.user!.id, id, opts());
  });

  app.post('/staff/:id/fire', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    await fireStaff(ctx.db, req.user!.id, id, opts());
    return { ok: true };
  });

  app.post('/staff/:id/reactivate', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    await reactivateStaff(ctx.db, req.user!.id, id, opts());
    return { ok: true };
  });

  app.get('/market', citizen, async () => ({ products: await marketToday(ctx.db, opts()) }));
}
