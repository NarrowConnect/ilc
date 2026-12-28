ALTER TABLE "feed_posts" ALTER COLUMN "author_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "feed_posts" ADD COLUMN "auto_key" text;--> statement-breakpoint
ALTER TABLE "feed_posts" ADD CONSTRAINT "feed_posts_auto_uq" UNIQUE("auto_key");--> statement-breakpoint
ALTER TABLE "feed_posts" ADD CONSTRAINT "feed_posts_author_ck" CHECK ("feed_posts"."author_id" is not null or ("feed_posts"."auto_key" is not null and "feed_posts"."ministry" is not null));