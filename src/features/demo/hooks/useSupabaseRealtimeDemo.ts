import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { RealtimeChannel } from '@supabase/supabase-js';

export interface DemoOrder {
  id: string;
  order_code: string;
  status: 'NEW' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELED';
  table_number?: string;
  customer_name?: string;
  customer_phone?: string;
  items: Array<{
    item_id: string;
    item_name: string;
    quantity: number;
    price: number;
    notes?: string;
  }>;
  total_amount: number;
  payment_method: 'CARD_TEST' | 'CASH_MOCK';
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

export const useSupabaseRealtimeDemo = () => {
  const [orders, setOrders] = useState<DemoOrder[]>([]);
  const [menuItems, setMenuItems] = useState<DemoMenuItem[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [channel, setChannel] = useState<RealtimeChannel | null>(null);
  const [demoRestaurantId, setDemoRestaurantId] = useState<string | null>(null);

  // Get demo restaurant ID from localStorage
  useEffect(() => {
    const restaurantId = localStorage.getItem('eataz:demo_restaurant_id_v2');
    if (restaurantId) {
      setDemoRestaurantId(restaurantId);
    }
  }, []);

  // Load initial data and setup real-time subscription
  useEffect(() => {
    if (!demoRestaurantId) return;

    const loadInitialData = async () => {
      try {
        console.log('🔄 Loading initial demo data for restaurant:', demoRestaurantId);
        
        // Load orders
        const { data: ordersData, error: ordersError } = await supabase
          .from('demo_orders')
          .select(`
            *,
            demo_order_items (
              id,
              item_id,
              quantity,
              price_snapshot_cents,
              name_snapshot,
              notes
            ),
            demo_tables (
              table_number
            )
          `)
          .eq('demo_restaurant_id', demoRestaurantId)
          .order('created_at', { ascending: false });

        if (ordersError) {
          console.error('Error loading orders:', ordersError);
        } else {
          const formattedOrders = ordersData?.map(order => ({
            id: order.id,
            order_code: order.order_code,
            status: order.status,
            table_number: order.demo_tables?.table_number || 'Counter',
            customer_name: 'Demo Customer',
            customer_phone: '',
            items: order.demo_order_items?.map(item => ({
              item_id: item.item_id,
              item_name: item.name_snapshot,
              quantity: item.quantity,
              price: item.price_snapshot_cents / 100,
              notes: item.notes
            })) || [],
            total_amount: order.total_cents / 100,
            payment_method: order.payment_method,
            notes: order.notes,
            created_at: order.created_at,
            updated_at: order.updated_at
          })) || [];
          
          setOrders(formattedOrders);
          console.log('📊 Loaded orders:', formattedOrders.length);
        }

        // Load menu items
        const { data: menuData, error: menuError } = await supabase
          .from('demo_menu_items')
          .select(`
            *,
            demo_menu_categories (
              name
            )
          `)
          .eq('demo_restaurant_id', demoRestaurantId)
          .eq('is_active', true);

        if (menuError) {
          console.error('Error loading menu items:', menuError);
        } else {
          const formattedMenuItems = menuData?.map(item => ({
            id: item.id,
            name: item.name,
            description: item.description || '',
            price: item.price_cents / 100,
            category: item.demo_menu_categories?.name || 'Uncategorized',
            is_available: item.is_available,
            preparation_time: item.prep_minutes || 15,
            rating: 4.5
          })) || [];
          
          setMenuItems(formattedMenuItems);
          console.log('🍽️ Loaded menu items:', formattedMenuItems.length);
        }

        setIsConnected(true);
      } catch (error) {
        console.error('Error loading initial data:', error);
        setIsConnected(false);
      }
    };

    loadInitialData();

    // Setup real-time subscription
    const realtimeChannel = supabase
      .channel(`demo_orders_${demoRestaurantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'demo_orders',
          filter: `demo_restaurant_id=eq.${demoRestaurantId}`
        },
        async (payload) => {
          console.log('🔄 Real-time order update:', payload);
          
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            // Reload orders when there's a change
            const { data: ordersData } = await supabase
              .from('demo_orders')
              .select(`
                *,
                demo_order_items (
                  id,
                  item_id,
                  quantity,
                  price_snapshot_cents,
                  name_snapshot,
                  notes
                ),
                demo_tables (
                  table_number
                )
              `)
              .eq('demo_restaurant_id', demoRestaurantId)
              .order('created_at', { ascending: false });

            if (ordersData) {
              const formattedOrders = ordersData.map(order => ({
                id: order.id,
                order_code: order.order_code,
                status: order.status,
                table_number: order.demo_tables?.table_number || 'Counter',
                customer_name: 'Demo Customer',
                customer_phone: '',
                items: order.demo_order_items?.map(item => ({
                  item_id: item.item_id,
                  item_name: item.name_snapshot,
                  quantity: item.quantity,
                  price: item.price_snapshot_cents / 100,
                  notes: item.notes
                })) || [],
                total_amount: order.total_cents / 100,
                payment_method: order.payment_method,
                notes: order.notes,
                created_at: order.created_at,
                updated_at: order.updated_at
              }));
              
              setOrders(formattedOrders);
              console.log('📊 Real-time orders updated:', formattedOrders.length);
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'demo_menu_items',
          filter: `demo_restaurant_id=eq.${demoRestaurantId}`
        },
        async (payload) => {
          console.log('🔄 Real-time menu update:', payload);
          
          // Reload menu items when there's a change
          const { data: menuData } = await supabase
            .from('demo_menu_items')
            .select(`
              *,
              demo_menu_categories (
                name
              )
            `)
            .eq('demo_restaurant_id', demoRestaurantId)
            .eq('is_active', true);

          if (menuData) {
            const formattedMenuItems = menuData.map(item => ({
              id: item.id,
              name: item.name,
              description: item.description || '',
              price: item.price_cents / 100,
              category: item.demo_menu_categories?.name || 'Uncategorized',
              is_available: item.is_available,
              preparation_time: item.prep_minutes || 15,
              rating: 4.5
            }));
            
            setMenuItems(formattedMenuItems);
            console.log('🍽️ Real-time menu updated:', formattedMenuItems.length);
          }
        }
      )
      .subscribe();

    setChannel(realtimeChannel);

    return () => {
      if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel);
      }
    };
  }, [demoRestaurantId]);

  // Place order function
  const placeOrder = useCallback(async (orderData: any) => {
    if (!demoRestaurantId) {
      console.error('No demo restaurant ID available');
      return;
    }

    try {
      console.log('📝 Placing order:', orderData);

      // Get demo location ID
      const { data: locationData } = await supabase
        .from('demo_locations')
        .select('id')
        .eq('demo_restaurant_id', demoRestaurantId)
        .limit(1)
        .single();

      if (!locationData) {
        console.error('No demo location found');
        return;
      }

      // Get demo table ID (if table number provided)
      let tableId = null;
      if (orderData.table_number && orderData.table_number !== 'Counter') {
        const { data: tableData } = await supabase
          .from('demo_tables')
          .select('id')
          .eq('demo_restaurant_id', demoRestaurantId)
          .eq('table_number', orderData.table_number)
          .limit(1)
          .single();
        
        tableId = tableData?.id || null;
      }

      // Generate order code
      const orderCode = `DEMO-${Date.now()}`;
      const trackingCode = `TRK-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

      // Calculate totals
      const subtotalCents = Math.round(orderData.total_amount * 100);
      const taxCents = Math.round(subtotalCents * 0.085); // 8.5% tax
      const totalCents = subtotalCents + taxCents;

      // Insert order
      const { data: orderResult, error: orderError } = await supabase
        .from('demo_orders')
        .insert({
          demo_restaurant_id: demoRestaurantId,
          table_id: tableId,
          location_id: locationData.id,
          order_code: orderCode,
          status: 'NEW',
          guest_count: 1,
          subtotal_cents: subtotalCents,
          tax_cents: taxCents,
          total_cents: totalCents,
          notes: orderData.notes,
          payment_method: orderData.payment_method === 'cash' ? 'CASH_MOCK' : 'CARD_TEST',
          payment_status: 'PAID',
          public_tracking_code: trackingCode,
          source: 'QR'
        })
        .select()
        .single();

      if (orderError) {
        console.error('Error creating order:', orderError);
        return;
      }

      // Insert order items
      const orderItems = orderData.items.map((item: any) => ({
        order_id: orderResult.id,
        item_id: item.item_id,
        quantity: item.quantity,
        price_snapshot_cents: Math.round(item.price * 100),
        name_snapshot: item.item_name,
        notes: item.notes
      }));

      const { error: itemsError } = await supabase
        .from('demo_order_items')
        .insert(orderItems);

      if (itemsError) {
        console.error('Error creating order items:', itemsError);
        return;
      }

      console.log('✅ Order placed successfully:', orderResult);
      
      // The real-time subscription will automatically update the orders list
      
    } catch (error) {
      console.error('Error placing order:', error);
    }
  }, [demoRestaurantId]);

  // Update order status
  const updateOrderStatus = useCallback(async (orderId: string, newStatus: string) => {
    if (!demoRestaurantId) return;

    try {
      const updateData: any = {
        status: newStatus,
        updated_at: new Date().toISOString()
      };

      // Set specific timestamps based on status
      if (newStatus === 'PREPARING') {
        updateData.prepared_at = new Date().toISOString();
      } else if (newStatus === 'READY') {
        updateData.ready_at = new Date().toISOString();
      } else if (newStatus === 'SERVED') {
        updateData.served_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from('demo_orders')
        .update(updateData)
        .eq('id', orderId)
        .eq('demo_restaurant_id', demoRestaurantId);

      if (error) {
        console.error('Error updating order status:', error);
      } else {
        console.log('✅ Order status updated:', orderId, newStatus);
      }
    } catch (error) {
      console.error('Error updating order status:', error);
    }
  }, [demoRestaurantId]);

  // Update menu item availability
  const updateMenuItemAvailability = useCallback(async (itemId: string, isAvailable: boolean) => {
    if (!demoRestaurantId) return;

    try {
      const { error } = await supabase
        .from('demo_menu_items')
        .update({ is_available: isAvailable })
        .eq('id', itemId)
        .eq('demo_restaurant_id', demoRestaurantId);

      if (error) {
        console.error('Error updating menu item availability:', error);
      } else {
        console.log('✅ Menu item availability updated:', itemId, isAvailable);
      }
    } catch (error) {
      console.error('Error updating menu item availability:', error);
    }
  }, [demoRestaurantId]);

  // Get stats
  const getStats = useCallback(() => {
    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((sum, order) => sum + order.total_amount, 0);
    const activeOrders = orders.filter(order => ['NEW', 'PREPARING', 'READY'].includes(order.status)).length;
    
    return {
      totalOrders,
      totalRevenue: totalRevenue.toFixed(2),
      activeOrders
    };
  }, [orders]);

  return {
    orders,
    menuItems,
    isConnected,
    placeOrder,
    updateOrderStatus,
    updateMenuItemAvailability,
    getStats
  };
};
