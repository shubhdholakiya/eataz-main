import { ProtectedRouteV2 } from '@/components/ProtectedRouteV2';

import { MenuAdminPage } from './MenuAdminPage';

const MenuPage = () => (
  <ProtectedRouteV2 legacyPage="menu">
    <MenuAdminPage />
  </ProtectedRouteV2>
);

export default MenuPage;
