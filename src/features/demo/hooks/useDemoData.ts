import { useState, useEffect } from 'react';
import { useDemoV2 } from './useDemoV2';
import { useRealtimeDemo } from './useRealtimeDemo';

export interface DemoStats {
  todaysOrders: number;
  revenue: string;
  activeTables: string;
  kitchenQueue: number;
}

export interface DemoOrder {
  id: string;
  table: string;
  items: string;
  total: string;
  status: 'preparing' | 'ready' | 'completed' | 'new';
  time: string;
}

export const useDemoData = () => {
  const { isDemo, demoJWT, demoRestaurantId } = useDemoV2();
  const { orders, stats, updateOrderStatus, placeTestOrder } = useRealtimeDemo();
  
  const [loading, setLoading] = useState(false);
  
  // Convert real-time data to expected format
  const recentOrders: DemoOrder[] = orders.map(order => ({
    id: order.id,
    table: order.table,
    items: order.items,
    total: order.total,
    status: order.status as DemoOrder['status'],
    time: order.time
  }));

  // TODO: Wire to real demo backend when ready
  useEffect(() => {
    if (!isDemo || !demoJWT || !demoRestaurantId) return;

    // For now, use mock data
    // In the future, this will fetch from demo_orders, demo_payments, etc.
    console.log('Demo data hook initialized with:', {
      demoJWT: demoJWT?.substring(0, 20) + '...',
      demoRestaurantId
    });

    // Simulate data loading
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
    }, 500);
  }, [isDemo, demoJWT, demoRestaurantId]);

  // Real-time functions are now handled by useRealtimeDemo

  return {
    stats,
    recentOrders,
    loading,
    placeTestOrder,
    updateOrderStatus
  };
};
