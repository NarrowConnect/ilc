CREATE TABLE "career_changes" (
	"user_id" uuid NOT NULL,
	"from_career" text NOT NULL,
	"rank" integer NOT NULL,
	"keep_cents" bigint DEFAULT 0 NOT NULL,
	"to_career" text,
	"xp" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"chosen_at" timestamp with time zone,
	CONSTRAINT "career_changes_user_id_from_career_pk" PRIMARY KEY("user_id","from_career"),
	CONSTRAINT "career_changes_chosen" CHECK (("career_changes"."to_career" is null) = ("career_changes"."chosen_at" is null) and ("career_changes"."to_career" is null) = ("career_changes"."xp" is null))
);
--> statement-breakpoint
ALTER TABLE "career_changes" ADD CONSTRAINT "career_changes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;