CREATE TABLE "democracy_event_calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"text" text NOT NULL,
	"to_group" boolean NOT NULL,
	"status" text NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "democracy_event_participants" (
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "democracy_event_participants_event_id_user_id_pk" PRIMARY KEY("event_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "democracy_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"location" text NOT NULL,
	"category" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"duration_minutes" integer NOT NULL,
	"max_participants" integer,
	"url" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"moved_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"cancel_reason" text
);
--> statement-breakpoint
ALTER TABLE "democracy_event_calls" ADD CONSTRAINT "democracy_event_calls_event_id_democracy_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."democracy_events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "democracy_event_calls" ADD CONSTRAINT "democracy_event_calls_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "democracy_event_participants" ADD CONSTRAINT "democracy_event_participants_event_id_democracy_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."democracy_events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "democracy_event_participants" ADD CONSTRAINT "democracy_event_participants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "democracy_events" ADD CONSTRAINT "democracy_events_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "democracy_event_calls_event_idx" ON "democracy_event_calls" USING btree ("event_id","created_at");--> statement-breakpoint
CREATE INDEX "democracy_event_participants_user_idx" ON "democracy_event_participants" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "democracy_events_starts_idx" ON "democracy_events" USING btree ("starts_at");