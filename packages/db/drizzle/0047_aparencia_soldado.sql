ALTER TABLE "spy_looks" ALTER COLUMN "accessory" SET DEFAULT 'nenhum';--> statement-breakpoint
ALTER TABLE "spy_looks" ADD COLUMN "items" jsonb;