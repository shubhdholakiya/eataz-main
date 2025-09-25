import React from 'react';
import { Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';

import { DemoProvider } from '@/features/demo/components/DemoProvider';
import { useDemoV2 } from '@/features/demo/hooks/useDemoV2';
import { useAuth } from '@/hooks/useAuth';
import { useSession } from '@/lib/hooks/useSession';
import { useTenantSlug } from '@/stores/tenantStore';
import { tenantPath } from '@/lib/urls';

import OriginalKitchenPage from '@/features/demo/pages/OriginalKitchenPage';
import Kitchen from '@/pages/Kitchen';

const readDemoSessionFromStorage = (expectedSlug: string | null): boolean => {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    const slug = window.localStorage.getItem('eataz:demo_slug_v2');
    const jwt = window.localStorage.getItem('eataz:demo_jwt_v2');
    const expiresAt = window.localStorage.getItem('eataz:demo_expires_at_v2');

    if (!slug || !jwt || !expiresAt) {
      return false;
    }

    if (expectedSlug && slug !== expectedSlug) {
      return false;
    }

    const expires = new Date(expiresAt);
    return expires > new Date();
  } catch (error) {
    console.warn('[SmartKitchenRoute] demo storage read failed:', error);
    return false;
  }
};

export const SmartKitchenRoute: React.FC = () => {
  const { subdomain } = useParams<{ subdomain: string }>();
  const [searchParams] = useSearchParams();
  const demoContext = useDemoV2();
  const sessionQuery = useSession();
  const authContext = useAuth();
  const location = useLocation();
  const tenantSlug = useTenantSlug();

  const isServerAuthenticated = sessionQuery.data?.authenticated ?? false;
  const user = authContext.user;
  const isAuthenticated = Boolean(user) || isServerAuthenticated;

  const modeParam = searchParams.get('mode');
  const forceDemo = searchParams.get('forceDemo');
  const isDemoMode = modeParam === 'demo';

  const contextMatches =
    demoContext.isDemo &&
    !demoContext.isExpired &&
    (!subdomain || demoContext.slug === subdomain);

  const storageDemoActive = readDemoSessionFromStorage(subdomain ?? null);

  const isForceDemoOverride =
    process.env.NODE_ENV !== 'production' && isDemoMode && forceDemo === '1';

  const hasDemoSession = contextMatches || storageDemoActive;

  const shouldRenderDemo = isDemoMode && (isForceDemoOverride || hasDemoSession || !isAuthenticated);

  const normalizedPath = location.pathname.replace(/\/+$/, '');
  if (!shouldRenderDemo && tenantSlug) {
    const legacyRedirect = {
      '/payments': 'payments',
      '/qr-codes': 'qr-codes',
      '/settings/staff': 'settings/staff',
    }[normalizedPath] || null;
    if (legacyRedirect) {
      return <Navigate to={tenantPath(tenantSlug, legacyRedirect)} replace />;
    }
  }

  const isLegacyRoute = !subdomain && location.pathname.startsWith('/kitchen');
  if (!shouldRenderDemo && tenantSlug && isLegacyRoute) {
    return <Navigate to={tenantPath(tenantSlug, 'kitchen')} replace />;
  }

  console.log('SmartKitchenRoute:', {
    subdomain,
    modeParam,
    forceDemo,
    isDemoMode,
    isForceDemoOverride,
    hasDemoSession,
    contextMatches,
    storageDemoActive,
    userPresent: Boolean(user),
    serverAuthenticated: isServerAuthenticated,
    shouldRenderDemo,
  });

  if (shouldRenderDemo) {
    return (
      <DemoProvider>
        <OriginalKitchenPage />
      </DemoProvider>
    );
  }

  return <Kitchen />;
};
