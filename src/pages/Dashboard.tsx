import { ProtectedRouteV2 } from '@/components/ProtectedRouteV2';
import DashboardPage from '@/features/restaurant/pages/DashboardPage';

const Dashboard = () => (
  <ProtectedRouteV2 legacyPage="dashboard">
    <DashboardPage />
  </ProtectedRouteV2>
);

export default Dashboard;
