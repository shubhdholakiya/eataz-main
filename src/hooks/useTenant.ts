import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useDemo } from '@/hooks/useDemo';
import { useTenantStore } from '@/stores/tenantStore';

export interface RestaurantData {
  restaurant_id: string;
  subdomain: string;
  name: string;
}

export const useTenant = () => {
  const [restaurantData, setRestaurantData] = useState<RestaurantData | null>(null);
  const [loading, setLoading] = useState(true);
  const { isDemo, demoSession } = useDemo();
  const {
    activeRestaurantId,
    activeSubdomain,
    activeRestaurantName,
    setActiveTenant,
    clearTenant,
  } = useTenantStore();

  const applyRestaurant = useCallback(
    (data: RestaurantData, options?: { syncStore?: boolean; isDemo?: boolean }) => {
      let didChange = false;

      setRestaurantData((prev) => {
        const isSame =
          prev?.restaurant_id === data.restaurant_id &&
          prev?.subdomain === data.subdomain &&
          prev?.name === data.name;

        if (isSame) {
          return prev;
        }

        didChange = true;
        return data;
      });

      if (!didChange) {
        return;
      }

      localStorage.setItem('restaurant_data', JSON.stringify(data));

      const shouldSyncStore = options?.syncStore !== false;
      if (shouldSyncStore) {
        setActiveTenant(data.restaurant_id, data.subdomain, data.name, options?.isDemo ?? false);
      }
    },
    [setActiveTenant]
  );

  useEffect(() => {
    let isMounted = true;

    const markLoaded = () => {
      if (isMounted) {
        setLoading(false);
      }
    };

    const loadFromStoreIfPresent = () => {
      if (!activeRestaurantId || !activeSubdomain) {
        return false;
      }

      const alreadyMatching =
        restaurantData?.restaurant_id === activeRestaurantId &&
        restaurantData?.subdomain === activeSubdomain;

      if (alreadyMatching) {
        markLoaded();
        return true;
      }

      const storeData: RestaurantData = {
        restaurant_id: activeRestaurantId,
        subdomain: activeSubdomain,
        name: activeRestaurantName || activeSubdomain,
      };

      applyRestaurant(storeData, { syncStore: false, isDemo: false });
      markLoaded();
      return true;
    };

    const loadRestaurantData = async () => {
      setLoading(true);
      try {
        // If in demo mode, use demo restaurant data
        if (isDemo && demoSession) {
          const demoData: RestaurantData = {
            restaurant_id: demoSession.restaurant_id,
            subdomain: demoSession.subdomain,
            name: 'Demo Restaurant',
          };
          if (isMounted) {
            applyRestaurant(demoData, { isDemo: true });
          }
          return;
        }

        // Check for active tenant in store first
        if (loadFromStoreIfPresent()) {
          return;
        }

        // Try to get from localStorage first
        const stored = localStorage.getItem('restaurant_data');
        if (stored) {
          try {
            const data = JSON.parse(stored);
            // Validate the restaurant still exists
            const { data: restaurant, error } = await supabase
              .from('restaurants')
              .select('id, name, subdomain')
              .eq('id', data.restaurant_id)
              .eq('is_active', true)
              .single();

            if (!error && restaurant) {
              if (isMounted) {
                applyRestaurant({
                  restaurant_id: restaurant.id,
                  subdomain: restaurant.subdomain,
                  name: restaurant.name,
                });
              }
              return;
            }
          } catch (error) {
            console.error('Failed to parse stored restaurant data:', error);
            localStorage.removeItem('restaurant_data');
          }
        }

        // Try to get restaurant from current user's staff membership
        const { data: session } = await supabase.auth.getSession();
        if (session?.session?.user) {
          const { data: staffData, error: staffError } = await supabase
            .from('staff')
            .select(`
              restaurant_id,
              restaurants!inner(
                id,
                name,
                subdomain,
                is_active
              )
            `)
            .eq('auth_user_id', session.session.user.id)
            .eq('is_active', true)
            .eq('restaurants.is_active', true)
            .single();

          if (!staffError && staffData?.restaurants) {
            const restaurant = staffData.restaurants;
            const restaurantData = {
              restaurant_id: restaurant.id,
              subdomain: restaurant.subdomain,
              name: restaurant.name,
            };
            if (isMounted) {
              applyRestaurant(restaurantData);
            }
            return;
          }
        }

        // Check URL params for subdomain
        const urlParams = new URLSearchParams(window.location.search);
        const rParam = urlParams.get('r');
        
        // Check hostname for subdomain
        const hostname = window.location.hostname;
        const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
        
        let subdomain = null;
        if (!isLocalhost && hostname.includes('.')) {
          const parts = hostname.split('.');
          if (parts.length > 2) {
            subdomain = parts[0];
          }
        }

        // Use demo as fallback for development
        if (!subdomain && (rParam || isLocalhost)) {
          subdomain = rParam || 'demo';
        }

        if (subdomain) {
          // Look up restaurant by subdomain
          const { data: restaurant, error } = await supabase
            .from('restaurants')
            .select('id, name, subdomain')
            .eq('subdomain', subdomain)
            .eq('is_active', true)
            .single();

          if (!error && restaurant) {
            const restaurantData = {
              restaurant_id: restaurant.id,
              subdomain: restaurant.subdomain,
              name: restaurant.name,
            };
            if (isMounted) {
              applyRestaurant(restaurantData);
            }
          }
        }
        
      } catch (error) {
        console.error('Error loading restaurant data:', error);
        if (!activeRestaurantId) {
          clearTenant();
        }
      } finally {
        markLoaded();
      }
    };

    if (!loadFromStoreIfPresent()) {
      loadRestaurantData();
    }

    return () => {
      isMounted = false;
    };
  }, [
    isDemo,
    demoSession,
    activeRestaurantId,
    activeSubdomain,
    activeRestaurantName,
    applyRestaurant,
    clearTenant,
    restaurantData?.restaurant_id,
    restaurantData?.subdomain,
  ]);

  const setRestaurant = (data: RestaurantData) => {
    applyRestaurant(data);
  };

  const clearRestaurant = () => {
    setRestaurantData(null);
    localStorage.removeItem('restaurant_data');
    clearTenant();
  };

  return {
    restaurantData,
    loading,
    setRestaurant,
    clearRestaurant,
  };
};
