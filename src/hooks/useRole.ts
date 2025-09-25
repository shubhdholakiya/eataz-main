import { useEffect, useState } from 'react';

import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useTenantStore } from '@/stores/tenantStore';

export type StaffRole = 'PLATFORM_ADMIN' | 'OWNER' | 'MANAGER' | 'CASHIER' | 'KITCHEN' | 'WAITER';

interface StaffInfo {
  id: string;
  restaurant_id: string;
  role: StaffRole;
  name: string;
  email: string;
  is_active: boolean;
}

export const useRole = () => {
  const { user, loading: authLoading } = useAuth();
  const { activeRestaurantId, activeRestaurantName } = useTenantStore();
  const [staffInfo, setStaffInfo] = useState<StaffInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStaffInfo = async () => {
      if (!user) {
        setStaffInfo(null);
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('staff')
          .select('*')
          .eq('auth_user_id', user.id)
          .eq('is_active', true)
          .maybeSingle();

        if (error) {
          console.error('Error fetching staff info:', error);
          if (error instanceof TypeError) {
            console.warn('[useRole] network error, using fallback staff');
          } else {
            console.warn('[useRole] falling back to tenant context');
          }
        }

        if (data) {
          setStaffInfo(data);
          return;
        }

        if (activeRestaurantId) {
          const fallbackName = activeRestaurantName || user.email?.split('@')[0] || 'Owner';
          const fallbackStaff: StaffInfo = {
            id: `fallback-${activeRestaurantId}`,
            restaurant_id: activeRestaurantId,
            role: 'OWNER',
            name: fallbackName,
            email: user.email ?? '',
            is_active: true,
          };

          setStaffInfo(fallbackStaff);
        } else {
          setStaffInfo(null);
        }
      } catch (error) {
        console.error('Error fetching staff info:', error);
        if (activeRestaurantId) {
          const fallbackName = activeRestaurantName || user.email?.split('@')[0] || 'Owner';
          const fallbackStaff: StaffInfo = {
            id: `fallback-${activeRestaurantId}`,
            restaurant_id: activeRestaurantId,
            role: 'OWNER',
            name: fallbackName,
            email: user.email ?? '',
            is_active: true,
          };
          setStaffInfo(fallbackStaff);
        } else {
          setStaffInfo(null);
        }
      } finally {
        setLoading(false);
      }
    };

    if (!authLoading) {
      fetchStaffInfo();
    }
  }, [user, authLoading, activeRestaurantId, activeRestaurantName]);

  const hasRole = (role: StaffRole | StaffRole[]): boolean => {
    if (!staffInfo) return false;

    if (Array.isArray(role)) {
      return role.includes(staffInfo.role);
    }

    return staffInfo.role === role;
  };

  const hasPermission = (permission: string): boolean => {
    if (!staffInfo) return false;

    if (staffInfo.role === 'PLATFORM_ADMIN') return true;

    switch (permission) {
      case 'manage_restaurant':
        return hasRole(['OWNER', 'MANAGER']);
      case 'manage_staff':
        return hasRole(['OWNER', 'MANAGER']);
      case 'manage_menu':
        return hasRole(['OWNER', 'MANAGER']);
      case 'manage_orders':
        return hasRole(['OWNER', 'MANAGER', 'CASHIER', 'WAITER']);
      case 'view_kitchen':
        return hasRole(['OWNER', 'MANAGER', 'KITCHEN', 'CASHIER']);
      case 'manage_settings':
        return hasRole(['OWNER', 'MANAGER']);
      case 'process_payments':
        return hasRole(['OWNER', 'MANAGER', 'CASHIER', 'WAITER']);
      case 'admin_panel':
        return hasRole('PLATFORM_ADMIN');
      default:
        return false;
    }
  };

  const refreshStaffInfo = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('staff')
        .select('*')
        .eq('auth_user_id', user.id)
        .eq('is_active', true)
        .maybeSingle();

      if (error) {
        console.error('Error refreshing staff info:', error);
        setStaffInfo(null);
      } else {
        setStaffInfo(data);
      }
    } catch (error) {
      console.error('Error refreshing staff info:', error);
      setStaffInfo(null);
    } finally {
      setLoading(false);
    }
  };

  return {
    staffInfo,
    loading: authLoading || loading,
    hasRole,
    hasPermission,
    refreshStaffInfo,
    isPlatformAdmin: hasRole('PLATFORM_ADMIN'),
    isOwner: hasRole('OWNER'),
    isManager: hasRole('MANAGER'),
    isCashier: hasRole('CASHIER'),
    isKitchen: hasRole('KITCHEN'),
    isWaiter: hasRole('WAITER'),
  };
};
