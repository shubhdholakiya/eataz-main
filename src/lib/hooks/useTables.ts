import { useQuery } from '@tanstack/react-query';
import { fetchTables } from '@/lib/api/tables';
import { useTenantStore } from '@/stores/tenantStore';

export const useTables = () => {
  const activeRestaurantId = useTenantStore((state) => state.activeRestaurantId);

  return useQuery({
    queryKey: ['tables', { restaurantId: activeRestaurantId }],
    queryFn: ({ signal }) => fetchTables(signal),
    enabled: Boolean(activeRestaurantId),
  });
};
