CREATE TABLE "career_exam_attempts" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"career" text NOT NULL,
	"kind" text NOT NULL,
	"score" integer NOT NULL,
	"passed" boolean NOT NULL,
	"session_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "career_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"career" text NOT NULL,
	"rank" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'ativo' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"rank_since" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "career_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"career" text NOT NULL,
	"question" text NOT NULL,
	"options" jsonb NOT NULL,
	"correct" integer DEFAULT 0 NOT NULL,
	"explanation" text DEFAULT '' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "xp_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"career" text NOT NULL,
	"source" text NOT NULL,
	"xp" integer NOT NULL,
	"day" date NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "xp_events_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
ALTER TABLE "career_exam_attempts" ADD CONSTRAINT "career_exam_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "career_members" ADD CONSTRAINT "career_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "xp_events" ADD CONSTRAINT "xp_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "career_exam_attempts_idx" ON "career_exam_attempts" USING btree ("user_id","career","kind","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "career_members_user_career_uq" ON "career_members" USING btree ("user_id","career");--> statement-breakpoint
CREATE INDEX "career_questions_career_idx" ON "career_questions" USING btree ("career","active");--> statement-breakpoint
CREATE INDEX "xp_events_user_idx" ON "xp_events" USING btree ("user_id","career","day");--> statement-breakpoint
CREATE TRIGGER career_exam_attempts_no_update BEFORE UPDATE OR DELETE ON career_exam_attempts
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER career_exam_attempts_no_truncate BEFORE TRUNCATE ON career_exam_attempts
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER xp_events_no_update BEFORE UPDATE OR DELETE ON xp_events
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER xp_events_no_truncate BEFORE TRUNCATE ON xp_events
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
