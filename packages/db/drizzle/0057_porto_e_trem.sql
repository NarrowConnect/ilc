CREATE TABLE "export_loads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ship_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"product" text NOT NULL,
	"qty" integer NOT NULL,
	"total_cents" bigint NOT NULL,
	"tax_cents" bigint NOT NULL,
	"via" text NOT NULL,
	"day" date NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "export_loads_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "export_loads_qty" CHECK ("export_loads"."qty" > 0)
);
--> statement-breakpoint
CREATE TABLE "imported_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"item" text NOT NULL,
	"price_cents" integer NOT NULL,
	"plot_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trade_ships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seq" integer NOT NULL,
	"country" text NOT NULL,
	"product" text NOT NULL,
	"days" integer NOT NULL,
	"status" text DEFAULT 'previsto' NOT NULL,
	"qty" integer DEFAULT 0 NOT NULL,
	"loaded" integer DEFAULT 0 NOT NULL,
	"price_milli" bigint DEFAULT 0 NOT NULL,
	"total_cents" bigint DEFAULT 0 NOT NULL,
	"paid_cents" bigint DEFAULT 0 NOT NULL,
	"docked_day" date,
	"docked_at" timestamp with time zone,
	"leaves_at" timestamp with time zone,
	"left_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trade_ships_seq_unique" UNIQUE("seq"),
	CONSTRAINT "trade_ships_loaded" CHECK ("trade_ships"."loaded" between 0 and "trade_ships"."qty"),
	CONSTRAINT "trade_ships_paid" CHECK ("trade_ships"."paid_cents" between 0 and "trade_ships"."total_cents")
);
--> statement-breakpoint
CREATE TABLE "train_plans" (
	"company_id" uuid PRIMARY KEY NOT NULL,
	"hours" jsonb NOT NULL,
	"keep_qty" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "train_trips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"day" date NOT NULL,
	"hour" integer NOT NULL,
	"result" text NOT NULL,
	"ship_id" uuid,
	"product" text,
	"qty" integer DEFAULT 0 NOT NULL,
	"net_cents" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "export_loads" ADD CONSTRAINT "export_loads_ship_id_trade_ships_id_fk" FOREIGN KEY ("ship_id") REFERENCES "public"."trade_ships"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_loads" ADD CONSTRAINT "export_loads_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_loads" ADD CONSTRAINT "export_loads_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "imported_items" ADD CONSTRAINT "imported_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "imported_items" ADD CONSTRAINT "imported_items_plot_id_plots_id_fk" FOREIGN KEY ("plot_id") REFERENCES "public"."plots"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "train_plans" ADD CONSTRAINT "train_plans_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "train_trips" ADD CONSTRAINT "train_trips_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "train_trips" ADD CONSTRAINT "train_trips_ship_id_trade_ships_id_fk" FOREIGN KEY ("ship_id") REFERENCES "public"."trade_ships"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "export_loads_ship_idx" ON "export_loads" USING btree ("ship_id","user_id");--> statement-breakpoint
CREATE INDEX "export_loads_company_day_idx" ON "export_loads" USING btree ("company_id","day");--> statement-breakpoint
CREATE UNIQUE INDEX "imported_items_user_uq" ON "imported_items" USING btree ("user_id","item");--> statement-breakpoint
CREATE UNIQUE INDEX "imported_items_plot_uq" ON "imported_items" USING btree ("plot_id") WHERE "imported_items"."plot_id" is not null;--> statement-breakpoint
CREATE INDEX "trade_ships_status_idx" ON "trade_ships" USING btree ("status","seq");--> statement-breakpoint
CREATE INDEX "trade_ships_day_idx" ON "trade_ships" USING btree ("docked_day");--> statement-breakpoint
CREATE UNIQUE INDEX "train_trips_uq" ON "train_trips" USING btree ("company_id","day","hour");--> statement-breakpoint
CREATE VIEW "public"."outside_sales" AS (
  select id, 'obra' as buyer, user_id, company_id, product, qty, total_cents, tax_cents, day, created_at from town_work_gifts
  union all
  select id, 'navio' as buyer, user_id, company_id, product, qty, total_cents, tax_cents, day, created_at from export_loads);--> statement-breakpoint
-- Embarque pago nunca muda nem some.
CREATE TRIGGER export_loads_append_only
  BEFORE UPDATE OR DELETE ON "export_loads"
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
CREATE TRIGGER train_trips_append_only
  BEFORE UPDATE OR DELETE ON "train_trips"
  FOR EACH ROW EXECUTE FUNCTION nd_block_mutation();
--> statement-breakpoint
-- As obras novas entram no que já está gravado, sem mexer no que o dono ajustou (doc 53, etapa 6).
UPDATE settings SET value = '{"tratamento":{"open":true,"tabua":900,"aco":700,"days":6,"people":50000},"trataesgoto":{"open":true,"tabua":900,"aco":800,"days":5,"people":50000},"hospital":{"open":true,"tabua":1200,"aco":900,"days":7,"people":50000},"tecnica":{"open":true,"tabua":1200,"aco":600,"days":5,"people":50000},"armazem":{"open":true,"tabua":1500,"aco":500,"days":5,"people":50000},"estacao":{"open":true,"tabua":1500,"aco":1800,"days":8,"people":0},"porto":{"open":true,"tabua":2000,"aco":2000,"days":10,"people":0}}'::jsonb || value
  WHERE key = 'town.works';
