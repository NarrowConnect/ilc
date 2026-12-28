-- Obras novas entram no que já está gravado, sem mexer no que o dono ajustou (doc 57, etapa 3).
UPDATE settings SET value = '{"reciclagem":{"open":true,"tabua":900,"aco":700,"days":4,"people":25000},"socorro":{"open":true,"tabua":900,"aco":600,"days":4,"people":25000}}'::jsonb || value
  WHERE key = 'town.works';
