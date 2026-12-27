CREATE TABLE "town_days" (
	"day" date PRIMARY KEY NOT NULL,
	"population" integer NOT NULL,
	"attributes" jsonb NOT NULL,
	"bonus_pct" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "town_poll_voters" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"poll_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"day" date NOT NULL
);
--> statement-breakpoint
CREATE TABLE "town_polls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"options" jsonb NOT NULL,
	"status" text DEFAULT 'aberta' NOT NULL,
	"winner" text,
	"result" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "town_votes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"poll_id" uuid NOT NULL,
	"work" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "town_work_days" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"work_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"career" text NOT NULL,
	"day" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "town_work_gifts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"work_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"product" text NOT NULL,
	"qty" integer NOT NULL,
	"total_cents" bigint NOT NULL,
	"tax_cents" bigint NOT NULL,
	"day" date NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "town_work_gifts_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "town_work_gifts_qty" CHECK ("town_work_gifts"."qty" > 0)
);
--> statement-breakpoint
CREATE TABLE "town_works" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"work" text NOT NULL,
	"status" text DEFAULT 'verba' NOT NULL,
	"poll_id" uuid,
	"people" integer DEFAULT 0 NOT NULL,
	"need_tabua" integer DEFAULT 0 NOT NULL,
	"need_aco" integer DEFAULT 0 NOT NULL,
	"need_work" integer DEFAULT 0 NOT NULL,
	"done_tabua" integer DEFAULT 0 NOT NULL,
	"done_aco" integer DEFAULT 0 NOT NULL,
	"done_work" integer DEFAULT 0 NOT NULL,
	"price_tabua_milli" bigint DEFAULT 0 NOT NULL,
	"price_aco_milli" bigint DEFAULT 0 NOT NULL,
	"budget_cents" bigint DEFAULT 0 NOT NULL,
	"paid_cents" bigint DEFAULT 0 NOT NULL,
	"world_object_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"opened_at" timestamp with time zone,
	"ready_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	CONSTRAINT "town_works_world_object_id_unique" UNIQUE("world_object_id"),
	CONSTRAINT "town_works_done" CHECK ("town_works"."done_tabua" between 0 and "town_works"."need_tabua" and "town_works"."done_aco" between 0 and "town_works"."need_aco" and "town_works"."done_work" between 0 and "town_works"."need_work"),
	CONSTRAINT "town_works_paid" CHECK ("town_works"."paid_cents" between 0 and "town_works"."budget_cents")
);
--> statement-breakpoint
ALTER TABLE "town_poll_voters" ADD CONSTRAINT "town_poll_voters_poll_id_town_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."town_polls"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "town_poll_voters" ADD CONSTRAINT "town_poll_voters_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "town_votes" ADD CONSTRAINT "town_votes_poll_id_town_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."town_polls"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "town_work_days" ADD CONSTRAINT "town_work_days_work_id_town_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."town_works"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "town_work_days" ADD CONSTRAINT "town_work_days_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "town_work_gifts" ADD CONSTRAINT "town_work_gifts_work_id_town_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."town_works"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "town_work_gifts" ADD CONSTRAINT "town_work_gifts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "town_work_gifts" ADD CONSTRAINT "town_work_gifts_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "town_works" ADD CONSTRAINT "town_works_poll_id_town_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."town_polls"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "town_works" ADD CONSTRAINT "town_works_world_object_id_world_objects_id_fk" FOREIGN KEY ("world_object_id") REFERENCES "public"."world_objects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "town_poll_voters_uq" ON "town_poll_voters" USING btree ("poll_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "town_polls_open_uq" ON "town_polls" USING btree ("status") WHERE "town_polls"."status" = 'aberta';--> statement-breakpoint
CREATE INDEX "town_votes_poll_idx" ON "town_votes" USING btree ("poll_id");--> statement-breakpoint
CREATE UNIQUE INDEX "town_work_days_user_day_uq" ON "town_work_days" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "town_work_days_work_idx" ON "town_work_days" USING btree ("work_id");--> statement-breakpoint
CREATE INDEX "town_work_gifts_work_idx" ON "town_work_gifts" USING btree ("work_id");--> statement-breakpoint
CREATE INDEX "town_work_gifts_company_day_idx" ON "town_work_gifts" USING btree ("company_id","day");--> statement-breakpoint
CREATE UNIQUE INDEX "town_works_work_uq" ON "town_works" USING btree ("work") WHERE "town_works"."status" <> 'cancelada';--> statement-breakpoint
CREATE UNIQUE INDEX "town_works_running_uq" ON "town_works" USING btree ((1)) WHERE "town_works"."status" in ('verba','em_obra');
--> statement-breakpoint
-- Votos, entregas, dias de trabalho e retratos do bairro: só inserção (doc 53).
CREATE TRIGGER town_poll_voters_append_only
  BEFORE UPDATE OR DELETE ON town_poll_voters
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER town_votes_append_only
  BEFORE UPDATE OR DELETE ON town_votes
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER town_work_gifts_append_only
  BEFORE UPDATE OR DELETE ON town_work_gifts
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER town_work_days_append_only
  BEFORE UPDATE OR DELETE ON town_work_days
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER town_days_append_only
  BEFORE UPDATE OR DELETE ON town_days
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
