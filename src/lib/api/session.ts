import { buildApiUrl } from '@/lib/api/utils';

export interface SessionUserPayload {
  id: string;
  email: string;
  role: string;
}

export interface SessionTenantPayload {
  id: string;
  slug: string;
}

export interface SessionApiResponse {
  authenticated: boolean;
  user?: SessionUserPayload;
  tenant?: SessionTenantPayload;
}

export const SESSION_QUERY_KEY = ['session'];

export async function fetchSession(): Promise<SessionApiResponse> {
  const response = await fetch(buildApiUrl('/api/session'), {
    credentials: 'include',
    headers: {
      Accept: 'application/json',
    },
  });

  if (response.status === 404) {
    return { authenticated: false };
  }

  if (!response.ok) {
    throw new Error(`Session request failed with status ${response.status}`);
  }

  return response.json() as Promise<SessionApiResponse>;
}
