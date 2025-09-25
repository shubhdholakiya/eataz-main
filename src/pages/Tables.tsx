import { ProtectedRouteV2 } from '@/components/ProtectedRouteV2';
import TablesPage from '@/features/restaurant/pages/TablesPage';

const Tables = () => (
  <ProtectedRouteV2 legacyPage="tables">
    <TablesPage />
  </ProtectedRouteV2>
);

export default Tables;
