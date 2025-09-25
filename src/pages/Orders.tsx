import { ProtectedRouteV2 } from '@/components/ProtectedRouteV2';
import OrdersPage from '@/features/restaurant/pages/OrdersPage';

const Orders = () => (
  <ProtectedRouteV2 legacyPage="orders">
    <OrdersPage />
  </ProtectedRouteV2>
);

export default Orders;
