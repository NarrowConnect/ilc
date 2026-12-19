CREATE TABLE "company_staff" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"title" text NOT NULL,
	"daily_wage_cents" integer NOT NULL,
	"status" text DEFAULT 'ativo' NOT NULL,
	"hired_day" date NOT NULL,
	"ended_day" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_staff_wage" CHECK ("company_staff"."daily_wage_cents" >= 0)
);
--> statement-breakpoint
ALTER TABLE "company_statements" ADD COLUMN "salaries_cents" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "company_staff" ADD CONSTRAINT "company_staff_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "company_staff_company_idx" ON "company_staff" USING btree ("company_id","status");