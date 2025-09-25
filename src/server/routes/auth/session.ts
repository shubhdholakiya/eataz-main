import type { Express, Request, Response } from 'express';
import { eq } from 'drizzle-orm';

import { getDb, schema } from '@/server/db';
import type { Tenant, User } from '@/server/db/schema';

import { clearSessionCookie, extractSessionToken, verifySessionToken } from './utils';

type DbUser = User;
type DbTenant = Tenant;

export type SessionStateCode = 'OK' | 'TENANT_UNASSIGNED' | 'UNAUTHENTICATED';

export interface SessionUserPayload {
  id: string;
  email: string;
  role: string | null;
}

export interface SessionTenantPayload {
  id: string;
  slug: string;
  name: string;
}

export interface SessionBody {
  authenticated: boolean;
  user: SessionUserPayload | null;
  tenant: SessionTenantPayload | null;
  state: SessionStateCode;
}

export interface SessionEnvelope {
  ok: boolean;
  session: SessionBody;
}

export interface ResolvedAuthenticatedSession {
  kind: 'authenticated';
  state: Exclude<SessionStateCode, 'UNAUTHENTICATED'>;
  userRecord: DbUser;
  tenantRecord: DbTenant | null;
  envelope: SessionEnvelope;
}

export interface ResolvedUnauthenticatedSession {
  kind: 'unauthenticated';
  envelope: SessionEnvelope;
}

export type ResolveSessionResult = ResolvedAuthenticatedSession | ResolvedUnauthenticatedSession;

export const mapUserRecord = (user: DbUser): SessionUserPayload => ({
  id: user.id,
  email: user.email,
  role: user.role ?? null,
});

export const mapTenantRecord = (tenant: DbTenant | null): SessionTenantPayload | null => {
  if (!tenant) {
    return null;
  }

  return {
    id: tenant.id,
    slug: tenant.subdomain,
    name: tenant.name,
  };
};

const buildEnvelope = (body: SessionBody, ok = true): SessionEnvelope => ({
  ok,
  session: body,
});

export const createUnauthenticatedEnvelope = (): SessionEnvelope =>
  buildEnvelope(
    {
      authenticated: false,
      user: null,
      tenant: null,
      state: 'UNAUTHENTICATED',
    },
    false,
  );

export const createAuthenticatedEnvelope = (
  state: Exclude<SessionStateCode, 'UNAUTHENTICATED'>,
  user: SessionUserPayload,
  tenant: SessionTenantPayload | null,
): SessionEnvelope =>
  buildEnvelope({
    authenticated: true,
    user,
    tenant,
    state,
  });

export const resolveSessionPayload = (req: Request, res: Response): ResolveSessionResult => {
  const token = extractSessionToken(req);

  if (!token) {
    return { kind: 'unauthenticated', envelope: createUnauthenticatedEnvelope() };
  }

  const sessionToken = verifySessionToken(token);

  if (!sessionToken) {
    clearSessionCookie(res);
    return { kind: 'unauthenticated', envelope: createUnauthenticatedEnvelope() };
  }

  const db = getDb();

  const user = db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, sessionToken.userId))
    .get();

  if (!user) {
    clearSessionCookie(res);
    return { kind: 'unauthenticated', envelope: createUnauthenticatedEnvelope() };
  }

  const tenant = db
    .select()
    .from(schema.tenants)
    .where(eq(schema.tenants.id, sessionToken.tenantId))
    .get();

  if (!tenant) {
    const envelope = createAuthenticatedEnvelope('TENANT_UNASSIGNED', mapUserRecord(user), null);
    return {
      kind: 'authenticated',
      state: 'TENANT_UNASSIGNED',
      userRecord: user,
      tenantRecord: null,
      envelope,
    };
  }

  const envelope = createAuthenticatedEnvelope('OK', mapUserRecord(user), mapTenantRecord(tenant));

  return {
    kind: 'authenticated',
    state: 'OK',
    userRecord: user,
    tenantRecord: tenant,
    envelope,
  };
};

export const registerSessionRoute = (app: Express): void => {
  app.get('/api/session', (req, res) => {
    const result = resolveSessionPayload(req, res);

    if (result.kind === 'unauthenticated') {
      res.status(401).json(result.envelope);
      return;
    }

    res.json(result.envelope);
  });
};
