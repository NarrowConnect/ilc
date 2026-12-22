ALTER TABLE "feed_comments" ADD COLUMN "mentions" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "feed_notifications" ADD COLUMN "story_id" uuid;--> statement-breakpoint
ALTER TABLE "feed_posts" ADD COLUMN "mentions" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "feed_posts" ADD COLUMN "overlays" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "feed_stories" ADD COLUMN "mentions" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "feed_stories" ADD COLUMN "overlays" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "feed_notifications" ADD CONSTRAINT "feed_notifications_story_id_feed_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."feed_stories"("id") ON DELETE no action ON UPDATE no action;