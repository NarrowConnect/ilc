CREATE TABLE "budget_allocations" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"batch_id" uuid NOT NULL,
	"ministry" text NOT NULL,
	"amount_cents" bigint NOT NULL,
	"bps" integer NOT NULL,
	"ledger_entry_id" bigint,
	"note" text DEFAULT '' NOT NULL,
	"actor_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "public_expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ministry" text NOT NULL,
	"supplier_company_id" uuid NOT NULL,
	"amount_cents" bigint NOT NULL,
	"category" text NOT NULL,
	"description" text NOT NULL,
	"status" text NOT NULL,
	"requested_by" uuid NOT NULL,
	"decided_by" uuid,
	"ledger_entry_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	CONSTRAINT "public_expenses_positive" CHECK ("public_expenses"."amount_cents" > 0)
);
--> statement-breakpoint
ALTER TABLE "budget_allocations" ADD CONSTRAINT "budget_allocations_ledger_entry_id_ledger_entries_id_fk" FOREIGN KEY ("ledger_entry_id") REFERENCES "public"."ledger_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_allocations" ADD CONSTRAINT "budget_allocations_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "public_expenses" ADD CONSTRAINT "public_expenses_supplier_company_id_companies_id_fk" FOREIGN KEY ("supplier_company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "public_expenses" ADD CONSTRAINT "public_expenses_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "public_expenses" ADD CONSTRAINT "public_expenses_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "public_expenses" ADD CONSTRAINT "public_expenses_ledger_entry_id_ledger_entries_id_fk" FOREIGN KEY ("ledger_entry_id") REFERENCES "public"."ledger_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "budget_allocations_ministry_idx" ON "budget_allocations" USING btree ("ministry","created_at");--> statement-breakpoint
CREATE INDEX "public_expenses_ministry_idx" ON "public_expenses" USING btree ("ministry","created_at");--> statement-breakpoint
-- Distribuições do orçamento: só inserção (doc 16, F5-10).
CREATE TRIGGER budget_allocations_append_only
  BEFORE UPDATE OR DELETE ON budget_allocations
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER budget_allocations_no_truncate
  BEFORE TRUNCATE ON budget_allocations
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
