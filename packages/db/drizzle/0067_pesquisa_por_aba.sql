-- O questionário da Alpha saiu do jogo (doc 60). As respostas ficam em survey_answers; só os parâmetros dele se aposentam.
INSERT INTO "audit_log" ("actor_kind", "action", "entity", "entity_id", "old_data", "reason")
  SELECT 'system', 'setting.retired', 'setting', "key", jsonb_build_object('value', "value", 'status', "status"), 'Pesquisa por aba no lugar do questionário da Alpha (doc 60)'
  FROM "settings" WHERE "key" IN ('survey.enabled', 'survey.every_days', 'survey.start_day');
--> statement-breakpoint
DELETE FROM "settings" WHERE "key" IN ('survey.enabled', 'survey.every_days', 'survey.start_day');
