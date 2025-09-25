import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useRole, StaffRole } from '@/hooks/useRole';
import { useDemo } from '@/hooks/useDemo';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, AlertTriangle } from 'lucide-react';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: StaffRole | StaffRole[];
  requiredPermission?: string;
  requireAuth?: boolean;
}

export const ProtectedRoute = ({ 
  children, 
  requiredRole, 
  requiredPermission,
  requireAuth = true 
}: ProtectedRouteProps) => {
  // All hooks must be called at the top level
  const { user, loading: authLoading } = useAuth();
  const { staffInfo, loading: roleLoading, hasRole, hasPermission } = useRole();
  const { isDemo } = useDemo();
  const location = useLocation();

  // Show loading while auth is being determined
  if (authLoading || roleLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if authentication is required but user is not logged in
  // Allow demo users to bypass authentication
  if (requireAuth && !user && !isDemo) {
    return <Navigate to="/auth/login" state={{ from: location }} replace />;
  }
  
  // If user is authenticated but has no staff role and trying to access protected routes
  // Skip this check for demo users
  if (requireAuth && user && !staffInfo && (requiredRole || requiredPermission) && !isDemo) {
    return <Navigate to="/onboarding" replace />;
  }

  // Check role requirements (skip for demo users)
  if (requiredRole && !hasRole(requiredRole) && !isDemo) {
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

  // Check permission requirements (skip for demo users)
  if (requiredPermission && !hasPermission(requiredPermission) && !isDemo) {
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