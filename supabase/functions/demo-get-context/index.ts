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
    const { demo_token } = await req.json();

    if (!demo_token) {
      throw new Error('Demo token is required');
    }

    // Use service role key for admin operations
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // Validate token and get restaurant context
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .select('id, name, subdomain, timezone, currency, tax_rate_pct, service_charge_pct, is_demo, demo_expires_at')
      .eq('demo_token', demo_token)
      .eq('is_demo', true)
      .gt('demo_expires_at', new Date().toISOString())
      .single();

    if (restaurantError || !restaurant) {
      console.error('Restaurant lookup error:', restaurantError);
      throw new Error('Invalid or expired demo token');
    }

    // Update session last seen
    const { error: sessionError } = await supabase
      .from('demo_sessions')
      .update({ last_seen_at: new Date().toISOString() })
      .eq('demo_token', demo_token);

    if (sessionError) {
      console.error('Session update error:', sessionError);
      // Don't throw, this is not critical
    }

    console.log(`Demo context retrieved for restaurant: ${restaurant.id}`);

    return new Response(
      JSON.stringify({
        ok: true,
        data: {
          restaurant_id: restaurant.id,
          name: restaurant.name,
          subdomain: restaurant.subdomain,
          timezone: restaurant.timezone,
          currency: restaurant.currency,
          tax_rate_pct: restaurant.tax_rate_pct,
          service_charge_pct: restaurant.service_charge_pct,
          expires_at: restaurant.demo_expires_at,
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error getting demo context:', error);
    
    return new Response(
      JSON.stringify({ 
        ok: false,
        error: { 
          code: 'CONTEXT_FAILED',
          message: error.message,
          request_id: crypto.randomUUID()
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});