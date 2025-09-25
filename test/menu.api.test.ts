import request from "supertest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";

import { createApp } from "@/server/app";
import { closeDb, getDb, schema } from "@/server/db";

const seedTenantAndCategory = () => {
  const db = getDb();
  const now = Date.now();
  const tenantId = randomUUID();
  const categoryId = randomUUID();

  db.insert(schema.tenants)
    .values({
      id: tenantId,
      name: "Test Tenant",
      subdomain: `tenant-${tenantId.slice(0, 8)}`,
      timezone: "UTC",
      createdAt: now,
    })
    .run();

  db.insert(schema.menuCategories)
    .values({
      id: categoryId,
      tenantId,
      name: "Mains",
      sortOrder: 0,
      createdAt: now,
    })
    .run();

  return { tenantId, categoryId };
};

const insertMenuItem = (
  tenantId: string,
  categoryId: string,
  overrides: Partial<typeof schema.menuItems.$inferInsert> = {},
) => {
  const db = getDb();
  const itemId = randomUUID();
  const now = Date.now();

  db.insert(schema.menuItems)
    .values({
      id: itemId,
      tenantId,
      categoryId,
      name: overrides.name ?? "Menu Item",
      description: overrides.description ?? null,
      priceCents: overrides.priceCents ?? 1299,
      taxRateBps: overrides.taxRateBps ?? 750,
      isActive: overrides.isActive ?? true,
      createdAt: overrides.createdAt ?? now,
    })
    .run();

  return itemId;
};

describe("Menu APIs", () => {
  beforeAll(() => {
    process.env.NODE_ENV = "test";
    process.env.EATAZ_DB_PATH = ":memory:";
  });

  beforeEach(() => {
    closeDb();
  });

  afterAll(() => {
    closeDb();
  });

  it("toggles menu item availability via PATCH /api/items/:id/86", async () => {
    const { tenantId, categoryId } = seedTenantAndCategory();
    const itemId = insertMenuItem(tenantId, categoryId, { name: "Classic Burger" });

    const app = createApp();

    const itemsResponse = await request(app).get("/api/items");
    expect(itemsResponse.status).toBe(200);
    expect(itemsResponse.body.items).toHaveLength(1);

    const toggleOff = await request(app)
      .patch(`/api/items/${itemId}/86`)
      .send({ isEightySixed: true });

    expect(toggleOff.status).toBe(200);
    expect(toggleOff.body).toMatchObject({
      item: expect.objectContaining({ id: itemId, isEightySixed: true }),
    });

    const db = getDb();
    const storedAfterToggle = db
      .select({ isActive: schema.menuItems.isActive })
      .from(schema.menuItems)
      .where(eq(schema.menuItems.id, itemId))
      .get();
    expect(storedAfterToggle?.isActive).toBe(false);

    const toggleOn = await request(app)
      .patch(`/api/items/${itemId}/86`)
      .send({ isEightySixed: false });

    expect(toggleOn.status).toBe(200);
    expect(toggleOn.body).toMatchObject({
      item: expect.objectContaining({ id: itemId, isEightySixed: false }),
    });

    const storedAfterReset = db
      .select({ isActive: schema.menuItems.isActive })
      .from(schema.menuItems)
      .where(eq(schema.menuItems.id, itemId))
      .get();
    expect(storedAfterReset?.isActive).toBe(true);
  });

  it("omits inactive items from GET /api/menu when activeOnly=true", async () => {
    const { tenantId, categoryId } = seedTenantAndCategory();
    const activeItemId = insertMenuItem(tenantId, categoryId, { name: "House Salad" });
    const inactiveItemId = insertMenuItem(tenantId, categoryId, { name: "Seasonal Soup" });

    const app = createApp();

    const initialMenu = await request(app).get("/api/menu");
    expect(initialMenu.status).toBe(200);
    expect(initialMenu.body.categories[0].items).toHaveLength(2);

    await request(app)
      .patch(`/api/items/${inactiveItemId}/86`)
      .send({ isEightySixed: true })
      .expect(200);

    const activeOnlyResponse = await request(app)
      .get("/api/menu")
      .query({ activeOnly: "true" })
      .expect(200);

    const activeOnlyItems = activeOnlyResponse.body.categories.flatMap((category: { items: Array<{ id: string }> }) => category.items);
    expect(activeOnlyItems).toEqual([
      expect.objectContaining({ id: activeItemId, isEightySixed: false }),
    ]);

    const includeInactive = await request(app)
      .get("/api/menu")
      .query({ activeOnly: "false" })
      .expect(200);

    const allItems = includeInactive.body.categories.flatMap((category: { items: Array<{ id: string }> }) => category.items);
    expect(allItems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: activeItemId, isEightySixed: false }),
        expect.objectContaining({ id: inactiveItemId, isEightySixed: true }),
      ]),
    );
  });
});
