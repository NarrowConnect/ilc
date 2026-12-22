CREATE TABLE "military_services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"service" text NOT NULL,
	"status" text DEFAULT 'andamento' NOT NULL,
	"terms" jsonb NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"route_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"hospital_until" timestamp with time zone,
	"xp_granted" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "war_battles" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"report" jsonb NOT NULL,
	"ended_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "war_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"text" text NOT NULL,
	"province" text,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "war_orders" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"action" text NOT NULL,
	"detail" jsonb NOT NULL,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "war_state" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"state" jsonb NOT NULL,
	"seed" text NOT NULL,
	"last_cycle_at" timestamp with time zone NOT NULL,
	CONSTRAINT "war_state_single" CHECK ("war_state"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "military_services" ADD CONSTRAINT "military_services_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "war_orders" ADD CONSTRAINT "war_orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "military_services_open_uq" ON "military_services" USING btree ("user_id") WHERE "military_services"."status" in ('andamento', 'rota');--> statement-breakpoint
CREATE INDEX "military_services_user_idx" ON "military_services" USING btree ("user_id","finished_at");--> statement-breakpoint
CREATE INDEX "war_battles_ended_idx" ON "war_battles" USING btree ("ended_at");--> statement-breakpoint
CREATE INDEX "war_events_at_idx" ON "war_events" USING btree ("at");--> statement-breakpoint
CREATE INDEX "war_orders_user_idx" ON "war_orders" USING btree ("user_id","at");
--> statement-breakpoint
CREATE TRIGGER war_events_no_update BEFORE UPDATE OR DELETE ON war_events
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER war_events_no_truncate BEFORE TRUNCATE ON war_events
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER war_battles_no_update BEFORE UPDATE OR DELETE ON war_battles
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER war_battles_no_truncate BEFORE TRUNCATE ON war_battles
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER war_orders_no_update BEFORE UPDATE OR DELETE ON war_orders
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER war_orders_no_truncate BEFORE TRUNCATE ON war_orders
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
