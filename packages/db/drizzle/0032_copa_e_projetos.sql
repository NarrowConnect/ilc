CREATE TABLE "copa_editions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" integer NOT NULL,
	"status" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"prizes" jsonb NOT NULL,
	"min_hits_pct" integer NOT NULL,
	"opened_by" uuid,
	"closed_at" timestamp with time zone,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"note" text DEFAULT '' NOT NULL,
	CONSTRAINT "copa_editions_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE "copa_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"eligible" boolean NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"hits" integer,
	"duration_ms" integer,
	"review" jsonb,
	"rank" integer,
	"prize_cents" bigint DEFAULT 0 NOT NULL,
	"prize_pmc" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "national_projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"career" text,
	"goal" integer NOT NULL,
	"done" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'aberto' NOT NULL,
	"proposal_id" uuid,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	CONSTRAINT "national_projects_goal" CHECK ("national_projects"."goal" > 0 and "national_projects"."done" between 0 and "national_projects"."goal")
);
--> statement-breakpoint
CREATE TABLE "project_contributions" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"career" text NOT NULL,
	"day" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "minigame_items" DROP CONSTRAINT "minigame_items_game";--> statement-breakpoint
ALTER TABLE "copa_editions" ADD CONSTRAINT "copa_editions_opened_by_users_id_fk" FOREIGN KEY ("opened_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "copa_editions" ADD CONSTRAINT "copa_editions_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "copa_entries" ADD CONSTRAINT "copa_entries_edition_id_copa_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."copa_editions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "copa_entries" ADD CONSTRAINT "copa_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "national_projects" ADD CONSTRAINT "national_projects_proposal_id_snpp_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."snpp_proposals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "national_projects" ADD CONSTRAINT "national_projects_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_contributions" ADD CONSTRAINT "project_contributions_project_id_national_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."national_projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_contributions" ADD CONSTRAINT "project_contributions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "copa_editions_open_uq" ON "copa_editions" USING btree ("status") WHERE "copa_editions"."status" = 'aberta';--> statement-breakpoint
CREATE UNIQUE INDEX "copa_entries_edition_user_uq" ON "copa_entries" USING btree ("edition_id","user_id");--> statement-breakpoint
CREATE INDEX "copa_entries_rank_idx" ON "copa_entries" USING btree ("edition_id","rank");--> statement-breakpoint
CREATE INDEX "national_projects_status_idx" ON "national_projects" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "national_projects_proposal_uq" ON "national_projects" USING btree ("proposal_id") WHERE "national_projects"."status" <> 'cancelado';--> statement-breakpoint
CREATE UNIQUE INDEX "project_contributions_user_day_uq" ON "project_contributions" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "project_contributions_project_idx" ON "project_contributions" USING btree ("project_id");--> statement-breakpoint
ALTER TABLE "minigame_items" ADD CONSTRAINT "minigame_items_game" CHECK ("minigame_items"."game" in ('quiz', 'quiz_diario', 'despacho', 'copa'));--> statement-breakpoint
CREATE TRIGGER project_contributions_no_update BEFORE UPDATE OR DELETE ON project_contributions
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER project_contributions_no_truncate BEFORE TRUNCATE ON project_contributions
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
