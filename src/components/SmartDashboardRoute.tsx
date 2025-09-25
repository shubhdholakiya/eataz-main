import React from 'react';
import { Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';

import { DemoProvider } from '@/features/demo/components/DemoProvider';
import { useDemoV2 } from '@/features/demo/hooks/useDemoV2';
import { useAuth } from '@/hooks/useAuth';
import { useSession } from '@/lib/hooks/useSession';
import { useTenantSlug } from '@/stores/tenantStore';
import { tenantPath } from '@/lib/urls';

const ClassicDemoDashboard = React.lazy(() => import('@/features/demo/pages/V1DemoDashboard'));
const RealDashboardPage = React.lazy(() => import('@/features/restaurant/pages/DashboardPage'));

const DashboardFallback = () => (
  <div className="flex items-center justify-center min-h-screen bg-gray-100">
    <div className="text-center p-8 bg-white rounded-lg shadow-md">
      <h2 className="text-xl font-semibold text-gray-700">Loading Dashboard...</h2>
      <p className="text-gray-500 mt-2">Please wait a moment.</p>
    </div>
  </div>
);

const readDemoSessionFromStorage = (expectedSlug: string | null): boolean => {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    const slug = window.localStorage.getItem('eataz:demo_slug_v2');
    const jwt = window.localStorage.getItem('eataz:demo_jwt_v2');
    const expiresAt = window.localStorage.getItem('eataz:demo_expires_at_v2');
    const restaurantId = window.localStorage.getItem('eataz:demo_restaurant_id_v2');

    if (!slug || !jwt || !expiresAt || !restaurantId) {
      return false;
    }

    if (expectedSlug && slug !== expectedSlug) {
      return false;
    }

    const expires = new Date(expiresAt);
    return expires > new Date();
  } catch (error) {
    console.warn('[SmartDashboardRoute] demo storage read failed:', error);
    return false;
  }
};

export const SmartDashboardRoute: React.FC = () => {
  const { subdomain } = useParams<{ subdomain: string }>();
  const [searchParams] = useSearchParams();
  const demoContext = useDemoV2();
  const sessionQuery = useSession();
  const authContext = useAuth();
  const location = useLocation();
  const tenantSlug = useTenantSlug();

  try {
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

    const isLegacyRoute = !subdomain && location.pathname.startsWith('/dashboard');
    if (!shouldRenderDemo && tenantSlug && isLegacyRoute) {
      return <Navigate to={tenantPath(tenantSlug, 'dashboard')} replace />;
    }

    if (shouldRenderDemo) {
      return (
        <React.Suspense fallback={<DashboardFallback />}>
          <DemoProvider>
            <ClassicDemoDashboard />
          </DemoProvider>
        </React.Suspense>
      );
    }

    return (
      <React.Suspense fallback={<DashboardFallback />}>
        <RealDashboardPage />
      </React.Suspense>
    );
  } catch (error) {
    console.error('SmartDashboardRoute error:', error);
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center p-8 bg-white rounded-lg shadow-md">
          <h2 className="text-xl font-semibold text-gray-700">Dashboard Error</h2>
          <p className="text-gray-500 mt-2">Something went wrong loading the dashboard.</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }
};
