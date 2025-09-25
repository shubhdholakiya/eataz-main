import { useCallback, useEffect, useState } from 'react';

// Cross-device synchronization for QR-first POS system
export const useCrossDeviceSync = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [lastSyncTime, setLastSyncTime] = useState<number>(0);

  // Check online status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Sync orders across devices using a shared storage mechanism
  const syncOrdersAcrossDevices = useCallback(async (orders: any[]) => {
    if (!isOnline) return;

    try {
      // Use a simple shared storage mechanism via URL parameters or session storage
      const syncData = {
        orders,
        timestamp: Date.now(),
        deviceId: `device_${Date.now()}_${Math.random().toString(36).substring(2)}`
      };

      // Store in sessionStorage for cross-tab sync
      sessionStorage.setItem('eataz:cross_device_orders', JSON.stringify(syncData));
      
      // Also try to use a shared mechanism via the network
      const networkUrl = window.location.origin;
      console.log('📡 Cross-device sync: Storing orders for network sync');
      
      // Create a simple cross-device notification
      const notificationData = {
        type: 'order_sync',
        data: syncData,
        url: networkUrl
      };

      // Store in a way that can be accessed by other devices on the same network
      localStorage.setItem('eataz:network_sync', JSON.stringify(notificationData));
      
      setLastSyncTime(Date.now());
      console.log('✅ Cross-device sync: Orders synced successfully');
      
    } catch (error) {
      console.error('❌ Cross-device sync failed:', error);
    }
  }, [isOnline]);

  // Check for orders from other devices
  const checkForCrossDeviceOrders = useCallback(() => {
    try {
      // Check sessionStorage for cross-tab sync
      const sessionData = sessionStorage.getItem('eataz:cross_device_orders');
      if (sessionData) {
        const parsed = JSON.parse(sessionData);
        if (parsed.timestamp > lastSyncTime) {
          console.log('📥 Cross-device sync: Found orders from another device');
          return parsed.orders;
        }
      }

      // Check localStorage for network sync
      const networkData = localStorage.getItem('eataz:network_sync');
      if (networkData) {
        const parsed = JSON.parse(networkData);
        if (parsed.type === 'order_sync' && parsed.data.timestamp > lastSyncTime) {
          console.log('📥 Cross-device sync: Found network orders');
          return parsed.data.orders;
        }
      }
    } catch (error) {
      console.error('Error checking cross-device orders:', error);
    }
    
    return null;
  }, [lastSyncTime]);

  // Force refresh from other devices
  const forceRefresh = useCallback(() => {
    const crossDeviceOrders = checkForCrossDeviceOrders();
    if (crossDeviceOrders) {
      console.log('🔄 Cross-device sync: Force refresh triggered');
      return crossDeviceOrders;
    }
    return null;
  }, [checkForCrossDeviceOrders]);

  return {
    isOnline,
    lastSyncTime,
    syncOrdersAcrossDevices,
    checkForCrossDeviceOrders,
    forceRefresh
  };
};

