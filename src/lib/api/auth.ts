import { buildApiUrl } from '@/lib/api/utils';

export interface ProvisionTenantPayload {
  email: string;
  restaurantName: string;
  subdomain: string;
  tz: string;
  authUserId?: string;
  password?: string;
}

export interface ProvisionTenantResponse {
  ok: boolean;
  tenant: {
    id: string;
    name: string;
    subdomain: string;
    timezone: string;
  };
  location: {
    id: string;
    name: string;
    timezone: string;
  };
  user: {
    id: string;
    email: string;
    role: string;
  };
  checklist: {
    next: string[];
    tables: Array<{
      id: string;
      qrCodeSlug: string;
      deepLink: string;
    }>;
  };
}

export async function provisionTenant(payload: ProvisionTenantPayload): Promise<ProvisionTenantResponse> {
  const response = await fetch(buildApiUrl('/api/onboarding/signup'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    throw new Error(errorBody?.message || `Provisioning failed (${response.status})`);
  }

  return response.json() as Promise<ProvisionTenantResponse>;
}

export interface SyncSessionPayload {
  authUserId: string;
  email?: string;
}

export interface SyncSessionResponse {
  ok: boolean;
  session: {
    authenticated: boolean;
    user?: {
      id: string;
      email: string;
      role: string;
    };
    tenant?: {
      id: string;
      slug: string;
    };
  };
}

export async function syncSession(payload: SyncSessionPayload): Promise<SyncSessionResponse> {
  const response = await fetch(buildApiUrl('/api/auth/sync'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    throw new Error(errorBody?.message || `Session sync failed (${response.status})`);
  }

  return response.json() as Promise<SyncSessionResponse>;
}

export async function logout(): Promise<void> {
  const response = await fetch(buildApiUrl('/api/auth/logout'), {
    method: 'POST',
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error(`Logout failed (${response.status})`);
  }
}
