import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'
import { verify } from 'https://deno.land/x/djwt@v2.8/mod.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-demo-token',
}

interface DemoPlaceOrderRequest {
  table_id?: string;
  items: Array<{
    item_id: string;
    quantity: number;
    notes?: string;
  }>;
  tip_cents?: number;
  notes?: string;
  guest_count?: number;
}

interface DemoJWTPayload {
  demo_restaurant_id: string;
  slug: string;
  exp: number;
  iat: number;
}

// Demo JWT secret key (same as create-demo-restaurant)
const DEMO_JWT_SECRET = await crypto.subtle.importKey(
  'raw',
  new TextEncoder().encode(Deno.env.get('DEMO_JWT_SECRET') || 'demo-secret-key-change-in-production'),
  { name: 'HMAC', hash: 'SHA-256' },
  false,
  ['sign', 'verify']
);

function generateRequestId(): string {
  return crypto.randomUUID();
}

async function verifyDemoJWT(token: string): Promise<DemoJWTPayload | null> {
  try {
    const payload = await verify(token, DEMO_JWT_SECRET);
    return payload as DemoJWTPayload;
  } catch (error) {
    console.error('JWT verification failed:', error);
    return null;
  }
}

async function calculateOrderTotals(
  supabase: any,
  demo_restaurant_id: string,
  items: Array<{ item_id: string; quantity: number; notes?: string }>,
  tip_cents: number = 0
) {
  // Get restaurant settings for tax calculation
  const { data: restaurant, error: restaurantError } = await supabase
    .from('demo_restaurants')
    .select('tax_rate_pct, service_charge_pct')
    .eq('id', demo_restaurant_id)
    .single();

  if (restaurantError) throw restaurantError;

  // Get menu items with prices
  const itemIds = items.map(item => item.item_id);
  const { data: menuItems, error: itemsError } = await supabase
    .from('demo_menu_items')
    .select('id, name, price_cents')
    .in('id', itemIds)
    .eq('demo_restaurant_id', demo_restaurant_id);

  if (itemsError) throw itemsError;

  // Validate all items exist
  const menuItemMap = new Map(menuItems.map((item: any) => [item.id, item]));
  for (const orderItem of items) {
    if (!menuItemMap.has(orderItem.item_id)) {
      throw new Error(`Item ${orderItem.item_id} not found in menu`);
    }
  }

  // Calculate subtotal
  let subtotal_cents = 0;
  const orderItems = [];

  for (const orderItem of items) {
    const menuItem = menuItemMap.get(orderItem.item_id);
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

  // Calculate tax and service charge
  const tax_cents = Math.round(subtotal_cents * (restaurant.tax_rate_pct / 100));
  const service_charge_cents = Math.round(subtotal_cents * (restaurant.service_charge_pct / 100));
  const total_cents = subtotal_cents + tax_cents + service_charge_cents + tip_cents;

  return {
    orderItems,
    subtotal_cents,
    tax_cents,
    service_charge_cents,
    tip_cents,
    total_cents,
  };
}

serve(async (req) => {
  const requestId = generateRequestId();
  
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ ok: false, error: 'Method not allowed' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body: DemoPlaceOrderRequest = await req.json();
    console.log(`[${requestId}] Placing demo order:`, body);

    // Get and verify demo JWT
    const authHeader = req.headers.get('authorization');
    const demoToken = req.headers.get('x-demo-token');
    const token = authHeader?.replace('Bearer ', '') || demoToken;

    if (!token) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'UNAUTHORIZED', message: 'Demo token required' }
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const jwtPayload = await verifyDemoJWT(token);
    if (!jwtPayload) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'INVALID_TOKEN', message: 'Invalid demo token' }
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if demo has expired
    if (Date.now() / 1000 > jwtPayload.exp) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'DEMO_EXPIRED', message: 'Demo session has expired' }
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate request
    if (!body.items || body.items.length === 0) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'VALIDATION_ERROR', message: 'Order must contain at least one item' }
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Initialize Supabase client
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // Verify demo restaurant exists and is active
    const { data: restaurant, error: restaurantError } = await supabase
      .from('demo_restaurants')
      .select('id, name, expires_at')
      .eq('id', jwtPayload.demo_restaurant_id)
      .eq('is_active', true)
      .single();

    if (restaurantError || !restaurant) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'DEMO_NOT_FOUND', message: 'Demo restaurant not found or expired' }
        }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if demo restaurant has expired
    if (new Date(restaurant.expires_at) < new Date()) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'DEMO_EXPIRED', message: 'Demo restaurant has expired' }
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate table if provided
    let location_id: string;
    if (body.table_id) {
      const { data: table, error: tableError } = await supabase
        .from('demo_tables')
        .select('id, location_id')
        .eq('id', body.table_id)
        .eq('demo_restaurant_id', jwtPayload.demo_restaurant_id)
        .eq('is_active', true)
        .single();

      if (tableError || !table) {
        return new Response(
          JSON.stringify({ 
            ok: false, 
            error: { code: 'TABLE_NOT_FOUND', message: 'Table not found or inactive' }
          }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      location_id = table.location_id;
    } else {
      // Counter order - get first location
      const { data: location, error: locationError } = await supabase
        .from('demo_locations')
        .select('id')
        .eq('demo_restaurant_id', jwtPayload.demo_restaurant_id)
        .limit(1)
        .single();

      if (locationError || !location) {
        return new Response(
          JSON.stringify({ 
            ok: false, 
            error: { code: 'LOCATION_NOT_FOUND', message: 'No locations found for demo restaurant' }
          }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      location_id = location.id;
    }

    // Calculate order totals
    const orderCalculation = await calculateOrderTotals(
      supabase,
      jwtPayload.demo_restaurant_id,
      body.items,
      body.tip_cents || 0
    );

    // Create the order
    const { data: order, error: orderError } = await supabase
      .from('demo_orders')
      .insert({
        demo_restaurant_id: jwtPayload.demo_restaurant_id,
        table_id: body.table_id || null,
        location_id,
        status: 'NEW',
        guest_count: body.guest_count || 1,
        subtotal_cents: orderCalculation.subtotal_cents,
        tax_cents: orderCalculation.tax_cents,
        service_charge_cents: orderCalculation.service_charge_cents,
        tip_cents: orderCalculation.tip_cents,
        total_cents: orderCalculation.total_cents,
        notes: body.notes,
        source: body.table_id ? 'QR' : 'COUNTER',
        payment_status: 'UNPAID',
      })
      .select('id, order_code, public_tracking_code, status, total_cents')
      .single();

    if (orderError) throw orderError;

    // Create order items
    const { error: itemsError } = await supabase
      .from('demo_order_items')
      .insert(
        orderCalculation.orderItems.map((item: any) => ({
          order_id: order.id,
          ...item,
        }))
      );

    if (itemsError) throw itemsError;

    // Log order creation event
    await supabase
      .from('demo_events')
      .insert({
        demo_restaurant_id: jwtPayload.demo_restaurant_id,
        event_type: 'demo_order_placed',
        event_data: { 
          order_id: order.id, 
          order_code: order.order_code,
          total_cents: order.total_cents,
          items_count: body.items.length,
          source: body.table_id ? 'QR' : 'COUNTER',
        },
        ip_address: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
      });

    console.log(`[${requestId}] Demo order created successfully:`, {
      order_id: order.id,
      order_code: order.order_code,
      total_cents: order.total_cents,
    });

    return new Response(
      JSON.stringify({
        ok: true,
        data: {
          order_id: order.id,
          order_code: order.order_code,
          public_tracking_code: order.public_tracking_code,
          status: order.status,
          total_cents: order.total_cents,
          tracking_url: `${req.headers.get('origin') || 'http://localhost:5173'}/track/${order.public_tracking_code}`,
        },
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );

  } catch (error: any) {
    console.error(`[${requestId}] Error placing demo order:`, error);
    
    return new Response(
      JSON.stringify({
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to place order. Please try again.',
        },
        request_id: requestId,
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
