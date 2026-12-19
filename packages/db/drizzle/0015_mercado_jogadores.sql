CREATE TABLE "market_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"side" text NOT NULL,
	"product" text NOT NULL,
	"qty" integer NOT NULL,
	"qty_left" integer NOT NULL,
	"limit_price_cents" integer NOT NULL,
	"status" text DEFAULT 'aberta' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "market_orders_qty" CHECK ("market_orders"."qty" > 0 and "market_orders"."qty_left" >= 0 and "market_orders"."qty_left" <= "market_orders"."qty"),
	CONSTRAINT "market_orders_price" CHECK ("market_orders"."limit_price_cents" > 0)
);
--> statement-breakpoint
CREATE TABLE "market_trades" (
	"id" uuid PRIMARY KEY NOT NULL,
	"day" date NOT NULL,
	"product" text NOT NULL,
	"qty" integer NOT NULL,
	"unit_price_cents" integer NOT NULL,
	"total_cents" bigint NOT NULL,
	"tax_cents" bigint NOT NULL,
	"buyer_company_id" uuid NOT NULL,
	"seller_company_id" uuid NOT NULL,
	"buy_order_id" uuid,
	"sell_order_id" uuid,
	"ledger_entry_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "market_trades_qty" CHECK ("market_trades"."qty" > 0)
);
--> statement-breakpoint
ALTER TABLE "market_orders" ADD CONSTRAINT "market_orders_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_trades" ADD CONSTRAINT "market_trades_buyer_company_id_companies_id_fk" FOREIGN KEY ("buyer_company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_trades" ADD CONSTRAINT "market_trades_seller_company_id_companies_id_fk" FOREIGN KEY ("seller_company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_trades" ADD CONSTRAINT "market_trades_buy_order_id_market_orders_id_fk" FOREIGN KEY ("buy_order_id") REFERENCES "public"."market_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_trades" ADD CONSTRAINT "market_trades_sell_order_id_market_orders_id_fk" FOREIGN KEY ("sell_order_id") REFERENCES "public"."market_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_trades" ADD CONSTRAINT "market_trades_ledger_entry_id_ledger_entries_id_fk" FOREIGN KEY ("ledger_entry_id") REFERENCES "public"."ledger_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "market_orders_book_idx" ON "market_orders" USING btree ("product","side","status","limit_price_cents","created_at");--> statement-breakpoint
CREATE INDEX "market_orders_company_idx" ON "market_orders" USING btree ("company_id","status");--> statement-breakpoint
CREATE INDEX "market_trades_product_idx" ON "market_trades" USING btree ("product","created_at");--> statement-breakpoint
CREATE INDEX "market_trades_buyer_idx" ON "market_trades" USING btree ("buyer_company_id","day");--> statement-breakpoint
CREATE INDEX "market_trades_seller_idx" ON "market_trades" USING btree ("seller_company_id","day");--> statement-breakpoint
-- Negociações entre jogadores: só inserção (doc 16, F5-4).
CREATE TRIGGER market_trades_append_only
  BEFORE UPDATE OR DELETE ON market_trades
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER market_trades_no_truncate
  BEFORE TRUNCATE ON market_trades
  FOR EACH STATEMENT EXECUTE FUNCTION nd_block_mutation();
