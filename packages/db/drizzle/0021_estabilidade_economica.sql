CREATE TABLE "econ_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"product" text NOT NULL,
	"effect_bps" integer NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "econ_events_period" CHECK ("econ_events"."ends_at" > "econ_events"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "econ_snapshots" (
	"day" date PRIMARY KEY NOT NULL,
	"circulation_cents" bigint NOT NULL,
	"gdp_cents" bigint NOT NULL,
	"basket_cents" bigint NOT NULL,
	"inflation_bps" integer,
	"band" text NOT NULL,
	"companies_active" integer NOT NULL,
	"treasury_cents" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "econ_events" ADD CONSTRAINT "econ_events_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "econ_events_active_idx" ON "econ_events" USING btree ("starts_at","ends_at");--> statement-breakpoint
-- Retratos da economia: só inserção (doc 16, F5-11).
CREATE TRIGGER econ_snapshots_append_only
  BEFORE UPDATE OR DELETE ON econ_snapshots
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER econ_snapshots_no_truncate
  BEFORE TRUNCATE ON econ_snapshots
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
