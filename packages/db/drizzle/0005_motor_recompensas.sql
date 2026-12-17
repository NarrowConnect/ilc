CREATE TABLE "activity_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"activity" text NOT NULL,
	"source" text NOT NULL,
	"seed" text NOT NULL,
	"public_state" jsonb NOT NULL,
	"secret_state" jsonb NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"day" date NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"min_finish_at" timestamp with time zone NOT NULL,
	"deadline_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"score" integer,
	"reward_cents" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "activity_sessions_score_range" CHECK ("activity_sessions"."score" is null or ("activity_sessions"."score" between 0 and 100))
);
--> statement-breakpoint
CREATE TABLE "reward_grants" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"source" text NOT NULL,
	"session_id" uuid,
	"requested_cents" bigint NOT NULL,
	"granted_cents" bigint NOT NULL,
	"ledger_entry_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reward_grants_amounts" CHECK ("reward_grants"."granted_cents" >= 0 and "reward_grants"."requested_cents" >= "reward_grants"."granted_cents")
);
--> statement-breakpoint
ALTER TABLE "activity_sessions" ADD CONSTRAINT "activity_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_session_id_activity_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."activity_sessions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_grants" ADD CONSTRAINT "reward_grants_ledger_entry_id_ledger_entries_id_fk" FOREIGN KEY ("ledger_entry_id") REFERENCES "public"."ledger_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_sessions_user_status_idx" ON "activity_sessions" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "activity_sessions_user_day_idx" ON "activity_sessions" USING btree ("user_id","day");--> statement-breakpoint
CREATE UNIQUE INDEX "reward_grants_session_uq" ON "reward_grants" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "reward_grants_user_day_idx" ON "reward_grants" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "reward_grants_day_source_idx" ON "reward_grants" USING btree ("day","source");