import {
  accelerateRun,
  expandCompany,
  setStageKeep,
  setStageRecipe,
  installMachines,
  bestOffers,
  cancelOrder,
  companySales,
  expiredOrders,
  companyWorth,
  marketBook,
  myOrders,
  placeOrder,
  acceleratorBalance,
  companyConfig,
  fireStaff,
  hireStaff,
  marketToday,
  moveCompanyMoney,
  myCompanies,
  openCompany,
  perksOf,
  reactivateStaff,
  renameCompany,
  swapStaffSkill,
  trainStaff,
  startRun,
  tradeWithMarket,
  upgradeCompany,
} from '@nd/core';
import {
  ACCELERATOR_KINDS,
  ACTIVITY_IDS,
  keepSchema,
  PRODUCT_IDS,
  staffSkillSchema,
  type ActivityId,
  type ProductId,
  withCut,
} from '@nd/shared';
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
  const activitySchema = z.enum(ACTIVITY_IDS as [ActivityId, ...ActivityId[]]);

  /** Tudo que a tela de empresas precisa: as empresas do cidadão, a configuração pública e o Mercado do dia. */
  app.get('/companies', citizen, async (req) => {
    const [cfg, perks] = await Promise.all([companyConfig(ctx.db), perksOf(ctx.db, req.user!.id)]);
    return {
      companies: await Promise.all(
        (await myCompanies(ctx.db, req.user!.id, opts())).map(async (c) => ({
          ...c,
          orders: await myOrders(ctx.db, c.id),
          expired: await expiredOrders(ctx.db, c.id),
        })),
      ),
      market: await marketToday(ctx.db, { ...opts(), userId: req.user!.id }),
      /** Melhor oferta de outros cidadãos por produto, para comparar com o Mercado Nacional. */
      offers: await bestOffers(ctx.db, req.user!.id),
      accelerators: await acceleratorBalance(ctx.db, req.user!.id),
      config: {
        // Com os descontos das habilidades desta pessoa (doc 34).
        lotPriceCents: withCut(cfg.lotPriceCents, perks.lotPct),
        supplyCutPct: perks.supplyPct,
        maxPerCitizen: cfg.maxPerCitizen,
        levels: cfg.levels,
        recipes: cfg.recipes,
        activeBonusPct: cfg.activeBonusPct,
        population: cfg.population,
        icBps: cfg.icBps,
        ileBps: cfg.ileBps,
        orderValidDays: cfg.orderValidDays,
      },
    };
  });

  app.post('/companies', limited, async (req) => {
    const body = z
      .object({
        name: z.string().max(80),
        activity: activitySchema,
        objectId: z.uuid().nullish(),
      })
      .parse(req.body ?? {});
    return openCompany(ctx.db, req.user!.id, body);
  });

  app.patch('/companies/:id', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    const { name } = z.object({ name: z.string().max(80) }).parse(req.body ?? {});
    return renameCompany(ctx.db, req.user!.id, id, name);
  });

  app.post('/companies/:id/runs', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    const { activity } = z.object({ activity: activitySchema.optional() }).parse(req.body ?? {});
    return startRun(ctx.db, req.user!.id, id, { ...opts(), activity });
  });

  /** Amplia a empresa pela cadeia (doc 53, etapa 5): começa a obra de uma etapa vizinha. */
  app.post('/companies/:id/stages', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    const { activity } = z.object({ activity: activitySchema }).parse(req.body ?? {});
    return expandCompany(ctx.db, req.user!.id, id, activity, opts());
  });

  /** Destino do que uma etapa faz: quanto fica guardado para a seguinte. */
  app.post('/companies/:id/keep', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    const body = z.object({ activity: activitySchema, keepPct: keepSchema }).parse(req.body ?? {});
    await setStageKeep(ctx.db, req.user!.id, id, body.activity, body.keepPct);
    return { ok: true };
  });

  /** Receita comum ou especial de uma etapa (doc 53, etapa 8). */
  app.post('/companies/:id/recipe', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    const body = z.object({ activity: activitySchema, special: z.boolean() }).parse(req.body ?? {});
    await setStageRecipe(ctx.db, req.user!.id, id, body.activity, body.special);
    return { ok: true };
  });

  /** Instala máquinas do depósito: ciclos mais curtos por alguns dias. */
  app.post('/companies/:id/machines', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    return installMachines(ctx.db, req.user!.id, id);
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

  /** As últimas vendas explicadas: quanto entrou, por que esse valor e o que foi alcançado (doc 14, seção 12). */
  app.get('/companies/:id/sales', citizen, async (req) => {
    const { id } = idParam.parse(req.params);
    return companySales(ctx.db, req.user!.id, id);
  });

  /** Painel "Vale a pena?": lucro da semana, sobra por unidade, onde vender e retorno do nível (doc 47). */
  app.get('/companies/:id/worth', citizen, async (req) => {
    const { id } = idParam.parse(req.params);
    const { activity } = z.object({ activity: activitySchema.optional() }).parse(req.query ?? {});
    return companyWorth(ctx.db, req.user!.id, id, { ...opts(), activity });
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

  app.post('/staff/:id/train', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    const body = z.object({ skill: staffSkillSchema, level: z.number().int().min(0) }).parse(req.body);
    return trainStaff(ctx.db, req.user!.id, id, body, opts());
  });

  app.post('/staff/:id/swap', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    const body = z.object({ skill: staffSkillSchema, slot: z.number().int().min(0) }).parse(req.body);
    return swapStaffSkill(ctx.db, req.user!.id, id, body, opts());
  });

  app.post('/staff/:id/reactivate', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    await reactivateStaff(ctx.db, req.user!.id, id, opts());
    return { ok: true };
  });

  app.get('/market/book/:product', citizen, async (req) => {
    const { product } = z
      .object({ product: z.enum(PRODUCT_IDS as [ProductId, ...ProductId[]]) })
      .parse(req.params);
    return marketBook(ctx.db, product, req.user!.id);
  });

  app.post('/companies/:id/orders', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    const body = z
      .object({
        side: z.enum(['venda', 'compra']),
        product: z.enum(PRODUCT_IDS as [ProductId, ...ProductId[]]),
        qty: z.number().int().min(1).max(1_000_000),
        limitPriceCents: z.number().int().min(1).max(100_000_00),
        validDays: z.number().int().min(1).nullish(),
      })
      .parse(req.body ?? {});
    return placeOrder(ctx.db, req.user!.id, { companyId: id, ...body }, opts());
  });

  app.delete('/orders/:id', limited, async (req) => {
    const { id } = idParam.parse(req.params);
    return cancelOrder(ctx.db, req.user!.id, id);
  });

  app.get('/market', citizen, async (req) => ({
    products: await marketToday(ctx.db, { ...opts(), userId: req.user!.id }),
  }));
}
