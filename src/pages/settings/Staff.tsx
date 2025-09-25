import { ProtectedRouteV2 } from '@/components/ProtectedRouteV2';
import LuxuryStaffPage from '@/features/demo/pages/LuxuryStaffPage';
import StaffPage from '@/features/restaurant/pages/StaffPage';
import { useDemoV2 } from '@/features/demo/hooks/useDemoV2';

const Staff = () => {
  const { isDemo, isExpired } = useDemoV2();
  const shouldRenderDemo = isDemo && !isExpired;

  return (
    <ProtectedRouteV2 legacyPage="settings/staff" allowDemo>
      {shouldRenderDemo ? <LuxuryStaffPage /> : <StaffPage />}
    </ProtectedRouteV2>
  );
};

export default Staff;
