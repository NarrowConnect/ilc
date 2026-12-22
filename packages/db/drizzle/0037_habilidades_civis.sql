CREATE TABLE "career_skills" (
	"user_id" uuid NOT NULL,
	"skill" text NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "career_skills_user_id_skill_pk" PRIMARY KEY("user_id","skill")
);
--> statement-breakpoint
ALTER TABLE "career_skills" ADD CONSTRAINT "career_skills_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;