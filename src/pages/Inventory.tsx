import { ProtectedRouteV2 } from '@/components/ProtectedRouteV2';
import InventoryPage from '@/features/restaurant/pages/InventoryPage';

const Inventory = () => (
  <ProtectedRouteV2 legacyPage="inventory">
    <InventoryPage />
  </ProtectedRouteV2>
);

export default Inventory;
