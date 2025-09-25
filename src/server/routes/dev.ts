import type { Express } from 'express';
import { count } from 'drizzle-orm';

import { getDb, schema } from '@/server/db';

const isProduction = () => (process.env.NODE_ENV ?? '').toLowerCase() === 'production';

export const registerDevRoutes = (app: Express): void => {
  app.get('/api/dev/db-check', (req, res) => {
    if (isProduction()) {
      res.status(403).json({ ok: false, message: 'db-check is disabled in production' });
      return;
    }

    const db = getDb();
    const counts: Record<string, number> = {};
    const missing: string[] = [];

    const collectCount = <TTable>(key: string, table: TTable | undefined) => {
      if (!table) {
        counts[key] = 0;
        missing.push(key);
        return;
      }

      try {
        const result = db.select({ value: count() }).from(table as never).get();
        counts[key] = Number(result?.value ?? 0);
      } catch (error) {
        counts[key] = 0;
        missing.push(key);
      }
    };

    collectCount('tenants', schema.tenants);
    collectCount('users', schema.users);
    collectCount('locations', schema.locations);
    collectCount('tables', schema.restaurantTables);
    collectCount('items', schema.menuItems);
    // Orders table may be managed by Supabase/Postgres; mark missing if unavailable locally.
    collectCount('orders', (schema as Record<string, unknown>).orders as never | undefined);

    const connected = missing.length === 0;
    const statusCode = connected ? 200 : 500;

    res.status(statusCode).json({
      ok: connected,
      connected,
      provider: 'drizzle',
      db: counts,
      missing: missing.length ? missing : undefined,
    });
  });
};
