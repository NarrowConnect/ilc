CREATE TABLE "company_stages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"activity" text NOT NULL,
	"status" text NOT NULL,
	"cost_cents" integer DEFAULT 0 NOT NULL,
	"keep_pct" integer DEFAULT 100 NOT NULL,
	"reserved_qty" integer DEFAULT 0 NOT NULL,
	"auto_waiting_since" timestamp with time zone,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ready_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "company_stages_keep" CHECK ("company_stages"."keep_pct" between 0 and 100 and "company_stages"."reserved_qty" >= 0)
);
--> statement-breakpoint
DROP INDEX "production_runs_one_open_uq";--> statement-breakpoint
ALTER TABLE "production_runs" ADD COLUMN "activity" text;--> statement-breakpoint
UPDATE "production_runs" r SET "activity" = c."activity" FROM "companies" c WHERE c."id" = r."company_id";--> statement-breakpoint
ALTER TABLE "production_runs" ALTER COLUMN "activity" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "company_stages" ADD CONSTRAINT "company_stages_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "company_stages_activity_uq" ON "company_stages" USING btree ("company_id","activity");--> statement-breakpoint
CREATE UNIQUE INDEX "company_stages_one_work_uq" ON "company_stages" USING btree ("company_id") WHERE "company_stages"."status" = 'em_obra';--> statement-breakpoint
CREATE INDEX "company_stages_status_ready_idx" ON "company_stages" USING btree ("status","ready_at");--> statement-breakpoint
CREATE UNIQUE INDEX "production_runs_one_open_uq" ON "production_runs" USING btree ("company_id","activity") WHERE "production_runs"."status" = 'em_producao';--> statement-breakpoint
-- Toda empresa de hoje ganha a primeira etapa, com a espera de insumo que já tinha.
INSERT INTO "company_stages" ("company_id", "activity", "status", "auto_waiting_since", "started_at", "ready_at", "completed_at")
SELECT "id", "activity", 'pronta', "auto_waiting_since", "created_at", "created_at", "created_at" FROM "companies";
