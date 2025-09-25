import type { Express } from 'express';
import { randomUUID } from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';

import { getDb, schema } from '@/server/db';

const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(128),
  sortOrder: z.number().int().nonnegative().optional(),
});

const createItemSchema = z.object({
  categoryId: z.string().trim().min(1),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(512).optional(),
  priceCents: z.number().int().nonnegative(),
  taxRateBps: z.number().int().min(0).max(10000).optional(),
  isActive: z.boolean().optional(),
});

const toggleEightySixSchema = z.object({
  isEightySixed: z.boolean(),
});

const modifierQuerySchema = z
  .object({
    itemId: z.string().trim().min(1).optional(),
  })
  .passthrough();

const createModifierSchema = z.object({
  itemId: z.string().trim().min(1),
  name: z.string().trim().min(1).max(160),
  priceDeltaCents: z.number().int().min(-5000).max(100000).optional(),
});

const booleanFromQuery = z
  .union([
    z.literal('true'),
    z.literal('false'),
    z.literal('1'),
    z.literal('0'),
    z.literal('yes'),
    z.literal('no'),
    z.boolean(),
  ])
  .optional()
  .transform((value) => {
    if (value === undefined) {
      return undefined;
    }
    if (typeof value === 'boolean') {
      return value;
    }
    const normalized = value.toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'yes';
  });

const activeOnlyQuerySchema = z
  .object({
    activeOnly: booleanFromQuery,
  })
  .passthrough();

type MenuItemRow = typeof schema.menuItems.$inferSelect;
type MenuItemModifierRow = typeof schema.menuItemModifiers.$inferSelect;

type ApiMenuItem = {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  priceCents: number;
  taxRateBps: number;
  isEightySixed: boolean;
  modifiers: Array<{
    id: string;
    name: string;
    priceDeltaCents: number;
  }>;
};

const mapMenuItem = (item: MenuItemRow, modifiers: MenuItemModifierRow[]): ApiMenuItem => ({
  id: item.id,
  categoryId: item.categoryId,
  name: item.name,
  description: item.description ?? null,
  priceCents: item.priceCents,
  taxRateBps: item.taxRateBps,
  isEightySixed: item.isActive === false,
  modifiers: modifiers.map((modifier) => ({
    id: modifier.id,
    name: modifier.name,
    priceDeltaCents: modifier.priceDeltaCents,
  })),
});

const resolvePrimaryTenantId = (db: ReturnType<typeof getDb>): string | null => {
  const tenant = db.select({ id: schema.tenants.id }).from(schema.tenants).get();
  return tenant?.id ?? null;
};

export const registerMenuRoutes = (app: Express): void => {
  app.get('/api/categories', (_req, res) => {
    try {
      const db = getDb();
      const categories = db
        .select()
        .from(schema.menuCategories)
        .orderBy(asc(schema.menuCategories.sortOrder), asc(schema.menuCategories.createdAt))
        .all();

      res.json({
        categories: categories.map((category) => ({
          id: category.id,
          name: category.name,
          sortOrder: category.sortOrder,
          createdAt: category.createdAt,
        })),
      });
    } catch (error) {
      console.error('[menu] failed to fetch categories', error);
      res.status(500).json({ message: 'Failed to load categories' });
    }
  });

  app.post('/api/categories', (req, res) => {
    const parsed = createCategorySchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid category payload', errors: parsed.error.flatten() });
      return;
    }

    try {
      const db = getDb();
      const tenantId = resolvePrimaryTenantId(db);
      if (!tenantId) {
        res.status(500).json({ message: 'No tenant configured' });
        return;
      }

      const { name, sortOrder } = parsed.data;
      const normalizedName = name.trim();

      const existingForTenant = db
        .select({ sortOrder: schema.menuCategories.sortOrder })
        .from(schema.menuCategories)
        .where(eq(schema.menuCategories.tenantId, tenantId))
        .all();

      const currentMax = existingForTenant.reduce((max, entry) => Math.max(max, entry.sortOrder), -1);
      const effectiveSortOrder = typeof sortOrder === 'number' ? sortOrder : currentMax + 1;

      const category = {
        id: randomUUID(),
        tenantId,
        name: normalizedName,
        sortOrder: effectiveSortOrder,
        createdAt: Date.now(),
      } satisfies typeof schema.menuCategories.$inferInsert;

      db.insert(schema.menuCategories).values(category).run();

      res.status(201).json({
        category: {
          id: category.id,
          name: category.name,
          sortOrder: category.sortOrder,
          createdAt: category.createdAt,
        },
      });
    } catch (error) {
      console.error('[menu] failed to create category', error);
      res.status(500).json({ message: 'Failed to create category' });
    }
  });

  app.get('/api/items', (req, res) => {
    const parsedQuery = activeOnlyQuerySchema.safeParse(req.query ?? {});
    if (!parsedQuery.success) {
      res.status(400).json({ message: 'Invalid query parameters', errors: parsedQuery.error.flatten() });
      return;
    }

    const activeOnly = parsedQuery.data.activeOnly ?? false;

    try {
      const db = getDb();
      const items = db
        .select()
        .from(schema.menuItems)
        .orderBy(asc(schema.menuItems.createdAt))
        .all();

      const filteredItems = activeOnly ? items.filter((item) => item.isActive) : items;

      const modifiers = db
        .select()
        .from(schema.menuItemModifiers)
        .orderBy(asc(schema.menuItemModifiers.createdAt))
        .all();

      const modifiersByItem = modifiers.reduce<Record<string, MenuItemModifierRow[]>>((acc, modifier) => {
        const list = acc[modifier.itemId] ?? [];
        list.push(modifier);
        acc[modifier.itemId] = list;
        return acc;
      }, {});

      const mapped = filteredItems.map((item) => mapMenuItem(item, modifiersByItem[item.id] ?? []));

      res.json({ items: mapped });
    } catch (error) {
      console.error('[menu] failed to fetch items', error);
      res.status(500).json({ message: 'Failed to load items' });
    }
  });

  app.post('/api/items', (req, res) => {
    const parsed = createItemSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid item payload', errors: parsed.error.flatten() });
      return;
    }

    try {
      const db = getDb();
      const { categoryId, name, description, priceCents, taxRateBps, isActive } = parsed.data;

      const category = db
        .select({
          id: schema.menuCategories.id,
          tenantId: schema.menuCategories.tenantId,
        })
        .from(schema.menuCategories)
        .where(eq(schema.menuCategories.id, categoryId))
        .get();

      if (!category) {
        res.status(404).json({ message: 'Category not found' });
        return;
      }

      const now = Date.now();
      const item = {
        id: randomUUID(),
        tenantId: category.tenantId,
        categoryId,
        name: name.trim(),
        description: description ? description.trim() : null,
        priceCents,
        taxRateBps: typeof taxRateBps === 'number' ? taxRateBps : 0,
        isActive: isActive ?? true,
        createdAt: now,
      } satisfies typeof schema.menuItems.$inferInsert;

      db.insert(schema.menuItems).values(item).run();

      res.status(201).json({
        item: mapMenuItem(item, []),
      });
    } catch (error) {
      console.error('[menu] failed to create item', error);
      res.status(500).json({ message: 'Failed to create item' });
    }
  });

  app.patch('/api/items/:id/86', (req, res) => {
    const itemId = req.params.id;
    if (!itemId) {
      res.status(400).json({ message: 'Item id is required' });
      return;
    }

    const parsed = toggleEightySixSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    try {
      const db = getDb();

      const item = db
        .select()
        .from(schema.menuItems)
        .where(eq(schema.menuItems.id, itemId))
        .get();

      if (!item) {
        res.status(404).json({ message: 'Menu item not found' });
        return;
      }

      db
        .update(schema.menuItems)
        .set({ isActive: !parsed.data.isEightySixed })
        .where(eq(schema.menuItems.id, itemId))
        .run();

      const updated = db
        .select()
        .from(schema.menuItems)
        .where(eq(schema.menuItems.id, itemId))
        .get();

      const modifiers = db
        .select()
        .from(schema.menuItemModifiers)
        .where(eq(schema.menuItemModifiers.itemId, itemId))
        .orderBy(asc(schema.menuItemModifiers.createdAt))
        .all();

      res.json({ item: mapMenuItem(updated, modifiers) });
    } catch (error) {
      console.error('[menu] failed to toggle 86', error);
      res.status(500).json({ message: 'Failed to update menu item' });
    }
  });

  app.get('/api/modifiers', (req, res) => {
    const parsed = modifierQuerySchema.safeParse(req.query ?? {});
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid query parameters', errors: parsed.error.flatten() });
      return;
    }

    try {
      const db = getDb();
      const { itemId } = parsed.data;

      let query = db.select().from(schema.menuItemModifiers);
      if (itemId) {
        query = query.where(eq(schema.menuItemModifiers.itemId, itemId));
      }

      const collection = query.orderBy(asc(schema.menuItemModifiers.createdAt)).all();

      res.json({
        modifiers: collection.map((modifier) => ({
          id: modifier.id,
          itemId: modifier.itemId,
          name: modifier.name,
          priceDeltaCents: modifier.priceDeltaCents,
          createdAt: modifier.createdAt,
        })),
      });
    } catch (error) {
      console.error('[menu] failed to fetch modifiers', error);
      res.status(500).json({ message: 'Failed to load modifiers' });
    }
  });

  app.post('/api/modifiers', (req, res) => {
    const parsed = createModifierSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid modifier payload', errors: parsed.error.flatten() });
      return;
    }

    try {
      const db = getDb();
      const { itemId, name, priceDeltaCents } = parsed.data;

      const item = db
        .select({
          id: schema.menuItems.id,
          tenantId: schema.menuItems.tenantId,
        })
        .from(schema.menuItems)
        .where(eq(schema.menuItems.id, itemId))
        .get();

      if (!item) {
        res.status(404).json({ message: 'Menu item not found' });
        return;
      }

      const modifier = {
        id: randomUUID(),
        tenantId: item.tenantId,
        itemId,
        name: name.trim(),
        priceDeltaCents: typeof priceDeltaCents === 'number' ? priceDeltaCents : 0,
        createdAt: Date.now(),
      } satisfies typeof schema.menuItemModifiers.$inferInsert;

      db.insert(schema.menuItemModifiers).values(modifier).run();

      res.status(201).json({
        modifier: {
          id: modifier.id,
          itemId: modifier.itemId,
          name: modifier.name,
          priceDeltaCents: modifier.priceDeltaCents,
          createdAt: modifier.createdAt,
        },
      });
    } catch (error) {
      console.error('[menu] failed to create modifier', error);
      res.status(500).json({ message: 'Failed to create modifier' });
    }
  });

  app.get('/api/menu', (req, res) => {
    const parsedQuery = activeOnlyQuerySchema.safeParse(req.query ?? {});
    if (!parsedQuery.success) {
      res.status(400).json({ message: 'Invalid query parameters', errors: parsedQuery.error.flatten() });
      return;
    }

    const activeOnly = parsedQuery.data.activeOnly ?? false;

    try {
      const db = getDb();
      const categories = db
        .select()
        .from(schema.menuCategories)
        .orderBy(asc(schema.menuCategories.sortOrder), asc(schema.menuCategories.createdAt))
        .all();

      const items = db
        .select()
        .from(schema.menuItems)
        .orderBy(asc(schema.menuItems.createdAt))
        .all();

      const filteredItems = activeOnly ? items.filter((item) => item.isActive) : items;

      const modifiers = db
        .select()
        .from(schema.menuItemModifiers)
        .orderBy(asc(schema.menuItemModifiers.createdAt))
        .all();

      const modifiersByItem = modifiers.reduce<Record<string, MenuItemModifierRow[]>>((acc, modifier) => {
        const list = acc[modifier.itemId] ?? [];
        list.push(modifier);
        acc[modifier.itemId] = list;
        return acc;
      }, {});

      const itemsByCategory = filteredItems.reduce<Record<string, ApiMenuItem[]>>((acc, item) => {
        const mapped = mapMenuItem(item, modifiersByItem[item.id] ?? []);
        const list = acc[item.categoryId] ?? [];
        list.push(mapped);
        acc[item.categoryId] = list;
        return acc;
      }, {});

      const payload = categories
        .map((category) => {
          const categoryItems = (itemsByCategory[category.id] ?? []).sort((a, b) => a.name.localeCompare(b.name));
          return {
            id: category.id,
            name: category.name,
            position: category.sortOrder,
            items: categoryItems,
          };
        })
        .filter((category) => !activeOnly || category.items.length > 0);

      res.json({ categories: payload });
    } catch (error) {
      console.error('[menu] failed to fetch menu', error);
      res.status(500).json({ message: 'Failed to load menu' });
    }
  });
};
