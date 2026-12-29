import type { FeedOverlay, FinishedBattle, ServiceTerms, StaffSkill, StoryPoll, WarState } from '@nd/shared';
import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  bigserial,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  pgView,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Fase 0: tabelas de sistema. As tabelas de domínio (users, ledger, etc.) entram a partir da Fase 1.
 */

/** Parâmetros editáveis pela Configuração (economia, pontuação, carreiras). Nunca fixar esses valores no código. */
export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  description: text('description').notNull().default(''),
  status: text('status', { enum: ['aprovado', 'ilustrativo', 'pendente'] })
    .notNull()
    .default('ilustrativo'),
  ref: text('ref').notNull().default(''),
  updatedBy: uuid('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Flags de funcionalidade (ex.: REQUIRE_PHONE_OTP enquanto a decisão está pendente). */
export const featureFlags = pgTable('feature_flags', {
  key: text('key').primaryKey(),
  enabled: boolean('enabled').notNull().default(false),
  description: text('description').notNull().default(''),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Auditoria de toda ação administrativa: dados antigos e novos em JSON. Só inserção. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    actorId: uuid('actor_id'),
    actorKind: text('actor_kind', { enum: ['user', 'system', 'bot'] })
      .notNull()
      .default('system'),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: text('entity_id'),
    oldData: jsonb('old_data'),
    newData: jsonb('new_data'),
    reason: text('reason'),
    ip: text('ip'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('audit_log_entity_idx').on(t.entity, t.entityId),
    index('audit_log_actor_idx').on(t.actorId),
    index('audit_log_created_idx').on(t.createdAt),
  ],
);

/** Estado operacional (batimento do worker, último backup etc.). Lido pelo /api/health. */
export const systemStatus = pgTable('system_status', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

// ───────────────────────────── Fase 1: identidade ─────────────────────────────

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    googleSub: text('google_sub'),
    phone: text('phone'),
    phoneVerifiedAt: timestamp('phone_verified_at', { withTimezone: true }),
    roles: text('roles')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    status: text('status', { enum: ['active', 'blocked'] })
      .notNull()
      .default('active'),
    blockedReason: text('blocked_reason'),
    tokenVersion: integer('token_version').notNull().default(0),
    birthDate: date('birth_date', { mode: 'string' }),
    googlePicture: text('google_picture'),
    onboardedAt: timestamp('onboarded_at', { withTimezone: true }),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex('users_email_uq').on(sql`lower(${t.email})`),
    uniqueIndex('users_google_sub_uq').on(t.googleSub),
    uniqueIndex('users_phone_uq').on(t.phone),
  ],
);

export const TRAJECTORIES = ['cidadao', 'empresario', 'servidor'] as const;

export const profiles = pgTable('profiles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id),
  citizenNo: text('citizen_no').notNull().unique(),
  name: text('name').notNull(),
  nickname: text('nickname').notNull(),
  bio: text('bio').notNull().default(''),
  interests: text('interests')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  trajectory: text('trajectory', { enum: TRAJECTORIES }).notNull(),
  nationality: text('nationality').notNull().default('Democraciana'),
  avatarKey: text('avatar_key'),
  privacy: jsonb('privacy').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

export const otpCodes = pgTable(
  'otp_codes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    purpose: text('purpose', { enum: ['login', 'phone_verify'] }).notNull(),
    channel: text('channel', { enum: ['email', 'whatsapp'] }).notNull(),
    /** Destino normalizado (e-mail minúsculo ou telefone só com dígitos). */
    destination: text('destination').notNull(),
    userId: uuid('user_id').references(() => users.id),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('otp_dest_idx').on(t.destination, t.createdAt)],
);

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    familyId: uuid('family_id').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    replacedAt: timestamp('replaced_at', { withTimezone: true }),
    userAgent: text('user_agent'),
    ip: text('ip'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('refresh_user_idx').on(t.userId), index('refresh_family_idx').on(t.familyId)],
);

// ───────────────────────────── Fase 1: ledger ─────────────────────────────

export const ACCOUNT_KINDS = [
  'citizen',
  'business',
  'institution',
  'treasury',
  'bcd_reserve',
  'bcd_issuance',
  // Fundo de operação do Mercado Nacional (doc 40, etapa 2)
  'npc_fund',
  // Comércio com outros países (doc 53, etapa 6)
  'trade_fund',
] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind', { enum: ACCOUNT_KINDS }).notNull(),
    /** Código único para contas de sistema (treasury, bcd_issuance…). */
    code: text('code').unique(),
    ownerUserId: uuid('owner_user_id').references(() => users.id),
    name: text('name').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex('accounts_citizen_uq')
      .on(t.ownerUserId)
      .where(sql`${t.kind} = 'citizen'`),
  ],
);

/** Cache do saldo, atualizado na mesma transação do lançamento. Só a conta de emissão fica negativa. */
export const accountBalances = pgTable(
  'account_balances',
  {
    accountId: uuid('account_id')
      .primaryKey()
      .references(() => accounts.id),
    balanceCents: bigint('balance_cents', { mode: 'number' }).notNull().default(0),
    allowNegative: boolean('allow_negative').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [check('balance_non_negative', sql`${t.allowNegative} OR ${t.balanceCents} >= 0`)],
);

export const LEDGER_REASONS = [
  'issuance',
  'citizen_opening',
  'prbc_guaranteed',
  'prbc_complementary',
  'reward',
  'transfer',
  'tax',
  'salary',
  // Salário diário das carreiras, pago pelo Tesouro (doc 21)
  'career_salary',
  'adjustment',
  'construction',
  // Empresas e Mercado Nacional (doc 14)
  'lot_purchase',
  'company_capital',
  'company_withdrawal',
  'company_upgrade',
  'company_expansion',
  'staff_training',
  'market_sale',
  'market_purchase',
  // Orçamento público (doc 16, F5-10)
  'budget_allocation',
  'public_expense',
  // Pesquisa (doc 20)
  'research_funding',
  // Copa Nacional de Inteligência (doc 31)
  'copa_prize',
  // Distribuição e liberação da Reserva do BCD (doc 40, etapa 2)
  'bcd_allocation',
  // Porto e enfeites de fora (doc 53, etapa 6)
  'export_sale',
  'import_purchase',
] as const;
export type LedgerReason = (typeof LEDGER_REASONS)[number];

/** Lançamentos: o dinheiro sai de `debit_account_id` e entra em `credit_account_id`. Só inserção. */
export const ledgerEntries = pgTable(
  'ledger_entries',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    debitAccountId: uuid('debit_account_id')
      .notNull()
      .references(() => accounts.id),
    creditAccountId: uuid('credit_account_id')
      .notNull()
      .references(() => accounts.id),
    amountCents: bigint('amount_cents', { mode: 'number' }).notNull(),
    reason: text('reason', { enum: LEDGER_REASONS }).notNull(),
    description: text('description').notNull(),
    refType: text('ref_type'),
    refId: text('ref_id'),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    meta: jsonb('meta'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    check('amount_positive', sql`${t.amountCents} > 0`),
    check('distinct_accounts', sql`${t.debitAccountId} <> ${t.creditAccountId}`),
    index('ledger_debit_idx').on(t.debitAccountId, t.id),
    index('ledger_credit_idx').on(t.creditAccountId, t.id),
  ],
);

export const issuanceActs = pgTable('issuance_acts', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  amountCents: bigint('amount_cents', { mode: 'number' }).notNull(),
  justification: text('justification').notNull(),
  authorizedBy: uuid('authorized_by').references(() => users.id),
  ledgerEntryId: bigint('ledger_entry_id', { mode: 'number' }).references(() => ledgerEntries.id),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

// ───────────────────────────── Fase 1: propriedade e comunicados ─────────────────────────────

/**
 * Terrenos (CNP). Nascem reservados ao cidadão sem lugar no mapa; o cidadão escolhe um lote
 * livre do Mundo (`worldObjectId`). Um lote só pode ter um terreno (índice único).
 */
export const plots = pgTable('plots', {
  id: uuid('id').primaryKey().defaultRandom(),
  cnp: text('cnp').notNull().unique(),
  ownerUserId: uuid('owner_user_id').references(() => users.id),
  status: text('status', { enum: ['reservado', 'livre', 'construido'] })
    .notNull()
    .default('reservado'),
  regionId: text('region_id'),
  /** residencial: terreno do cidadão (casa); empresa: lote comprado para uma empresa (doc 14). */
  purpose: text('purpose', { enum: ['residencial', 'empresa'] })
    .notNull()
    .default('residencial'),
  /** Nível da construção no terreno (0 = vazio). Sobe quando uma obra termina. */
  level: integer('level').notNull().default(0),
  /** Lote do Mundo onde o terreno fica. Remover o lote é bloqueado enquanto houver terreno nele. */
  worldObjectId: uuid('world_object_id')
    .unique()
    .references((): AnyPgColumn => worldObjects.id, { onDelete: 'restrict' }),
  placedAt: timestamp('placed_at', { withTimezone: true }),
  /** Mudanças de lugar grátis que ainda restam (doc 52, seção 7). */
  freeMoves: integer('free_moves').notNull().default(1),
  /** Quando a troca do mapa levou o terreno para a Recepção; o dono é avisado. */
  relocatedAt: timestamp('relocated_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

export const announcements = pgTable('announcements', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  ministry: text('ministry'),
  publishedAt: timestamp('published_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
  createdBy: uuid('created_by').references(() => users.id),
});

// ───────────────────────────── Fase 2: motor de atividades e recompensas ─────────────────────────────

/** Origem de uma recompensa. Cada uma tem o valor-base em `rewards.<fonte>` na Configuração. */
/** `quiz_diario` tem teto próprio (decisão de 18/12/2026) e fica fora do teto global. */
export const REWARD_SOURCES = [
  'minigame',
  'quiz',
  'quiz_diario',
  'mission',
  'contract',
  'research',
  'spy',
] as const;
export type RewardSource = (typeof REWARD_SOURCES)[number];

/**
 * Partidas de qualquer atividade (mini jogo, quiz, missão, contrato).
 * O servidor sorteia a partida, guarda o gabarito em `secret_state` (nunca enviado ao cliente),
 * marca o relógio e encerra a partida uma única vez.
 */
export const activitySessions = pgTable(
  'activity_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    activity: text('activity').notNull(),
    source: text('source', { enum: REWARD_SOURCES }).notNull(),
    seed: text('seed').notNull(),
    publicState: jsonb('public_state').notNull(),
    secretState: jsonb('secret_state').notNull(),
    status: text('status', { enum: ['open', 'completed', 'expired', 'rejected'] })
      .notNull()
      .default('open'),
    day: date('day').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    minFinishAt: timestamp('min_finish_at', { withTimezone: true }).notNull(),
    deadlineAt: timestamp('deadline_at', { withTimezone: true }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    score: integer('score'),
    rewardCents: bigint('reward_cents', { mode: 'number' }).notNull().default(0),
    /** Partida além do limite diário pago da atividade: conta como treino (sem Đ nem aceleradores). */
    practice: boolean('practice').notNull().default(false),
  },
  (t) => [
    index('activity_sessions_user_status_idx').on(t.userId, t.status),
    index('activity_sessions_user_day_idx').on(t.userId, t.day),
    check('activity_sessions_score_range', sql`${t.score} is null or (${t.score} between 0 and 100)`),
  ],
);

/**
 * Registro de cada recompensa decidida pelo motor (somente inserção).
 * `requested` é o que a atividade valeria; `granted` é o que coube no teto diário.
 * A diferença mostra no painel de economia quanto o teto segurou.
 */
export const rewardGrants = pgTable(
  'reward_grants',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    day: date('day').notNull(),
    source: text('source', { enum: REWARD_SOURCES }).notNull(),
    sessionId: uuid('session_id').references(() => activitySessions.id),
    requestedCents: bigint('requested_cents', { mode: 'number' }).notNull(),
    grantedCents: bigint('granted_cents', { mode: 'number' }).notNull(),
    ledgerEntryId: bigint('ledger_entry_id', { mode: 'number' }).references(() => ledgerEntries.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex('reward_grants_session_uq').on(t.sessionId),
    index('reward_grants_user_day_idx').on(t.userId, t.day),
    index('reward_grants_day_source_idx').on(t.day, t.source),
    check('reward_grants_amounts', sql`${t.grantedCents} >= 0 and ${t.requestedCents} >= ${t.grantedCents}`),
  ],
);

// ───────────────────────────── Mundo piloto ─────────────────────────────

/**
 * Elementos do mapa (prédios, ruas, lotes, natureza) numa grade de lotes.
 * Só admins editam no piloto; cada mudança vai para a auditoria.
 */
/** Trocas do mapa inteiro. `snapshot` é a cópia do mapa anterior. */
export const worldVersions = pgTable('world_versions', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** modelo: bairro inicial carregado; troca: o mapa cresceu com os terrenos no lugar. */
  kind: text('kind', { enum: ['modelo', 'troca'] }).notNull(),
  snapshot: jsonb('snapshot').notNull(),
  report: jsonb('report').notNull(),
  createdBy: uuid('created_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

export const worldObjects = pgTable(
  'world_objects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind').notNull(),
    x: integer('x').notNull(),
    y: integer('y').notNull(),
    rot: integer('rot').notNull().default(0),
    /** Nome exibido (ex.: "Ministério da Economia"); vazio usa o nome do catálogo. */
    label: text('label'),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('world_objects_xy_idx').on(t.x, t.y),
    check('world_objects_rot', sql`${t.rot} between 0 and 3`),
  ],
);

/** Mini jogos: banco de conteúdo do Quiz e do Despacho, editável pelo admin. */
export const minigameItems = pgTable(
  'minigame_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** 'quiz' | 'despacho' */
    game: text('game').notNull(),
    /** Código do banco inicial (ex.: quiz.001). Itens criados pelo admin ficam sem código. */
    code: text('code'),
    payload: jsonb('payload').notNull(),
    active: boolean('active').notNull().default(true),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex('minigame_items_code_uq').on(t.code),
    index('minigame_items_game_active_idx').on(t.game, t.active),
    check('minigame_items_game', sql`${t.game} in ('quiz', 'quiz_diario', 'despacho', 'copa')`),
  ],
);

// ───────────────────────────── Aceleradores e obras (Fase 5) ─────────────────────────────

export const ACCELERATOR_KIND_VALUES = [
  'universal',
  'construcao',
  'producao',
  'pesquisa',
  'producao_militar',
] as const;

/**
 * Inventário de aceleradores (doc 12, cap. 04). Somente inserção, como o ledger:
 * `units` > 0 é parcela ganha; `units` < 0 é parcela usada. O saldo é a soma por tipo.
 * Uma parcela tira 1/15 da duração original de uma atividade elegível.
 */
export const acceleratorEntries = pgTable(
  'accelerator_entries',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    kind: text('kind', { enum: ACCELERATOR_KIND_VALUES }).notNull(),
    units: integer('units').notNull(),
    reason: text('reason', { enum: ['quiz', 'mission', 'use', 'adjustment'] }).notNull(),
    description: text('description').notNull(),
    refType: text('ref_type'),
    refId: text('ref_id'),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('accelerator_entries_user_kind_idx').on(t.userId, t.kind),
    check('accelerator_entries_units', sql`${t.units} <> 0`),
  ],
);

/**
 * Obras no terreno (CNP): cada linha leva o terreno de um nível ao seguinte.
 * Duração real; `finishAt` já desconta os aceleradores aplicados. Um job conclui as vencidas.
 */
export const plotBuilds = pgTable(
  'plot_builds',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    plotId: uuid('plot_id')
      .notNull()
      .references(() => plots.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    toLevel: integer('to_level').notNull(),
    costCents: bigint('cost_cents', { mode: 'number' }).notNull(),
    baseSeconds: integer('base_seconds').notNull(),
    reducedSeconds: integer('reduced_seconds').notNull().default(0),
    parcelsUsed: integer('parcels_used').notNull().default(0),
    status: text('status', { enum: ['em_obra', 'concluida'] })
      .notNull()
      .default('em_obra'),
    startedAt: timestamp('started_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    finishAt: timestamp('finish_at', { withTimezone: true }).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('plot_builds_one_open_uq')
      .on(t.plotId)
      .where(sql`${t.status} = 'em_obra'`),
    index('plot_builds_status_finish_idx').on(t.status, t.finishAt),
    check('plot_builds_reduction', sql`${t.reducedSeconds} >= 0 and ${t.reducedSeconds} < ${t.baseSeconds}`),
  ],
);

// ───────────────────────────── Fase 5: empresas (CNE) e Mercado Nacional — doc 14 ─────────────────────────────

export const COMPANY_ACTIVITY_VALUES = [
  'fazenda',
  'moinho',
  'padaria',
  'madeireira',
  'serraria',
  'mineradora',
  'siderurgica',
  'marcenaria',
  'fabrica_maquinas',
] as const;
export const PRODUCT_VALUES = [
  'trigo',
  'farinha',
  'pao',
  'madeira',
  'tabua',
  'minerio',
  'aco',
  'pao_especial',
  'moveis',
  'maquinas',
] as const;

/** Empresa registrada no CNE. O dinheiro fica na conta `business` própria; o lote é um terreno com finalidade `empresa`. */
export const companies = pgTable(
  'companies',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cne: text('cne').notNull().unique(),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id),
    name: text('name').notNull(),
    activity: text('activity', { enum: COMPANY_ACTIVITY_VALUES }).notNull(),
    level: integer('level').notNull().default(1),
    accountId: uuid('account_id')
      .notNull()
      .unique()
      .references(() => accounts.id),
    plotId: uuid('plot_id')
      .notNull()
      .unique()
      .references(() => plots.id),
    /** `recuperacao`: insolvente, produz mas não contrata nem retira (doc 16, F5-2). */
    status: text('status', { enum: ['ativa', 'recuperacao', 'encerrada'] })
      .notNull()
      .default('ativa'),
    /** Dias seguidos fechados com funcionário suspenso por falta de caixa. */
    insolventDays: integer('insolvent_days').notNull().default(0),
    /** Fim do prazo de recuperação; vencido sem sair da insolvência, a empresa é encerrada. */
    recoveryUntil: date('recovery_until'),
    /** Sem uso desde a migration 0056: a espera passou para `company_stages`. Fica até todos os serviços trocarem de versão. */
    autoWaitingSince: timestamp('auto_waiting_since', { withTimezone: true }),
    /** Até quando as máquinas instaladas encurtam os ciclos (doc 53, etapa 8). */
    machinesUntil: timestamp('machines_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('companies_owner_idx').on(t.ownerUserId), check('companies_level', sql`${t.level} >= 1`)],
);

/** Etapas da empresa (doc 53, etapa 5): a atividade com que ela abriu e as ampliações pela cadeia. */
export const companyStages = pgTable(
  'company_stages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id),
    activity: text('activity', { enum: COMPANY_ACTIVITY_VALUES }).notNull(),
    status: text('status', { enum: ['em_obra', 'pronta'] }).notNull(),
    costCents: integer('cost_cents').notNull().default(0),
    /** Parte do que ela faz que fica guardada para a etapa seguinte: 100, 50 ou 0. */
    keepPct: integer('keep_pct').notNull().default(100),
    /** Quanto do produto dela, no depósito, está guardado para a etapa seguinte. */
    reservedQty: integer('reserved_qty').notNull().default(0),
    /** Faz a receita especial, em vez da comum, a partir do próximo ciclo (doc 53, etapa 8). */
    special: boolean('special').notNull().default(false),
    /** Desde quando o Automático da equipe espera insumo para começar um ciclo (doc 46). */
    autoWaitingSince: timestamp('auto_waiting_since', { withTimezone: true }),
    startedAt: timestamp('started_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    readyAt: timestamp('ready_at', { withTimezone: true }).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('company_stages_activity_uq').on(t.companyId, t.activity),
    uniqueIndex('company_stages_one_work_uq')
      .on(t.companyId)
      .where(sql`${t.status} = 'em_obra'`),
    index('company_stages_status_ready_idx').on(t.status, t.readyAt),
    check('company_stages_keep', sql`${t.keepPct} between 0 and 100 and ${t.reservedQty} >= 0`),
  ],
);

/** Estoque das empresas: só inserção (entrada positiva ou negativa). Saldo = soma por produto. */
export const stockEntries = pgTable(
  'stock_entries',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id),
    product: text('product', { enum: PRODUCT_VALUES }).notNull(),
    qty: integer('qty').notNull(),
    reason: text('reason', {
      enum: [
        'producao',
        'insumo',
        'venda',
        'compra',
        'ajuste',
        'reserva',
        'obra',
        'exportacao',
        'maquina',
        'movel',
      ],
    }).notNull(),
    refType: text('ref_type'),
    refId: text('ref_id'),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('stock_entries_company_idx').on(t.companyId, t.product),
    check('stock_entries_qty', sql`${t.qty} <> 0`),
  ],
);

/** Ciclos de produção (tempo real). Um aberto por empresa; um job conclui os vencidos. */
export const productionRuns = pgTable(
  'production_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id),
    /** Etapa que produz. Um ciclo aberto por etapa. */
    activity: text('activity', { enum: COMPANY_ACTIVITY_VALUES }).notNull(),
    inputProduct: text('input_product', { enum: PRODUCT_VALUES }),
    inputQty: integer('input_qty').notNull().default(0),
    outputProduct: text('output_product', { enum: PRODUCT_VALUES }).notNull(),
    outputQty: integer('output_qty').notNull(),
    bonusPct: integer('bonus_pct').notNull().default(0),
    baseSeconds: integer('base_seconds').notNull(),
    reducedSeconds: integer('reduced_seconds').notNull().default(0),
    parcelsUsed: integer('parcels_used').notNull().default(0),
    /** Começou sozinho, pela habilidade Automático da equipe (doc 46). */
    auto: boolean('auto').notNull().default(false),
    status: text('status', { enum: ['em_producao', 'concluida'] })
      .notNull()
      .default('em_producao'),
    startedAt: timestamp('started_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    finishAt: timestamp('finish_at', { withTimezone: true }).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('production_runs_one_open_uq')
      .on(t.companyId, t.activity)
      .where(sql`${t.status} = 'em_producao'`),
    index('production_runs_status_finish_idx').on(t.status, t.finishAt),
    check(
      'production_runs_reduction',
      sql`${t.reducedSeconds} >= 0 and ${t.reducedSeconds} < ${t.baseSeconds}`,
    ),
  ],
);

/** Compras e vendas com o Mercado Nacional (população virtual). Só inserção; a cota diária soma esta tabela. */
export const npcMarketTrades = pgTable(
  'npc_market_trades',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    day: date('day').notNull(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id),
    product: text('product', { enum: PRODUCT_VALUES }).notNull(),
    side: text('side', { enum: ['venda', 'compra'] }).notNull(),
    qty: integer('qty').notNull(),
    /** Preço unitário arredondado ao centavo; o exato está em `unitPriceMilli`. */
    unitPriceCents: integer('unit_price_cents').notNull(),
    /** Preço unitário em milésimos de centavo. */
    unitPriceMilli: bigint('unit_price_milli', { mode: 'number' }),
    totalCents: bigint('total_cents', { mode: 'number' }).notNull(),
    /** IC retido na venda (doc 15). Compra não paga IC. */
    taxCents: bigint('tax_cents', { mode: 'number' }).notNull().default(0),
    ledgerEntryId: bigint('ledger_entry_id', { mode: 'number' }).references(() => ledgerEntries.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('npc_market_trades_company_day_idx').on(t.companyId, t.day),
    index('npc_market_trades_day_idx').on(t.day, t.product, t.side),
    check('npc_market_trades_qty', sql`${t.qty} > 0`),
  ],
);

/**
 * Demonstrativo diário da empresa (doc 15): fechado uma vez por dia com movimento, só inserção.
 * `ile_due_cents` é o imposto calculado; `ile_paid_cents` o que o caixa conseguiu pagar.
 */
export const companyStatements = pgTable(
  'company_statements',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id),
    day: date('day').notNull(),
    revenueCents: bigint('revenue_cents', { mode: 'number' }).notNull(),
    salesTaxCents: bigint('sales_tax_cents', { mode: 'number' }).notNull(),
    inputsCents: bigint('inputs_cents', { mode: 'number' }).notNull(),
    /** Salários pagos no dia (F5-1). */
    salariesCents: bigint('salaries_cents', { mode: 'number' }).notNull().default(0),
    resultCents: bigint('result_cents', { mode: 'number' }).notNull(),
    ileBps: integer('ile_bps').notNull(),
    ileDueCents: bigint('ile_due_cents', { mode: 'number' }).notNull(),
    ilePaidCents: bigint('ile_paid_cents', { mode: 'number' }).notNull(),
    ledgerEntryId: bigint('ledger_entry_id', { mode: 'number' }).references(() => ledgerEntries.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex('company_statements_company_day_uq').on(t.companyId, t.day),
    check('company_statements_paid', sql`${t.ilePaidCents} >= 0 and ${t.ilePaidCents} <= ${t.ileDueCents}`),
  ],
);

/**
 * Funcionários NPC (população virtual) das empresas — doc 16, F5-1. O salário é fixo por contratação
 * (referência da atividade) e a folha é paga no fechamento diário. Um dia conta para o funcionário
 * de `hired_day` até o dia anterior a `ended_day` (sem fim = ainda trabalha).
 */
export const companyStaff = pgTable(
  'company_staff',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id),
    title: text('title').notNull(),
    dailyWageCents: integer('daily_wage_cents').notNull(),
    /** `ativo` trabalha e soma bônus; `suspenso` ficou sem caixa para o salário; `dispensado` saiu. */
    status: text('status', { enum: ['ativo', 'suspenso', 'dispensado'] })
      .notNull()
      .default('ativo'),
    hiredDay: date('hired_day').notNull(),
    endedDay: date('ended_day'),
    /** Habilidades escolhidas nos treinos, na ordem (doc 46). O nível é o tamanho da lista. */
    skills: jsonb('skills')
      .$type<StaffSkill[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    /** Trocas de habilidade já feitas (chave da cobrança). */
    swaps: integer('swaps').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('company_staff_company_idx').on(t.companyId, t.status),
    check('company_staff_wage', sql`${t.dailyWageCents} >= 0`),
  ],
);

/** Histórico de falência e recuperação das empresas (só inserção) — doc 16, F5-2. */
export const companyEvents = pgTable(
  'company_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id),
    day: date('day').notNull(),
    kind: text('kind', { enum: ['recuperacao', 'recuperada', 'encerrada', 'ampliada'] }).notNull(),
    detail: text('detail').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('company_events_company_idx').on(t.companyId, t.day)],
);

/** Ordens do Mercado entre jogadores (SMG) — doc 16, F5-4. Venda trava o estoque; compra compromete o caixa. */
export const marketOrders = pgTable(
  'market_orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id),
    side: text('side', { enum: ['venda', 'compra'] }).notNull(),
    product: text('product', { enum: PRODUCT_VALUES }).notNull(),
    qty: integer('qty').notNull(),
    qtyLeft: integer('qty_left').notNull(),
    limitPriceCents: integer('limit_price_cents').notNull(),
    status: text('status', { enum: ['aberta', 'executada', 'cancelada', 'expirada'] })
      .notNull()
      .default('aberta'),
    /** Quando o anúncio vence; nulo: até negociar tudo ou a pessoa cancelar. */
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('market_orders_expires_idx')
      .on(t.expiresAt)
      .where(sql`${t.expiresAt} is not null and ${t.status} in ('aberta', 'expirada')`),
    index('market_orders_book_idx').on(t.product, t.side, t.status, t.limitPriceCents, t.createdAt),
    index('market_orders_company_idx').on(t.companyId, t.status),
    check('market_orders_qty', sql`${t.qty} > 0 and ${t.qtyLeft} >= 0 and ${t.qtyLeft} <= ${t.qty}`),
    check('market_orders_price', sql`${t.limitPriceCents} > 0`),
  ],
);

/** Negociações entre empresas de jogadores: só inserção. O preço de referência sai daqui. */
export const marketTrades = pgTable(
  'market_trades',
  {
    id: uuid('id').primaryKey(),
    day: date('day').notNull(),
    product: text('product', { enum: PRODUCT_VALUES }).notNull(),
    qty: integer('qty').notNull(),
    unitPriceCents: integer('unit_price_cents').notNull(),
    totalCents: bigint('total_cents', { mode: 'number' }).notNull(),
    /** IC retido do vendedor. */
    taxCents: bigint('tax_cents', { mode: 'number' }).notNull(),
    buyerCompanyId: uuid('buyer_company_id')
      .notNull()
      .references(() => companies.id),
    sellerCompanyId: uuid('seller_company_id')
      .notNull()
      .references(() => companies.id),
    buyOrderId: uuid('buy_order_id').references(() => marketOrders.id),
    sellOrderId: uuid('sell_order_id').references(() => marketOrders.id),
    ledgerEntryId: bigint('ledger_entry_id', { mode: 'number' }).references(() => ledgerEntries.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('market_trades_product_idx').on(t.product, t.createdAt),
    index('market_trades_buyer_idx').on(t.buyerCompanyId, t.day),
    index('market_trades_seller_idx').on(t.sellerCompanyId, t.day),
    check('market_trades_qty', sql`${t.qty} > 0`),
  ],
);

/** População virtual por dia (job `pop.daily`): só inserção. O primeiro dia fixa a base do crescimento. */
export const populationDays = pgTable('population_days', {
  day: date('day').primaryKey(),
  total: integer('total').notNull(),
  active: integer('active').notNull(),
  employed: integer('employed').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

/**
 * Comprovantes do IPI (doc 16, F5-9): um por terreno e mês, só inserção.
 * `paidCents < dueCents` registra a pendência de quem não tinha saldo; nada é confiscado.
 */
/** Fechamento do ILE por período fiscal (doc 40, etapa 2). Só inserção. */
export const companyTaxPeriods = pgTable(
  'company_tax_periods',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    /** Lucro tributável do período (pode ser negativo: não há imposto). */
    profitCents: bigint('profit_cents', { mode: 'number' }).notNull(),
    bps: integer('bps').notNull(),
    dueCents: bigint('due_cents', { mode: 'number' }).notNull(),
    paidCents: bigint('paid_cents', { mode: 'number' }).notNull(),
    ledgerEntryId: bigint('ledger_entry_id', { mode: 'number' }).references(() => ledgerEntries.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [uniqueIndex('company_tax_periods_uq').on(t.companyId, t.periodStart)],
);

/** Fechamento do IR por cidadão e período fiscal (doc 40, etapa 2). Só inserção. */
export const incomeTaxStatements = pgTable(
  'income_tax_statements',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    /** Renda profissional do período: missões, contratos e atividades de pesquisa. */
    incomeCents: bigint('income_cents', { mode: 'number' }).notNull(),
    dueCents: bigint('due_cents', { mode: 'number' }).notNull(),
    paidCents: bigint('paid_cents', { mode: 'number' }).notNull(),
    ledgerEntryId: bigint('ledger_entry_id', { mode: 'number' }).references(() => ledgerEntries.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [uniqueIndex('income_tax_statements_uq').on(t.userId, t.periodStart)],
);

/** Preço de referência de cada produto, um por dia em que mudou. Sem linha, vale o da Configuração. */
export const marketReferences = pgTable(
  'market_references',
  {
    day: date('day').notNull(),
    product: text('product', { enum: PRODUCT_VALUES }).notNull(),
    /** Milésimos de centavo. */
    priceMilli: bigint('price_milli', { mode: 'number' }).notNull(),
    trades: integer('trades').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [primaryKey({ columns: [t.product, t.day] })],
);

export const propertyTaxStatements = pgTable(
  'property_tax_statements',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    plotId: uuid('plot_id')
      .notNull()
      .references(() => plots.id),
    /** Competência: primeiro dia do período fiscal (AAAA-MM-DD). Antes da Alpha era o mês (AAAA-MM). */
    month: text('month').notNull(),
    purpose: text('purpose', { enum: ['residencial', 'empresa'] }).notNull(),
    baseCents: bigint('base_cents', { mode: 'number' }).notNull(),
    bps: integer('bps').notNull(),
    dueCents: bigint('due_cents', { mode: 'number' }).notNull(),
    paidCents: bigint('paid_cents', { mode: 'number' }).notNull(),
    ledgerEntryId: bigint('ledger_entry_id', { mode: 'number' }).references(() => ledgerEntries.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex('property_tax_plot_month_uq').on(t.plotId, t.month),
    index('property_tax_user_idx').on(t.userId, t.month),
  ],
);

/** Distribuições do orçamento (Tesouro → conta de cada ministério): só inserção (doc 16, F5-10). */
export const budgetAllocations = pgTable(
  'budget_allocations',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    /** Agrupa as parcelas de uma mesma distribuição. */
    batchId: uuid('batch_id').notNull(),
    ministry: text('ministry').notNull(),
    amountCents: bigint('amount_cents', { mode: 'number' }).notNull(),
    bps: integer('bps').notNull(),
    ledgerEntryId: bigint('ledger_entry_id', { mode: 'number' }).references(() => ledgerEntries.id),
    note: text('note').notNull().default(''),
    actorId: uuid('actor_id').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('budget_allocations_ministry_idx').on(t.ministry, t.createdAt)],
);

/**
 * Despesas públicas (doc 16, F5-10). O dinheiro sai da conta do ministério para uma empresa
 * contratada, nunca para conta pessoal. Acima do limite, outro administrador precisa aprovar.
 * Cada mudança de estado vai para `audit_log`.
 */
export const publicExpenses = pgTable(
  'public_expenses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ministry: text('ministry').notNull(),
    supplierCompanyId: uuid('supplier_company_id')
      .notNull()
      .references(() => companies.id),
    amountCents: bigint('amount_cents', { mode: 'number' }).notNull(),
    category: text('category').notNull(),
    description: text('description').notNull(),
    status: text('status', { enum: ['pendente', 'paga', 'rejeitada'] }).notNull(),
    requestedBy: uuid('requested_by')
      .notNull()
      .references(() => users.id),
    decidedBy: uuid('decided_by').references(() => users.id),
    ledgerEntryId: bigint('ledger_entry_id', { mode: 'number' }).references(() => ledgerEntries.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => [
    index('public_expenses_ministry_idx').on(t.ministry, t.createdAt),
    check('public_expenses_positive', sql`${t.amountCents} > 0`),
  ],
);

/** Retrato diário da economia (job `econ.snapshot`): só inserção, um por dia (doc 16, F5-11). */
export const econSnapshots = pgTable('econ_snapshots', {
  day: date('day').primaryKey(),
  /** Đ nas mãos de cidadãos e empresas. */
  circulationCents: bigint('circulation_cents', { mode: 'number' }).notNull(),
  /** PIB virtual: valor negociado no Mercado (Nacional e entre jogadores) no dia anterior. */
  gdpCents: bigint('gdp_cents', { mode: 'number' }).notNull(),
  basketCents: bigint('basket_cents', { mode: 'number' }).notNull(),
  /** Variação da cesta sobre o retrato mais antigo dos últimos 30 dias; nulo no primeiro dia. */
  inflationBps: integer('inflation_bps'),
  band: text('band', { enum: ['deflacao', 'estavel', 'atencao', 'instabilidade', 'crise'] }).notNull(),
  companiesActive: integer('companies_active').notNull(),
  treasuryCents: bigint('treasury_cents', { mode: 'number' }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

/** Evento econômico: modificador temporário do preço de referência de um produto (doc 01 §17.3). */
export const econEvents = pgTable(
  'econ_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind').notNull(),
    product: text('product', { enum: PRODUCT_VALUES }).notNull(),
    /** Efeito sobre o preço, em pontos-base (−3000 = −30%). */
    effectBps: integer('effect_bps').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    note: text('note').notNull().default(''),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('econ_events_active_idx').on(t.startsAt, t.endsAt),
    check('econ_events_period', sql`${t.endsAt} > ${t.startsAt}`),
  ],
);

// ───────────── Pesquisa e Desenvolvimento (Fase 6, doc 20) ─────────────

/** Catálogo da árvore nacional. Pré-requisitos e efeitos ficam em jsonb, validados por `techSchema`. */
export const technologies = pgTable('technologies', {
  id: text('id').primaryKey(),
  area: text('area').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  tier: integer('tier').notNull().default(1),
  ppGoal: integer('pp_goal').notNull(),
  costCents: bigint('cost_cents', { mode: 'number' }).notNull(),
  baseSeconds: integer('base_seconds').notNull(),
  regime: text('regime', { enum: ['civil', 'rotina', 'militar', 'estrategica'] }).notNull(),
  active: boolean('active').notNull().default(true),
  prereqs: jsonb('prereqs').$type<string[]>().notNull().default([]),
  effects: jsonb('effects').$type<{ kind: string; target: string; value: number }[]>().notNull().default([]),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

/** Universidades e laboratórios: dão vagas e PP passivo. A ligação com o Mundo 3D é opcional. */
export const researchFacilities = pgTable('research_facilities', {
  id: uuid('id').primaryKey().defaultRandom(),
  kind: text('kind', { enum: ['universidade', 'laboratorio'] }).notNull(),
  name: text('name').notNull(),
  worldObjectId: uuid('world_object_id').references((): AnyPgColumn => worldObjects.id, {
    onDelete: 'set null',
  }),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

export const researchProjects = pgTable(
  'research_projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    technologyId: text('technology_id')
      .notNull()
      .references(() => technologies.id),
    status: text('status', { enum: ['fila', 'ativo', 'suspenso', 'concluido', 'cancelado'] }).notNull(),
    /** Vaga que o projeto ocupa: `basica`, `extra:<n>` ou o id da instalação ligada a ele. */
    slot: text('slot'),
    /** Suspenso desde: na retomada, os prazos andam para a frente pelo tempo parado. */
    suspendedAt: timestamp('suspended_at', { withTimezone: true }),
    fundedBy: uuid('funded_by').references(() => users.id),
    costCents: bigint('cost_cents', { mode: 'number' }).notNull(),
    ppGoal: integer('pp_goal').notNull(),
    baseSeconds: integer('base_seconds').notNull(),
    fundedAt: timestamp('funded_at', { withTimezone: true }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    /** Prazo mínimo: mesmo com o PP completo, só desbloqueia depois dele. */
    finishNotBefore: timestamp('finish_not_before', { withTimezone: true }),
    lastTickAt: timestamp('last_tick_at', { withTimezone: true }),
    parcelsUsed: integer('parcels_used').notNull().default(0),
    reducedSeconds: integer('reduced_seconds').notNull().default(0),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    // Um projeto não encerrado por tecnologia.
    uniqueIndex('research_projects_open_uq')
      .on(t.technologyId)
      .where(sql`${t.status} in ('fila','ativo','suspenso')`),
    index('research_projects_status_idx').on(t.status, t.fundedAt),
  ],
);

/** Todo PP que entra, em milésimos de PP. Só inserção. Nunca sai do projeto. */
export const researchPpEvents = pgTable(
  'research_pp_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => researchProjects.id),
    source: text('source', { enum: ['passivo', 'ativo'] }).notNull(),
    facilityId: uuid('facility_id').references(() => researchFacilities.id),
    userId: uuid('user_id').references(() => users.id),
    ppMilli: bigint('pp_milli', { mode: 'number' }).notNull(),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('research_pp_events_project_idx').on(t.projectId)],
);

/** Tecnologias desbloqueadas: só inserção. */
export const unlockedTechnologies = pgTable('unlocked_technologies', {
  technologyId: text('technology_id')
    .primaryKey()
    .references(() => technologies.id),
  projectId: uuid('project_id')
    .notNull()
    .references(() => researchProjects.id),
  unlockedAt: timestamp('unlocked_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

// ───────────── Carreiras e XP (Fase 4c, doc 21) ─────────────

/** Banco de perguntas das carreiras: Quiz Profissional, admissão e promoção. */
export const careerQuestions = pgTable(
  'career_questions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    career: text('career').notNull(),
    question: text('question').notNull(),
    options: jsonb('options').$type<string[]>().notNull(),
    /** Índice da alternativa correta (0–3) na ordem gravada. */
    correct: integer('correct').notNull().default(0),
    explanation: text('explanation').notNull().default(''),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('career_questions_career_idx').on(t.career, t.active)],
);

/** Quem está em cada carreira. Uma linha por cidadão e carreira. */
export const careerMembers = pgTable(
  'career_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    career: text('career').notNull(),
    /** Índice da patente (0–4). */
    rank: integer('rank').notNull().default(0),
    status: text('status', { enum: ['ativo', 'licenca', 'saiu'] })
      .notNull()
      .default('ativo'),
    joinedAt: timestamp('joined_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    rankSince: timestamp('rank_since', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    /** Cumpriu tudo para a próxima patente e espera uma vaga desde este momento. */
    qualifiedAt: timestamp('qualified_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [uniqueIndex('career_members_user_career_uq').on(t.userId, t.career)],
);

/**
 * Quem servia numa carreira encerrada (doc 57, etapa 2). Guarda a patente e o salário do momento e, quando
 * a pessoa escolhe, a carreira civil que recebeu o XP. Uma linha por carreira encerrada: a troca é única.
 */
export const careerChanges = pgTable(
  'career_changes',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    fromCareer: text('from_career').notNull(),
    rank: integer('rank').notNull(),
    /** Salário garantido por dia até a nova patente pagar mais. Zero para quem não recebia. */
    keepCents: bigint('keep_cents', { mode: 'number' }).notNull().default(0),
    toCareer: text('to_career'),
    xp: integer('xp'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    chosenAt: timestamp('chosen_at', { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.fromCareer] }),
    check(
      'career_changes_chosen',
      sql`(${t.toCareer} is null) = (${t.chosenAt} is null) and (${t.toCareer} is null) = (${t.xp} is null)`,
    ),
  ],
);

/** Tentativas de prova de admissão e exame de promoção. Só inserção. */
export const careerExamAttempts = pgTable(
  'career_exam_attempts',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    career: text('career').notNull(),
    kind: text('kind', { enum: ['admissao', 'promocao'] }).notNull(),
    score: integer('score').notNull(),
    passed: boolean('passed').notNull(),
    sessionId: uuid('session_id'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('career_exam_attempts_idx').on(t.userId, t.career, t.kind, t.createdAt)],
);

/** Todo XP ganho. Só inserção; XP não se compra nem sai. */
export const xpEvents = pgTable(
  'xp_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    career: text('career').notNull(),
    source: text('source', {
      enum: ['quiz', 'trabalho', 'biblioteca', 'projeto', 'militar', 'troca'],
    }).notNull(),
    xp: integer('xp').notNull(),
    day: date('day').notNull(),
    description: text('description').notNull().default(''),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('xp_events_user_idx').on(t.userId, t.career, t.day)],
);

/** Acervo da Biblioteca: leitura ou artigo com uma pergunta de compreensão (a alternativa 0 é a certa). */
export const libraryItems = pgTable(
  'library_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    career: text('career').notNull(),
    kind: text('kind', { enum: ['leitura', 'artigo', 'exercicio', 'material', 'modulo'] }).notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    question: text('question').notNull(),
    options: jsonb('options').$type<string[]>().notNull(),
    correct: integer('correct').notNull().default(0),
    explanation: text('explanation').notNull().default(''),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('library_items_career_idx').on(t.career, t.active)],
);

/** Progresso de cada cidadão em cada conteúdo: abrir marca o relógio; concluir dá XP uma vez só. */
export const libraryProgress = pgTable(
  'library_progress',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    itemId: uuid('item_id')
      .notNull()
      .references(() => libraryItems.id),
    openedAt: timestamp('opened_at', { withTimezone: true }).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [uniqueIndex('library_progress_user_item_uq').on(t.userId, t.itemId)],
);

/** Missões profissionais cumpridas (uma por missão e por dia). Só inserção. */
export const missionClaims = pgTable(
  'mission_claims',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    career: text('career').notNull(),
    missionId: text('mission_id').notNull(),
    day: date('day').notNull(),
    xpGranted: integer('xp_granted').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex('mission_claims_uq').on(t.userId, t.missionId, t.day),
    index('mission_claims_user_idx').on(t.userId, t.career, t.createdAt),
  ],
);

// ───────────── SNPP: Participação Popular (Fase 4d, doc 23) ─────────────

/** Ciclo de votação em duas etapas: 1) aprovar ou rejeitar; 2) ordenar os aprovados. */
export const snppCycles = pgTable(
  'snpp_cycles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    status: text('status', { enum: ['rascunho', 'etapa1', 'etapa2', 'encerrado', 'cancelado'] }).notNull(),
    stage1Days: integer('stage1_days').notNull(),
    stage2Days: integer('stage2_days').notNull(),
    stage1EndsAt: timestamp('stage1_ends_at', { withTimezone: true }),
    stage2EndsAt: timestamp('stage2_ends_at', { withTimezone: true }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => [index('snpp_cycles_status_idx').on(t.status)],
);

/** Proposta de um ciclo, com a análise técnica, jurídica e orçamentária anotada antes da votação. */
export const snppProposals = pgTable(
  'snpp_proposals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cycleId: uuid('cycle_id')
      .notNull()
      .references(() => snppCycles.id),
    title: text('title').notNull(),
    summary: text('summary').notNull().default(''),
    category: text('category').notNull(),
    technologyId: text('technology_id').references(() => technologies.id),
    estCostCents: bigint('est_cost_cents', { mode: 'number' }).notNull().default(0),
    techAnalysis: text('tech_analysis').notNull().default(''),
    legalAnalysis: text('legal_analysis').notNull().default(''),
    budgetAnalysis: text('budget_analysis').notNull().default(''),
    status: text('status', {
      enum: ['analise', 'votacao', 'aprovado', 'rejeitado', 'executado'],
    })
      .notNull()
      .default('analise'),
    /** Resultado da etapa 1 (preenchido só no fechamento). */
    votesYes: integer('votes_yes'),
    votesNo: integer('votes_no'),
    votesBlank: integer('votes_blank'),
    /** Resultado da etapa 2: pontos de prioridade e posição na fila de execução. */
    priorityPoints: integer('priority_points'),
    priorityRank: integer('priority_rank'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('snpp_proposals_cycle_idx').on(t.cycleId),
    index('snpp_proposals_tech_idx').on(t.technologyId),
  ],
);

/**
 * Quem votou (e em qual etapa). NUNCA guarda o sentido do voto. Só inserção.
 * Separada das cédulas de propósito: com as duas tabelas não dá para ligar pessoa e voto.
 */
export const snppParticipation = pgTable(
  'snpp_participation',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    cycleId: uuid('cycle_id')
      .notNull()
      .references(() => snppCycles.id),
    stage: integer('stage').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [uniqueIndex('snpp_participation_uq').on(t.cycleId, t.stage, t.userId)],
);

/**
 * Cédulas anônimas: sem `user_id` e sem horário, com id aleatório (nada que ordene ou cruze
 * com a participação). Etapa 1: `choice` por proposta. Etapa 2: `rank` por proposta. Só inserção.
 */
export const snppBallots = pgTable(
  'snpp_ballots',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cycleId: uuid('cycle_id')
      .notNull()
      .references(() => snppCycles.id),
    stage: integer('stage').notNull(),
    proposalId: uuid('proposal_id')
      .notNull()
      .references(() => snppProposals.id),
    choice: text('choice', { enum: ['sim', 'nao', 'branco'] }),
    rank: integer('rank'),
  },
  (t) => [index('snpp_ballots_cycle_idx').on(t.cycleId, t.stage, t.proposalId)],
);

// ───────────── Justiça cívica: SARC e SRR (Fase 4b, doc 24) ─────────────

/** Catálogo de infrações tipificadas. Só se pune conduta que está aqui (legalidade). */
export const infractionTypes = pgTable('infraction_types', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  /** Categoria I a V (1 a 5). */
  category: integer('category').notNull(),
  /** 'sarc' (conduta cívica, indicador ILC) ou 'sift' (conformidade fiscal, indicador ICF). */
  system: text('system', { enum: ['sarc', 'sift'] })
    .notNull()
    .default('sarc'),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

/** Caso do SARC: notificação, defesa, decisão fundamentada e, se for o caso, regularização. */
export const civicCases = pgTable(
  'civic_cases',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    typeId: text('type_id')
      .notNull()
      .references(() => infractionTypes.id),
    category: integer('category').notNull(),
    system: text('system', { enum: ['sarc', 'sift'] })
      .notNull()
      .default('sarc'),
    status: text('status', { enum: ['aberto', 'defendido', 'decidido', 'revertido', 'arquivado'] }).notNull(),
    evidence: text('evidence').notNull(),
    openedBy: uuid('opened_by')
      .notNull()
      .references(() => users.id),
    openedAt: timestamp('opened_at', { withTimezone: true }).notNull(),
    defenseDeadline: timestamp('defense_deadline', { withTimezone: true }).notNull(),
    defense: text('defense'),
    defendedAt: timestamp('defended_at', { withTimezone: true }),
    outcome: text('outcome', { enum: ['advertencia', 'penalidade'] }),
    decision: text('decision'),
    decidedBy: uuid('decided_by').references(() => users.id),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    /** 1ª (orientação), 2ª (reincidência) ou 3ª (final) advertência equivalente. */
    warningNumber: integer('warning_number'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    /** Pontos de ILC hoje retirados por este caso (cai com restituição parcial). */
    pointsApplied: integer('points_applied').notNull().default(0),
    regularizedAt: timestamp('regularized_at', { withTimezone: true }),
    regularizationNote: text('regularization_note'),
    rehabilitatedAt: timestamp('rehabilitated_at', { withTimezone: true }),
  },
  (t) => [index('civic_cases_user_idx').on(t.userId, t.status), index('civic_cases_status_idx').on(t.status)],
);

/** Movimentos de ILC: perda, restituição e reabilitação. Só inserção; o ILC é 100 + a soma. */
export const civicEvents = pgTable(
  'civic_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    caseId: uuid('case_id')
      .notNull()
      .references(() => civicCases.id),
    kind: text('kind', { enum: ['penalidade', 'restituicao', 'reabilitacao'] }).notNull(),
    /** Com sinal: penalidade negativa, restituição e reabilitação positivas. */
    points: integer('points').notNull(),
    note: text('note').notNull().default(''),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('civic_events_user_idx').on(t.userId)],
);

/** Recurso ao SRR. O julgador nunca é quem abriu nem quem decidiu o caso. */
export const civicAppeals = pgTable(
  'civic_appeals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    caseId: uuid('case_id')
      .notNull()
      .references(() => civicCases.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    kind: text('kind', { enum: ['advertencia', 'perda_pontos', 'novas_provas'] }).notNull(),
    text: text('text').notNull(),
    status: text('status', { enum: ['aberto', 'decidido'] }).notNull(),
    outcome: text('outcome', { enum: ['deferido', 'parcial', 'indeferido', 'reaberto'] }),
    decision: text('decision'),
    partialPoints: integer('partial_points'),
    decidedBy: uuid('decided_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => [
    // Um recurso aberto por caso: o efeito suspensivo vale enquanto ele existir.
    uniqueIndex('civic_appeals_open_uq')
      .on(t.caseId)
      .where(sql`${t.status} = 'aberto'`),
    index('civic_appeals_status_idx').on(t.status),
  ],
);

// ───────────── Homologação: indicações ao SRMC (Fase 4a, doc 25) ─────────────

/**
 * Indicação automática dos maiores contribuintes de uma pesquisa concluída. Sempre depende de
 * homologação humana; o PMC nunca é concedido por aqui (o SRMC, ainda não construído, é quem concede).
 */
export const researchNominations = pgTable(
  'research_nominations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => researchProjects.id),
    technologyId: text('technology_id')
      .notNull()
      .references(() => technologies.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    /** PP ativo que o cidadão deu ao projeto, em milésimos. */
    contributionPpMilli: bigint('contribution_pp_milli', { mode: 'number' }).notNull(),
    rank: integer('rank').notNull(),
    status: text('status', { enum: ['pendente', 'homologada', 'rejeitada'] }).notNull(),
    decidedBy: uuid('decided_by').references(() => users.id),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex('research_nominations_uq').on(t.projectId, t.userId),
    index('research_nominations_status_idx').on(t.status),
  ],
);

// ───────────── SRMC: mérito cívico e PMC (Fase 4b, doc 26) ─────────────

export const MERIT_AREAS = [
  'social',
  'bravura',
  'cientifico',
  'educacional',
  'profissional',
  'ambiental',
  'desportivo',
] as const;

/** Indicação de mérito feita por um cidadão (para si ou para outro). Vai para a Homologação. */
export const meritNominations = pgTable(
  'merit_nominations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomineeId: uuid('nominee_id')
      .notNull()
      .references(() => users.id),
    nominatorId: uuid('nominator_id')
      .notNull()
      .references(() => users.id),
    area: text('area', { enum: MERIT_AREAS }).notNull(),
    suggestedCategory: integer('suggested_category').notNull(),
    justification: text('justification').notNull(),
    status: text('status', { enum: ['pendente', 'homologada', 'rejeitada'] }).notNull(),
    decidedBy: uuid('decided_by').references(() => users.id),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('merit_nominations_status_idx').on(t.status),
    index('merit_nominations_nominee_idx').on(t.nomineeId),
  ],
);

/**
 * Méritos concedidos. Só inserção. O PMC do cidadão é a soma de `pmc`; nunca diminui, não se
 * compra, vende, transfere nem converte em Đ. `source_key` evita conceder duas vezes a mesma indicação.
 */
export const meritAwards = pgTable(
  'merit_awards',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    area: text('area', { enum: MERIT_AREAS }).notNull(),
    category: integer('category').notNull(),
    pmc: integer('pmc').notNull(),
    title: text('title').notNull(),
    sourceKey: text('source_key').notNull().unique(),
    grantedBy: uuid('granted_by')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('merit_awards_user_idx').on(t.userId)],
);

// ───────────────────────────── Fase 3: Feed dos cidadãos (doc 28) ─────────────────────────────

/** Publicação do cidadão. Nunca é apagada: a moderação só muda o status. */
export const feedPosts = pgTable(
  'feed_posts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Vazio só nas publicações automáticas do governo (`auto_key`). */
    authorId: uuid('author_id').references(() => users.id),
    body: text('body').notNull(),
    imageKey: text('image_key'),
    /** Moldura da mídia (`FEED_ASPECTS`). A foto entra inteira, a não ser que o autor a corte. */
    aspect: text('aspect').notNull().default('1:1'),
    /** Publicação oficial: id do ministério (autor é o admin que publicou). */
    ministry: text('ministry'),
    /** Publicação automática (doc 57): do que ela trata, uma vez só. Fica mesmo depois de removida. */
    autoKey: text('auto_key').unique('feed_posts_auto_uq'),
    /** Conquista mostrada na publicação (id da medalha), conferida pelo servidor. */
    medal: text('medal'),
    /** Pessoas citadas com @ (id e nome como foi escrito). */
    mentions: jsonb('mentions').$type<{ userId: string; name: string }[]>().notNull().default([]),
    /** Textos por cima da mídia (`overlaySchema`). */
    overlays: jsonb('overlays').$type<FeedOverlay[]>().notNull().default([]),
    status: text('status', { enum: ['publicado', 'removido'] })
      .notNull()
      .default('publicado'),
    removedReason: text('removed_reason'),
    /** Última vez que o autor mudou a legenda. O texto anterior fica na auditoria. */
    editedAt: timestamp('edited_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('feed_posts_created_idx').on(t.createdAt, t.id),
    index('feed_posts_author_idx').on(t.authorId, t.createdAt),
    check(
      'feed_posts_author_ck',
      sql`${t.authorId} is not null or (${t.autoKey} is not null and ${t.ministry} is not null)`,
    ),
    // Uma publicação no ar por medalha.
    uniqueIndex('feed_posts_medal_uq')
      .on(t.authorId, t.medal)
      .where(sql`${t.medal} is not null and ${t.status} = 'publicado'`),
  ],
);

export const feedLikes = pgTable(
  'feed_likes',
  {
    postId: uuid('post_id')
      .notNull()
      .references(() => feedPosts.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [uniqueIndex('feed_likes_uq').on(t.postId, t.userId)],
);

export const feedComments = pgTable(
  'feed_comments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    postId: uuid('post_id')
      .notNull()
      .references(() => feedPosts.id),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id),
    body: text('body').notNull(),
    /** Pessoas citadas com @ (id e nome como foi escrito). */
    mentions: jsonb('mentions').$type<{ userId: string; name: string }[]>().notNull().default([]),
    status: text('status', { enum: ['publicado', 'removido'] })
      .notNull()
      .default('publicado'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('feed_comments_post_idx').on(t.postId, t.createdAt),
    index('feed_comments_author_idx').on(t.authorId, t.createdAt),
  ],
);

/** Denúncia de publicação ou comentário. Uma por pessoa e alvo. */
export const feedReports = pgTable(
  'feed_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    targetType: text('target_type', { enum: ['post', 'comment', 'story'] }).notNull(),
    targetId: uuid('target_id').notNull(),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => users.id),
    reason: text('reason').notNull(),
    status: text('status', { enum: ['aberta', 'procedente', 'improcedente'] })
      .notNull()
      .default('aberta'),
    decidedBy: uuid('decided_by').references(() => users.id),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    note: text('note'),
    caseId: uuid('case_id').references(() => civicCases.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex('feed_reports_uq').on(t.targetType, t.targetId, t.reporterId),
    index('feed_reports_status_idx').on(t.status, t.targetType, t.targetId),
  ],
);

/** Story de 24 h: some do feed ao expirar, mas a linha fica (moderação e auditoria). */
export const feedStories = pgTable(
  'feed_stories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id),
    body: text('body').notNull().default(''),
    imageKey: text('image_key'),
    aspect: text('aspect').notNull().default('16:9'),
    /** Pessoas citadas com @ (id e nome como foi escrito). */
    mentions: jsonb('mentions').$type<{ userId: string; name: string }[]>().notNull().default([]),
    /** Textos por cima da mídia (`overlaySchema`). */
    overlays: jsonb('overlays').$type<FeedOverlay[]>().notNull().default([]),
    /** Fundo do story sem foto (`STORY_BGS`). */
    bg: text('bg'),
    poll: jsonb('poll').$type<StoryPoll>(),
    status: text('status', { enum: ['publicado', 'removido'] })
      .notNull()
      .default('publicado'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('feed_stories_exp_idx').on(t.expiresAt, t.authorId)],
);

/** Quem viu cada story (só o autor lê a lista), com a curtida e o voto na enquete. */
export const feedStoryViews = pgTable(
  'feed_story_views',
  {
    storyId: uuid('story_id')
      .notNull()
      .references(() => feedStories.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    liked: boolean('liked').notNull().default(false),
    /** Resposta da enquete: 0 ou 1. Não muda depois de dada. */
    vote: integer('vote'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [primaryKey({ columns: [t.storyId, t.userId] })],
);

/** Avisos de curtida e comentário nas publicações da pessoa. */
export const feedNotifications = pgTable(
  'feed_notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    kind: text('kind', { enum: ['curtida', 'comentario', 'seguidor', 'mencao'] }).notNull(),
    /** Nulo no aviso de novo seguidor. */
    postId: uuid('post_id').references(() => feedPosts.id),
    /** Menção feita num story. */
    storyId: uuid('story_id').references(() => feedStories.id),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (t) => [
    index('feed_notif_user_idx').on(t.userId, t.readAt, t.createdAt),
    uniqueIndex('feed_notif_like_uq')
      .on(t.userId, t.postId, t.actorId)
      .where(sql`${t.kind} = 'curtida'`),
    uniqueIndex('feed_notif_follow_uq')
      .on(t.userId, t.actorId)
      .where(sql`${t.kind} = 'seguidor'`),
  ],
);

/** Quem segue quem no Feed. Só muda o que aparece na aba Seguindo; não pontua nada. */
export const feedFollows = pgTable(
  'feed_follows',
  {
    followerId: uuid('follower_id')
      .notNull()
      .references(() => users.id),
    followedId: uuid('followed_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    primaryKey({ columns: [t.followerId, t.followedId] }),
    index('feed_follows_followed_idx').on(t.followedId),
    check('feed_follows_self', sql`${t.followerId} <> ${t.followedId}`),
  ],
);

// ───────────────────────────── Jogos com mapa de fases (docs 55 e 56) ─────────────────────────────

/**
 * Volta no mapa e ajudas guardadas, por jogo. O que cada ajuda faz é do jogo (`FEIRA_HELPS`,
 * `BALOES_HELPS`). Recomeçar o mapa sobe a volta e não mexe nas ajudas.
 */
export const phasePlayers = pgTable(
  'phase_players',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    game: text('game').notNull(),
    round: integer('round').notNull().default(1),
    helpA: integer('help_a').notNull().default(1),
    helpB: integer('help_b').notNull().default(1),
    helpC: integer('help_c').notNull().default(1),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.game] }),
    check(
      'phase_players_range',
      sql`${t.round} >= 1 and ${t.helpA} >= 0 and ${t.helpB} >= 0 and ${t.helpC} >= 0`,
    ),
  ],
);

/** Melhor resultado de cada fase vencida, por jogo e volta. Só estrelas e pontos: nada aqui vale Đ. */
export const phaseWins = pgTable(
  'phase_wins',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    game: text('game').notNull(),
    round: integer('round').notNull(),
    phase: integer('phase').notNull(),
    stars: integer('stars').notNull(),
    points: integer('points').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.game, t.round, t.phase] }),
    check('phase_wins_stars', sql`${t.stars} between 1 and 3`),
  ],
);

// ───────────────────────────── Copa Nacional de Inteligência (doc 31) ─────────────────────────────

/** Edição da Copa. Os prêmios são copiados da Configuração na abertura: o anunciado é o que vale. */
export const copaEditions = pgTable(
  'copa_editions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    number: integer('number').notNull().unique(),
    status: text('status', { enum: ['aberta', 'apuracao', 'encerrada', 'anulada'] }).notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    prizes: jsonb('prizes').$type<{ cents: number; pmc: number }[]>().notNull(),
    minHitsPct: integer('min_hits_pct').notNull(),
    /** Nulo quando a edição abriu sozinha, pelo intervalo. */
    openedBy: uuid('opened_by').references(() => users.id),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    decidedBy: uuid('decided_by').references(() => users.id),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    note: text('note').notNull().default(''),
  },
  (t) => [
    uniqueIndex('copa_editions_open_uq')
      .on(t.status)
      .where(sql`${t.status} = 'aberta'`),
  ],
);

/** Participação: uma prova por cidadão e edição. A linha nasce quando a prova começa. */
export const copaEntries = pgTable(
  'copa_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    editionId: uuid('edition_id')
      .notNull()
      .references(() => copaEditions.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    /** Falso para admins, que têm acesso ao gabarito: jogam fora da classificação. */
    eligible: boolean('eligible').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    hits: integer('hits'),
    durationMs: integer('duration_ms'),
    /** Correção comentada, mostrada só depois que a edição fecha. */
    review: jsonb('review'),
    rank: integer('rank'),
    prizeCents: bigint('prize_cents', { mode: 'number' }).notNull().default(0),
    prizePmc: integer('prize_pmc').notNull().default(0),
  },
  (t) => [
    uniqueIndex('copa_entries_edition_user_uq').on(t.editionId, t.userId),
    index('copa_entries_rank_idx').on(t.editionId, t.rank),
  ],
);

// ───────────────────────────── Projetos nacionais (doc 32) ─────────────────────────────

/** Obra coletiva de uma carreira (ou de todas), criada por um admin ou vinda de uma proposta do SNPP. */
export const nationalProjects = pgTable(
  'national_projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    /** Nulo = aberto a todas as carreiras. */
    career: text('career'),
    goal: integer('goal').notNull(),
    done: integer('done').notNull().default(0),
    status: text('status', { enum: ['aberto', 'concluido', 'cancelado'] })
      .notNull()
      .default('aberto'),
    proposalId: uuid('proposal_id').references(() => snppProposals.id),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => [
    index('national_projects_status_idx').on(t.status),
    uniqueIndex('national_projects_proposal_uq')
      .on(t.proposalId)
      .where(sql`${t.status} <> 'cancelado'`),
    check('national_projects_goal', sql`${t.goal} > 0 and ${t.done} between 0 and ${t.goal}`),
  ],
);

/** Um dia de trabalho num projeto: no máximo uma contribuição por cidadão e dia de jogo. Só inserção. */
export const projectContributions = pgTable(
  'project_contributions',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => nationalProjects.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    career: text('career').notNull(),
    day: date('day').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex('project_contributions_user_day_uq').on(t.userId, t.day),
    index('project_contributions_project_idx').on(t.projectId),
  ],
);

// ───────────────────────────── Conflito (Fase 7, doc 33) ─────────────────────────────

/** Estado vivo da guerra: uma linha só, sempre lida com trava. O motor puro fica em `@nd/shared`. */
export const warState = pgTable(
  'war_state',
  {
    id: integer('id').primaryKey().default(1),
    state: jsonb('state').$type<WarState>().notNull(),
    /** Semente da sorte dos combates. Nunca sai do servidor. */
    seed: text('seed').notNull(),
    lastCycleAt: timestamp('last_cycle_at', { withTimezone: true }).notNull(),
  },
  (t) => [check('war_state_single', sql`${t.id} = 1`)],
);

/** Diário da guerra. Só inserção. */
export const warEvents = pgTable(
  'war_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    kind: text('kind').notNull(),
    text: text('text').notNull(),
    province: text('province'),
    at: timestamp('at', { withTimezone: true }).notNull(),
  },
  (t) => [index('war_events_at_idx').on(t.at)],
);

/** Relatório de cada batalha encerrada, ciclo a ciclo. Só inserção. */
export const warBattles = pgTable(
  'war_battles',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    report: jsonb('report').$type<FinishedBattle>().notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('war_battles_ended_idx').on(t.endedAt)],
);

/** Toda ordem dada por uma pessoa. Só inserção. */
export const warOrders = pgTable(
  'war_orders',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    action: text('action').notNull(),
    detail: jsonb('detail').notNull(),
    at: timestamp('at', { withTimezone: true }).notNull(),
  },
  (t) => [index('war_orders_user_idx').on(t.userId, t.at)],
);

/** Serviços militares. O resultado do sorteio só existe quando o tempo termina. */
export const militaryServices = pgTable(
  'military_services',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    service: text('service').notNull(),
    status: text('status', { enum: ['andamento', 'rota', 'sucesso', 'falha'] })
      .notNull()
      .default('andamento'),
    /** Duração, XP, chance e hospital valendo no momento em que o serviço começou. */
    terms: jsonb('terms').$type<ServiceTerms>().notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    /** Início do desafio de rota (serviços de risco): começa uma vez só. */
    routeAt: timestamp('route_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    /** Dia de jogo em que foi cumprido (sequência, missão e operação da semana). */
    day: date('day'),
    hospitalUntil: timestamp('hospital_until', { withTimezone: true }),
    xpGranted: integer('xp_granted').notNull().default(0),
  },
  (t) => [
    uniqueIndex('military_services_open_uq')
      .on(t.userId)
      .where(sql`${t.status} in ('andamento', 'rota')`),
    index('military_services_user_idx').on(t.userId, t.finishedAt),
    index('military_services_day_idx').on(t.day),
  ],
);

/** Habilidades militares aprendidas. Só inserção: o que se aprende não se perde. */
export const militarySkills = pgTable(
  'military_skills',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    skill: text('skill').notNull(),
    at: timestamp('at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.skill] })],
);

/** Habilidades das carreiras civis aprendidas (doc 34). Só inserção: o que se aprende não se perde. */
export const careerSkills = pgTable(
  'career_skills',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    skill: text('skill').notNull(),
    at: timestamp('at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.skill] })],
);

/** Dias em que cada cidadão usou o app (doc 34): só o dia, para medir quantos voltam. */
export const userDays = pgTable(
  'user_days',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    day: date('day').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] }), index('user_days_day_idx').on(t.day)],
);

/** Esquadrões (doc 34, seção 10): grupos pequenos com meta semanal em comum. */
export const squads = pgTable(
  'squads',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    /** Aberto aparece na lista e qualquer um entra; fechado, só com o código. */
    open: boolean('open').notNull(),
    code: text('code').notNull().unique(),
    leaderId: uuid('leader_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    dissolvedAt: timestamp('dissolved_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('squads_name_uq')
      .on(sql`lower(${t.name})`)
      .where(sql`${t.dissolvedAt} is null`),
  ],
);

/** A chave é a pessoa: ninguém está em dois esquadrões. */
export const squadMembers = pgTable(
  'squad_members',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id),
    squadId: uuid('squad_id')
      .notNull()
      .references(() => squads.id),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('squad_members_squad_idx').on(t.squadId)],
);

/** Dias do plano fechados em favor de um esquadrão. Ficam com ele mesmo que a pessoa saia. */
export const squadDays = pgTable(
  'squad_days',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    day: date('day').notNull(),
    squadId: uuid('squad_id')
      .notNull()
      .references(() => squads.id),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] }), index('squad_days_squad_idx').on(t.squadId, t.day)],
);

// ───────────── Avisos no celular (doc 36) ─────────────

/** Aparelho que aceitou avisos. `token` é o do Firebase (app) ou o endereço do Web Push (web). Nunca vai para o log. */
export const pushDevices = pgTable(
  'push_devices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    platform: text('platform', { enum: ['app', 'web'] }).notNull(),
    token: text('token').notNull().unique(),
    p256dh: text('p256dh'),
    auth: text('auth'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    seenAt: timestamp('seen_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('push_devices_user_idx').on(t.userId),
    check(
      'push_devices_web_keys',
      sql`${t.platform} = 'app' or (${t.p256dh} is not null and ${t.auth} is not null)`,
    ),
  ],
);

/** Assuntos que a pessoa desligou. Sem linha: todos ligados. */
export const pushPrefs = pgTable('push_prefs', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id),
  /** Nulo: a pessoa ainda não escolheu assuntos, valem os que nascem desligados. */
  off: text('off').array(),
  /** Ligou os avisos e não desligou. É da conta: sobrevive ao aparelho que perdeu o registro (doc 36). */
  wanted: boolean('wanted').notNull().default(false),
});

/** Fila de avisos. A chave impede o mesmo aviso de sair duas vezes. */
/** Eventos da Democracia (doc 37). */
export const democracyEvents = pgTable(
  'democracy_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    location: text('location').notNull(),
    category: text('category', {
      enum: ['civico', 'cultural', 'politico', 'comunitario', 'educacional', 'ambiental'],
    }).notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    maxParticipants: integer('max_participants'),
    url: text('url'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    /** Última mudança de data ou local: avisa os inscritos. */
    movedAt: timestamp('moved_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelReason: text('cancel_reason'),
  },
  (t) => [index('democracy_events_starts_idx').on(t.startsAt)],
);

export const democracyEventParticipants = pgTable(
  'democracy_event_participants',
  {
    eventId: uuid('event_id')
      .notNull()
      .references(() => democracyEvents.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.eventId, t.userId] }),
    index('democracy_event_participants_user_idx').on(t.userId),
  ],
);

export const democracyEventCalls = pgTable(
  'democracy_event_calls',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => democracyEvents.id),
    text: text('text').notNull(),
    toGroup: boolean('to_group').notNull(),
    status: text('status', { enum: ['enviando', 'enviada', 'falhou'] }).notNull(),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('democracy_event_calls_event_idx').on(t.eventId, t.createdAt)],
);

export const pushOutbox = pgTable(
  'push_outbox',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    topic: text('topic').notNull(),
    key: text('key').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    route: text('route').notNull(),
    status: text('status', { enum: ['pendente', 'enviado', 'agrupado', 'descartado'] })
      .notNull()
      .default('pendente'),
    attempts: integer('attempts').notNull().default(0),
    /** Quando o fato aconteceu (não quando entrou na fila). */
    at: timestamp('at', { withTimezone: true }).notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('push_outbox_user_key_uq').on(t.userId, t.key),
    index('push_outbox_pending_idx')
      .on(t.at)
      .where(sql`${t.status} = 'pendente'`),
    index('push_outbox_sent_idx').on(t.userId, t.sentAt),
  ],
);

/** Bilhete de uso único para entrar no serviço de salas (doc 39). Só o resumo do bilhete fica guardado. */
export const spyTickets = pgTable(
  'spy_tickets',
  {
    hash: text('hash').primaryKey(),
    /** Cidadão, ou então uma pessoa de fora com link de teste (`guestId` e `guestName`). */
    userId: uuid('user_id').references(() => users.id),
    guestId: text('guest_id'),
    guestName: text('guest_name'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('spy_tickets_expires_idx').on(t.expiresAt),
    check('spy_tickets_who', sql`(${t.userId} is null) <> (${t.guestId} is null)`),
  ],
);

/** Link de teste do jogo dos espiões: entra nas salas sem conta, e em mais nada. Só o resumo fica guardado. */
export const spyTestLinks = pgTable('spy_test_links', {
  id: uuid('id').primaryKey().defaultRandom(),
  hash: text('hash').notNull().unique(),
  label: text('label').notNull(),
  createdBy: uuid('created_by')
    .notNull()
    .references(() => users.id),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

/** Partidas terminadas dos Infiltrados (doc 39). A conversa e os votos não são guardados. */
export const spyMatches = pgTable('spy_matches', {
  id: uuid('id').primaryKey(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
  winner: text('winner').notNull(),
  why: text('why').notNull(),
  people: integer('people').notNull(),
  test: boolean('test').notNull(),
});
/** O que cada cidadão fez e recebeu. Sem update: a linha nasce com o prêmio decidido. */
export const spyPlayers = pgTable(
  'spy_players',
  {
    matchId: uuid('match_id')
      .notNull()
      .references(() => spyMatches.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    day: date('day').notNull(),
    role: text('role').notNull(),
    won: boolean('won').notNull(),
    accelerators: integer('accelerators').notNull(),
    grantedCents: bigint('granted_cents', { mode: 'number' }).notNull(),
    note: text('note'),
  },
  (t) => [
    primaryKey({ columns: [t.matchId, t.userId] }),
    index('spy_players_user_day_idx').on(t.userId, t.day),
  ],
);

/** Aparência do guarda nos Infiltrados. Só aparência: o que está liberado se calcula das partidas. */
export const spyLooks = pgTable('spy_looks', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id),
  uniform: text('uniform').notNull(),
  /** Escolha única de antes da 0047. Só leitura: vale enquanto `items` está vazio. */
  accessory: text('accessory').notNull().default('nenhum'),
  /** Pintura, cabeça, rosto, costas e companhia (`LOOK_PARTS`). */
  items: jsonb('items').$type<Record<string, string>>(),
  /** Número e cor preferidos. */
  seat: integer('seat'),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

/** Denúncia feita na sala. É o único caso em que um trecho da conversa sai da memória. */
export const spyAbuse = pgTable(
  'spy_abuse',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => users.id),
    targetId: uuid('target_id')
      .notNull()
      .references(() => users.id),
    /** Sem referência: a denúncia pode chegar antes de a partida acabar. */
    matchId: uuid('match_id'),
    reason: text('reason').notNull(),
    excerpt: jsonb('excerpt').$type<{ who: string; text: string; target: boolean }[]>().notNull(),
    status: text('status', { enum: ['aberta', 'procedente', 'improcedente'] })
      .notNull()
      .default('aberta'),
    decidedBy: uuid('decided_by').references(() => users.id),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    note: text('note'),
    caseId: uuid('case_id').references(() => civicCases.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('spy_abuse_status_idx').on(t.status, t.createdAt),
    index('spy_abuse_target_idx').on(t.targetId, t.decidedAt),
  ],
);

/** Erros e melhorias relatados por quem testa o jogo, com o que o painel de teste mostrava. */
export const spyReports = pgTable(
  'spy_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id),
    linkId: uuid('link_id').references(() => spyTestLinks.id),
    author: text('author').notNull(),
    kind: text('kind').notNull(),
    text: text('text').notNull(),
    context: jsonb('context').notNull(),
    doneAt: timestamp('done_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index('spy_reports_created_idx').on(t.createdAt), index('spy_reports_link_idx').on(t.linkId)],
);

// ───────────── Pesquisas dos jogadores (docs 40 e 60) e checklist da Alpha (doc 40) ─────────────

/** Respostas do questionário dos jogadores. Só inserção; só a administração lê. */
export const surveyAnswers = pgTable(
  'survey_answers',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    survey: text('survey').notNull(),
    /** Dias de uso da pessoa quando respondeu. */
    usageDays: integer('usage_days').notNull(),
    answers: jsonb('answers').$type<object>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    // Uma resposta por marca de uso: dois envios do mesmo convite não viram duas avaliações.
    uniqueIndex('survey_answers_user_days_uq').on(t.survey, t.userId, t.usageDays),
    index('survey_answers_created_idx').on(t.survey, t.createdAt),
  ],
);

/** Checklist de validação da Alpha. `geral` guarda as observações da avaliação como um todo. */
export const alphaChecks = pgTable('alpha_checks', {
  item: text('item').primaryKey(),
  done: boolean('done').notNull().default(false),
  responsible: text('responsible').notNull().default(''),
  checkedOn: date('checked_on'),
  version: text('version').notNull().default(''),
  notes: text('notes').notNull().default(''),
  updatedBy: uuid('updated_by').references(() => users.id),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

// ───────────────────────────── Bairro vivo (docs 52 e 53) ─────────────────────────────

const townWorkId = () =>
  uuid('work_id')
    .notNull()
    .references((): AnyPgColumn => townWorks.id);

/** Votação que escolhe a próxima obra. Uma aberta por vez. */
export const townPolls = pgTable(
  'town_polls',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Obras em votação, da mais precisa para a menos: é também o desempate. */
    options: jsonb('options').$type<string[]>().notNull(),
    status: text('status', { enum: ['aberta', 'encerrada'] })
      .notNull()
      .default('aberta'),
    winner: text('winner'),
    /** Votos por obra, gravados só no fechamento. */
    result: jsonb('result').$type<Record<string, number>>(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex('town_polls_open_uq')
      .on(t.status)
      .where(sql`${t.status} = 'aberta'`),
  ],
);

/** Quem votou, sem o voto. Só inserção. */
export const townPollVoters = pgTable(
  'town_poll_voters',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    pollId: uuid('poll_id')
      .notNull()
      .references(() => townPolls.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    /** Só o dia: o voto conta no plano do dia, sem a hora que ajudaria a adivinhar a cédula. */
    day: date('day').notNull(),
  },
  (t) => [uniqueIndex('town_poll_voters_uq').on(t.pollId, t.userId)],
);

/** Cédula sem dono e sem hora, como no SNPP (doc 23). Só inserção. */
export const townVotes = pgTable(
  'town_votes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pollId: uuid('poll_id')
      .notNull()
      .references(() => townPolls.id),
    work: text('work').notNull(),
  },
  (t) => [index('town_votes_poll_idx').on(t.pollId)],
);

/** Uma obra do bairro. O pedido, os preços e a verba ficam fixos quando ela abre. */
export const townWorks = pgTable(
  'town_works',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    work: text('work').notNull(),
    /** `verba`: escolhida, à espera de saldo no Ministério da Infraestrutura. */
    status: text('status', { enum: ['verba', 'em_obra', 'concluida', 'cancelada'] })
      .notNull()
      .default('verba'),
    pollId: uuid('poll_id').references(() => townPolls.id),
    /** Habitantes que ela passa a atender. */
    people: integer('people').notNull().default(0),
    needTabua: integer('need_tabua').notNull().default(0),
    needAco: integer('need_aco').notNull().default(0),
    needWork: integer('need_work').notNull().default(0),
    doneTabua: integer('done_tabua').notNull().default(0),
    doneAco: integer('done_aco').notNull().default(0),
    doneWork: integer('done_work').notNull().default(0),
    /** Preço pago por unidade, em milésimos de centavo. */
    priceTabuaMilli: bigint('price_tabua_milli', { mode: 'number' }).notNull().default(0),
    priceAcoMilli: bigint('price_aco_milli', { mode: 'number' }).notNull().default(0),
    budgetCents: bigint('budget_cents', { mode: 'number' }).notNull().default(0),
    paidCents: bigint('paid_cents', { mode: 'number' }).notNull().default(0),
    /** Prédio no mapa. Fica nulo se alguém o tirar; o job põe de volta. */
    worldObjectId: uuid('world_object_id')
      .unique()
      .references(() => worldObjects.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    openedAt: timestamp('opened_at', { withTimezone: true }),
    /** Antes deste momento a obra não termina, mesmo com tudo entregue. */
    readyAt: timestamp('ready_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('town_works_work_uq')
      .on(t.work)
      .where(sql`${t.status} <> 'cancelada'`),
    // Uma obra por vez.
    uniqueIndex('town_works_running_uq')
      .on(sql`(1)`)
      .where(sql`${t.status} in ('verba','em_obra')`),
    check(
      'town_works_done',
      sql`${t.doneTabua} between 0 and ${t.needTabua} and ${t.doneAco} between 0 and ${t.needAco} and ${t.doneWork} between 0 and ${t.needWork}`,
    ),
    check('town_works_paid', sql`${t.paidCents} between 0 and ${t.budgetCents}`),
  ],
);

/** Entrega de material de uma empresa para a obra. Só inserção. */
export const townWorkGifts = pgTable(
  'town_work_gifts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workId: townWorkId(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id),
    product: text('product').notNull(),
    qty: integer('qty').notNull(),
    totalCents: bigint('total_cents', { mode: 'number' }).notNull(),
    taxCents: bigint('tax_cents', { mode: 'number' }).notNull(),
    day: date('day').notNull(),
    /** Vem da tela: repetir o mesmo envio não entrega duas vezes. */
    idempotencyKey: text('idempotency_key').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('town_work_gifts_work_idx').on(t.workId),
    index('town_work_gifts_company_day_idx').on(t.companyId, t.day),
    check('town_work_gifts_qty', sql`${t.qty} > 0`),
  ],
);

/** Um dia de trabalho na obra: no máximo um por cidadão e dia de jogo. Só inserção. */
export const townWorkDays = pgTable(
  'town_work_days',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    workId: townWorkId(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    career: text('career').notNull(),
    day: date('day').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex('town_work_days_user_day_uq').on(t.userId, t.day),
    index('town_work_days_work_idx').on(t.workId),
  ],
);

/** Retrato do bairro no começo de cada dia de jogo: explica a mudança na tela. Só inserção. */
export const townDays = pgTable('town_days', {
  day: date('day').primaryKey(),
  population: integer('population').notNull(),
  /** Valor de cada atributo, de 0 a 100. */
  attributes: jsonb('attributes').$type<Record<string, number>>().notNull(),
  bonusPct: integer('bonus_pct').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

/** Recados da administração nas faixas dos aviões (doc 53, etapa 4). Encerrar não apaga. */
export const townBanners = pgTable(
  'town_banners',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    text: text('text').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id),
  },
  (t) => [index('town_banners_ends_idx').on(t.endsAt)],
);

/**
 * Chamados da cidade, abertos a todos (docs 53, etapa 3, e 57). Só dizem o que aconteceu e onde
 * no mapa: não guardam jogador, casa nem empresa, porque nada disso muda.
 */
export const townIncidents = pgTable(
  'town_incidents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind').notNull(),
    /** Serviço da cidade. A coluna guarda o nome de quando os chamados eram de carreira (doc 53). */
    service: text('career').notNull(),
    /** Casa do mapa onde o chamado aparece e o nome do lugar para o texto. */
    x: integer('x').notNull(),
    y: integer('y').notNull(),
    place: text('place').notNull(),
    status: text('status', { enum: ['aberta', 'resolvida', 'vencida'] })
      .notNull()
      .default('aberta'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    solvedBy: uuid('solved_by').references(() => users.id),
    solvedAt: timestamp('solved_at', { withTimezone: true }),
    /** Dia de jogo em que foi resolvida: os pontos de Segurança valem só nele. */
    solvedDay: date('solved_day'),
  },
  (t) => [
    // Um chamado aberto de cada tipo por vez.
    uniqueIndex('town_incidents_open_uq')
      .on(t.kind)
      .where(sql`${t.status} = 'aberta'`),
    index('town_incidents_career_idx').on(t.service, t.createdAt),
    index('town_incidents_day_idx').on(t.solvedDay),
    check(
      'town_incidents_solved',
      sql`(${t.status} = 'resolvida') = (${t.solvedBy} is not null and ${t.solvedAt} is not null and ${t.solvedDay} is not null)`,
    ),
  ],
);

// ───────────── Porto e trem (doc 53, etapa 6) ─────────────

/** Navios: anunciados na fila, no cais comprando um produto, ou já de partida. */
export const tradeShips = pgTable(
  'trade_ships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Navio ou pedido do aeroporto: o fundo e o limite do dia são os mesmos. */
    via: text('via', { enum: ['navio', 'aviao'] })
      .notNull()
      .default('navio'),
    /** Ordem da fila de cada um. */
    seq: integer('seq').notNull(),
    country: text('country').notNull(),
    product: text('product', { enum: PRODUCT_VALUES }).notNull(),
    days: integer('days').notNull(),
    status: text('status', { enum: ['previsto', 'cais', 'partiu'] })
      .notNull()
      .default('previsto'),
    /** Carga, preço por unidade (milésimos de centavo) e valor ficam fixos quando ele encosta. */
    qty: integer('qty').notNull().default(0),
    loaded: integer('loaded').notNull().default(0),
    priceMilli: bigint('price_milli', { mode: 'number' }).notNull().default(0),
    totalCents: bigint('total_cents', { mode: 'number' }).notNull().default(0),
    paidCents: bigint('paid_cents', { mode: 'number' }).notNull().default(0),
    dockedDay: date('docked_day'),
    dockedAt: timestamp('docked_at', { withTimezone: true }),
    leavesAt: timestamp('leaves_at', { withTimezone: true }),
    leftAt: timestamp('left_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex('trade_ships_seq_uq').on(t.via, t.seq),
    index('trade_ships_status_idx').on(t.status, t.seq),
    index('trade_ships_day_idx').on(t.dockedDay),
    check('trade_ships_loaded', sql`${t.loaded} between 0 and ${t.qty}`),
    check('trade_ships_paid', sql`${t.paidCents} between 0 and ${t.totalCents}`),
  ],
);

/** Embarques pagos na hora pelo fundo de comércio. Só inserção. */
export const exportLoads = pgTable(
  'export_loads',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    shipId: uuid('ship_id')
      .notNull()
      .references(() => tradeShips.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id),
    product: text('product', { enum: PRODUCT_VALUES }).notNull(),
    qty: integer('qty').notNull(),
    totalCents: bigint('total_cents', { mode: 'number' }).notNull(),
    taxCents: bigint('tax_cents', { mode: 'number' }).notNull(),
    via: text('via', { enum: ['mao', 'trem', 'aviao'] }).notNull(),
    day: date('day').notNull(),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index('export_loads_ship_idx').on(t.shipId, t.userId),
    index('export_loads_company_day_idx').on(t.companyId, t.day),
    check('export_loads_qty', sql`${t.qty} > 0`),
  ],
);

/** Viagens que cada empresa marcou no trem e o mínimo que fica no depósito. */
export const trainPlans = pgTable('train_plans', {
  companyId: uuid('company_id')
    .primaryKey()
    .references(() => companies.id),
  hours: jsonb('hours').$type<number[]>().notNull(),
  keepQty: integer('keep_qty').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

/** O que o trem fez em cada viagem marcada: uma linha por empresa, dia e hora. */
export const trainTrips = pgTable(
  'train_trips',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id),
    day: date('day').notNull(),
    hour: integer('hour').notNull(),
    result: text('result', { enum: ['levou', 'sem_navio', 'sem_estoque', 'cheio'] }).notNull(),
    shipId: uuid('ship_id').references(() => tradeShips.id),
    product: text('product', { enum: PRODUCT_VALUES }),
    qty: integer('qty').notNull().default(0),
    netCents: bigint('net_cents', { mode: 'number' }).notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [uniqueIndex('train_trips_uq').on(t.companyId, t.day, t.hour)],
);

/** Enfeites comprados de fora. Cada cidadão tem um de cada; um terreno mostra um por vez. */
export const importedItems = pgTable(
  'imported_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    item: text('item').notNull(),
    priceCents: integer('price_cents').notNull(),
    plotId: uuid('plot_id').references(() => plots.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    uniqueIndex('imported_items_user_uq').on(t.userId, t.item),
    uniqueIndex('imported_items_plot_uq')
      .on(t.plotId)
      .where(sql`${t.plotId} is not null`),
  ],
);

/** Vendas fora do Mercado: material das obras do bairro e carga de navios e aviões. Contam como receita da empresa. */
export const outsideSales = pgView('outside_sales', {
  id: uuid('id').notNull(),
  buyer: text('buyer', { enum: ['obra', 'navio', 'aviao'] }).notNull(),
  userId: uuid('user_id').notNull(),
  companyId: uuid('company_id').notNull(),
  product: text('product').notNull(),
  qty: integer('qty').notNull(),
  totalCents: bigint('total_cents', { mode: 'number' }).notNull(),
  taxCents: bigint('tax_cents', { mode: 'number' }).notNull(),
  day: date('day').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
}).as(sql`
  select id, 'obra' as buyer, user_id, company_id, product, qty, total_cents, tax_cents, day, created_at from town_work_gifts
  union all
  select id, case via when 'aviao' then 'aviao' else 'navio' end as buyer, user_id, company_id, product, qty, total_cents, tax_cents, day, created_at from export_loads`);
