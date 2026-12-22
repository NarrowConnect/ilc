CREATE TABLE "military_skills" (
	"user_id" uuid NOT NULL,
	"skill" text NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "military_skills_user_id_skill_pk" PRIMARY KEY("user_id","skill")
);
--> statement-breakpoint
ALTER TABLE "military_services" ADD COLUMN "day" date;--> statement-breakpoint
ALTER TABLE "military_skills" ADD CONSTRAINT "military_skills_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "military_services_day_idx" ON "military_services" USING btree ("day");
--> statement-breakpoint
CREATE TRIGGER military_skills_no_update BEFORE UPDATE OR DELETE ON military_skills
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER military_skills_no_truncate BEFORE TRUNCATE ON military_skills
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
