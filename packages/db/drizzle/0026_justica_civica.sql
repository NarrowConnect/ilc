CREATE TABLE "civic_appeals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"text" text NOT NULL,
	"status" text NOT NULL,
	"outcome" text,
	"decision" text,
	"partial_points" integer,
	"decided_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "civic_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type_id" text NOT NULL,
	"category" integer NOT NULL,
	"status" text NOT NULL,
	"evidence" text NOT NULL,
	"opened_by" uuid NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"defense_deadline" timestamp with time zone NOT NULL,
	"defense" text,
	"defended_at" timestamp with time zone,
	"outcome" text,
	"decision" text,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"warning_number" integer,
	"expires_at" timestamp with time zone,
	"points_applied" integer DEFAULT 0 NOT NULL,
	"regularized_at" timestamp with time zone,
	"regularization_note" text,
	"rehabilitated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "civic_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"case_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"points" integer NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "civic_events_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "infraction_types" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"category" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "civic_appeals" ADD CONSTRAINT "civic_appeals_case_id_civic_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."civic_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "civic_appeals" ADD CONSTRAINT "civic_appeals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "civic_appeals" ADD CONSTRAINT "civic_appeals_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "civic_cases" ADD CONSTRAINT "civic_cases_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "civic_cases" ADD CONSTRAINT "civic_cases_type_id_infraction_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."infraction_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "civic_cases" ADD CONSTRAINT "civic_cases_opened_by_users_id_fk" FOREIGN KEY ("opened_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "civic_cases" ADD CONSTRAINT "civic_cases_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "civic_events" ADD CONSTRAINT "civic_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "civic_events" ADD CONSTRAINT "civic_events_case_id_civic_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."civic_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "civic_appeals_open_uq" ON "civic_appeals" USING btree ("case_id") WHERE "civic_appeals"."status" = 'aberto';--> statement-breakpoint
CREATE INDEX "civic_appeals_status_idx" ON "civic_appeals" USING btree ("status");--> statement-breakpoint
CREATE INDEX "civic_cases_user_idx" ON "civic_cases" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "civic_cases_status_idx" ON "civic_cases" USING btree ("status");--> statement-breakpoint
CREATE INDEX "civic_events_user_idx" ON "civic_events" USING btree ("user_id");--> statement-breakpoint
CREATE TRIGGER civic_events_no_update BEFORE UPDATE OR DELETE ON civic_events
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER civic_events_no_truncate BEFORE TRUNCATE ON civic_events
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
