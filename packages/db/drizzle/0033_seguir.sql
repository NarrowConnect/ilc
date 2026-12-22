CREATE TABLE "feed_follows" (
	"follower_id" uuid NOT NULL,
	"followed_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feed_follows_follower_id_followed_id_pk" PRIMARY KEY("follower_id","followed_id"),
	CONSTRAINT "feed_follows_self" CHECK ("feed_follows"."follower_id" <> "feed_follows"."followed_id")
);
--> statement-breakpoint
ALTER TABLE "feed_notifications" ALTER COLUMN "post_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "feed_follows" ADD CONSTRAINT "feed_follows_follower_id_users_id_fk" FOREIGN KEY ("follower_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feed_follows" ADD CONSTRAINT "feed_follows_followed_id_users_id_fk" FOREIGN KEY ("followed_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "feed_follows_followed_idx" ON "feed_follows" USING btree ("followed_id");--> statement-breakpoint
CREATE UNIQUE INDEX "feed_notif_follow_uq" ON "feed_notifications" USING btree ("user_id","actor_id") WHERE "feed_notifications"."kind" = 'seguidor';