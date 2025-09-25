import type { Express } from 'express';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { getDb, schema } from '@/server/db';
import { seedDefaultTenantData } from '@/server/seed/defaultTenantSeed';
import { buildTableDeepLink } from '@/server/utils/deepLinks';

import { resolveSessionPayload } from './auth/session';
import { setSessionCookie } from './auth/utils';
import { registerDevRoutes } from './dev';

const isProduction = () => (process.env.NODE_ENV ?? '').toLowerCase() === 'production';

const signupSchema = z
  .object({
    email: z.string().email().max(320),
    password: z.string().min(8).max(128).optional(),
    authUserId: z.string().min(8).max(255).optional(),
    restaurantName: z.string().min(2).max(120),
    subdomain: z
      .string()
      .min(3)
      .max(32)
      .regex(/^[a-z0-9-]+$/i, 'Subdomain must be alphanumeric with optional dashes'),
    tz: z.string().min(2).max(64),
  })
  .refine((data) => data.password || data.authUserId, {
    message: 'Provide either password or authUserId',
    path: ['password'],
  });

const attachTenantSchema = z
  .object({
    mode: z.enum(['attach', 'autoprovision']),
    tenantSlug: z.string().min(3).max(64).optional(),
    restaurantName: z.string().min(2).max(120).optional(),
    tz: z.string().min(2).max(64).optional(),
    authUserId: z.string().min(6).max(255).optional(),
    email: z.string().email().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === 'attach' && !data.tenantSlug) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'tenantSlug is required when mode is "attach"',
        path: ['tenantSlug'],
      });
    }

    if (data.mode === 'autoprovision' && !data.email && !data.authUserId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'authUserId or email required for autoprovision',
        path: ['authUserId'],
      });
    }
  });

const sanitizeSlug = (raw: string): string =>
  raw
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

const ensureUniqueSlug = (base: string): string => {
  const db = getDb();
  const normalizedBase = base || 'restaurant';
  let candidate = normalizedBase;
  let suffix = 1;

  while (
    db
      .select({ id: schema.tenants.id })
      .from(schema.tenants)
      .where(eq(schema.tenants.subdomain, candidate))
      .get()
  ) {
    candidate = `${normalizedBase}-${suffix}`;
    suffix += 1;
  }

  return candidate;
};

const findUserByAuthOrEmail = (
  authUserId: string | undefined,
  email: string | undefined,
) => {
  const db = getDb();

  if (authUserId) {
    const byAuth = db
      .select()
      .from(schema.users)
      .where(eq(schema.users.authUserId, authUserId))
      .get();

    if (byAuth) {
      return byAuth;
    }
  }

  if (email) {
    return db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .get();
  }

  return null;
};

export const registerOnboardingRoutes = (app: Express): void => {
  app.post('/api/onboarding/signup', async (req, res) => {
    try {
      const parsed = signupSchema.safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          errors: parsed.error.flatten().fieldErrors,
        });
        return;
      }

      const db = getDb();

      const email = parsed.data.email.trim().toLowerCase();
      const subdomain = parsed.data.subdomain.trim().toLowerCase();
      const { password, restaurantName, tz, authUserId } = parsed.data;

      const existingUserByEmail = db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, email))
        .get();

      if (existingUserByEmail) {
        res.status(409).json({ ok: false, message: 'User already exists' });
        return;
      }

      if (authUserId) {
        const existingUserByAuth = db
          .select()
          .from(schema.users)
          .where(eq(schema.users.authUserId, authUserId))
          .get();

        if (existingUserByAuth) {
          res.status(409).json({ ok: false, message: 'User already exists' });
          return;
        }
      }

      const existingTenant = db
        .select()
        .from(schema.tenants)
        .where(eq(schema.tenants.subdomain, subdomain))
        .get();

      if (existingTenant) {
        res.status(409).json({ ok: false, message: 'Subdomain already in use' });
        return;
      }

      const now = Date.now();
      const tenantId = randomUUID();
      const locationId = randomUUID();
      const userId = randomUUID();

      let passwordHash: string | null = null;
      if (password) {
        passwordHash = await bcrypt.hash(password, 11);
      }

      db.transaction((tx) => {
        tx.insert(schema.tenants).values({
          id: tenantId,
          name: restaurantName,
          subdomain,
          timezone: tz,
          createdAt: now,
        }).run();

      tx.insert(schema.locations).values({
        id: locationId,
        tenantId,
        name: `${restaurantName} - Main`,
        timezone: tz,
        createdAt: now,
      }).run();

        tx.insert(schema.users).values({
          id: userId,
          tenantId,
          email,
          authUserId: authUserId ?? null,
          passwordHash,
          role: 'owner',
          createdAt: now,
        }).run();
      });

      const seedResult = seedDefaultTenantData(db, {
        tenantId,
        locationId,
        subdomain,
      });

      setSessionCookie(res, { userId, tenantId });

      res.status(201).json({
        ok: true,
        tenant: {
          id: tenantId,
          name: restaurantName,
          subdomain,
          timezone: tz,
        },
        location: {
          id: locationId,
          name: `${restaurantName} - Main`,
          timezone: tz,
        },
        user: {
          id: userId,
          email,
          role: 'owner',
        },
        checklist: {
          next: ['scan a QR', 'place an order'],
          tables: seedResult.tables.map((table) => ({
            id: table.id,
            qrCodeSlug: table.qrCodeSlug,
            deepLink: buildTableDeepLink(subdomain, table.qrCodeSlug),
          })),
        },
      });
    } catch (error) {
      console.error('[onboarding] signup failed', error);
      res.status(500).json({ ok: false, message: 'Signup failed' });
    }
  });

  app.post('/api/onboarding/attach-tenant', (req, res) => {
    if (isProduction()) {
      res.status(403).json({ ok: false, message: 'attach-tenant is disabled in production' });
      return;
    }

    const parsed = attachTenantSchema.safeParse(req.body ?? {});

    if (!parsed.success) {
      res.status(400).json({ ok: false, errors: parsed.error.flatten().fieldErrors });
      return;
    }

    const { mode, tenantSlug, restaurantName, tz, authUserId, email } = parsed.data;
    const db = getDb();

    const sessionResult = resolveSessionPayload(req, res);
    const sessionUser = sessionResult.kind === 'authenticated' ? sessionResult.userRecord : null;

    const normalizedEmail = (email ?? sessionUser?.email ?? '').toLowerCase();
    const resolvedAuthUserId = authUserId ?? sessionUser?.authUserId ?? undefined;

    const matchedUser = sessionUser ?? findUserByAuthOrEmail(resolvedAuthUserId, normalizedEmail || undefined);

    const respondWithTenant = (action: string, tenantRecord: typeof schema.tenants.$inferSelect, userId: string) => {
      setSessionCookie(res, { userId, tenantId: tenantRecord.id });
      const userForLog = normalizedEmail || matchedUser?.email || 'unknown';
      console.log('[attach-tenant] action=%s user=%s tenant=%s', action, userForLog, tenantRecord.subdomain);
      res.json({
        ok: true,
        tenant: {
          id: tenantRecord.id,
          slug: tenantRecord.subdomain,
          name: tenantRecord.name,
        },
      });
    };

    if (matchedUser?.tenantId) {
      const existingTenant = db
        .select()
        .from(schema.tenants)
        .where(eq(schema.tenants.id, matchedUser.tenantId))
        .get();

      if (existingTenant) {
        respondWithTenant(mode, existingTenant, matchedUser.id);
        return;
      }
    }

    if (mode === 'attach') {
      if (!tenantSlug) {
        res.status(400).json({ ok: false, message: 'tenantSlug is required when mode is "attach"' });
        return;
      }

      const tenantRecord = db
        .select()
        .from(schema.tenants)
        .where(eq(schema.tenants.subdomain, tenantSlug))
        .get();

      if (!tenantRecord) {
        res.status(404).json({ ok: false, message: 'Tenant not found' });
        return;
      }

      if (!matchedUser) {
        res.status(404).json({ ok: false, message: 'User not found for attach' });
        return;
      }

      if (matchedUser.tenantId !== tenantRecord.id || (resolvedAuthUserId && matchedUser.authUserId !== resolvedAuthUserId)) {
        db
          .update(schema.users)
          .set({ tenantId: tenantRecord.id, authUserId: resolvedAuthUserId ?? matchedUser.authUserId })
          .where(eq(schema.users.id, matchedUser.id))
          .run();
      }

      respondWithTenant('attach', tenantRecord, matchedUser.id);
      return;
    }

    if (!normalizedEmail) {
      res.status(400).json({ ok: false, message: 'Email is required to autoprovision tenant' });
      return;
    }

    const now = Date.now();
    const emailPrefix = sanitizeSlug(normalizedEmail.split('@')[0] || 'restaurant');
    const randomSuffix = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(-3) || 'dev';
    const baseSeed = tenantSlug ? sanitizeSlug(tenantSlug) : emailPrefix;
    const slugSeed = baseSeed ? `${baseSeed}-${randomSuffix}` : `restaurant-${randomSuffix}`;
    const finalSlug = ensureUniqueSlug(slugSeed);
    const tenantName = restaurantName?.trim() || `${(normalizedEmail.split('@')[0] || 'Your')}'s Restaurant`;
    const timezone = tz ?? 'America/Los_Angeles';
    const tenantId = randomUUID();
    const locationId = randomUUID();
    const categoryId = randomUUID();
    const userId = matchedUser?.id ?? randomUUID();

    db.transaction((tx) => {
      tx.insert(schema.tenants).values({
        id: tenantId,
        name: tenantName,
        subdomain: finalSlug,
        timezone,
        createdAt: now,
      }).run();

      tx.insert(schema.locations).values({
        id: locationId,
        tenantId,
        name: `${tenantName} - Main`,
        timezone,
        createdAt: now,
      }).run();

      const menuItems = [
        { name: 'Signature Burger', priceCents: 1099 },
        { name: 'Crinkle Fries', priceCents: 399 },
        { name: 'House Soda', priceCents: 299 },
      ] as const;

      tx.insert(schema.menuCategories)
        .values({
          id: categoryId,
          tenantId,
          name: 'Featured',
          sortOrder: 0,
          createdAt: now,
        })
        .run();

      tx.insert(schema.menuItems)
        .values(
          menuItems.map((item, index) => ({
            id: randomUUID(),
            tenantId,
            categoryId,
            name: item.name,
            description: null,
            priceCents: item.priceCents,
            taxRateBps: 0,
            createdAt: now + index + 1,
          })),
        )
        .run();

      const tableRecords = Array.from({ length: 10 }).map((_, index) => ({
        id: randomUUID(),
        tenantId,
        locationId,
        tableNumber: index + 1,
        qrCodeSlug: `${finalSlug}-table-${index + 1}`,
        createdAt: now + 100 + index,
      }));

      tx.insert(schema.restaurantTables).values(tableRecords).run();

      if (matchedUser) {
        tx
          .update(schema.users)
          .set({ tenantId, authUserId: resolvedAuthUserId ?? matchedUser.authUserId })
          .where(eq(schema.users.id, matchedUser.id))
          .run();
      } else {
        tx.insert(schema.users).values({
          id: userId,
          tenantId,
          email: normalizedEmail,
          authUserId: resolvedAuthUserId ?? null,
          passwordHash: null,
          role: 'owner',
          createdAt: now,
        }).run();
      }
    });

    const tenantRecord = db
      .select()
      .from(schema.tenants)
      .where(eq(schema.tenants.id, tenantId))
      .get();

    if (!tenantRecord) {
      res.status(500).json({ ok: false, message: 'Tenant provisioning failed' });
      return;
    }

    respondWithTenant('autoprovision', tenantRecord, userId);
  });

  registerDevRoutes(app);
};
