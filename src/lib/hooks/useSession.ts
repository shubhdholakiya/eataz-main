import { useCallback, useEffect, useRef } from 'react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { SESSION_QUERY_KEY, type SessionApiResponse } from '@/lib/api/session';
import { buildApiUrl } from '@/lib/api/utils';
import { supabase } from '@/integrations/supabase/client';
import { useTenantStore } from '@/stores/tenantStore';

type SessionStateCode = 'OK' | 'TENANT_UNASSIGNED' | 'UNAUTHENTICATED';

interface SessionQueryResult {
  authenticated: boolean;
  user: SessionApiResponse['user'] | null;
  tenant: SessionApiResponse['tenant'] | null;
  state: SessionStateCode;
}

interface SessionEnvelope {
  ok: boolean;
  session: {
    authenticated: boolean;
    user?: SessionApiResponse['user'] | null;
    tenant?: SessionApiResponse['tenant'] | null;
    state?: SessionStateCode;
  };
}

const BASE_SESSION_REFETCH_INTERVAL_MS = 60 * 1000;
const BACKOFF_STEP_MS = 1_000;
const BACKOFF_MAX_MS = 5_000;
const DEFAULT_SESSION: SessionQueryResult = {
  authenticated: false,
  user: null,
  tenant: null,
  state: 'UNAUTHENTICATED',
};

class HttpError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

const normalizeSessionPayload = (raw: unknown): SessionQueryResult => {
  if (raw && typeof raw === 'object') {
    const envelope = raw as SessionEnvelope;

    if (envelope.session && typeof envelope.session === 'object') {
      const session = envelope.session;
      const authenticated = Boolean(session.authenticated);
      const state = (session.state as SessionStateCode | undefined) ??
        (authenticated && session.tenant ? 'OK' : 'UNAUTHENTICATED');

      return {
        authenticated,
        user: session.user ?? null,
        tenant: session.tenant ?? null,
        state,
      };
    }

    if ('authenticated' in envelope) {
      const legacy = envelope as SessionApiResponse;
      const authenticated = Boolean(legacy.authenticated);
      const state: SessionStateCode = authenticated && legacy.tenant ? 'OK' : 'UNAUTHENTICATED';

      return {
        authenticated,
        user: legacy.user ?? null,
        tenant: legacy.tenant ?? null,
        state,
      };
    }
  }

  return DEFAULT_SESSION;
};

const SUPABASE_FALLBACK_ROLE = 'member';

const buildSessionFromSupabaseFallback = async (): Promise<SessionQueryResult> => {
  try {
    const { data: { session } } = await supabase.auth.getSession();

    const user = session?.user;
    if (!user) {
      return DEFAULT_SESSION;
    }

    const { data: staffRow, error: staffError } = await supabase
      .from('staff')
      .select(`
        role,
        restaurants!inner(
          id,
          subdomain
        )
      `)
      .eq('auth_user_id', user.id)
      .eq('is_active', true)
      .eq('restaurants.is_active', true)
      .maybeSingle();

    if (staffError) {
      console.warn('[useSession] supabase fallback staff query failed:', staffError);
    }

    if (staffRow?.restaurants) {
      const tenant = {
        id: staffRow.restaurants.id,
        slug: staffRow.restaurants.subdomain,
      };

      const normalizedUser: SessionQueryResult['user'] = {
        id: user.id,
        email: user.email ?? '',
        role: staffRow.role ?? SUPABASE_FALLBACK_ROLE,
      };

      return {
        authenticated: true,
        user: normalizedUser,
        tenant,
        state: 'OK',
      };
    }

    return {
      authenticated: true,
      user: {
        id: user.id,
        email: user.email ?? '',
        role: SUPABASE_FALLBACK_ROLE,
      },
      tenant: null,
      state: 'TENANT_UNASSIGNED',
    };
  } catch (error) {
    console.warn('[useSession] supabase fallback failed:', error);
  }

  return DEFAULT_SESSION;
};

const requestSession = async (): Promise<SessionQueryResult> => {
  try {
    const response = await fetch(buildApiUrl('/api/session'), {
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
    });

    if (response.status === 401) {
      return DEFAULT_SESSION;
    }

    if (response.status === 404) {
      throw new HttpError('Session not found', 404);
    }

    if (!response.ok) {
      throw new HttpError('Session request failed with status ' + response.status, response.status);
    }

    const json = await response.json();
    return normalizeSessionPayload(json);
  } catch (error) {
    if (error instanceof HttpError) {
      if (error.status !== 404 && error.status !== 401) {
        throw error;
      }
    } else if (error instanceof TypeError) {
      return buildSessionFromSupabaseFallback();
    } else {
      // Non-network errors should propagate
      throw error;
    }
  }

  try {
    const fallbackResponse = await fetch(buildApiUrl('/api/auth/sync'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    if (fallbackResponse.status === 401) {
      return DEFAULT_SESSION;
    }

    if (!fallbackResponse.ok) {
      throw new Error('Auth sync probe failed with status ' + fallbackResponse.status);
    }

    const json = await fallbackResponse.json();
    return normalizeSessionPayload(json);
  } catch (error) {
    if (error instanceof TypeError) {
      return buildSessionFromSupabaseFallback();
    }
    throw error;
  }
};

type UseSessionResult = UseQueryResult<SessionQueryResult, Error> & {
  triggerRefetch: () => Promise<SessionQueryResult>;
};

export const useSession = (): UseSessionResult => {
  const setActiveTenant = useTenantStore((state) => state.setActiveTenant);
  const clearTenant = useTenantStore((state) => state.clearTenant);
  const lastTenantIdRef = useRef<string | null>(null);
  const backoffRef = useRef(0);

  const query = useQuery<SessionQueryResult, Error>({
    queryKey: SESSION_QUERY_KEY,
    queryFn: requestSession,
    staleTime: BASE_SESSION_REFETCH_INTERVAL_MS,
    refetchInterval: (data) => {
      if (!data) {
        backoffRef.current = 0;
        return BASE_SESSION_REFETCH_INTERVAL_MS;
      }

      if (data.state === 'OK') {
        backoffRef.current = 0;
        return BASE_SESSION_REFETCH_INTERVAL_MS;
      }

      if (data.state === 'TENANT_UNASSIGNED') {
        return false;
      }

      const nextDelay =
        backoffRef.current === 0
          ? BACKOFF_STEP_MS
          : Math.min(BACKOFF_MAX_MS, backoffRef.current + BACKOFF_STEP_MS);

      backoffRef.current = nextDelay;
      return nextDelay;
    },
    refetchOnWindowFocus: true,
    retry: 1,
  });

  useEffect(() => {
    const data = query.data;

    if (!data) {
      return;
    }

    if (data.state === 'OK' && data.authenticated && data.tenant) {
      if (lastTenantIdRef.current !== data.tenant.id) {
        setActiveTenant(data.tenant.id, data.tenant.slug, undefined, false);
        lastTenantIdRef.current = data.tenant.id;
      }
      return;
    }

    if (lastTenantIdRef.current) {
      clearTenant();
      lastTenantIdRef.current = null;
    }
  }, [query.data, setActiveTenant, clearTenant]);

  const refetchRef = useRef(query.refetch);

  useEffect(() => {
    refetchRef.current = query.refetch;
  }, [query.refetch]);

  const triggerRefetch = useCallback(async () => {
    backoffRef.current = 0;
    const result = await refetchRef.current();
    return result.data ?? DEFAULT_SESSION;
  }, []);

  return { ...query, triggerRefetch } as UseSessionResult;
};
