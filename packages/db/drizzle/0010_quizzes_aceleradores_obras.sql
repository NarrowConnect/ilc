CREATE TABLE "accelerator_entries" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"units" integer NOT NULL,
	"reason" text NOT NULL,
	"description" text NOT NULL,
	"ref_type" text,
	"ref_id" text,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accelerator_entries_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "accelerator_entries_units" CHECK ("accelerator_entries"."units" <> 0)
);
--> statement-breakpoint
CREATE TABLE "plot_builds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plot_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"to_level" integer NOT NULL,
	"cost_cents" bigint NOT NULL,
	"base_seconds" integer NOT NULL,
	"reduced_seconds" integer DEFAULT 0 NOT NULL,
	"parcels_used" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'em_obra' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finish_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "plot_builds_reduction" CHECK ("plot_builds"."reduced_seconds" >= 0 and "plot_builds"."reduced_seconds" < "plot_builds"."base_seconds")
);
--> statement-breakpoint
ALTER TABLE "minigame_items" DROP CONSTRAINT "minigame_items_game";--> statement-breakpoint
ALTER TABLE "activity_sessions" ADD COLUMN "practice" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "plots" ADD COLUMN "level" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "accelerator_entries" ADD CONSTRAINT "accelerator_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plot_builds" ADD CONSTRAINT "plot_builds_plot_id_plots_id_fk" FOREIGN KEY ("plot_id") REFERENCES "public"."plots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plot_builds" ADD CONSTRAINT "plot_builds_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accelerator_entries_user_kind_idx" ON "accelerator_entries" USING btree ("user_id","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "plot_builds_one_open_uq" ON "plot_builds" USING btree ("plot_id") WHERE "plot_builds"."status" = 'em_obra';--> statement-breakpoint
CREATE INDEX "plot_builds_status_finish_idx" ON "plot_builds" USING btree ("status","finish_at");--> statement-breakpoint
ALTER TABLE "minigame_items" ADD CONSTRAINT "minigame_items_game" CHECK ("minigame_items"."game" in ('quiz', 'quiz_diario', 'despacho'));--> statement-breakpoint
-- Inventário de aceleradores é somente inserção (como o ledger): uso é uma linha negativa.
CREATE TRIGGER accelerator_entries_append_only
  BEFORE UPDATE OR DELETE ON accelerator_entries
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER accelerator_entries_no_truncate
  BEFORE TRUNCATE ON accelerator_entries
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
