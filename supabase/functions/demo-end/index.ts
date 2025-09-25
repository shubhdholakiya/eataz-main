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
    const { demo_key } = await req.json();

    if (!demo_key) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { 
            code: 'MISSING_DEMO_KEY', 
            message: 'demo_key is required' 
          } 
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      );
    }

    // Use service role key for admin operations
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    console.log(`Ending demo with token: ${demo_key}`);

    // Find the demo session by demo_token
    const { data: demoSession, error: sessionError } = await supabase
      .from('demo_sessions')
      .select('restaurant_id')
      .eq('demo_token', demo_key)
      .single();

    if (sessionError || !demoSession) {
      console.error('Demo session not found:', sessionError);
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { 
            code: 'DEMO_NOT_FOUND', 
            message: 'Demo session not found' 
          } 
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 404,
        }
      );
    }

    const restaurantId = demoSession.restaurant_id;

    // Verify it's actually a demo restaurant
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .select('is_demo, subdomain')
      .eq('id', restaurantId)
      .eq('is_demo', true)
      .single();

    if (restaurantError || !restaurant) {
      console.error('Demo restaurant not found:', restaurantError);
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { 
            code: 'DEMO_NOT_FOUND', 
            message: 'Demo restaurant not found or already converted' 
          } 
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 404,
        }
      );
    }
    console.log(`Cleaning up demo restaurant: ${restaurantId}`);

    // Clean up all demo data step by step (avoiding nested query issues)
    
    // First, get all order IDs for this restaurant
    const { data: orders } = await supabase
      .from('orders')
      .select('id')
      .eq('restaurant_id', restaurantId);

    const orderIds = orders?.map(o => o.id) || [];

    if (orderIds.length > 0) {
      // Get all order item IDs
      const { data: orderItems } = await supabase
        .from('order_items')
        .select('id')
        .in('order_id', orderIds);

      const orderItemIds = orderItems?.map(oi => oi.id) || [];

      // 1. Delete order item modifiers
      if (orderItemIds.length > 0) {
        await supabase
          .from('order_item_modifiers')
          .delete()
          .in('order_item_id', orderItemIds);
      }

      // 2. Delete payments
      await supabase
        .from('payments')
        .delete()
        .in('order_id', orderIds);

      // 3. Delete order items
      await supabase
        .from('order_items')
        .delete()
        .in('order_id', orderIds);

      // 4. Delete orders
      await supabase
        .from('orders')
        .delete()
        .eq('restaurant_id', restaurantId);
    }

    // 5. Delete order counters
    await supabase
      .from('order_counters')
      .delete()
      .eq('restaurant_id', restaurantId);

    // Get modifier group IDs for this restaurant
    const { data: modifierGroups } = await supabase
      .from('modifier_groups')
      .select('id')
      .eq('restaurant_id', restaurantId);

    const modifierGroupIds = modifierGroups?.map(mg => mg.id) || [];

    // 6. Delete modifiers
    if (modifierGroupIds.length > 0) {
      await supabase
        .from('modifiers')
        .delete()
        .in('group_id', modifierGroupIds);
    }

    // 7. Delete modifier groups
    await supabase
      .from('modifier_groups')
      .delete()
      .eq('restaurant_id', restaurantId);

    // 8. Delete items
    await supabase
      .from('items')
      .delete()
      .eq('restaurant_id', restaurantId);

    // 9. Delete categories
    await supabase
      .from('categories')
      .delete()
      .eq('restaurant_id', restaurantId);

    // Get location IDs for this restaurant
    const { data: locations } = await supabase
      .from('locations')
      .select('id')
      .eq('restaurant_id', restaurantId);

    const locationIds = locations?.map(l => l.id) || [];

    // 10. Delete tables
    if (locationIds.length > 0) {
      await supabase
        .from('tables')
        .delete()
        .in('location_id', locationIds);
    }

    // 11. Delete locations
    await supabase
      .from('locations')
      .delete()
      .eq('restaurant_id', restaurantId);

    // 12. Delete staff
    await supabase
      .from('staff')
      .delete()
      .eq('restaurant_id', restaurantId);

    // 13. Delete restaurant
    await supabase
      .from('restaurants')
      .delete()
      .eq('id', restaurantId);

    // 14. Delete demo session
    await supabase
      .from('demo_sessions')
      .delete()
      .eq('demo_token', demo_key);

    console.log(`Demo cleanup completed for restaurant: ${restaurantId}`);

    return new Response(
      JSON.stringify({ ok: true, data: { cleaned_restaurant_id: restaurantId } }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('Error ending demo:', error);
    return new Response(
      JSON.stringify({ 
        ok: false, 
        error: { 
          code: 'DEMO_CLEANUP_FAILED', 
          message: 'Could not clean demo', 
          details: error.message 
        } 
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});