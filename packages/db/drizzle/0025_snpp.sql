CREATE TABLE "snpp_ballots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cycle_id" uuid NOT NULL,
	"stage" integer NOT NULL,
	"proposal_id" uuid NOT NULL,
	"choice" text,
	"rank" integer
);
--> statement-breakpoint
CREATE TABLE "snpp_cycles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"status" text NOT NULL,
	"stage1_days" integer NOT NULL,
	"stage2_days" integer NOT NULL,
	"stage1_ends_at" timestamp with time zone,
	"stage2_ends_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "snpp_participation" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"cycle_id" uuid NOT NULL,
	"stage" integer NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "snpp_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cycle_id" uuid NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"category" text NOT NULL,
	"technology_id" text,
	"est_cost_cents" bigint DEFAULT 0 NOT NULL,
	"tech_analysis" text DEFAULT '' NOT NULL,
	"legal_analysis" text DEFAULT '' NOT NULL,
	"budget_analysis" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'analise' NOT NULL,
	"votes_yes" integer,
	"votes_no" integer,
	"votes_blank" integer,
	"priority_points" integer,
	"priority_rank" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "snpp_ballots" ADD CONSTRAINT "snpp_ballots_cycle_id_snpp_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."snpp_cycles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "snpp_ballots" ADD CONSTRAINT "snpp_ballots_proposal_id_snpp_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."snpp_proposals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "snpp_cycles" ADD CONSTRAINT "snpp_cycles_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "snpp_participation" ADD CONSTRAINT "snpp_participation_cycle_id_snpp_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."snpp_cycles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "snpp_participation" ADD CONSTRAINT "snpp_participation_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "snpp_proposals" ADD CONSTRAINT "snpp_proposals_cycle_id_snpp_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."snpp_cycles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "snpp_proposals" ADD CONSTRAINT "snpp_proposals_technology_id_technologies_id_fk" FOREIGN KEY ("technology_id") REFERENCES "public"."technologies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "snpp_ballots_cycle_idx" ON "snpp_ballots" USING btree ("cycle_id","stage","proposal_id");--> statement-breakpoint
CREATE INDEX "snpp_cycles_status_idx" ON "snpp_cycles" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "snpp_participation_uq" ON "snpp_participation" USING btree ("cycle_id","stage","user_id");--> statement-breakpoint
CREATE INDEX "snpp_proposals_cycle_idx" ON "snpp_proposals" USING btree ("cycle_id");--> statement-breakpoint
CREATE INDEX "snpp_proposals_tech_idx" ON "snpp_proposals" USING btree ("technology_id");--> statement-breakpoint
CREATE TRIGGER snpp_participation_no_update BEFORE UPDATE OR DELETE ON snpp_participation
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER snpp_participation_no_truncate BEFORE TRUNCATE ON snpp_participation
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER snpp_ballots_no_update BEFORE UPDATE OR DELETE ON snpp_ballots
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER snpp_ballots_no_truncate BEFORE TRUNCATE ON snpp_ballots
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
