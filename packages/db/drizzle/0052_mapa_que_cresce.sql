CREATE TABLE "world_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"snapshot" jsonb NOT NULL,
	"report" jsonb NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "plots" ADD COLUMN "free_moves" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "plots" ADD COLUMN "relocated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "world_versions" ADD CONSTRAINT "world_versions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;