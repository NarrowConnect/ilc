CREATE TABLE "spy_matches" (
	"id" uuid PRIMARY KEY NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone NOT NULL,
	"winner" text NOT NULL,
	"why" text NOT NULL,
	"people" integer NOT NULL,
	"test" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "spy_players" (
	"match_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"role" text NOT NULL,
	"won" boolean NOT NULL,
	"accelerators" integer NOT NULL,
	"granted_cents" bigint NOT NULL,
	"note" text,
	CONSTRAINT "spy_players_match_id_user_id_pk" PRIMARY KEY("match_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "spy_players" ADD CONSTRAINT "spy_players_match_id_spy_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."spy_matches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spy_players" ADD CONSTRAINT "spy_players_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "spy_players_user_day_idx" ON "spy_players" USING btree ("user_id","day");