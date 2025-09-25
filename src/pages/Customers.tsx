import { ProtectedRouteV2 } from '@/components/ProtectedRouteV2';
import CustomersPage from '@/features/restaurant/pages/CustomersPage';

const Customers = () => (
  <ProtectedRouteV2 legacyPage="customers">
    <CustomersPage />
  </ProtectedRouteV2>
);

export default Customers;
