CREATE TABLE "spy_abuse" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_id" uuid NOT NULL,
	"target_id" uuid NOT NULL,
	"match_id" uuid,
	"reason" text NOT NULL,
	"excerpt" jsonb NOT NULL,
	"status" text DEFAULT 'aberta' NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"note" text,
	"case_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "spy_looks" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"uniform" text NOT NULL,
	"accessory" text NOT NULL,
	"seat" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "spy_abuse" ADD CONSTRAINT "spy_abuse_reporter_id_users_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spy_abuse" ADD CONSTRAINT "spy_abuse_target_id_users_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spy_abuse" ADD CONSTRAINT "spy_abuse_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spy_abuse" ADD CONSTRAINT "spy_abuse_case_id_civic_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."civic_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spy_looks" ADD CONSTRAINT "spy_looks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "spy_abuse_status_idx" ON "spy_abuse" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "spy_abuse_target_idx" ON "spy_abuse" USING btree ("target_id","decided_at");