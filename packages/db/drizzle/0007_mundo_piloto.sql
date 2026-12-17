CREATE TABLE "world_objects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"x" integer NOT NULL,
	"y" integer NOT NULL,
	"rot" integer DEFAULT 0 NOT NULL,
	"label" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_objects_rot" CHECK ("world_objects"."rot" between 0 and 3)
);
--> statement-breakpoint
ALTER TABLE "world_objects" ADD CONSTRAINT "world_objects_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "world_objects_xy_idx" ON "world_objects" USING btree ("x","y");