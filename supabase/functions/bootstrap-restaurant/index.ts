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
    const { restaurant_name, subdomain, owner_email, owner_name, owner_user_id } = await req.json();

    console.log('Received request:', { restaurant_name, subdomain, owner_email, owner_name, owner_user_id });

    if (!restaurant_name || !subdomain) {
      throw new Error('Restaurant name and subdomain are required');
    }

    // Validate subdomain format
    if (!/^[a-z0-9-]+$/.test(subdomain)) {
      throw new Error('Subdomain must contain only lowercase letters, numbers, and hyphens');
    }

    // Use service role key for administrative operations
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // Check if subdomain is already taken
    const { data: existingRestaurant } = await supabase
      .from('restaurants')
      .select('id')
      .eq('subdomain', subdomain)
      .maybeSingle();

    if (existingRestaurant) {
      throw new Error('This subdomain is already taken');
    }

    // Check if user already has a restaurant (only if owner_user_id is provided)
    if (owner_user_id) {
      const { data: existingStaff } = await supabase
        .from('staff')
        .select('restaurant_id')
        .eq('auth_user_id', owner_user_id)
        .eq('is_active', true)
        .maybeSingle();

      if (existingStaff) {
        throw new Error('User already belongs to a restaurant');
      }
    }

    console.log('Creating restaurant...');

    // Create restaurant
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .insert({
        name: restaurant_name,
        subdomain,
        timezone: 'America/New_York',
        currency: 'usd',
        tax_rate_pct: 8.25,
        service_charge_pct: 0,
      })
      .select()
      .single();

    if (restaurantError) {
      console.error('Restaurant creation error:', restaurantError);
      throw restaurantError;
    }

    console.log('Restaurant created:', restaurant.id);

    // Create default location
    const { data: location, error: locationError } = await supabase
      .from('locations')
      .insert({
        restaurant_id: restaurant.id,
        name: 'Main Location',
        address: '',
      })
      .select()
      .single();

    if (locationError) {
      console.error('Location creation error:', locationError);
      throw locationError;
    }

    console.log('Location created:', location.id);

    // Create 12 tables
    const tables = [];
    for (let i = 1; i <= 12; i++) {
      tables.push({
        location_id: location.id,
        table_number: i.toString(),
        qr_slug: `${subdomain}-table-${i}`,
      });
    }

    const { error: tablesError } = await supabase
      .from('tables')
      .insert(tables);

    if (tablesError) {
      console.error('Tables creation error:', tablesError);
      throw tablesError;
    }

    console.log('Tables created');

    // Initialize order counter
    const { error: counterError } = await supabase
      .from('order_counters')
      .insert({
        restaurant_id: restaurant.id,
        last_number: 0,
      });

    if (counterError) {
      console.error('Order counter creation error:', counterError);
      throw counterError;
    }

    console.log('Order counter created');

    // Create owner staff record (only if owner_user_id is provided)
    if (owner_user_id) {
      const { error: staffError } = await supabase
        .from('staff')
        .insert({
          restaurant_id: restaurant.id,
          auth_user_id: owner_user_id,
          email: owner_email,
          name: owner_name || owner_email,
          role: 'OWNER',
          is_active: true,
        });

      if (staffError) {
        console.error('Staff creation error:', staffError);
        throw staffError;
      }
    }

    console.log(`Bootstrap completed for restaurant: ${restaurant_name} (${subdomain})`);

    return new Response(
      JSON.stringify({
        restaurant_id: restaurant.id,
        subdomain: restaurant.subdomain,
        success: true,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error in bootstrap-restaurant:', error);
    return new Response(
      JSON.stringify({ 
        error: error.message,
        details: error.details || 'Unknown error occurred'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});