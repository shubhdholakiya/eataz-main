import { useState, useEffect, useCallback } from 'react';
import { useCrossDeviceSync } from './useCrossDeviceSync';

export interface DemoOrder {
  id: string;
  table_number: string;
  customer_name: string;
  customer_phone?: string;
  items: Array<{
    item_id: string;
    item_name: string;
    quantity: number;
    price: number;
    notes?: string;
  }>;
  total_amount: number;
  status: 'NEW' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED';
  payment_method: 'cash' | 'card';
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface DemoMenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  is_available: boolean;
  preparation_time: number;
  rating: number;
}

// Global event bus for demo real-time updates
class DemoEventBus {
  private listeners: Map<string, Set<Function>> = new Map();

  subscribe(event: string, callback: Function) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
  }

  unsubscribe(event: string, callback: Function) {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.delete(callback);
    }
  }

  emit(event: string, data: any) {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.forEach(callback => callback(data));
    }
  }
}

export const demoEventBus = new DemoEventBus();

export const useRealtimeDemo = () => {
  const [orders, setOrders] = useState<DemoOrder[]>([]);
  const [menuItems, setMenuItems] = useState<DemoMenuItem[]>([]);
  const [isConnected, setIsConnected] = useState(true);
  
  // Cross-device sync for QR-first POS
  const { syncOrdersAcrossDevices, checkForCrossDeviceOrders, forceRefresh } = useCrossDeviceSync();

  // Load initial data
  useEffect(() => {
    loadInitialData();
    
    // Enhanced periodic refresh for cross-device sync (every 1 second for QR-first POS)
    const refreshInterval = setInterval(() => {
      const storedOrders = localStorage.getItem('eataz:demo_orders');
      if (storedOrders) {
        try {
          const parsedOrders = JSON.parse(storedOrders);
          setOrders(prev => {
            if (JSON.stringify(prev) !== JSON.stringify(parsedOrders)) {
              console.log('🔄 useRealtimeDemo: Periodic refresh detected order changes');
              return parsedOrders;
            }
            return prev;
          });
        } catch (error) {
          console.error('Error parsing orders during periodic refresh:', error);
        }
      }

      // Also check for cross-device orders via a shared mechanism
      const crossDeviceOrders = checkForCrossDeviceOrders();
      if (crossDeviceOrders) {
        console.log('📥 useRealtimeDemo: Received cross-device orders:', crossDeviceOrders.length);
        setOrders(crossDeviceOrders);
        localStorage.setItem('eataz:demo_orders', JSON.stringify(crossDeviceOrders));
      }
    }, 1000);

    return () => clearInterval(refreshInterval);
  }, []);


  const loadInitialData = () => {
    // Load demo menu items
    const demoMenu: DemoMenuItem[] = [
      {
        id: 'item_1',
        name: 'Margherita Pizza',
        description: 'Fresh mozzarella, tomato sauce, and basil on our signature thin crust',
        price: 18.99,
        category: 'Pizza',
        is_available: true,
        preparation_time: 15,
        rating: 4.8
      },
      {
        id: 'item_2',
        name: 'Pepperoni Pizza',
        description: 'Classic pepperoni with mozzarella and tomato sauce',
        price: 20.99,
        category: 'Pizza',
        is_available: true,
        preparation_time: 15,
        rating: 4.7
      },
      {
        id: 'item_3',
        name: 'Caesar Salad',
        description: 'Crisp romaine lettuce, parmesan cheese, croutons, and our house Caesar dressing',
        price: 12.99,
        category: 'Salads',
        is_available: true,
        preparation_time: 8,
        rating: 4.6
      },
      {
        id: 'item_4',
        name: 'Grilled Chicken',
        description: 'Tender grilled chicken breast with herbs and spices, served with vegetables',
        price: 16.99,
        category: 'Main Course',
        is_available: true,
        preparation_time: 20,
        rating: 4.9
      },
      {
        id: 'item_5',
        name: 'Pasta Carbonara',
        description: 'Creamy pasta with bacon, eggs, and parmesan cheese',
        price: 15.99,
        category: 'Pasta',
        is_available: true,
        preparation_time: 12,
        rating: 4.5
      },
      {
        id: 'item_6',
        name: 'Chocolate Cake',
        description: 'Rich chocolate cake with chocolate ganache and fresh berries',
        price: 8.99,
        category: 'Desserts',
        is_available: true,
        preparation_time: 5,
        rating: 4.8
      },
      {
        id: 'item_7',
        name: 'Coca Cola',
        description: 'Classic Coca Cola soft drink',
        price: 3.99,
        category: 'Beverages',
        is_available: true,
        preparation_time: 2,
        rating: 4.2
      },
      {
        id: 'item_8',
        name: 'Fresh Orange Juice',
        description: 'Freshly squeezed orange juice',
        price: 4.99,
        category: 'Beverages',
        is_available: false,
        preparation_time: 3,
        rating: 4.4
      }
    ];

    setMenuItems(demoMenu);

    // Load existing orders from localStorage
    const existingOrders = localStorage.getItem('eataz:demo_orders');
    if (existingOrders) {
      try {
        setOrders(JSON.parse(existingOrders));
      } catch (error) {
        console.error('Error loading existing orders:', error);
      }
    }
  };

  // Subscribe to real-time events
  useEffect(() => {
    const handleNewOrder = (order: DemoOrder) => {
      console.log('📥 useRealtimeDemo: Received new_order event:', order);
      setOrders(prev => {
        const newOrders = [order, ...prev];
        localStorage.setItem('eataz:demo_orders', JSON.stringify(newOrders));
        console.log('💾 useRealtimeDemo: Updated orders in localStorage, total orders:', newOrders.length);
        return newOrders;
      });
    };

    const handleOrderUpdate = (updatedOrder: DemoOrder) => {
      console.log('📥 useRealtimeDemo: Received order_update event:', updatedOrder);
      setOrders(prev => {
        const newOrders = prev.map(order => 
          order.id === updatedOrder.id ? updatedOrder : order
        );
        localStorage.setItem('eataz:demo_orders', JSON.stringify(newOrders));
        return newOrders;
      });
    };

    const handleMenuUpdate = (updatedMenu: DemoMenuItem[]) => {
      console.log('📥 useRealtimeDemo: Received menu_update event:', updatedMenu.length, 'items');
      setMenuItems(updatedMenu);
      localStorage.setItem('eataz:demo_menu', JSON.stringify(updatedMenu));
    };

    // Also listen for localStorage changes (for cross-tab/window sync)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'eataz:demo_orders' && e.newValue) {
        try {
          const newOrders = JSON.parse(e.newValue);
          console.log('🔄 useRealtimeDemo: localStorage orders changed:', newOrders.length);
          setOrders(newOrders);
        } catch (error) {
          console.error('Error parsing orders from localStorage:', error);
        }
      }
      if (e.key === 'eataz:demo_menu' && e.newValue) {
        try {
          const newMenu = JSON.parse(e.newValue);
          console.log('🔄 useRealtimeDemo: localStorage menu changed:', newMenu.length);
          setMenuItems(newMenu);
        } catch (error) {
          console.error('Error parsing menu from localStorage:', error);
        }
      }
    };

    demoEventBus.subscribe('new_order', handleNewOrder);
    demoEventBus.subscribe('order_update', handleOrderUpdate);
    demoEventBus.subscribe('menu_update', handleMenuUpdate);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      demoEventBus.unsubscribe('new_order', handleNewOrder);
      demoEventBus.unsubscribe('order_update', handleOrderUpdate);
      demoEventBus.unsubscribe('menu_update', handleMenuUpdate);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const placeOrder = useCallback((orderData: Omit<DemoOrder, 'id' | 'created_at' | 'updated_at' | 'status'>) => {
    // Create unique order ID with timestamp and random component
    const orderId = `demo_order_${Date.now()}_${Math.random().toString(36).substring(2)}`;
    
    const newOrder: DemoOrder = {
      ...orderData,
      id: orderId,
      status: 'NEW',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    console.log('🚀 useRealtimeDemo: Placing order:', newOrder);
    
    // Check for duplicate orders (same table, same items, within 5 seconds)
    const now = Date.now();
    const isDuplicate = orders.some(order => {
      const orderTime = new Date(order.created_at).getTime();
      const timeDiff = now - orderTime;
      
      return (
        timeDiff < 5000 && // Within 5 seconds
        order.table_number === newOrder.table_number &&
        order.total_amount === newOrder.total_amount &&
        order.items.length === newOrder.items.length
      );
    });

    if (isDuplicate) {
      console.log('⚠️ useRealtimeDemo: Duplicate order detected, skipping');
      return null;
    }
    
    // Update state immediately
    setOrders(prev => {
      const newOrders = [newOrder, ...prev];
      localStorage.setItem('eataz:demo_orders', JSON.stringify(newOrders));
      console.log('💾 useRealtimeDemo: Order saved to localStorage immediately');
      
      // Sync across devices for QR-first POS
      syncOrdersAcrossDevices(newOrders);
      
      return newOrders;
    });
    
    // Emit event for other components
    demoEventBus.emit('new_order', newOrder);
    console.log('📡 useRealtimeDemo: Event emitted for new_order');
    
    return newOrder;
  }, [orders]);

  const updateOrderStatus = useCallback((orderId: string, newStatus: DemoOrder['status']) => {
    console.log('🔄 useRealtimeDemo: Updating order status:', orderId, 'to', newStatus);
    setOrders(prev => {
      const updatedOrders = prev.map(order => 
        order.id === orderId 
          ? { ...order, status: newStatus, updated_at: new Date().toISOString() }
          : order
      );
      localStorage.setItem('eataz:demo_orders', JSON.stringify(updatedOrders));
      console.log('💾 useRealtimeDemo: Order status updated in localStorage');
      
      // Sync across devices for QR-first POS
      syncOrdersAcrossDevices(updatedOrders);
      
      const updatedOrder = updatedOrders.find(order => order.id === orderId);
      if (updatedOrder) {
        demoEventBus.emit('order_update', updatedOrder);
        console.log('📡 useRealtimeDemo: Order update event emitted');
      }
      
      return updatedOrders;
    });
  }, []);

  const updateMenuItemAvailability = useCallback((itemId: string, isAvailable: boolean) => {
    console.log('🍽️ useRealtimeDemo: Updating menu item availability:', itemId, 'to', isAvailable);
    setMenuItems(prev => {
      const updatedMenu = prev.map(item => 
        item.id === itemId ? { ...item, is_available: isAvailable } : item
      );
      localStorage.setItem('eataz:demo_menu', JSON.stringify(updatedMenu));
      console.log('💾 useRealtimeDemo: Menu availability updated in localStorage');
      demoEventBus.emit('menu_update', updatedMenu);
      console.log('📡 useRealtimeDemo: Menu update event emitted');
      return updatedMenu;
    });
  }, []);

  const getOrdersByStatus = useCallback((status: DemoOrder['status']) => {
    return orders.filter(order => order.status === status);
  }, [orders]);

  const getStats = useCallback(() => {
    const today = new Date().toDateString();
    const todayOrders = orders.filter(order => 
      new Date(order.created_at).toDateString() === today
    );

    return {
      totalOrders: todayOrders.length,
      totalRevenue: todayOrders
        .filter(order => order.status === 'SERVED')
        .reduce((sum, order) => sum + order.total_amount, 0),
      activeTables: new Set(todayOrders
        .filter(order => !['SERVED', 'CANCELLED'].includes(order.status))
        .map(order => order.table_number)
      ).size,
      kitchenQueue: orders.filter(order => 
        ['NEW', 'PREPARING'].includes(order.status)
      ).length
    };
  }, [orders]);

  return {
    orders,
    menuItems,
    isConnected,
    placeOrder,
    updateOrderStatus,
    updateMenuItemAvailability,
    getOrdersByStatus,
    getStats
  };
};