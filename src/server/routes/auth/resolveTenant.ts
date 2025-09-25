import type { Express } from 'express';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { getDb, schema } from '@/server/db';

const querySchema = z.object({
  slug: z.string().min(1).max(64),
});

export const registerResolveTenantRoute = (app: Express): void => {
  app.get('/api/auth/resolve-tenant', (req, res) => {
    const parsed = querySchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const db = getDb();
    const slug = parsed.data.slug.trim().toLowerCase();

    const tenant = db
      .select()
      .from(schema.tenants)
      .where(eq(schema.tenants.subdomain, slug))
      .get();

    if (!tenant) {
      res.status(404).json({ ok: false, message: 'Tenant not found' });
      return;
    }

    res.json({
      ok: true,
      tenant: {
        id: tenant.id,
        slug: tenant.subdomain,
      },
    });
  });
};
