CREATE TABLE "squad_days" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"squad_id" uuid NOT NULL,
	CONSTRAINT "squad_days_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
CREATE TABLE "squad_members" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"squad_id" uuid NOT NULL,
	"joined_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "squads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"open" boolean NOT NULL,
	"code" text NOT NULL,
	"leader_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"dissolved_at" timestamp with time zone,
	CONSTRAINT "squads_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "squad_days" ADD CONSTRAINT "squad_days_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "squad_days" ADD CONSTRAINT "squad_days_squad_id_squads_id_fk" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "squad_members" ADD CONSTRAINT "squad_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "squad_members" ADD CONSTRAINT "squad_members_squad_id_squads_id_fk" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "squads" ADD CONSTRAINT "squads_leader_id_users_id_fk" FOREIGN KEY ("leader_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "squad_days_squad_idx" ON "squad_days" USING btree ("squad_id","day");--> statement-breakpoint
CREATE INDEX "squad_members_squad_idx" ON "squad_members" USING btree ("squad_id");--> statement-breakpoint
CREATE UNIQUE INDEX "squads_name_uq" ON "squads" USING btree (lower("name")) WHERE "squads"."dissolved_at" is null;