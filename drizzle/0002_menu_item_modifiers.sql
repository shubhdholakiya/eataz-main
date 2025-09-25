ALTER TABLE "menu_items" ADD COLUMN "is_active" integer NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS "menu_item_modifiers" (
  "id" text PRIMARY KEY NOT NULL,
  "tenant_id" text NOT NULL,
  "item_id" text NOT NULL,
  "name" text NOT NULL,
  "price_delta_cents" integer NOT NULL DEFAULT 0,
  "created_at" integer NOT NULL,
  CONSTRAINT "menu_item_modifiers_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON UPDATE NO ACTION ON DELETE CASCADE,
  CONSTRAINT "menu_item_modifiers_item_id_menu_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "menu_items"("id") ON UPDATE NO ACTION ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "menu_item_modifiers_item_id_idx" ON "menu_item_modifiers" ("item_id");
