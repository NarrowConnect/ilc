CREATE TABLE "population_days" (
	"day" date PRIMARY KEY NOT NULL,
	"total" integer NOT NULL,
	"active" integer NOT NULL,
	"employed" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Histórico da população: só inserção (doc 16, F5-6).
CREATE TRIGGER population_days_append_only
  BEFORE UPDATE OR DELETE ON population_days
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER population_days_no_truncate
  BEFORE TRUNCATE ON population_days
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
