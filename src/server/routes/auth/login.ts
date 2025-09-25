import type { Express } from 'express';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { getDb, schema } from '@/server/db';

import { setSessionCookie } from './utils';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const registerLoginRoute = (app: Express): void => {
  app.post('/api/auth/login', async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const db = getDb();

    const email = parsed.data.email.trim().toLowerCase();
    const { password } = parsed.data;

    const user = db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .get();

    if (!user) {
      res.status(401).json({ ok: false, message: 'Invalid credentials' });
      return;
    }

    const passwordOk = await bcrypt.compare(password, user.passwordHash);

    if (!passwordOk) {
      res.status(401).json({ ok: false, message: 'Invalid credentials' });
      return;
    }

    const tenant = db
      .select()
      .from(schema.tenants)
      .where(eq(schema.tenants.id, user.tenantId))
      .get();

    if (!tenant) {
      res.status(500).json({ ok: false, message: 'Tenant not found for user' });
      return;
    }

    setSessionCookie(res, { userId: user.id, tenantId: tenant.id });

    res.json({
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
      tenant: {
        id: tenant.id,
        slug: tenant.subdomain,
      },
    });
  });
};
