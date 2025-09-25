import type { Express } from 'express';
import { eq } from 'drizzle-orm';
import QRCode from 'qrcode';

import { getDb, schema } from '@/server/db';
import { buildTableDeepLink } from '@/server/utils/deepLinks';

export const registerTableRoutes = (app: Express): void => {
  app.get('/api/tables', async (_req, res) => {
    try {
      const db = getDb();
      const tables = db.select().from(schema.restaurantTables).all();
      res.json({
        tables: tables.map((table) => ({
          id: table.id,
          tableNumber: table.tableNumber.toString(),
          qrCodeSlug: table.qrCodeSlug,
          location: null,
          seats: null,
          status: 'OPEN' as const,
          lastOrderAt: null,
        })),
      });
    } catch (error) {
      console.error('[tables] failed to fetch tables', error);
      res.status(500).json({ message: 'Failed to fetch tables' });
    }
  });

  app.post('/api/tables/:id/qr', async (req, res) => {
    const { id } = req.params;

    if (!id) {
      res.status(400).json({ ok: false, message: 'Table id is required' });
      return;
    }

    const db = getDb();

    const table = db
      .select()
      .from(schema.restaurantTables)
      .where(eq(schema.restaurantTables.id, id))
      .get();

    if (!table) {
      res.status(404).json({ ok: false, message: 'Table not found' });
      return;
    }

    const tenant = db
      .select()
      .from(schema.tenants)
      .where(eq(schema.tenants.id, table.tenantId))
      .get();

    if (!tenant) {
      res.status(500).json({ ok: false, message: 'Tenant missing for table' });
      return;
    }

    const deepLink = buildTableDeepLink(tenant.subdomain, table.qrCodeSlug);

    try {
      const svg = await QRCode.toString(deepLink, { type: 'svg' });
      const pngDataUrl = await QRCode.toDataURL(deepLink, { width: 512 });

      res.json({
        ok: true,
        table: {
          id: table.id,
          qrCodeSlug: table.qrCodeSlug,
          deepLink,
        },
        assets: {
          svg,
          pngDataUrl,
        },
      });
    } catch (error) {
      res.status(500).json({ ok: false, message: 'Failed to generate QR code' });
    }
  });
};
