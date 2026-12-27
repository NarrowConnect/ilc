CREATE TABLE "town_incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"career" text NOT NULL,
	"x" integer NOT NULL,
	"y" integer NOT NULL,
	"place" text NOT NULL,
	"status" text DEFAULT 'aberta' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"solved_by" uuid,
	"solved_at" timestamp with time zone,
	"solved_day" date,
	CONSTRAINT "town_incidents_solved" CHECK (("town_incidents"."status" = 'resolvida') = ("town_incidents"."solved_by" is not null and "town_incidents"."solved_at" is not null and "town_incidents"."solved_day" is not null))
);
--> statement-breakpoint
ALTER TABLE "town_incidents" ADD CONSTRAINT "town_incidents_solved_by_users_id_fk" FOREIGN KEY ("solved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "town_incidents_open_uq" ON "town_incidents" USING btree ("kind") WHERE "town_incidents"."status" = 'aberta';--> statement-breakpoint
CREATE INDEX "town_incidents_career_idx" ON "town_incidents" USING btree ("career","created_at");--> statement-breakpoint
CREATE INDEX "town_incidents_day_idx" ON "town_incidents" USING btree ("solved_day");
--> statement-breakpoint
-- Habilidades e obras novas entram no que já está gravado, sem mexer no que o dono ajustou (doc 53, etapa 3).
UPDATE settings SET value = jsonb_set(value, '{effects}', '{"callXpPct":[5,5,10],"gameXpPct":[5,5,10]}'::jsonb || (value->'effects'))
  WHERE key = 'careers.skills' AND value ? 'effects';
--> statement-breakpoint
UPDATE settings SET value = '{"delegacia":{"open":true,"tabua":900,"aco":600,"days":4,"people":25000},"bombeiros":{"open":true,"tabua":900,"aco":700,"days":4,"people":25000}}'::jsonb || value
  WHERE key = 'town.works';
