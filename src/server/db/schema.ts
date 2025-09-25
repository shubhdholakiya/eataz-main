import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { relations } from 'drizzle-orm';

export const tenants = sqliteTable('tenants', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  subdomain: text('subdomain').notNull().unique(),
  timezone: text('timezone').notNull(),
  createdAt: integer('created_at').notNull(),
});

export const locations = sqliteTable('locations', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id')
    .notNull()
    .references(() => tenants.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  timezone: text('timezone').notNull(),
  createdAt: integer('created_at').notNull(),
});

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    authUserId: text('auth_user_id'),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash'),
    role: text('role').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => ({
    authUserIdx: uniqueIndex('users_auth_user_id_idx').on(table.authUserId),
  }),
);

export const menuCategories = sqliteTable('menu_categories', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id')
    .notNull()
    .references(() => tenants.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull(),
  createdAt: integer('created_at').notNull(),
});

export const menuItems = sqliteTable('menu_items', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id')
    .notNull()
    .references(() => tenants.id, { onDelete: 'cascade' }),
  categoryId: text('category_id')
    .notNull()
    .references(() => menuCategories.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  priceCents: integer('price_cents').notNull(),
  taxRateBps: integer('tax_rate_bps').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at').notNull(),
});

export const menuItemModifiers = sqliteTable('menu_item_modifiers', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id')
    .notNull()
    .references(() => tenants.id, { onDelete: 'cascade' }),
  itemId: text('item_id')
    .notNull()
    .references(() => menuItems.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  priceDeltaCents: integer('price_delta_cents').notNull().default(0),
  createdAt: integer('created_at').notNull(),
});

export const restaurantTables = sqliteTable('restaurant_tables', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id')
    .notNull()
    .references(() => tenants.id, { onDelete: 'cascade' }),
  locationId: text('location_id')
    .notNull()
    .references(() => locations.id, { onDelete: 'cascade' }),
  tableNumber: integer('table_number').notNull(),
  qrCodeSlug: text('qr_code_slug').notNull().unique(),
  createdAt: integer('created_at').notNull(),
});

export const tenantRelations = relations(tenants, ({ many }) => ({
  locations: many(locations),
  users: many(users),
  categories: many(menuCategories),
  tables: many(restaurantTables),
  modifiers: many(menuItemModifiers),
}));

export const locationRelations = relations(locations, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [locations.tenantId],
    references: [tenants.id],
  }),
  tables: many(restaurantTables),
}));

export const userRelations = relations(users, ({ one }) => ({
  tenant: one(tenants, {
    fields: [users.tenantId],
    references: [tenants.id],
  }),
}));

export const categoryRelations = relations(menuCategories, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [menuCategories.tenantId],
    references: [tenants.id],
  }),
  items: many(menuItems),
}));

export const menuItemRelations = relations(menuItems, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [menuItems.tenantId],
    references: [tenants.id],
  }),
  category: one(menuCategories, {
    fields: [menuItems.categoryId],
    references: [menuCategories.id],
  }),
  modifiers: many(menuItemModifiers),
}));

export const menuItemModifierRelations = relations(menuItemModifiers, ({ one }) => ({
  tenant: one(tenants, {
    fields: [menuItemModifiers.tenantId],
    references: [tenants.id],
  }),
  item: one(menuItems, {
    fields: [menuItemModifiers.itemId],
    references: [menuItems.id],
  }),
}));

export const restaurantTableRelations = relations(restaurantTables, ({ one }) => ({
  tenant: one(tenants, {
    fields: [restaurantTables.tenantId],
    references: [tenants.id],
  }),
  location: one(locations, {
    fields: [restaurantTables.locationId],
    references: [locations.id],
  }),
}));

export type Tenant = typeof tenants.$inferSelect;
export type Location = typeof locations.$inferSelect;
export type User = typeof users.$inferSelect;
export type MenuCategory = typeof menuCategories.$inferSelect;
export type MenuItem = typeof menuItems.$inferSelect;
export type MenuItemModifier = typeof menuItemModifiers.$inferSelect;
export type RestaurantTable = typeof restaurantTables.$inferSelect;
