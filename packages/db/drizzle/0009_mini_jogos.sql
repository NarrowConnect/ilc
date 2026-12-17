CREATE TABLE "minigame_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game" text NOT NULL,
	"code" text,
	"payload" jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "minigame_items_game" CHECK ("minigame_items"."game" in ('quiz', 'despacho'))
);
--> statement-breakpoint
ALTER TABLE "minigame_items" ADD CONSTRAINT "minigame_items_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "minigame_items_code_uq" ON "minigame_items" USING btree ("code");--> statement-breakpoint
CREATE INDEX "minigame_items_game_active_idx" ON "minigame_items" USING btree ("game","active");