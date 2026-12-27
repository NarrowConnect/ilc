ALTER TABLE "companies" ADD COLUMN "machines_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "company_stages" ADD COLUMN "special" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Produtos e etapas novos entram no que já está gravado, sem mexer no que o dono ajustou (doc 53, etapa 8).
UPDATE settings SET value = '{"marcenaria":{"input":{"product":"tabua","qty":40},"output":{"product":"moveis","qty":20},"seconds":14400},"fabrica_maquinas":{"input":{"product":"aco","qty":40},"output":{"product":"maquinas","qty":20},"seconds":18000}}'::jsonb || value WHERE key = 'cne.activities';--> statement-breakpoint
UPDATE settings SET value = '{"marcenaria":9000,"fabrica_maquinas":11000}'::jsonb || value WHERE key = 'jobs.reference_wages';--> statement-breakpoint
UPDATE settings SET value = '{"pao_especial":260,"moveis":650,"maquinas":800}'::jsonb || value WHERE key = 'market.reference_prices';--> statement-breakpoint
UPDATE settings SET value = '{"pao_especial":"common","moveis":"common","maquinas":"strategic"}'::jsonb || value WHERE key = 'market.product_categories';--> statement-breakpoint
UPDATE settings SET value = '{"pao_especial":5,"moveis":8,"maquinas":6}'::jsonb || value WHERE key = 'market.npc_demand_per_1000';--> statement-breakpoint
UPDATE settings SET value = '{"pao_especial":0,"moveis":0,"maquinas":0}'::jsonb || value WHERE key IN ('market.npc_supply_per_day', 'snee.basket');--> statement-breakpoint
UPDATE settings SET value = '{"pao_especial":0,"moveis":5,"maquinas":3}'::jsonb || value WHERE key = 'market.citizen_daily_quota';
