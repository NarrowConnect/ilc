CREATE TABLE "company_statements" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"company_id" uuid NOT NULL,
	"day" date NOT NULL,
	"revenue_cents" bigint NOT NULL,
	"sales_tax_cents" bigint NOT NULL,
	"inputs_cents" bigint NOT NULL,
	"result_cents" bigint NOT NULL,
	"ile_bps" integer NOT NULL,
	"ile_due_cents" bigint NOT NULL,
	"ile_paid_cents" bigint NOT NULL,
	"ledger_entry_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_statements_paid" CHECK ("company_statements"."ile_paid_cents" >= 0 and "company_statements"."ile_paid_cents" <= "company_statements"."ile_due_cents")
);
--> statement-breakpoint
ALTER TABLE "npc_market_trades" ADD COLUMN "tax_cents" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "company_statements" ADD CONSTRAINT "company_statements_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_statements" ADD CONSTRAINT "company_statements_ledger_entry_id_ledger_entries_id_fk" FOREIGN KEY ("ledger_entry_id") REFERENCES "public"."ledger_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "company_statements_company_day_uq" ON "company_statements" USING btree ("company_id","day");--> statement-breakpoint
CREATE INDEX "npc_market_trades_company_day_idx" ON "npc_market_trades" USING btree ("company_id","day");--> statement-breakpoint
-- Demonstrativo diário: só inserção, como o ledger (doc 15).
CREATE TRIGGER company_statements_append_only
  BEFORE UPDATE OR DELETE ON company_statements
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER company_statements_no_truncate
  BEFORE TRUNCATE ON company_statements
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
