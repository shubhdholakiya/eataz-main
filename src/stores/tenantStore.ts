import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '@/integrations/supabase/client';

interface StaffWithRestaurant {
  restaurant_id: string;
  restaurants: {
    id: string;
    name: string;
    subdomain: string;
    is_active: boolean;
  };
}

export interface TenantState {
  activeRestaurantId: string | null;
  activeSubdomain: string | null;
  activeRestaurantName: string | null;
  slug: string | null;
  isDemo: boolean;
  lastUsedAt: string | null;
  
  // Actions
  setActiveTenant: (restaurantId: string, subdomain: string, name?: string, isDemo?: boolean) => void;
  clearTenant: () => void;
  loadUserRestaurants: () => Promise<StaffWithRestaurant[]>;
  getActiveRestaurant: () => Promise<any>;
  resolveActiveTenant: (hostname?: string) => Promise<void>;
}

export const useTenantStore = create<TenantState>()(
  persist(
    (set, get) => ({
      activeRestaurantId: null,
      activeSubdomain: null,
      activeRestaurantName: null,
      slug: null,
      isDemo: false,
      lastUsedAt: null,

      setActiveTenant: (restaurantId: string, subdomain: string, name?: string, isDemo = false) => {
        set({
          activeRestaurantId: restaurantId,
          activeSubdomain: subdomain,
          activeRestaurantName: name || null,
          slug: subdomain,
          isDemo,
          lastUsedAt: new Date().toISOString(),
        });
      },

      clearTenant: () => {
        set({
          activeRestaurantId: null,
          activeSubdomain: null,
          activeRestaurantName: null,
          slug: null,
          isDemo: false,
          lastUsedAt: null,
        });
      },

      loadUserRestaurants: async () => {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) return [];

          const { data: staff } = await supabase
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
            .eq('auth_user_id', user.id)
            .eq('is_active', true)
            .eq('restaurants.is_active', true);

          return staff || [];
        } catch (error) {
          console.error('Error loading user restaurants:', error);
          return [];
        }
      },

      getActiveRestaurant: async () => {
        const state = get();
        if (!state.activeRestaurantId) return null;

        try {
          const { data: restaurant } = await supabase
            .from('restaurants')
            .select('id, name, subdomain, currency, tax_rate_pct, service_charge_pct, timezone')
            .eq('id', state.activeRestaurantId)
            .single();

          return restaurant;
        } catch (error) {
          console.error('Error loading active restaurant:', error);
          return null;
        }
      },

      resolveActiveTenant: async (hostname?: string) => {
        const state = get();
        const currentHost = hostname || window.location.hostname;
        
        // Check if we have a subdomain from URL
        let subdomainFromUrl: string | null = null;
        if (currentHost.includes('.eataz.com') || currentHost.includes('.lovable.app')) {
          const parts = currentHost.split('.');
          if (parts.length > 2 && parts[0] !== 'www') {
            subdomainFromUrl = parts[0];
          }
        }

        // Load user's available restaurants
        const userRestaurants = await state.loadUserRestaurants();
        
        if (!userRestaurants || userRestaurants.length === 0) {
          // No restaurants found, clear tenant
          state.clearTenant();
          return;
        }

        // If URL has subdomain, try to use that restaurant
        if (subdomainFromUrl) {
          const matchingRestaurant = userRestaurants.find(
            (s) => s.restaurants.subdomain === subdomainFromUrl
          );
          if (matchingRestaurant) {
            state.setActiveTenant(
              matchingRestaurant.restaurants.id,
              matchingRestaurant.restaurants.subdomain,
              matchingRestaurant.restaurants.name
            );
            return;
          }
        }

        // If we have an active tenant that's still valid, keep it
        if (state.activeRestaurantId) {
          const currentRestaurant = userRestaurants.find(
            (s) => s.restaurants.id === state.activeRestaurantId
          );
          if (currentRestaurant) {
            return; // Keep current tenant
          }
        }

        // If only one restaurant, auto-select it
        if (userRestaurants.length === 1) {
          const restaurant = userRestaurants[0].restaurants;
          state.setActiveTenant(restaurant.id, restaurant.subdomain, restaurant.name);
          return;
        }

        // Multiple restaurants available - will need switcher modal
        // For now, clear tenant to force selection
        state.clearTenant();
      },
    }),
    {
      name: 'eataz-tenant-store',
      partialize: (state) => ({
        activeRestaurantId: state.activeRestaurantId,
        activeSubdomain: state.activeSubdomain,
        activeRestaurantName: state.activeRestaurantName,
        slug: state.slug,
        isDemo: state.isDemo,
        lastUsedAt: state.lastUsedAt,
      }),
    }
  )
);
export const useTenantSlug = () => useTenantStore((state) => state.slug ?? state.activeSubdomain);

