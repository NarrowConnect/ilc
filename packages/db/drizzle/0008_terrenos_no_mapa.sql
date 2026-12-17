ALTER TABLE "plots" ADD COLUMN "world_object_id" uuid;--> statement-breakpoint
ALTER TABLE "plots" ADD COLUMN "placed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "plots" ADD CONSTRAINT "plots_world_object_id_world_objects_id_fk" FOREIGN KEY ("world_object_id") REFERENCES "public"."world_objects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plots" ADD CONSTRAINT "plots_world_object_id_unique" UNIQUE("world_object_id");