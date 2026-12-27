import {
  decideHomologation,
  homologationQueue,
  civicAdminOverview,
  decideAppeal,
  decideCase,
  openCase,
  regularizeCase,
  saveInfractionType,
  addProposal,
  cancelCycle,
  closeStageNow,
  createCycle,
  executeQueue,
  openCycle,
  openResearchVote,
  removeProposal,
  setAnalysis,
  cancelResearch,
  createCareerQuestion,
  createLibraryItem,
  importCareerContent,
  listCareerQuestions,
  setCareerQuestionActive,
  updateCareerQuestion,
  listLibraryAdmin,
  updateLibraryItem,
  openCopa,
  createProject,
  cancelProject,
  checkLedger,
  createFacility,
  listFacilities,
  researchTick,
  resumeResearch,
  suspendResearch,
  setFacilityActive,
  startResearch,
  updateTech,
  createEconEvent,
  economyPanel,
  endEconEvent,
  decideExpense,
  distributeBudget,
  pendingExpenses,
  requestExpense,
  createMinigameItem,
  economyReport,
  engagementReport,
  populationReport,
  issue,
  listMinigameItems,
  loadMinigameBank,
  updateMinigameItem,
} from '@nd/core';
import {
  APPEAL_OUTCOMES,
  SNPP_CATEGORY_IDS,
  CONTENT_GAMES,
  ECON_EVENT_KIND_IDS,
  CAREER_IDS,
  LIBRARY_KIND_IDS,
  EFFECT_KIND_IDS,
  RESEARCH_AREA_IDS,
  RESEARCH_REGIMES,
  EVENT_EFFECT_MAX_BPS,
  EVENT_EFFECT_MIN_BPS,
  MINISTRY_IDS,
  PRODUCT_IDS,
  validateSettingValue,
} from '@nd/shared';
import { announcements, auditLog, companies, settings, users } from '@nd/db';
import { asc, eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { revokeAllForUser } from '../auth/tokens.js';
import type { DomainContext } from '../context.js';
import { ApiError } from '../errors.js';
import type { AuthGuards } from '../plugins/auth.js';
import { alphaAdminRoutes } from './survey.js';

export async function adminRoutes(app: FastifyInstance, ctx: DomainContext & { guards: AuthGuards }) {
  app.addHook('preHandler', ctx.guards.admin);
  await alphaAdminRoutes(app, ctx);
  const reason = z.string().trim().min(5, 'Informe o motivo').max(500);

  /** Bloqueio derruba todas as sessões: incrementa token_version e revoga os refresh tokens. */
  app.post('/users/:id/block', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const body = z.object({ reason }).parse(req.body);
    if (id === req.user!.id)
      throw new ApiError(400, 'SELF_ACTION', 'Não é possível bloquear a própria conta');
    const [u] = await ctx.db
      .update(users)
      .set({ status: 'blocked', blockedReason: body.reason, tokenVersion: sql`${users.tokenVersion} + 1` })
      .where(eq(users.id, id))
      .returning({ id: users.id });
    if (!u) throw new ApiError(404, 'USER_NOT_FOUND', 'Usuário não encontrado');
    await revokeAllForUser(ctx.db, id);
    await ctx.db.insert(auditLog).values({
      actorId: req.user!.id,
      actorKind: 'user',
      action: 'user.blocked',
      entity: 'user',
      entityId: id,
      reason: body.reason,
      ip: req.ip,
    });
    return { ok: true };
  });

  app.post('/users/:id/unblock', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const body = z.object({ reason }).parse(req.body);
    await ctx.db.update(users).set({ status: 'active', blockedReason: null }).where(eq(users.id, id));
    await ctx.db.insert(auditLog).values({
      actorId: req.user!.id,
      actorKind: 'user',
      action: 'user.unblocked',
      entity: 'user',
      entityId: id,
      reason: body.reason,
      ip: req.ip,
    });
    return { ok: true };
  });

  /** Painel de economia: emissões do Tesouro por dia e por fonte, e quanto o teto segurou. */
  app.get('/economy', async (req) => {
    const { days } = z.object({ days: z.coerce.number().int().min(1).max(90).default(14) }).parse(req.query);
    return {
      ...(await economyReport(ctx.db, { days, tz: ctx.tz })),
      population: await populationReport(ctx.db),
    };
  });

  /** Quantos voltam e onde param nos primeiros passos (doc 34): só números somados. */
  app.get('/engagement', async () => engagementReport(ctx.db, ctx.tz));

  // Orçamento público (doc 16, F5-10). O erro de domínio vira resposta pelo handler global.
  app.post('/budget/distribute', async (req) => {
    const key = req.headers['idempotency-key'];
    if (typeof key !== 'string' || key.length < 8)
      throw new ApiError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Cabeçalho Idempotency-Key obrigatório');
    const body = z
      .object({ amountCents: z.number().int().positive(), note: z.string().trim().max(300).optional() })
      .parse(req.body);
    return distributeBudget(ctx.db, req.user!.id, { ...body, key });
  });

  app.post('/budget/expenses', async (req) => {
    const body = z
      .object({
        ministry: z.enum(MINISTRY_IDS),
        /** Código da empresa contratada (CNE-000001). */
        supplierCne: z.string().trim().min(5).max(20),
        amountCents: z.number().int().positive(),
        category: z.string().trim().min(2).max(60),
        description: z.string().trim().min(3).max(300),
      })
      .parse(req.body);
    const [co] = await ctx.db
      .select({ id: companies.id })
      .from(companies)
      .where(eq(companies.cne, body.supplierCne.toUpperCase()));
    if (!co) throw new ApiError(404, 'SUPPLIER_NOT_FOUND', 'Empresa contratada não encontrada');
    return requestExpense(ctx.db, req.user!.id, { ...body, supplierCompanyId: co.id });
  });

  app.get('/budget/pending', async () => ({ items: await pendingExpenses(ctx.db) }));

  app.post('/budget/expenses/:id/decision', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { approve } = z.object({ approve: z.boolean() }).parse(req.body);
    return decideExpense(ctx.db, req.user!.id, id, approve);
  });

  // Estabilidade econômica (doc 16, F5-11).
  app.get('/snee', async (req) => {
    const { days } = z.object({ days: z.coerce.number().int().min(1).max(90).default(30) }).parse(req.query);
    return economyPanel(ctx.db, { days });
  });

  app.post('/snee/events', async (req) => {
    const body = z
      .object({
        kind: z.enum(ECON_EVENT_KIND_IDS),
        product: z.enum(PRODUCT_IDS as [string, ...string[]]),
        effectBps: z.number().int().min(EVENT_EFFECT_MIN_BPS).max(EVENT_EFFECT_MAX_BPS),
        days: z.number().int().min(1).max(90),
        note: z.string().trim().max(300).optional(),
      })
      .parse(req.body);
    return createEconEvent(ctx.db, req.user!.id, body as Parameters<typeof createEconEvent>[2]);
  });

  app.post('/snee/events/:id/end', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    return endEconEvent(ctx.db, req.user!.id, id);
  });

  // Banco de perguntas das carreiras (doc 21).
  app.get('/careers/:career/questions', async (req) => {
    const { career } = z.object({ career: z.enum(CAREER_IDS) }).parse(req.params);
    return { items: await listCareerQuestions(ctx.db, career) };
  });
  app.post('/careers/questions', async (req) => {
    const body = z
      .object({
        career: z.enum(CAREER_IDS),
        question: z.string(),
        options: z.array(z.string()).length(4),
        correct: z.number().int(),
        explanation: z.string().default(''),
      })
      .parse(req.body);
    return createCareerQuestion(ctx.db, req.user!.id, body);
  });
  app.patch('/careers/questions/:id', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { active } = z.object({ active: z.boolean() }).parse(req.body);
    return setCareerQuestionActive(ctx.db, req.user!.id, id, active);
  });
  const questionBody = z.object({
    question: z.string(),
    options: z.array(z.string()).length(4),
    correct: z.number().int(),
    explanation: z.string().default(''),
  });
  app.put('/careers/questions/:id', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    return updateCareerQuestion(ctx.db, req.user!.id, id, questionBody.parse(req.body));
  });
  // Arquivo do dono com perguntas e conteúdos: a certa vem na primeira posição, a não ser que diga outra.
  app.post('/careers/import', async (req) => {
    const item = questionBody.extend({ career: z.enum(CAREER_IDS), correct: z.number().int().default(0) });
    const body = z
      .object({
        questions: z.array(item).max(500).default([]),
        library: z
          .array(item.extend({ kind: z.enum(LIBRARY_KIND_IDS), title: z.string(), body: z.string() }))
          .max(200)
          .default([]),
      })
      .refine((b) => b.questions.length + b.library.length > 0, 'O arquivo não tem perguntas nem conteúdos')
      .parse(req.body);
    return importCareerContent(ctx.db, req.user!.id, body);
  });
  app.get('/careers/:career/library', async (req) => {
    const { career } = z.object({ career: z.enum(CAREER_IDS) }).parse(req.params);
    return { items: await listLibraryAdmin(ctx.db, career) };
  });
  app.patch('/library/:id', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const body = z
      .object({
        active: z.boolean().optional(),
        content: questionBody
          .extend({ kind: z.enum(LIBRARY_KIND_IDS), title: z.string(), body: z.string() })
          .optional(),
      })
      .refine((b) => b.active !== undefined || b.content, 'Nada para alterar')
      .parse(req.body);
    return updateLibraryItem(ctx.db, req.user!.id, id, body);
  });

  // Copa Nacional de Inteligência (doc 31): abrir edição. O resultado passa pela Homologação.
  app.post('/copa/editions', async (req) => openCopa(ctx.db, req.user!.id));

  // Projetos nacionais (doc 32).
  app.post('/projects', async (req) => {
    const body = z
      .object({
        title: z.string().trim().min(3).max(140),
        description: z.string().trim().max(1000).default(''),
        career: z.enum(CAREER_IDS).nullish(),
        goal: z.number().int().min(1).max(100_000),
        proposalId: z.uuid().nullish(),
      })
      .parse(req.body);
    return createProject(ctx.db, req.user!.id, body);
  });
  app.post('/projects/:id/cancel', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    return cancelProject(ctx.db, req.user!.id, id);
  });

  app.post('/library', async (req) => {
    const body = z
      .object({
        career: z.enum(CAREER_IDS),
        kind: z.enum(LIBRARY_KIND_IDS),
        title: z.string(),
        body: z.string(),
        question: z.string(),
        options: z.array(z.string()).length(4),
        correct: z.number().int(),
        explanation: z.string().default(''),
      })
      .parse(req.body);
    return createLibraryItem(ctx.db, req.user!.id, body);
  });

  // Pesquisa e desenvolvimento (doc 20).
  app.post('/research/projects', async (req) => {
    const { techId } = z.object({ techId: z.string().min(2).max(41) }).parse(req.body);
    return startResearch(ctx.db, req.user!.id, techId);
  });
  app.delete('/research/projects/:id', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    return cancelResearch(ctx.db, req.user!.id, id);
  });
  app.post('/research/projects/:id/suspend', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    return suspendResearch(ctx.db, req.user!.id, id);
  });
  app.post('/research/projects/:id/resume', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    return resumeResearch(ctx.db, req.user!.id, id);
  });
  app.patch('/research/technologies/:id', async (req) => {
    const { id } = z.object({ id: z.string().min(2).max(41) }).parse(req.params);
    const body = z
      .object({
        area: z.enum(RESEARCH_AREA_IDS),
        name: z.string(),
        description: z.string(),
        tier: z.number().int(),
        ppGoal: z.number().int(),
        costCents: z.number().int(),
        baseSeconds: z.number().int(),
        regime: z.enum(RESEARCH_REGIMES),
        active: z.boolean(),
        prereqs: z.array(z.string()),
        effects: z.array(
          z.object({
            kind: z.enum(EFFECT_KIND_IDS),
            target: z.string().default(''),
            value: z.number().int(),
          }),
        ),
      })
      .partial()
      .parse(req.body);
    return updateTech(ctx.db, req.user!.id, id, body);
  });
  app.get('/research/facilities', async () => ({ items: await listFacilities(ctx.db) }));
  app.post('/research/facilities', async (req) => {
    const body = z
      .object({ kind: z.enum(['universidade', 'laboratorio']), name: z.string().trim().min(3).max(60) })
      .parse(req.body);
    return createFacility(ctx.db, req.user!.id, body);
  });
  app.patch('/research/facilities/:id', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { active } = z.object({ active: z.boolean() }).parse(req.body);
    return setFacilityActive(ctx.db, req.user!.id, id, active);
  });
  /** Força um tick agora (o job horário faz o mesmo). */
  app.post('/research/tick', async () => ({ unlocked: await researchTick(ctx.db) }));

  // Homologação: fila única de decisões humanas (doc 25).
  app.get('/homologation', async () => ({ items: await homologationQueue(ctx.db) }));
  app.post('/homologation/:kind/:id/decide', async (req) => {
    const p = z
      .object({ kind: z.enum(['despesa', 'indicacao', 'merito', 'copa']), id: z.uuid() })
      .parse(req.params);
    const body = z
      .object({
        approve: z.boolean(),
        note: z.string().trim().max(500).default(''),
        category: z.number().int().min(1).max(5).optional(),
      })
      .parse(req.body);
    return decideHomologation(ctx.db, req.user!.id, p.kind, p.id, body.approve, body.note, body.category);
  });

  // Justiça cívica: SARC e SRR (doc 24).
  app.get('/civic', async () => civicAdminOverview(ctx.db));
  app.put('/civic/types/:id', async (req) => {
    const { id } = z.object({ id: z.string().regex(/^[a-z0-9_]{3,40}$/) }).parse(req.params);
    const body = z
      .object({
        name: z.string().trim().min(3).max(120),
        description: z.string().trim().max(500).optional(),
        category: z.number().int().min(1).max(5),
        system: z.enum(['sarc', 'sift']).optional(),
        active: z.boolean().optional(),
      })
      .parse(req.body);
    return saveInfractionType(ctx.db, req.user!.id, { id, ...body });
  });
  app.post('/civic/cases', async (req) => {
    const body = z
      .object({
        userEmail: z.string().trim().email(),
        typeId: z.string().min(3).max(40),
        evidence: z.string().trim().max(2000),
      })
      .parse(req.body);
    return openCase(ctx.db, req.user!.id, body);
  });
  app.post('/civic/cases/:id/decide', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const body = z
      .object({
        action: z.enum(['arquivar', 'advertir', 'penalizar']),
        decision: z.string().trim().max(2000),
      })
      .parse(req.body);
    return decideCase(ctx.db, req.user!.id, id, body);
  });
  app.post('/civic/cases/:id/regularize', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const { note } = z.object({ note: z.string().trim().max(1000) }).parse(req.body);
    return regularizeCase(ctx.db, req.user!.id, id, note);
  });
  app.post('/civic/appeals/:id/decide', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const body = z
      .object({
        outcome: z.enum(APPEAL_OUTCOMES),
        decision: z.string().trim().max(2000),
        partialPoints: z.number().int().optional(),
      })
      .parse(req.body);
    return decideAppeal(ctx.db, req.user!.id, id, body);
  });

  // Participação popular (SNPP, doc 23).
  app.post('/snpp/cycles', async (req) => {
    const body = z
      .object({
        title: z.string().trim().min(3).max(120),
        stage1Days: z.number().int().min(1).max(30).optional(),
        stage2Days: z.number().int().min(1).max(30).optional(),
      })
      .parse(req.body);
    return createCycle(ctx.db, req.user!.id, body);
  });
  /** Leva pesquisas a voto num passo só (doc 23, seção 7). */
  app.post('/snpp/research-vote', async (req) => {
    const body = z
      .object({
        techIds: z.array(z.string().max(60)).min(2).max(10),
        title: z.string().trim().max(120).optional(),
      })
      .parse(req.body);
    return openResearchVote(ctx.db, req.user!.id, body);
  });

  app.post('/snpp/cycles/:id/proposals', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const body = z
      .object({
        title: z.string().trim().min(3).max(140),
        summary: z.string().trim().max(1000).default(''),
        category: z.enum(SNPP_CATEGORY_IDS),
        technologyId: z.string().min(2).max(41).nullish(),
        estCostCents: z.number().int().min(0).default(0),
        techAnalysis: z.string().trim().max(2000).default(''),
        legalAnalysis: z.string().trim().max(2000).default(''),
        budgetAnalysis: z.string().trim().max(2000).default(''),
      })
      .parse(req.body);
    return addProposal(ctx.db, req.user!.id, id, body);
  });
  app.patch('/snpp/proposals/:id/analysis', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const body = z
      .object({
        techAnalysis: z.string().trim().max(2000),
        legalAnalysis: z.string().trim().max(2000),
        budgetAnalysis: z.string().trim().max(2000),
      })
      .partial()
      .parse(req.body);
    return setAnalysis(ctx.db, req.user!.id, id, body);
  });
  app.delete('/snpp/proposals/:id', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    return removeProposal(ctx.db, req.user!.id, id);
  });
  app.post('/snpp/cycles/:id/open', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    return openCycle(ctx.db, req.user!.id, id);
  });
  app.post('/snpp/cycles/:id/close-stage', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    return closeStageNow(ctx.db, req.user!.id, id);
  });
  app.post('/snpp/cycles/:id/cancel', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    return cancelCycle(ctx.db, req.user!.id, id);
  });
  app.post('/snpp/cycles/:id/execute', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    return executeQueue(ctx.db, req.user!.id, id);
  });

  app.post('/issuance', async (req) => {
    const key = req.headers['idempotency-key'];
    if (typeof key !== 'string' || key.length < 8)
      throw new ApiError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Cabeçalho Idempotency-Key obrigatório');
    const body = z
      .object({
        amountCents: z.number().int().positive(),
        justification: z.string().trim().min(10).max(1000),
      })
      .parse(req.body);
    const r = await issue(ctx.db, { ...body, authorizedBy: req.user!.id, idempotencyKey: `issuance:${key}` });
    if (r.created) {
      await ctx.db.insert(auditLog).values({
        actorId: req.user!.id,
        actorKind: 'user',
        action: 'bcd.issuance',
        entity: 'ledger_entry',
        entityId: String(r.entryId),
        newData: body,
        reason: body.justification,
        ip: req.ip,
      });
    }
    return r;
  });

  app.get('/ledger/check', async () => checkLedger(ctx.db));

  app.post('/announcements', async (req) => {
    const body = z
      .object({
        title: z.string().trim().min(3).max(120),
        body: z.string().trim().min(3).max(2000),
        ministry: z.string().trim().max(60).optional(),
      })
      .parse(req.body);
    const [a] = await ctx.db
      .insert(announcements)
      .values({ ...body, createdBy: req.user!.id })
      .returning();
    await ctx.db.insert(auditLog).values({
      actorId: req.user!.id,
      actorKind: 'user',
      action: 'announcement.published',
      entity: 'announcement',
      entityId: a!.id,
      newData: body,
    });
    return a;
  });

  app.get('/settings', async () => ({
    items: await ctx.db.select().from(settings).orderBy(asc(settings.key)),
  }));

  /** Parâmetros são editáveis, sempre com motivo e registro do valor anterior. */
  app.patch('/settings/:key', async (req) => {
    const { key } = z.object({ key: z.string().min(1) }).parse(req.params);
    const body = z.object({ value: z.unknown(), reason }).parse(req.body);
    if (body.value === undefined) throw new ApiError(400, 'VALUE_REQUIRED', 'Informe o valor');
    const [old] = await ctx.db.select().from(settings).where(eq(settings.key, key));
    if (!old) throw new ApiError(404, 'SETTING_NOT_FOUND', 'Parâmetro inexistente');
    const invalid = validateSettingValue(key, body.value, old.value);
    if (invalid) throw new ApiError(400, 'SETTING_INVALID', invalid);
    await ctx.db
      .update(settings)
      .set({ value: body.value, updatedBy: req.user!.id, updatedAt: sql`now()` })
      .where(eq(settings.key, key));
    await ctx.db.insert(auditLog).values({
      actorId: req.user!.id,
      actorKind: 'user',
      action: 'setting.updated',
      entity: 'setting',
      entityId: key,
      oldData: { value: old.value },
      newData: { value: body.value },
      reason: body.reason,
      ip: req.ip,
    });
    return { key, value: body.value };
  });

  // ── Mini jogos: banco de conteúdo (Quiz e Despacho) ──
  const game = z.enum(CONTENT_GAMES);

  app.get('/minigames/items', async (req) => {
    const q = z.object({ game: game.optional() }).parse(req.query);
    return { items: await listMinigameItems(ctx.db, q.game) };
  });

  app.post('/minigames/items', async (req) => {
    const body = z.object({ game, payload: z.unknown() }).parse(req.body);
    return createMinigameItem(ctx.db, req.user!.id, body.game, body.payload);
  });

  app.patch('/minigames/items/:id', async (req) => {
    const { id } = z.object({ id: z.uuid() }).parse(req.params);
    const body = z
      .object({ payload: z.unknown().optional(), active: z.boolean().optional() })
      .refine((b) => b.payload !== undefined || b.active !== undefined, 'Nada para alterar')
      .parse(req.body);
    return updateMinigameItem(ctx.db, req.user!.id, id, body);
  });

  /** Adiciona os itens do banco inicial que faltam (não mexe nos que já existem). */
  app.post('/minigames/bank', async (req) => ({ added: await loadMinigameBank(ctx.db, req.user!.id) }));
}
