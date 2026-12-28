CREATE TABLE "feira_phases" (
	"user_id" uuid NOT NULL,
	"round" integer NOT NULL,
	"phase" integer NOT NULL,
	"stars" integer NOT NULL,
	"points" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feira_phases_user_id_round_phase_pk" PRIMARY KEY("user_id","round","phase"),
	CONSTRAINT "feira_phases_stars" CHECK ("feira_phases"."stars" between 1 and 3)
);
--> statement-breakpoint
CREATE TABLE "feira_players" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"round" integer DEFAULT 1 NOT NULL,
	"hammer" integer DEFAULT 1 NOT NULL,
	"extra" integer DEFAULT 1 NOT NULL,
	"shuffle" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "feira_players_range" CHECK ("feira_players"."round" >= 1 and "feira_players"."hammer" >= 0 and "feira_players"."extra" >= 0 and "feira_players"."shuffle" >= 0)
);
--> statement-breakpoint
ALTER TABLE "feira_phases" ADD CONSTRAINT "feira_phases_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feira_players" ADD CONSTRAINT "feira_players_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;