-- 2ª leva de setores (doc 16, F5-7): madeireira, serraria, mineradora e siderúrgica.
-- Os parâmetros de economia já gravados no banco (e editados pelo admin) ganham as chaves novas;
-- o que já existe vence: `novo || atual`. Sem a linha, o seed da API cria com os padrões.
UPDATE settings SET value = '{"madeireira":{"input":null,"output":{"product":"madeira","qty":100},"seconds":28800},"serraria":{"input":{"product":"madeira","qty":100},"output":{"product":"tabua","qty":70},"seconds":21600},"mineradora":{"input":null,"output":{"product":"minerio","qty":100},"seconds":28800},"siderurgica":{"input":{"product":"minerio","qty":100},"output":{"product":"aco","qty":60},"seconds":21600}}'::jsonb || value WHERE key = 'cne.activities';
--> statement-breakpoint
UPDATE settings SET value = '{"madeireira":5000,"serraria":8000,"mineradora":6000,"siderurgica":10000}'::jsonb || value WHERE key = 'jobs.reference_wages';
--> statement-breakpoint
UPDATE settings SET value = '{"madeira":30,"tabua":80,"minerio":40,"aco":150}'::jsonb || value WHERE key = 'market.reference_prices';
--> statement-breakpoint
UPDATE settings SET value = '{"madeira":0,"tabua":10,"minerio":0,"aco":8}'::jsonb || value WHERE key = 'market.npc_demand_per_1000';
--> statement-breakpoint
UPDATE settings SET value = '{"madeira":1500,"tabua":0,"minerio":1500,"aco":0}'::jsonb || value WHERE key = 'market.npc_supply_per_day';
--> statement-breakpoint
UPDATE settings SET value = '{"madeira":"common","tabua":"essential","minerio":"common","aco":"strategic"}'::jsonb || value WHERE key = 'market.product_categories';
