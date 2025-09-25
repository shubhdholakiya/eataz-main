import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';

import { useDemoV2 } from '@/features/demo/hooks/useDemoV2';
import { supabase } from '@/integrations/supabase/client';
import { logout as apiLogout, syncSession } from '@/lib/api/auth';
import { buildApiUrl } from '@/lib/api/utils';
import { useSession } from '@/lib/hooks/useSession';

interface UseAuthResult {
  user: User | null;
  supabaseSession: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
  sessionQuery: ReturnType<typeof useSession>;
}

const isDemoModeFromUrl = (): boolean => {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    return new URLSearchParams(window.location.search).get('mode') === 'demo';
  } catch (error) {
    console.warn('[useAuth] unable to parse search params:', error);
    return false;
  }
};

const isProvisioningError = (error: unknown): boolean => {
  if (!error) {
    return false;
  }

  const message = error instanceof Error ? error.message : String(error);
  return message.toLowerCase().includes('user not provisioned for this tenant');
};

export const useAuth = (): UseAuthResult => {
  const sessionQuery = useSession();
  const demoContext = useDemoV2();
  const [supabaseUser, setSupabaseUser] = useState<User | null>(null);
  const [supabaseSession, setSupabaseSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const didAutoAttachRef = useRef(false);
  const redirectedToOnboardingRef = useRef(false);
  const hasRedirectedRef = useRef(false);
  const warningKeysRef = useRef(new Set<string>());
  const { data: sessionData } = sessionQuery;
  const triggerSessionRefetch = sessionQuery.triggerRefetch;

  const warnOnce = (key: string, ...args: Parameters<typeof console.warn>) => {
    if (warningKeysRef.current.has(key)) {
      return;
    }
    warningKeysRef.current.add(key);
    console.warn(...args);
  };

  const allowDemoBypass = useMemo(() => {
    const contextActive = demoContext.isDemo && !demoContext.isExpired;
    return contextActive || isDemoModeFromUrl();
  }, [demoContext.isDemo, demoContext.isExpired]);

  const getPathname = () => (typeof window !== 'undefined' ? window.location.pathname : '');
  const redirect = (path: string) => {
    if (typeof window === 'undefined') {
      return;
    }
    if (window.location.pathname === path) {
      return;
    }
    window.location.replace(path);
  };

  const triggerDevAutoprovision = useCallback(async () => {
    const supaUser = supabaseSession?.user ?? supabaseUser;

    if (!supaUser) {
      warnOnce('autoprovision:no-user', '[useAuth] skipping dev autoprovision: Supabase user unavailable');
      return;
    }

    const authUserId = supaUser.id;

    if (!authUserId) {
      warnOnce('autoprovision:no-auth', '[useAuth] skipping dev autoprovision: missing authUserId');
      return;
    }

    const normalizedEmail = (supaUser.email ?? sessionData?.user?.email ?? '').toLowerCase();

    let timezone: string | undefined;
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch (error) {
      warnOnce('autoprovision:timezone', '[useAuth] unable to resolve timezone for autoprovision:', error);
    }

    const response = await fetch(buildApiUrl('/api/onboarding/attach-tenant'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        mode: 'autoprovision',
        authUserId,
        email: normalizedEmail || undefined,
        restaurantName: normalizedEmail ? `${normalizedEmail.split('@')[0]}'s Restaurant` : undefined,
        tz: timezone,
      }),
    });

    if (!response.ok) {
      throw new Error(`attach-tenant failed (${response.status})`);
    }

    const result = (await response.json()) as {
      ok: boolean;
      tenant?: { slug: string };
    };

    await syncSession({ authUserId, email: normalizedEmail || undefined }).catch((error) => {
      warnOnce('autoprovision:sync-warning', '[useAuth] post-autoprovision sync warning:', error);
    });

    await triggerSessionRefetch().catch((error) => {
      warnOnce('autoprovision:refetch-warning', '[useAuth] post-autoprovision refetch warning:', error);
    });

    return result.tenant?.slug ?? null;
  }, [sessionData?.user?.email, supabaseSession, supabaseUser, triggerSessionRefetch]);

  useEffect(() => {
    if (!sessionData || sessionData.state !== 'OK' || !sessionData.tenant?.slug) {
      return;
    }

    if (allowDemoBypass) {
      return;
    }

    const slug = sessionData.tenant.slug;
    const tenantPrefix = `/r/${slug}`;
    const currentPath = getPathname();
    const isTenantRoute = currentPath.startsWith(tenantPrefix);

    if (isTenantRoute) {
      hasRedirectedRef.current = true;
      return;
    }

    if (!hasRedirectedRef.current) {
      hasRedirectedRef.current = true;
      redirect(`${tenantPrefix}/dashboard`);
    }
  }, [allowDemoBypass, sessionData]);

  useEffect(() => {
    const state = sessionData?.state;

    if (!state || allowDemoBypass) {
      return;
    }

    if (state === 'OK') {
      didAutoAttachRef.current = false;
      redirectedToOnboardingRef.current = false;
      return;
    }

    if (state !== 'TENANT_UNASSIGNED') {
      return;
    }

    const supaUser = supabaseSession?.user ?? supabaseUser;
    const sessionKey = sessionData?.user?.id ?? supaUser?.id ?? 'unknown';

    warnOnce(`tenant-unassigned:${sessionKey}`, '[useAuth] session detected without tenant; initiating recovery flow');

    if (!supaUser) {
      return;
    }

    if (import.meta.env.DEV) {
      if (didAutoAttachRef.current) {
        return;
      }

      didAutoAttachRef.current = true;

      triggerDevAutoprovision()
        .then(() => {
          hasRedirectedRef.current = false;
        })
        .catch((error) => {
          warnOnce(`autoprovision:error:${sessionKey}`, '[useAuth] dev autoprovision failed:', error);
          didAutoAttachRef.current = false;

          if (!redirectedToOnboardingRef.current) {
            redirectedToOnboardingRef.current = true;
            redirect('/onboarding');
          }
        });
      return;
    }

    if (!redirectedToOnboardingRef.current) {
      redirectedToOnboardingRef.current = true;
      redirect('/onboarding');
    }
  }, [allowDemoBypass, sessionData?.state, sessionData?.user?.id, supabaseSession, supabaseUser, triggerDevAutoprovision]);

  useEffect(() => {
    let isMounted = true;

    triggerSessionRefetch().catch(() => undefined);

    const syncFromSession = async (session: Session | null) => {
      if (!isMounted) {
        return;
      }

      setSupabaseSession(session);
      setSupabaseUser(session?.user ?? null);

      try {
        if (session?.user) {
          await syncSession({
            authUserId: session.user.id,
            email: session.user.email ?? undefined,
          });
        } else if (!allowDemoBypass) {
          await apiLogout().catch(() => undefined);
        }
      } catch (error) {
        if (allowDemoBypass && isProvisioningError(error)) {
          const key = `demo-sync:${session?.user?.id ?? 'unknown'}`;
          warnOnce(key, '[useAuth] demo sync proceeding without tenant link:', error);
        } else {
          throw error;
        }
      } finally {
        if (isMounted) {
          try {
            await triggerSessionRefetch();
          } catch (error) {
            if (!allowDemoBypass) {
              console.error('Session refetch failed:', error);
            }
          }

          setLoading(false);
        }
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      syncFromSession(session).catch((error) => {
        if (allowDemoBypass && isProvisioningError(error)) {
          const key = `demo-sync:init:${session?.user?.id ?? 'unknown'}`;
          warnOnce(key, '[useAuth] initial session sync ignored in demo mode:', error);
        } else {
          console.error('Initial session sync failed:', error);
        }
      });
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      try {
        await syncFromSession(session);
      } catch (error) {
        if (allowDemoBypass && isProvisioningError(error)) {
          const key = `demo-sync:state:${session?.user?.id ?? 'unknown'}`;
          warnOnce(key, '[useAuth] auth state sync ignored in demo mode:', error);
        } else {
          console.error('Auth state change handling failed:', error);
        }
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [allowDemoBypass, triggerSessionRefetch]);

  const signOut = async () => {
    await supabase.auth.signOut().catch(() => undefined);
    await apiLogout().catch(() => undefined);
    await triggerSessionRefetch().catch(() => undefined);
    setSupabaseSession(null);
    setSupabaseUser(null);
  };

  const sessionUser = sessionData?.user;
  const isLoading = (loading && !allowDemoBypass) || sessionQuery.isLoading || sessionQuery.isFetching;

  return {
    user: sessionUser ?? supabaseUser,
    supabaseSession,
    loading: isLoading,
    signOut,
    sessionQuery,
  };
};
