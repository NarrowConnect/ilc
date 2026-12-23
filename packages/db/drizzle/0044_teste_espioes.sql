CREATE TABLE "spy_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"link_id" uuid,
	"author" text NOT NULL,
	"kind" text NOT NULL,
	"text" text NOT NULL,
	"context" jsonb NOT NULL,
	"done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "spy_test_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"hash" text NOT NULL,
	"label" text NOT NULL,
	"created_by" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "spy_test_links_hash_unique" UNIQUE("hash")
);
--> statement-breakpoint
ALTER TABLE "spy_tickets" ALTER COLUMN "user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "spy_tickets" ADD COLUMN "guest_id" text;--> statement-breakpoint
ALTER TABLE "spy_tickets" ADD COLUMN "guest_name" text;--> statement-breakpoint
ALTER TABLE "spy_reports" ADD CONSTRAINT "spy_reports_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spy_reports" ADD CONSTRAINT "spy_reports_link_id_spy_test_links_id_fk" FOREIGN KEY ("link_id") REFERENCES "public"."spy_test_links"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spy_test_links" ADD CONSTRAINT "spy_test_links_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "spy_reports_created_idx" ON "spy_reports" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "spy_reports_link_idx" ON "spy_reports" USING btree ("link_id");--> statement-breakpoint
ALTER TABLE "spy_tickets" ADD CONSTRAINT "spy_tickets_who" CHECK (("spy_tickets"."user_id" is null) <> ("spy_tickets"."guest_id" is null));