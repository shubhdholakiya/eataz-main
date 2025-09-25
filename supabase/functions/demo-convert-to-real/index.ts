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
    const { demo_token, owner_name, owner_email, plan } = await req.json();

    if (!demo_token) {
      throw new Error('Demo token is required');
    }

    // Use service role key for admin operations
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // Get authorization header and extract JWT token
    const authHeader = req.headers.get('authorization');
    let userId = null;

    if (authHeader) {
      try {
        // Create client with user's token to get user info
        const userSupabase = createClient(
          Deno.env.get('SUPABASE_URL') ?? '',
          Deno.env.get('SUPABASE_ANON_KEY') ?? '',
          {
            global: {
              headers: { authorization: authHeader }
            }
          }
        );
        
        const { data: { user }, error: userError } = await userSupabase.auth.getUser();
        if (user && !userError) {
          userId = user.id;
        }
      } catch (error) {
        console.error('Error getting user from token:', error);
      }
    }

    if (!userId) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: {
            code: 'AUTH_REQUIRED',
            message: 'Authentication required to convert demo',
            needs_auth: true,
            request_id: crypto.randomUUID()
          }
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 401,
        }
      );
    }

    // Validate demo token and get restaurant from demo tables
    const { data: demoRestaurant, error: demoRestaurantError } = await supabase
      .from('demo_restaurants')
      .select('*')
      .eq('demo_token', demo_token)
      .gt('expires_at', new Date().toISOString())
      .single();

    if (demoRestaurantError || !demoRestaurant) {
      console.error('Demo restaurant lookup error:', demoRestaurantError);
      throw new Error('Invalid or expired demo token');
    }

    // Check if subdomain is available in real restaurants
    const { data: existingRestaurant, error: existingError } = await supabase
      .from('restaurants')
      .select('id')
      .eq('subdomain', demoRestaurant.subdomain)
      .single();

    if (existingRestaurant) {
      throw new Error('Restaurant subdomain is already taken. Please contact support.');
    }

    // Create real restaurant from demo data
    const { data: realRestaurant, error: createRestaurantError } = await supabase
      .from('restaurants')
      .insert({
        name: demoRestaurant.name,
        subdomain: demoRestaurant.subdomain,
        timezone: demoRestaurant.timezone || 'UTC',
        currency: demoRestaurant.currency || 'usd',
        tax_rate_pct: demoRestaurant.tax_rate_pct || 0,
        service_charge_pct: demoRestaurant.service_charge_pct || 0,
        is_active: true,
      })
      .select()
      .single();

    if (createRestaurantError || !realRestaurant) {
      console.error('Real restaurant creation error:', createRestaurantError);
      throw new Error('Failed to create real restaurant');
    }

    console.log('Created real restaurant:', realRestaurant.id);

    // Migrate demo locations
    const { data: demoLocations, error: demoLocationsError } = await supabase
      .from('demo_locations')
      .select('*')
      .eq('restaurant_id', demoRestaurant.id);

    if (!demoLocationsError && demoLocations && demoLocations.length > 0) {
      const realLocationsData = demoLocations.map(location => ({
        restaurant_id: realRestaurant.id,
        name: location.name,
        address: location.address,
      }));

      const { data: realLocations, error: createLocationsError } = await supabase
        .from('locations')
        .insert(realLocationsData)
        .select();

      if (createLocationsError) {
        console.error('Error creating real locations:', createLocationsError);
      } else {
        console.log('Migrated locations:', realLocations?.length);
        
        // Migrate demo tables for each location
        for (const [index, location] of demoLocations.entries()) {
          const realLocation = realLocations?.[index];
          if (realLocation) {
            const { data: demoTables, error: demoTablesError } = await supabase
              .from('demo_tables')
              .select('*')
              .eq('location_id', location.id);

            if (!demoTablesError && demoTables && demoTables.length > 0) {
              const realTablesData = demoTables.map(table => ({
                location_id: realLocation.id,
                table_number: table.table_number,
                qr_slug: table.qr_slug,
                is_active: table.is_active,
              }));

              const { error: createTablesError } = await supabase
                .from('tables')
                .insert(realTablesData);

              if (createTablesError) {
                console.error('Error creating real tables:', createTablesError);
              } else {
                console.log('Migrated tables for location:', realLocation.name);
              }
            }
          }
        }
      }
    }

    // Migrate demo menu categories and items
    const { data: demoCategories, error: demoCategoriesError } = await supabase
      .from('demo_menu_categories')
      .select('*')
      .eq('restaurant_id', demoRestaurant.id)
      .order('sort_order');

    if (!demoCategoriesError && demoCategories && demoCategories.length > 0) {
      const realCategoriesData = demoCategories.map(category => ({
        restaurant_id: realRestaurant.id,
        name: category.name,
        sort_order: category.sort_order,
      }));

      const { data: realCategories, error: createCategoriesError } = await supabase
        .from('categories')
        .insert(realCategoriesData)
        .select();

      if (createCategoriesError) {
        console.error('Error creating real categories:', createCategoriesError);
      } else {
        console.log('Migrated categories:', realCategories?.length);

        // Migrate demo menu items for each category
        for (const [index, category] of demoCategories.entries()) {
          const realCategory = realCategories?.[index];
          if (realCategory) {
            const { data: demoItems, error: demoItemsError } = await supabase
              .from('demo_menu_items')
              .select('*')
              .eq('category_id', category.id);

            if (!demoItemsError && demoItems && demoItems.length > 0) {
              const realItemsData = demoItems.map(item => ({
                restaurant_id: realRestaurant.id,
                category_id: realCategory.id,
                name: item.name,
                description: item.description,
                price_cents: item.price_cents,
                is_available: item.is_available,
                prep_minutes: item.prep_minutes,
                image_url: item.image_url,
              }));

              const { error: createItemsError } = await supabase
                .from('items')
                .insert(realItemsData);

              if (createItemsError) {
                console.error('Error creating real items:', createItemsError);
              } else {
                console.log('Migrated items for category:', realCategory.name);
              }
            }
          }
        }
      }
    }

    // Create OWNER staff record for the user
    const { error: staffError } = await supabase
      .from('staff')
      .insert({
        restaurant_id: realRestaurant.id,
        auth_user_id: userId,
        name: owner_name || 'Owner',
        email: owner_email || `owner@${demoRestaurant.subdomain}.com`,
        role: 'OWNER',
        is_active: true,
      });

    if (staffError) {
      // If staff already exists, that's okay - maybe they were added during demo
      console.log('Staff creation error (may be expected):', staffError);
    }

    // Create billing account for the user
    const { error: billingError } = await supabase
      .from('billing_accounts')
      .upsert({
        user_id: userId,
        plan: plan || 'starter',
        status: 'trialing',
        current_period_end: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(), // 14 days trial
      });

    if (billingError) {
      console.log('Billing account creation error (may be expected):', billingError);
    }

    // Clean up demo data (mark as converted, don't delete in case of rollback needs)
    const { error: cleanupError } = await supabase
      .from('demo_restaurants')
      .update({
        converted_at: new Date().toISOString(),
        converted_to_restaurant_id: realRestaurant.id,
      })
      .eq('demo_token', demo_token);

    if (cleanupError) {
      console.error('Demo cleanup error:', cleanupError);
      // Don't throw, this is not critical
    }

    console.log(`Demo converted to real restaurant: ${realRestaurant.id} for user: ${userId}`);

    return new Response(
      JSON.stringify({
        ok: true,
        data: {
          restaurant_id: realRestaurant.id,
          name: realRestaurant.name,
          subdomain: realRestaurant.subdomain,
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error converting demo to real:', error);
    
    return new Response(
      JSON.stringify({ 
        ok: false,
        error: { 
          code: 'CONVERSION_FAILED',
          message: error.message,
          request_id: crypto.randomUUID()
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});