import { ReactNode, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useDemo } from '@/hooks/useDemo';
import { useTenantStore } from '@/stores/tenantStore';
import { supabase } from '@/integrations/supabase/client';

interface RouteGuardProps {
  children: ReactNode;
}

export const RouteGuard = ({ children }: RouteGuardProps) => {
  const { user, loading: authLoading } = useAuth();
  const { isDemo, demoSession } = useDemo();
  const { activeRestaurantId } = useTenantStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [isResolving, setIsResolving] = useState(true);
  const [demoResolved, setDemoResolved] = useState(!isDemo);

  const pathRequiresStaff = (path: string) => {
    const staffPaths = ['/dashboard', '/menu', '/orders', '/kitchen', '/qr-codes', '/sales', '/settings', '/admin'];
    return staffPaths.some(staffPath => path.startsWith(staffPath));
  };

  const isPublicPath = (path: string) => {
    const publicPaths = ['/', '/auth', '/r/', '/demo-expired'];
    return publicPaths.some(publicPath => path.startsWith(publicPath));
  };

  // Track demo resolution
  useEffect(() => {
    if (isDemo && demoSession) {
      setDemoResolved(true);
    } else if (!isDemo) {
      setDemoResolved(true);
    }
  }, [isDemo, demoSession]);

  useEffect(() => {
    // Always allow landing page - no resolution needed
    if (location.pathname === '/') {
      setIsResolving(false);
      return;
    }

    const resolveRoute = async () => {
      console.log('RouteGuard: Resolving route', {
        pathname: location.pathname,
        isDemo,
        demoSession: !!demoSession,
        user: !!user,
        authLoading,
        activeRestaurantId,
        demoResolved
      });

      // Always allow public paths (auth, public QR routes, demo-expired)
      if (isPublicPath(location.pathname)) {
        setIsResolving(false);
        return;
      }

      // Wait for demo resolution before making routing decisions
      if (isDemo && !demoResolved) {
        console.log('RouteGuard: Waiting for demo session to resolve');
        return;
      }

      // PRIORITY: If we have a valid demo session, allow access to ALL routes
      // Demo users should NEVER be redirected anywhere
      if (isDemo && demoSession) {
        console.log('RouteGuard: Demo user - allowing all access');
        setIsResolving(false);
        return;
      }

      // For authenticated users (non-demo only)
      if (user && !authLoading && !isDemo) {
        // Only check staff rows for non-demo authenticated users
        if (pathRequiresStaff(location.pathname)) {
          try {
            const { data: staffData } = await supabase
              .from('staff')
              .select('restaurant_id')
              .eq('auth_user_id', user.id)
              .eq('is_active', true);

            const hasStaffRows = staffData && staffData.length > 0;

            // If user has no staff rows and trying to access staff-only page
            if (!hasStaffRows) {
              if (location.pathname !== '/onboarding') {
                console.log('RouteGuard: User has no staff rows, redirecting to onboarding');
                navigate('/onboarding', { replace: true });
                return;
              }
            }

            // If user has staff rows but no active tenant and trying to access staff page
            if (hasStaffRows && !activeRestaurantId) {
              // Let tenant store resolve the active tenant
              console.log('RouteGuard: User has staff rows but no active tenant, allowing tenant store to resolve');
              setIsResolving(false);
              return;
            }
          } catch (error) {
            console.error('Error checking staff rows:', error);
          }
        }
      }

      // For unauthenticated users trying to access protected routes
      if (!user && !authLoading && !isDemo && pathRequiresStaff(location.pathname)) {
        console.log('RouteGuard: Unauthenticated user accessing protected route, redirecting to login');
        navigate('/auth/login', { state: { from: location }, replace: true });
        return;
      }

      setIsResolving(false);
    };

    if (!authLoading && demoResolved) {
      resolveRoute();
    }
  }, [location.pathname, user, authLoading, isDemo, demoSession, activeRestaurantId, navigate, demoResolved]);

  // Show loading while resolving route
  if (authLoading || isResolving || (isDemo && !demoResolved)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};