import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { order_id, token } = await req.json();

    if (!order_id || !token) {
      throw new Error('order_id and token are required');
    }

    console.log(`Getting public order: order_id=${order_id}, token=${token}`);

    // Use service role key for secure access
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // Get order with validation
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select(`
        id,
        code,
        status,
        placed_at,
        total_cents,
        subtotal_cents,
        tax_cents,
        service_charge_pct,
        tip_cents,
        notes,
        guests,
        tables(
          table_number,
          locations(
            name
          )
        ),
        restaurants(
          name,
          currency
        )
      `)
      .eq('id', order_id)
      .eq('public_token', token)
      .single();

    if (orderError || !order) {
      console.error('Order not found:', orderError);
      throw new Error('Order not found or token invalid');
    }

    console.log(`Found order: ${order.code} (${order.id})`);

    // Get order items with modifiers
    const { data: orderItems, error: itemsError } = await supabase
      .from('order_items')
      .select(`
        id,
        name_snapshot,
        quantity,
        price_snapshot_cents,
        notes,
        order_item_modifiers(
          name_snapshot,
          price_delta_snapshot_cents
        )
      `)
      .eq('order_id', order.id)
      .order('created_at', { ascending: true });

    if (itemsError) {
      console.error('Error fetching order items:', itemsError);
      throw new Error('Failed to load order items');
    }

    // Format the response with safe public data
    const publicData = {
      order: {
        id: order.id,
        code: order.code,
        status: order.status,
        placed_at: order.placed_at,
        total_cents: order.total_cents,
        notes: order.notes,
        guests: order.guests,
        table: order.tables ? {
          table_number: order.tables.table_number,
          location_name: order.tables.locations?.name
        } : null,
      },
      restaurant: {
        name: order.restaurants.name,
        currency: order.restaurants.currency || 'usd',
      },
      items: (orderItems || []).map(item => ({
        name: item.name_snapshot,
        quantity: item.quantity,
        price_cents: item.price_snapshot_cents,
        notes: item.notes,
        modifiers: (item.order_item_modifiers || []).map(mod => ({
          name: mod.name_snapshot,
          price_delta_cents: mod.price_delta_snapshot_cents,
        })),
      })),
    };

    console.log('Successfully retrieved public order data');

    return new Response(
      JSON.stringify({ ok: true, data: publicData }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error getting public order:', error);
    return new Response(
      JSON.stringify({ 
        ok: false, 
        error: { 
          code: 'ORDER_FETCH_ERROR', 
          message: error.message 
        } 
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});