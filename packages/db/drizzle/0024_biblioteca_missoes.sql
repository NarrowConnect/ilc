CREATE TABLE "library_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"career" text NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"question" text NOT NULL,
	"options" jsonb NOT NULL,
	"correct" integer DEFAULT 0 NOT NULL,
	"explanation" text DEFAULT '' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "mission_claims" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"career" text NOT NULL,
	"mission_id" text NOT NULL,
	"day" date NOT NULL,
	"xp_granted" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "library_progress" ADD CONSTRAINT "library_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_progress" ADD CONSTRAINT "library_progress_item_id_library_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."library_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mission_claims" ADD CONSTRAINT "mission_claims_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "library_items_career_idx" ON "library_items" USING btree ("career","active");--> statement-breakpoint
CREATE UNIQUE INDEX "library_progress_user_item_uq" ON "library_progress" USING btree ("user_id","item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "mission_claims_uq" ON "mission_claims" USING btree ("user_id","mission_id","day");--> statement-breakpoint
CREATE INDEX "mission_claims_user_idx" ON "mission_claims" USING btree ("user_id","career","created_at");--> statement-breakpoint
CREATE TRIGGER mission_claims_no_update BEFORE UPDATE OR DELETE ON mission_claims
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER mission_claims_no_truncate BEFORE TRUNCATE ON mission_claims
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
