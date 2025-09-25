import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface CreateOrderRequest {
  restaurant_id: string;
  table_id?: string;
  location_id?: string;
  source: 'QR' | 'COUNTER' | 'WAITER';
  guests?: number;
  items: Array<{
    item_id: string;
    quantity: number;
    notes?: string;
    modifiers?: Array<{
      modifier_id: string;
    }>;
  }>;
  notes?: string;
  tip_cents?: number;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const orderData: CreateOrderRequest = await req.json();
    const request_id = crypto.randomUUID();

    console.log(`[${request_id}] Creating order:`, orderData);

    // Use service role key for secure access
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // Get restaurant settings for tax/service calculations
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .select('*')
      .eq('id', orderData.restaurant_id)
      .single();

    if (restaurantError || !restaurant) {
      throw new Error('Restaurant not found');
    }

    // Get items with prices for calculation
    const itemIds = orderData.items.map(item => item.item_id);
    const { data: menuItems, error: itemsError } = await supabase
      .from('items')
      .select('id, price_cents, name')
      .in('id', itemIds)
      .eq('restaurant_id', orderData.restaurant_id);

    if (itemsError || !menuItems) {
      throw new Error('Failed to fetch menu items');
    }

    // Calculate totals
    let subtotal_cents = 0;
    const orderItems = [];

    for (const orderItem of orderData.items) {
      const menuItem = menuItems.find(mi => mi.id === orderItem.item_id);
      if (!menuItem) {
        throw new Error(`Item ${orderItem.item_id} not found`);
      }

      const itemTotal = menuItem.price_cents * orderItem.quantity;
      subtotal_cents += itemTotal;

      orderItems.push({
        item_id: orderItem.item_id,
        quantity: orderItem.quantity,
        price_snapshot_cents: menuItem.price_cents,
        name_snapshot: menuItem.name,
        notes: orderItem.notes,
      });
    }

    const tax_cents = Math.round(subtotal_cents * (restaurant.tax_rate_pct / 100));
    const service_charge_cents = Math.round(subtotal_cents * (restaurant.service_charge_pct / 100));
    const tip_cents = orderData.tip_cents || 0;
    const total_cents = subtotal_cents + tax_cents + service_charge_cents + tip_cents;

    // Generate order code
    const { data: orderCode, error: codeError } = await supabase
      .rpc('next_order_code', { p_restaurant_id: orderData.restaurant_id });

    if (codeError) {
      throw new Error('Failed to generate order code');
    }

    // Create the order
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        restaurant_id: orderData.restaurant_id,
        table_id: orderData.table_id,
        location_id: orderData.location_id,
        code: orderCode,
        source: orderData.source,
        status: 'NEW',
        guests: orderData.guests || 1,
        subtotal_cents,
        tax_cents,
        service_charge_cents,
        tip_cents,
        total_cents,
        notes: orderData.notes,
        public_token: crypto.randomUUID(),
      })
      .select()
      .single();

    if (orderError) {
      console.error(`[${request_id}] Order creation error:`, orderError);
      throw new Error('Failed to create order');
    }

    // Create order items
    const orderItemsWithOrderId = orderItems.map(item => ({
      ...item,
      order_id: order.id,
    }));

    const { error: itemsInsertError } = await supabase
      .from('order_items')
      .insert(orderItemsWithOrderId);

    if (itemsInsertError) {
      console.error(`[${request_id}] Order items creation error:`, itemsInsertError);
      throw new Error('Failed to create order items');
    }

    // Create audit event
    await supabase
      .from('audit_events')
      .insert({
        entity: 'order',
        entity_id: order.id,
        action: 'create',
        actor_type: 'system',
        data: { source: orderData.source, total_cents, request_id }
      });

    console.log(`[${request_id}] Order created successfully:`, order.id);

    return new Response(
      JSON.stringify({ 
        ok: true, 
        data: { 
          order: {
            id: order.id,
            code: order.code,
            public_token: order.public_token,
            total_cents: order.total_cents,
            status: order.status,
          }
        },
        request_id 
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    const request_id = crypto.randomUUID();
    console.error(`[${request_id}] Error creating order:`, error);
    return new Response(
      JSON.stringify({ 
        ok: false, 
        error: { 
          code: 'ORDER_CREATE_ERROR', 
          message: error.message 
        },
        request_id
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});