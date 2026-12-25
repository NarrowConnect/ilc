ALTER TABLE "companies" ADD COLUMN "auto_waiting_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "company_staff" ADD COLUMN "skills" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "company_staff" ADD COLUMN "swaps" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "production_runs" ADD COLUMN "auto" boolean DEFAULT false NOT NULL;