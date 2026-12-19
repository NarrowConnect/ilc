CREATE TABLE "property_tax_statements" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"plot_id" uuid NOT NULL,
	"month" text NOT NULL,
	"purpose" text NOT NULL,
	"base_cents" bigint NOT NULL,
	"bps" integer NOT NULL,
	"due_cents" bigint NOT NULL,
	"paid_cents" bigint NOT NULL,
	"ledger_entry_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "property_tax_statements" ADD CONSTRAINT "property_tax_statements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_tax_statements" ADD CONSTRAINT "property_tax_statements_plot_id_plots_id_fk" FOREIGN KEY ("plot_id") REFERENCES "public"."plots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_tax_statements" ADD CONSTRAINT "property_tax_statements_ledger_entry_id_ledger_entries_id_fk" FOREIGN KEY ("ledger_entry_id") REFERENCES "public"."ledger_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "property_tax_plot_month_uq" ON "property_tax_statements" USING btree ("plot_id","month");--> statement-breakpoint
CREATE INDEX "property_tax_user_idx" ON "property_tax_statements" USING btree ("user_id","month");--> statement-breakpoint
-- Comprovantes do IPI: só inserção (doc 16, F5-9).
CREATE TRIGGER property_tax_statements_append_only
  BEFORE UPDATE OR DELETE ON property_tax_statements
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER property_tax_statements_no_truncate
  BEFORE TRUNCATE ON property_tax_statements
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
