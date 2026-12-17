-- O log de auditoria é somente inserção: UPDATE e DELETE são bloqueados no próprio banco.
-- A mesma função será reutilizada pelo ledger (Fase 1).
CREATE OR REPLACE FUNCTION nd_block_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'tabela % é somente inserção', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER audit_log_append_only
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER audit_log_no_truncate
  BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
