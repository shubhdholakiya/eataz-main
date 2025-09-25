import React from 'react';
import { Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useDemoV2 } from '@/features/demo/hooks/useDemoV2';
import { useAuth } from '@/hooks/useAuth';
import { useSession } from '@/lib/hooks/useSession';
import { useTenantSlug } from '@/stores/tenantStore';
import { tenantPath } from '@/lib/urls';

// Import components directly
import OriginalMenuPage from '@/features/demo/pages/OriginalMenuPage';
import Menu from '@/pages/menu';

const MenuFallback = () => (
  <div className="flex items-center justify-center min-h-screen bg-gray-100">
    <div className="text-center p-8 bg-white rounded-lg shadow-md">
      <h2 className="text-xl font-semibold text-gray-700">Loading Menu...</h2>
      <p className="text-gray-500 mt-2">Please wait a moment.</p>
    </div>
  </div>
);

export const SmartMenuRoute: React.FC = () => {
  const { subdomain } = useParams<{ subdomain: string }>();
  const [searchParams] = useSearchParams();
  const { isDemo } = useDemoV2();
  const sessionQuery = useSession();
  const location = useLocation();
  const tenantSlug = useTenantSlug();
  const isServerAuthenticated = sessionQuery.data?.authenticated ?? false;
  const { user } = useAuth();
  const isAuthenticated = Boolean(user) || isServerAuthenticated;
  
  // Check if this is explicitly a demo route
  const modeParam = searchParams.get('mode');
  const isDemoRoute = modeParam === 'demo' || isDemo;

  const normalizedPath = location.pathname.replace(/\/+$/, '');
  if (!isDemoRoute && isAuthenticated && tenantSlug) {
    const legacyRedirect = {
      '/payments': 'payments',
      '/qr-codes': 'qr-codes',
      '/settings/staff': 'settings/staff',
    }[normalizedPath] || null;
    if (legacyRedirect) {
      return <Navigate to={tenantPath(tenantSlug, legacyRedirect)} replace />;
    }
  }

  const isLegacyRoute = !subdomain && location.pathname.startsWith('/menu');
  if (!isDemoRoute && isAuthenticated && tenantSlug && isLegacyRoute) {
    return <Navigate to={tenantPath(tenantSlug, 'menu')} replace />;
  }

  // If it's a demo route OR no user is authenticated, show demo menu
  if (isDemoRoute || !isAuthenticated) {
    return <OriginalMenuPage />;
  }
  
  // Otherwise, show real restaurant menu
  return <Menu />;
};
