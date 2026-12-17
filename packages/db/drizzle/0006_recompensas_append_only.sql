-- Recompensas concedidas são somente inserção (auditoria da emissão do Tesouro).
CREATE TRIGGER reward_grants_append_only
  BEFORE UPDATE OR DELETE ON reward_grants
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER reward_grants_no_truncate
  BEFORE TRUNCATE ON reward_grants
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
