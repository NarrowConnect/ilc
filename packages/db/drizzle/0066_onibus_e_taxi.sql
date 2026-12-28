-- Obras novas entram no que já está gravado, sem mexer no que o dono ajustou (doc 57, etapa 4).
UPDATE settings SET value = '{"terminal":{"open":true,"tabua":900,"aco":900,"days":5,"people":25000},"ponto_taxi":{"open":true,"tabua":400,"aco":200,"days":2,"people":15000}}'::jsonb || value
  WHERE key = 'town.works';
