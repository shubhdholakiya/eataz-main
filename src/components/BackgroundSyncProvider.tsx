import { useEffect } from 'react';
import { useBackgroundSync } from '@/features/demo/hooks/useBackgroundSync';

export const BackgroundSyncProvider = ({ children }: { children: React.ReactNode }) => {
  // Initialize background sync for demo mode
  useBackgroundSync();

  return <>{children}</>;
};
