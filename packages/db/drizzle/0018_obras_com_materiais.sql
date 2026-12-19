-- Obras com materiais (doc 16, F5-8): os níveis 2 e 3 de `cnp.build_levels` já gravados ganham o
-- custo em tábua e aço, só quando o nível ainda não tem `materials` (o que o admin editou vence).
UPDATE settings SET value = (
  SELECT jsonb_agg(
    CASE
      WHEN e->>'level' = '2' AND NOT (e ? 'materials') THEN e || '{"materials":{"tabua":100}}'::jsonb
      WHEN e->>'level' = '3' AND NOT (e ? 'materials') THEN e || '{"materials":{"tabua":200,"aco":40}}'::jsonb
      ELSE e
    END ORDER BY ord
  )
  FROM jsonb_array_elements(value) WITH ORDINALITY AS t(e, ord)
) WHERE key = 'cnp.build_levels' AND jsonb_typeof(value) = 'array';
