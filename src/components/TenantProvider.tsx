import { useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useTenantStore } from '@/stores/tenantStore';
import { useDemo } from '@/hooks/useDemo';

interface TenantProviderProps {
  children: React.ReactNode;
}

export const TenantProvider = ({ children }: TenantProviderProps) => {
  const { user, loading: authLoading } = useAuth();
  const { resolveActiveTenant, clearTenant } = useTenantStore();
  const { isDemo, demoSession } = useDemo();

  useEffect(() => {
    if (!authLoading) {
      if (isDemo && demoSession) {
        // Demo session is active, tenant is handled by demo logic
        return;
      }
      
      if (user) {
        // User is logged in, resolve their active tenant
        resolveActiveTenant();
      } else {
        // User is logged out and no demo, clear tenant
        clearTenant();
      }
    }
  }, [user, authLoading, isDemo, demoSession, resolveActiveTenant, clearTenant]);

  return <>{children}</>;
};