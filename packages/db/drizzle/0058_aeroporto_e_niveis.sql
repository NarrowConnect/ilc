DROP VIEW "public"."outside_sales";--> statement-breakpoint
ALTER TABLE "trade_ships" DROP CONSTRAINT "trade_ships_seq_unique";--> statement-breakpoint
ALTER TABLE "trade_ships" ADD COLUMN "via" text DEFAULT 'navio' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "trade_ships_seq_uq" ON "trade_ships" USING btree ("via","seq");--> statement-breakpoint
CREATE VIEW "public"."outside_sales" AS (
  select id, 'obra' as buyer, user_id, company_id, product, qty, total_cents, tax_cents, day, created_at from town_work_gifts
  union all
  select id, case via when 'aviao' then 'aviao' else 'navio' end as buyer, user_id, company_id, product, qty, total_cents, tax_cents, day, created_at from export_loads);--> statement-breakpoint
-- As obras novas entram no que já está gravado, sem mexer no que o dono ajustou (doc 53, etapa 7).
UPDATE settings SET value = '{"quartel":{"open":true,"tabua":1500,"aco":1200,"days":5,"people":10000},"teatro":{"open":true,"tabua":900,"aco":400,"days":5,"people":30000},"estadio":{"open":true,"tabua":1500,"aco":1500,"days":8,"people":50000},"aeroporto":{"open":true,"tabua":2500,"aco":3000,"days":14,"people":0},"porto_2":{"open":true,"tabua":2000,"aco":2000,"days":10,"people":0},"aeroporto_2":{"open":true,"tabua":2500,"aco":3000,"days":14,"people":0},"porto_3":{"open":true,"tabua":2000,"aco":2000,"days":10,"people":0},"aeroporto_3":{"open":true,"tabua":2500,"aco":3000,"days":14,"people":0}}'::jsonb || value
  WHERE key = 'town.works';
