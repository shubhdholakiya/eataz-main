import { ProtectedRouteV2 } from '@/components/ProtectedRouteV2';
import LuxuryPaymentsPage from '@/features/demo/pages/LuxuryPaymentsPage';
import PaymentsPage from '@/features/restaurant/pages/PaymentsPage';
import { useDemoV2 } from '@/features/demo/hooks/useDemoV2';

const Payments = () => {
  const { isDemo, isExpired } = useDemoV2();
  const shouldRenderDemo = isDemo && !isExpired;

  return (
    <ProtectedRouteV2 legacyPage="payments" allowDemo>
      {shouldRenderDemo ? <LuxuryPaymentsPage /> : <PaymentsPage />}
    </ProtectedRouteV2>
  );
};

export default Payments;
