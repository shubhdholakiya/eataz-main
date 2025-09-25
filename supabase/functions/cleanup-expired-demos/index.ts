import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function generateRequestId(): string {
  return crypto.randomUUID();
}

async function cleanupExpiredDemos(supabase: any): Promise<{
  cleaned_restaurants: number;
  cleaned_total_records: number;
  details: Record<string, number>;
}> {
  const now = new Date().toISOString();
  
  // Get expired demo restaurants
  const { data: expiredRestaurants, error: selectError } = await supabase
    .from('demo_restaurants')
    .select('id, slug, name, expires_at')
    .lt('expires_at', now);

  if (selectError) throw selectError;

  if (!expiredRestaurants || expiredRestaurants.length === 0) {
    return {
      cleaned_restaurants: 0,
      cleaned_total_records: 0,
      details: {},
    };
  }

  const restaurantIds = expiredRestaurants.map((r: any) => r.id);
  const details: Record<string, number> = {};
  let totalRecords = 0;

  // Delete in correct order to respect foreign key constraints
  
  // 1. Delete demo events
  const { error: eventsError, count: eventsCount } = await supabase
    .from('demo_events')
    .delete({ count: 'exact' })
    .in('demo_restaurant_id', restaurantIds);
  
  if (eventsError) throw eventsError;
  details.demo_events = eventsCount || 0;
  totalRecords += eventsCount || 0;

  // 2. Delete demo payments
  const { error: paymentsError, count: paymentsCount } = await supabase
    .from('demo_payments')
    .delete({ count: 'exact' })
    .in('order_id', supabase.from('demo_orders').select('id').in('demo_restaurant_id', restaurantIds));
  
  if (paymentsError) throw paymentsError;
  details.demo_payments = paymentsCount || 0;
  totalRecords += paymentsCount || 0;

  // 3. Delete demo order items
  const { error: orderItemsError, count: orderItemsCount } = await supabase
    .from('demo_order_items')
    .delete({ count: 'exact' })
    .in('order_id', supabase.from('demo_orders').select('id').in('demo_restaurant_id', restaurantIds));
  
  if (orderItemsError) throw orderItemsError;
  details.demo_order_items = orderItemsCount || 0;
  totalRecords += orderItemsCount || 0;

  // 4. Delete demo orders
  const { error: ordersError, count: ordersCount } = await supabase
    .from('demo_orders')
    .delete({ count: 'exact' })
    .in('demo_restaurant_id', restaurantIds);
  
  if (ordersError) throw ordersError;
  details.demo_orders = ordersCount || 0;
  totalRecords += ordersCount || 0;

  // 5. Delete demo menu items
  const { error: menuItemsError, count: menuItemsCount } = await supabase
    .from('demo_menu_items')
    .delete({ count: 'exact' })
    .in('demo_restaurant_id', restaurantIds);
  
  if (menuItemsError) throw menuItemsError;
  details.demo_menu_items = menuItemsCount || 0;
  totalRecords += menuItemsCount || 0;

  // 6. Delete demo menu categories
  const { error: categoriesError, count: categoriesCount } = await supabase
    .from('demo_menu_categories')
    .delete({ count: 'exact' })
    .in('demo_restaurant_id', restaurantIds);
  
  if (categoriesError) throw categoriesError;
  details.demo_menu_categories = categoriesCount || 0;
  totalRecords += categoriesCount || 0;

  // 7. Delete demo tables
  const { error: tablesError, count: tablesCount } = await supabase
    .from('demo_tables')
    .delete({ count: 'exact' })
    .in('demo_restaurant_id', restaurantIds);
  
  if (tablesError) throw tablesError;
  details.demo_tables = tablesCount || 0;
  totalRecords += tablesCount || 0;

  // 8. Delete demo locations
  const { error: locationsError, count: locationsCount } = await supabase
    .from('demo_locations')
    .delete({ count: 'exact' })
    .in('demo_restaurant_id', restaurantIds);
  
  if (locationsError) throw locationsError;
  details.demo_locations = locationsCount || 0;
  totalRecords += locationsCount || 0;

  // 9. Finally, delete demo restaurants
  const { error: restaurantsError, count: restaurantsCount } = await supabase
    .from('demo_restaurants')
    .delete({ count: 'exact' })
    .in('id', restaurantIds);
  
  if (restaurantsError) throw restaurantsError;
  details.demo_restaurants = restaurantsCount || 0;
  totalRecords += restaurantsCount || 0;

  return {
    cleaned_restaurants: expiredRestaurants.length,
    cleaned_total_records: totalRecords,
    details,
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
    console.log(`[${requestId}] Starting demo cleanup process`);

    // Verify this is a cron request or service role request
    const authHeader = req.headers.get('authorization');
    const cronSecret = req.headers.get('x-cron-secret');
    
    // Allow cron requests with correct secret or service role auth
    const isValidCron = cronSecret === Deno.env.get('CRON_SECRET');
    const isServiceRole = authHeader?.includes(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
    
    if (!isValidCron && !isServiceRole) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'UNAUTHORIZED', message: 'Unauthorized cleanup request' }
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Initialize Supabase client with service role
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // Perform cleanup
    const cleanupResult = await cleanupExpiredDemos(supabase);

    console.log(`[${requestId}] Demo cleanup completed:`, cleanupResult);

    // Log cleanup event for monitoring
    if (cleanupResult.cleaned_restaurants > 0) {
      await supabase
        .from('demo_events')
        .insert({
          demo_restaurant_id: '00000000-0000-0000-0000-000000000000', // Special UUID for system events
          event_type: 'demo_cleanup_completed',
          event_data: cleanupResult,
          ip_address: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'cron',
        });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        data: {
          cleaned_restaurants: cleanupResult.cleaned_restaurants,
          cleaned_total_records: cleanupResult.cleaned_total_records,
          details: cleanupResult.details,
          timestamp: new Date().toISOString(),
        },
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );

  } catch (error: any) {
    console.error(`[${requestId}] Error during demo cleanup:`, error);
    
    return new Response(
      JSON.stringify({
        ok: false,
        error: {
          code: 'CLEANUP_ERROR',
          message: 'Failed to cleanup expired demos',
          details: error.message,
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
