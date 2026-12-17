-- Lançamentos do ledger e atos de emissão são somente inserção.
CREATE TRIGGER ledger_entries_append_only
  BEFORE UPDATE OR DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER ledger_entries_no_truncate
  BEFORE TRUNCATE ON ledger_entries
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER issuance_acts_append_only
  BEFORE DELETE ON issuance_acts
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
-- Numeração do registro nacional (DG-000001) e do cadastro de propriedades (CNP-000001).
CREATE SEQUENCE IF NOT EXISTS citizen_no_seq START 1;
--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS plot_no_seq START 1;
