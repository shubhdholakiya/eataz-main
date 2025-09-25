import { ProtectedRouteV2 } from '@/components/ProtectedRouteV2';
import DemoQRCodesPage from '@/features/demo/pages/QRCodesPage';
import QRCodesPage from '@/features/restaurant/pages/QRCodesPage';
import { useDemoV2 } from '@/features/demo/hooks/useDemoV2';

const QRCodes = () => {
  const { isDemo, isExpired } = useDemoV2();
  const shouldRenderDemo = isDemo && !isExpired;

  return (
    <ProtectedRouteV2 legacyPage="qr-codes" allowDemo>
      {shouldRenderDemo ? <DemoQRCodesPage /> : <QRCodesPage />}
    </ProtectedRouteV2>
  );
};

export default QRCodes;
