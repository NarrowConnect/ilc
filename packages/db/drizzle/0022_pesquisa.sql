CREATE TABLE "research_facilities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"world_object_id" uuid,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_pp_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"source" text NOT NULL,
	"facility_id" uuid,
	"user_id" uuid,
	"pp_milli" bigint NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "research_pp_events_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "research_projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"technology_id" text NOT NULL,
	"status" text NOT NULL,
	"funded_by" uuid,
	"cost_cents" bigint NOT NULL,
	"pp_goal" integer NOT NULL,
	"base_seconds" integer NOT NULL,
	"funded_at" timestamp with time zone NOT NULL,
	"started_at" timestamp with time zone,
	"finish_not_before" timestamp with time zone,
	"last_tick_at" timestamp with time zone,
	"parcels_used" integer DEFAULT 0 NOT NULL,
	"reduced_seconds" integer DEFAULT 0 NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "technologies" (
	"id" text PRIMARY KEY NOT NULL,
	"area" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"tier" integer DEFAULT 1 NOT NULL,
	"pp_goal" integer NOT NULL,
	"cost_cents" bigint NOT NULL,
	"base_seconds" integer NOT NULL,
	"regime" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"prereqs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"effects" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "unlocked_technologies" (
	"technology_id" text PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "research_facilities" ADD CONSTRAINT "research_facilities_world_object_id_world_objects_id_fk" FOREIGN KEY ("world_object_id") REFERENCES "public"."world_objects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_pp_events" ADD CONSTRAINT "research_pp_events_project_id_research_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."research_projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_pp_events" ADD CONSTRAINT "research_pp_events_facility_id_research_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."research_facilities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_pp_events" ADD CONSTRAINT "research_pp_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_projects" ADD CONSTRAINT "research_projects_technology_id_technologies_id_fk" FOREIGN KEY ("technology_id") REFERENCES "public"."technologies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_projects" ADD CONSTRAINT "research_projects_funded_by_users_id_fk" FOREIGN KEY ("funded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unlocked_technologies" ADD CONSTRAINT "unlocked_technologies_technology_id_technologies_id_fk" FOREIGN KEY ("technology_id") REFERENCES "public"."technologies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unlocked_technologies" ADD CONSTRAINT "unlocked_technologies_project_id_research_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."research_projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "research_pp_events_project_idx" ON "research_pp_events" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "research_projects_open_uq" ON "research_projects" USING btree ("technology_id") WHERE "research_projects"."status" in ('fila','ativo');--> statement-breakpoint
CREATE INDEX "research_projects_status_idx" ON "research_projects" USING btree ("status","funded_at");--> statement-breakpoint
-- PP e desbloqueios: só inserção (doc 20).
CREATE TRIGGER research_pp_events_append_only
  BEFORE UPDATE OR DELETE ON research_pp_events
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER research_pp_events_no_truncate
  BEFORE TRUNCATE ON research_pp_events
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER unlocked_technologies_append_only
  BEFORE UPDATE OR DELETE ON unlocked_technologies
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER unlocked_technologies_no_truncate
  BEFORE TRUNCATE ON unlocked_technologies
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
