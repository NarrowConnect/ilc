CREATE TABLE "feed_story_views" (
	"story_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"liked" boolean DEFAULT false NOT NULL,
	"vote" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feed_story_views_story_id_user_id_pk" PRIMARY KEY("story_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "feed_posts" ADD COLUMN "edited_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "feed_stories" ADD COLUMN "bg" text;--> statement-breakpoint
ALTER TABLE "feed_stories" ADD COLUMN "poll" jsonb;--> statement-breakpoint
ALTER TABLE "feed_story_views" ADD CONSTRAINT "feed_story_views_story_id_feed_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."feed_stories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feed_story_views" ADD CONSTRAINT "feed_story_views_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;