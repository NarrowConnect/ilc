ALTER TABLE "feed_posts" ADD COLUMN "aspect" text DEFAULT '1:1' NOT NULL;--> statement-breakpoint
ALTER TABLE "feed_stories" ADD COLUMN "aspect" text DEFAULT '16:9' NOT NULL;