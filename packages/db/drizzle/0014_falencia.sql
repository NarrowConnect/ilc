CREATE TABLE "company_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"company_id" uuid NOT NULL,
	"day" date NOT NULL,
	"kind" text NOT NULL,
	"detail" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN "insolvent_days" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN "recovery_until" date;--> statement-breakpoint
ALTER TABLE "company_events" ADD CONSTRAINT "company_events_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "company_events_company_idx" ON "company_events" USING btree ("company_id","day");--> statement-breakpoint
-- Histórico de falência: só inserção (doc 16, F5-2).
CREATE TRIGGER company_events_append_only
  BEFORE UPDATE OR DELETE ON company_events
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER company_events_no_truncate
  BEFORE TRUNCATE ON company_events
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
