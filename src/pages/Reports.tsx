import { ProtectedRouteV2 } from '@/components/ProtectedRouteV2';
import ReportsPage from '@/features/restaurant/pages/ReportsPage';

const Reports = () => (
  <ProtectedRouteV2 legacyPage="reports">
    <ReportsPage />
  </ProtectedRouteV2>
);

export default Reports;
