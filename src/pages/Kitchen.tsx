import { ProtectedRouteV2 } from '@/components/ProtectedRouteV2';
import KitchenPage from '@/features/restaurant/pages/KitchenPage';

const Kitchen = () => (
  <ProtectedRouteV2 legacyPage="kitchen">
    <KitchenPage />
  </ProtectedRouteV2>
);

export default Kitchen;
