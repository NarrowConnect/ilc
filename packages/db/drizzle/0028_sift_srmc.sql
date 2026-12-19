CREATE TABLE "merit_awards" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"area" text NOT NULL,
	"category" integer NOT NULL,
	"pmc" integer NOT NULL,
	"title" text NOT NULL,
	"source_key" text NOT NULL,
	"granted_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "merit_awards_source_key_unique" UNIQUE("source_key")
);
--> statement-breakpoint
CREATE TABLE "merit_nominations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nominee_id" uuid NOT NULL,
	"nominator_id" uuid NOT NULL,
	"area" text NOT NULL,
	"suggested_category" integer NOT NULL,
	"justification" text NOT NULL,
	"status" text NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "civic_cases" ADD COLUMN "system" text DEFAULT 'sarc' NOT NULL;--> statement-breakpoint
ALTER TABLE "infraction_types" ADD COLUMN "system" text DEFAULT 'sarc' NOT NULL;--> statement-breakpoint
ALTER TABLE "merit_awards" ADD CONSTRAINT "merit_awards_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "merit_awards" ADD CONSTRAINT "merit_awards_granted_by_users_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "merit_nominations" ADD CONSTRAINT "merit_nominations_nominee_id_users_id_fk" FOREIGN KEY ("nominee_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "merit_nominations" ADD CONSTRAINT "merit_nominations_nominator_id_users_id_fk" FOREIGN KEY ("nominator_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "merit_nominations" ADD CONSTRAINT "merit_nominations_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "merit_awards_user_idx" ON "merit_awards" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "merit_nominations_status_idx" ON "merit_nominations" USING btree ("status");--> statement-breakpoint
CREATE INDEX "merit_nominations_nominee_idx" ON "merit_nominations" USING btree ("nominee_id");--> statement-breakpoint
CREATE TRIGGER merit_awards_no_update BEFORE UPDATE OR DELETE ON merit_awards
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER merit_awards_no_truncate BEFORE TRUNCATE ON merit_awards
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
