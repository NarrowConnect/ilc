import { sql } from 'drizzle-orm';
import { bigserial, boolean, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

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
