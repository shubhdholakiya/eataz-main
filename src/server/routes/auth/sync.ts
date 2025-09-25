import type { Express } from 'express';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { getDb, schema } from '@/server/db';

import {
  createAuthenticatedEnvelope,
  createUnauthenticatedEnvelope,
  mapTenantRecord,
  mapUserRecord,
  resolveSessionPayload,
} from './session';
import { setSessionCookie } from './utils';

const syncSchema = z.object({
  authUserId: z.string().min(6),
  email: z.string().email().optional(),
});

const buildFallbackUser = (authUserId?: string, email?: string) => ({
  id: authUserId ?? email ?? 'unassigned',
  email: email ?? 'unknown@local.dev',
  role: null,
});

export const registerAuthSyncRoute = (app: Express): void => {
  app.post('/api/auth/sync', (req, res) => {
    const hasBody =
      req.body != null &&
      typeof req.body === 'object' &&
      !Array.isArray(req.body) &&
      Object.keys(req.body as Record<string, unknown>).length > 0;

    const parsed = syncSchema.safeParse(req.body);

    if (!parsed.success && hasBody) {
      res.status(400).json({ ok: false, errors: parsed.error.flatten().fieldErrors });
      return;
    }

    if (parsed.success) {
      const db = getDb();
      const authUserId = parsed.data.authUserId;
      const normalizedEmail = parsed.data.email?.toLowerCase();

      let user = db
        .select()
        .from(schema.users)
        .where(eq(schema.users.authUserId, authUserId))
        .get();

      if (!user && normalizedEmail) {
        user = db
          .select()
          .from(schema.users)
          .where(eq(schema.users.email, normalizedEmail))
          .get();
      }

      if (!user) {
        console.warn('[auth.sync] user not provisioned; returning TENANT_UNASSIGNED', {
          authUserId,
          email: normalizedEmail,
        });

        const envelope = createAuthenticatedEnvelope(
          'TENANT_UNASSIGNED',
          buildFallbackUser(authUserId, normalizedEmail ?? undefined),
          null,
        );

        res.json(envelope);
        return;
      }

      const tenant = db
        .select()
        .from(schema.tenants)
        .where(eq(schema.tenants.id, user.tenantId))
        .get();

      if (!tenant) {
        console.warn('[auth.sync] tenant missing for user; returning TENANT_UNASSIGNED', {
          userId: user.id,
        });

        const envelope = createAuthenticatedEnvelope('TENANT_UNASSIGNED', mapUserRecord(user), null);
        res.json(envelope);
        return;
      }

      setSessionCookie(res, { userId: user.id, tenantId: tenant.id });

      const envelope = createAuthenticatedEnvelope('OK', mapUserRecord(user), mapTenantRecord(tenant));
      res.json(envelope);
      return;
    }

    const resolved = resolveSessionPayload(req, res);

    if (resolved.kind === 'unauthenticated') {
      res.status(401).json(resolved.envelope ?? createUnauthenticatedEnvelope());
      return;
    }

    res.json(resolved.envelope);
  });
};
