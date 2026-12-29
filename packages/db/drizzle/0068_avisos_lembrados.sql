ALTER TABLE "push_prefs" ALTER COLUMN "off" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "push_prefs" ALTER COLUMN "off" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "push_prefs" ADD COLUMN "wanted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Quem tem aparelho registrado hoje ligou os avisos: a conta passa a lembrar.
INSERT INTO "push_prefs" ("user_id", "wanted")
  SELECT DISTINCT "user_id", true FROM "push_devices"
  ON CONFLICT ("user_id") DO UPDATE SET "wanted" = true;
