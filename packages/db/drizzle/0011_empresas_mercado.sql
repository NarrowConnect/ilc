CREATE TABLE "companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cne" text NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"activity" text NOT NULL,
	"level" integer DEFAULT 1 NOT NULL,
	"account_id" uuid NOT NULL,
	"plot_id" uuid NOT NULL,
	"status" text DEFAULT 'ativa' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "companies_cne_unique" UNIQUE("cne"),
	CONSTRAINT "companies_account_id_unique" UNIQUE("account_id"),
	CONSTRAINT "companies_plot_id_unique" UNIQUE("plot_id"),
	CONSTRAINT "companies_level" CHECK ("companies"."level" >= 1)
);
--> statement-breakpoint
CREATE TABLE "npc_market_trades" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"day" date NOT NULL,
	"company_id" uuid NOT NULL,
	"product" text NOT NULL,
	"side" text NOT NULL,
	"qty" integer NOT NULL,
	"unit_price_cents" integer NOT NULL,
	"total_cents" bigint NOT NULL,
	"ledger_entry_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "npc_market_trades_qty" CHECK ("npc_market_trades"."qty" > 0)
);
--> statement-breakpoint
CREATE TABLE "production_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"input_product" text,
	"input_qty" integer DEFAULT 0 NOT NULL,
	"output_product" text NOT NULL,
	"output_qty" integer NOT NULL,
	"bonus_pct" integer DEFAULT 0 NOT NULL,
	"base_seconds" integer NOT NULL,
	"reduced_seconds" integer DEFAULT 0 NOT NULL,
	"parcels_used" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'em_producao' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finish_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "production_runs_reduction" CHECK ("production_runs"."reduced_seconds" >= 0 and "production_runs"."reduced_seconds" < "production_runs"."base_seconds")
);
--> statement-breakpoint
CREATE TABLE "stock_entries" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"company_id" uuid NOT NULL,
	"product" text NOT NULL,
	"qty" integer NOT NULL,
	"reason" text NOT NULL,
	"ref_type" text,
	"ref_id" text,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_entries_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "stock_entries_qty" CHECK ("stock_entries"."qty" <> 0)
);
--> statement-breakpoint
ALTER TABLE "plots" ADD COLUMN "purpose" text DEFAULT 'residencial' NOT NULL;--> statement-breakpoint
ALTER TABLE "companies" ADD CONSTRAINT "companies_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "companies" ADD CONSTRAINT "companies_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "companies" ADD CONSTRAINT "companies_plot_id_plots_id_fk" FOREIGN KEY ("plot_id") REFERENCES "public"."plots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "npc_market_trades" ADD CONSTRAINT "npc_market_trades_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "npc_market_trades" ADD CONSTRAINT "npc_market_trades_ledger_entry_id_ledger_entries_id_fk" FOREIGN KEY ("ledger_entry_id") REFERENCES "public"."ledger_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "production_runs" ADD CONSTRAINT "production_runs_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_entries" ADD CONSTRAINT "stock_entries_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "companies_owner_idx" ON "companies" USING btree ("owner_user_id");--> statement-breakpoint
CREATE INDEX "npc_market_trades_day_idx" ON "npc_market_trades" USING btree ("day","product","side");--> statement-breakpoint
CREATE UNIQUE INDEX "production_runs_one_open_uq" ON "production_runs" USING btree ("company_id") WHERE "production_runs"."status" = 'em_producao';--> statement-breakpoint
CREATE INDEX "production_runs_status_finish_idx" ON "production_runs" USING btree ("status","finish_at");--> statement-breakpoint
CREATE INDEX "stock_entries_company_idx" ON "stock_entries" USING btree ("company_id","product");--> statement-breakpoint
-- Número do CNE (CNE-000001…), como o plot_no_seq do CNP.
CREATE SEQUENCE IF NOT EXISTS company_no_seq START 1;
--> statement-breakpoint
-- Estoque e operações com o Mercado Nacional são somente inserção (como o ledger).
CREATE TRIGGER stock_entries_append_only
  BEFORE UPDATE OR DELETE ON stock_entries
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER stock_entries_no_truncate
  BEFORE TRUNCATE ON stock_entries
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER npc_market_trades_append_only
  BEFORE UPDATE OR DELETE ON npc_market_trades
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER npc_market_trades_no_truncate
  BEFORE TRUNCATE ON npc_market_trades
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
