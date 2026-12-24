CREATE TABLE "alpha_checks" (
	"item" text PRIMARY KEY NOT NULL,
	"done" boolean DEFAULT false NOT NULL,
	"responsible" text DEFAULT '' NOT NULL,
	"checked_on" date,
	"version" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company_tax_periods" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"company_id" uuid NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"profit_cents" bigint NOT NULL,
	"bps" integer NOT NULL,
	"due_cents" bigint NOT NULL,
	"paid_cents" bigint NOT NULL,
	"ledger_entry_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "income_tax_statements" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"income_cents" bigint NOT NULL,
	"due_cents" bigint NOT NULL,
	"paid_cents" bigint NOT NULL,
	"ledger_entry_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "market_references" (
	"day" date NOT NULL,
	"product" text NOT NULL,
	"price_milli" bigint NOT NULL,
	"trades" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "market_references_product_day_pk" PRIMARY KEY("product","day")
);
--> statement-breakpoint
CREATE TABLE "survey_answers" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"survey" text NOT NULL,
	"usage_days" integer NOT NULL,
	"answers" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "research_projects_open_uq";--> statement-breakpoint
ALTER TABLE "career_members" ADD COLUMN "qualified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "npc_market_trades" ADD COLUMN "unit_price_milli" bigint;--> statement-breakpoint
ALTER TABLE "research_projects" ADD COLUMN "slot" text;--> statement-breakpoint
ALTER TABLE "research_projects" ADD COLUMN "suspended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "alpha_checks" ADD CONSTRAINT "alpha_checks_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_tax_periods" ADD CONSTRAINT "company_tax_periods_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_tax_periods" ADD CONSTRAINT "company_tax_periods_ledger_entry_id_ledger_entries_id_fk" FOREIGN KEY ("ledger_entry_id") REFERENCES "public"."ledger_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "income_tax_statements" ADD CONSTRAINT "income_tax_statements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "income_tax_statements" ADD CONSTRAINT "income_tax_statements_ledger_entry_id_ledger_entries_id_fk" FOREIGN KEY ("ledger_entry_id") REFERENCES "public"."ledger_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "survey_answers" ADD CONSTRAINT "survey_answers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "company_tax_periods_uq" ON "company_tax_periods" USING btree ("company_id","period_start");--> statement-breakpoint
CREATE UNIQUE INDEX "income_tax_statements_uq" ON "income_tax_statements" USING btree ("user_id","period_start");--> statement-breakpoint
CREATE UNIQUE INDEX "survey_answers_user_days_uq" ON "survey_answers" USING btree ("survey","user_id","usage_days");--> statement-breakpoint
CREATE INDEX "survey_answers_created_idx" ON "survey_answers" USING btree ("survey","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "research_projects_open_uq" ON "research_projects" USING btree ("technology_id") WHERE "research_projects"."status" in ('fila','ativo','suspenso');--> statement-breakpoint
-- Fechamentos fiscais, referências de preço e respostas do questionário: só inserção (doc 40).
CREATE TRIGGER company_tax_periods_append_only
  BEFORE UPDATE OR DELETE ON company_tax_periods
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER income_tax_statements_append_only
  BEFORE UPDATE OR DELETE ON income_tax_statements
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER market_references_append_only
  BEFORE UPDATE OR DELETE ON market_references
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER survey_answers_append_only
  BEFORE UPDATE OR DELETE ON survey_answers
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
-- A folha passa a sair só da margem realizada (doc 40, etapa 1): ninguém fica suspenso por falta de caixa.
UPDATE "company_staff" SET "status" = 'ativo', "ended_day" = NULL, "hired_day" = CURRENT_DATE WHERE "status" = 'suspenso';
