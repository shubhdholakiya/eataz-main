import { randomUUID } from 'node:crypto';

import { type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';

import { schema } from '@/server/db';
import type { MenuCategory, MenuItem, MenuItemModifier, RestaurantTable } from '@/server/db/schema';

interface SeedParams {
  tenantId: string;
  locationId: string;
  subdomain: string;
}

interface SeedResult {
  categories: MenuCategory[];
  items: MenuItem[];
  modifiers: MenuItemModifier[];
  tables: RestaurantTable[];
}

const CATEGORY_TITLES = ['Burgers', 'Sides', 'Drinks'] as const;

const ITEM_DEFINITIONS: Array<{
  name: string;
  category: typeof CATEGORY_TITLES[number];
  description?: string;
  priceCents: number;
  taxRateBps: number;
}> = [
  {
    name: 'Classic Smash Burger',
    category: 'Burgers',
    description: 'Double beef patty, cheddar, caramelized onions, special sauce',
    priceCents: 1499,
    taxRateBps: 750,
  },
  {
    name: 'Spicy Chicken Sandwich',
    category: 'Burgers',
    description: 'Crispy chicken thigh, chili aioli, pickles',
    priceCents: 1399,
    taxRateBps: 750,
  },
  {
    name: 'Truffle Parmesan Fries',
    category: 'Sides',
    priceCents: 699,
    taxRateBps: 750,
  },
  {
    name: 'Superfood Side Salad',
    category: 'Sides',
    description: 'Kale, quinoa, roasted veggies, citrus vinaigrette',
    priceCents: 799,
    taxRateBps: 750,
  },
  {
    name: 'House Lemonade',
    category: 'Drinks',
    priceCents: 399,
    taxRateBps: 750,
  },
  {
    name: 'Nitro Cold Brew',
    category: 'Drinks',
    priceCents: 499,
    taxRateBps: 750,
  },
];

const MODIFIER_DEFINITIONS: Record<string, Array<{ name: string; priceDeltaCents: number }>> = {
  'Classic Smash Burger': [
    { name: 'Extra Cheese', priceDeltaCents: 150 },
    { name: 'Gluten-Free Bun', priceDeltaCents: 200 },
  ],
  'Spicy Chicken Sandwich': [
    { name: 'Extra Pickles', priceDeltaCents: 75 },
    { name: 'Make it Extra Spicy', priceDeltaCents: 0 },
  ],
  'House Lemonade': [
    { name: 'Add Strawberry', priceDeltaCents: 125 },
  ],
};

export const seedDefaultTenantData = (
  db: BetterSQLite3Database<typeof schema>,
  params: SeedParams,
): SeedResult => {
  const now = Date.now();

  return db.transaction((tx) => {
    const categoryRecords: MenuCategory[] = CATEGORY_TITLES.map((title, index) => ({
      id: randomUUID(),
      tenantId: params.tenantId,
      name: title,
      sortOrder: index,
      createdAt: now,
    }));

    tx.insert(schema.menuCategories).values(categoryRecords).run();

    const categoryByName = new Map(categoryRecords.map((category) => [category.name, category] as const));

    const itemRecords: MenuItem[] = ITEM_DEFINITIONS.map((definition, index) => ({
      id: randomUUID(),
      tenantId: params.tenantId,
      categoryId: categoryByName.get(definition.category)!.id,
      name: definition.name,
      description: definition.description ?? null,
      priceCents: definition.priceCents,
      taxRateBps: definition.taxRateBps,
      isActive: true,
      createdAt: now + index,
    }));

    tx.insert(schema.menuItems).values(itemRecords).run();

    const modifierRecords: MenuItemModifier[] = itemRecords.flatMap((item, itemIndex) => {
      const definitions = MODIFIER_DEFINITIONS[item.name];
      if (!definitions || definitions.length === 0) {
        return [];
      }

      return definitions.map((modifier, modIndex) => ({
        id: randomUUID(),
        tenantId: params.tenantId,
        itemId: item.id,
        name: modifier.name,
        priceDeltaCents: modifier.priceDeltaCents,
        createdAt: now + 100 + itemIndex * 10 + modIndex,
      } satisfies MenuItemModifier));
    });

    if (modifierRecords.length > 0) {
      tx.insert(schema.menuItemModifiers).values(modifierRecords).run();
    }

    const tableRecords: RestaurantTable[] = Array.from({ length: 10 }).map((_, index) => {
      const tableNumber = index + 1;
      return {
        id: randomUUID(),
        tenantId: params.tenantId,
        locationId: params.locationId,
        tableNumber,
        qrCodeSlug: `${params.subdomain}-table-${tableNumber}`,
        createdAt: now + 100 + tableNumber,
      } satisfies RestaurantTable;
    });

    tx.insert(schema.restaurantTables).values(tableRecords).run();

    return {
      categories: categoryRecords,
      items: itemRecords,
      modifiers: modifierRecords,
      tables: tableRecords,
    };
  });
};
