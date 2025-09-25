import { ReactNode } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { Loader2, AlertTriangle } from 'lucide-react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { useDemoV2 } from '@/features/demo/hooks/useDemoV2';
import { useAuth } from '@/hooks/useAuth';
import { useRole, StaffRole } from '@/hooks/useRole';
import { tenantPath } from '@/lib/urls';
import { useTenantSlug } from '@/stores/tenantStore';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: StaffRole | StaffRole[];
  requiredPermission?: string;
  requireAuth?: boolean;
  allowDemo?: boolean;
  legacyPage?: string | string[];
  customAccessCheck?: (permissions: string[]) => boolean;
}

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
    console.warn('[ProtectedRouteV2] demo storage read failed:', error);
    return false;
  }
};

export const ProtectedRouteV2 = ({
  children,
  requiredRole,
  requiredPermission,
  requireAuth = true,
  allowDemo = false,
  legacyPage,
  customAccessCheck,
}: ProtectedRouteProps) => {
  const { user, loading: authLoading } = useAuth();
  const { staffInfo, loading: roleLoading, hasRole, hasPermission, permissions } = useRole();
  const { isDemo, slug: demoSlug, isExpired } = useDemoV2();
  const location = useLocation();
  const { subdomain } = useParams();
  const tenantSlug = useTenantSlug();

  let urlDemoMode = false;
  try {
    urlDemoMode = new URLSearchParams(location.search).get('mode') === 'demo';
  } catch (error) {
    console.warn('[ProtectedRouteV2] unable to parse search params:', error);
  }

  const normalizedSlug = subdomain ?? null;
  const contextDemoActive = allowDemo && isDemo && !isExpired && (!normalizedSlug || demoSlug === normalizedSlug);
  const storageDemoActive = allowDemo && readDemoSessionFromStorage(normalizedSlug);
  const demoBypassActive = allowDemo && (contextDemoActive || storageDemoActive || urlDemoMode);

  const isDemoRoute = allowDemo && (urlDemoMode || contextDemoActive || storageDemoActive);

  if (!demoBypassActive && (authLoading || roleLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  const normalizedPath = location.pathname.replace(/\/+$/, '').replace(/^\/+/, '');
  const effectiveSlug = tenantSlug ?? normalizedSlug ?? null;
  const sanitizedLegacyPages = legacyPage
    ? (Array.isArray(legacyPage) ? legacyPage : [legacyPage])
        .map((page) => page.replace(/^\/+/, '').replace(/\/+$/, ''))
        .filter((page): page is string => Boolean(page))
    : [];

  if (!demoBypassActive && sanitizedLegacyPages.length > 0 && effectiveSlug && !normalizedSlug) {
    const matchedLegacyPage = sanitizedLegacyPages.find((page) => page === normalizedPath);
    if (matchedLegacyPage) {
      return <Navigate to={tenantPath(effectiveSlug, matchedLegacyPage)} replace />;
    }
  }

  if (isDemoRoute && isDemo && isExpired) {
    return <Navigate to="/demo-expired" replace />;
  }

  if (isDemoRoute) {
    if (demoBypassActive) {
      return <>{children}</>;
    }

    if (isDemo && demoSlug !== normalizedSlug) {
      return <Navigate to="/" replace />;
    }

    if (!isDemo && requireAuth && !user) {
      return <Navigate to="/auth/login" state={{ from: location }} replace />;
    }
  }

  if (requireAuth && !user && !demoBypassActive) {
    return <Navigate to="/auth/login" state={{ from: location }} replace />;
  }

  if (requireAuth && user && !staffInfo && (requiredRole || requiredPermission) && !demoBypassActive) {
    return <Navigate to="/onboarding" replace />;
  }

  if (customAccessCheck && !customAccessCheck(permissions) && !demoBypassActive) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Alert className="max-w-md">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            You don't have permission to access this page.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (requiredRole && !hasRole(requiredRole) && !demoBypassActive) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Alert className="max-w-md">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            You don't have permission to access this page. Required role: {
              Array.isArray(requiredRole) ? requiredRole.join(' or ') : requiredRole
            }
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (requiredPermission && !hasPermission(requiredPermission) && !demoBypassActive) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Alert className="max-w-md">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            You don't have permission to access this page.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return <>{children}</>;
};
