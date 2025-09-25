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
    console.log('🧹 Starting demo cleanup cron job...');

    // Use service role key for admin operations
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // Call the cleanup function
    const { data, error } = await supabase.rpc('cleanup_expired_demo_sessions');

    if (error) {
      console.error('❌ Cleanup function error:', error);
      throw error;
    }

    const deletedCount = data || 0;
    console.log(`✅ Cleanup completed. Deleted ${deletedCount} expired demo sessions.`);

    // Also clean up demo restaurants that are expired
    const { data: expiredRestaurants, error: restaurantError } = await supabase
      .from('demo_restaurants')
      .select('id')
      .lt('expires_at', new Date().toISOString())
      .eq('converted_at', null);

    if (!restaurantError && expiredRestaurants && expiredRestaurants.length > 0) {
      console.log(`🗑️ Found ${expiredRestaurants.length} expired demo restaurants to clean up...`);

      // Delete expired demo restaurants and related data
      for (const restaurant of expiredRestaurants) {
        // Delete in order to respect foreign key constraints
        await supabase.from('demo_order_items').delete().eq('restaurant_id', restaurant.id);
        await supabase.from('demo_orders').delete().eq('restaurant_id', restaurant.id);
        await supabase.from('demo_payments').delete().eq('restaurant_id', restaurant.id);
        await supabase.from('demo_menu_items').delete().eq('restaurant_id', restaurant.id);
        await supabase.from('demo_menu_categories').delete().eq('restaurant_id', restaurant.id);
        await supabase.from('demo_tables').delete().eq('restaurant_id', restaurant.id);
        await supabase.from('demo_locations').delete().eq('restaurant_id', restaurant.id);
        await supabase.from('demo_events').delete().eq('restaurant_id', restaurant.id);
        await supabase.from('demo_restaurants').delete().eq('id', restaurant.id);

        console.log(`🗑️ Cleaned up demo restaurant: ${restaurant.id}`);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        deleted_sessions: deletedCount,
        deleted_restaurants: expiredRestaurants?.length || 0,
        timestamp: new Date().toISOString(),
        message: `Cleanup completed successfully. Deleted ${deletedCount} sessions and ${expiredRestaurants?.length || 0} restaurants.`
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('❌ Demo cleanup cron job failed:', error);

    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});