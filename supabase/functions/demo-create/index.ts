import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Error taxonomy for consistent error responses
const ERROR_TAXONOMY = {
  DEMO: {
    SUBDOMAIN_TAKEN: {
      name: "Subdomain Unavailable",
      code: "DEMO.SUBDOMAIN_TAKEN",
      message: "That subdomain is already taken. Try another name.",
      hint: "Try a different subdomain"
    },
    SUBDOMAIN_INVALID: {
      name: "Invalid Subdomain",
      code: "DEMO.SUBDOMAIN_INVALID",
      message: "Please use letters, numbers, and hyphens (start/end with a letter or number).",
      hint: "Use only letters, numbers, and hyphens"
    },
    RATE_LIMITED: {
      name: "Rate Limit Reached",
      code: "DEMO.RATE_LIMITED",
      message: "You've reached the demo limit. Try again later.",
      hint: "Please wait before creating another demo"
    },
    CREATE_FAILED: {
      name: "Demo Create Failed",
      code: "DEMO.CREATE_FAILED",
      message: "We couldn't start your demo. Please try again.",
      hint: "Try again or contact support"
    }
  }
};

// Helper function to generate random hex string
function generateRandomHex(length: number): string {
  const array = new Uint8Array(length / 2);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

// Helper function to get client IP and user agent
function getClientInfo(request: Request) {
  const forwardedFor = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const ip = forwardedFor?.split(',')[0] || realIp || 'unknown';
  const userAgent = request.headers.get('user-agent') || 'unknown';
  return { ip, userAgent };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const request_id = crypto.randomUUID();
  
  try {
    const { name, subdomain } = await req.json();

    if (!name || !subdomain) {
      throw new Error('Name and subdomain are required');
    }

    const { ip, userAgent } = getClientInfo(req);
    
    // Use service role key for admin operations
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // Check subdomain availability
    // 1. Check for any permanent (non-demo) restaurants with this subdomain
    const { data: permanentRestaurant } = await supabase
      .from('restaurants')
      .select('id, name')
      .eq('subdomain', subdomain)
      .eq('is_demo', false)
      .maybeSingle();

    if (permanentRestaurant) {
      throw new Error('Subdomain permanently taken by an existing restaurant');
    }

    // 2. Check for active demo restaurants that haven't expired yet
    const now = new Date();
    const { data: activeDemoRestaurant } = await supabase
      .from('restaurants')
      .select('id, name, demo_expires_at')
      .eq('subdomain', subdomain)
      .eq('is_demo', true)
      .gt('demo_expires_at', now.toISOString())
      .maybeSingle();

    if (activeDemoRestaurant) {
      throw new Error('Subdomain temporarily taken by an active demo. Please try again later or choose a different name.');
    }

    // Rate limiting: check for existing demos from this IP in last 24h
    const { data: recentDemos } = await supabase
      .from('demo_sessions')
      .select('id')
      .eq('ip_address', ip)
      .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

    if (recentDemos && recentDemos.length >= 3) {
      throw new Error('Too many demo requests from this IP. Please try again later.');
    }

    // Generate demo token
    const demoToken = generateRandomHex(24);
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    // Create demo restaurant
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .insert({
        name,
        subdomain,
        timezone: 'America/New_York',
        currency: 'usd',
        tax_rate_pct: 8.25,
        service_charge_pct: 0,
        is_demo: true,
        demo_expires_at: expiresAt.toISOString(),
        demo_token: demoToken,
        demo_origin_ip: ip,
      })
      .select()
      .single();

    if (restaurantError) {
      console.error('Restaurant creation error:', restaurantError);
      throw restaurantError;
    }

    console.log('Demo restaurant created:', restaurant.id);

    // Create default location
    const { data: location, error: locationError } = await supabase
      .from('locations')
      .insert({
        restaurant_id: restaurant.id,
        name: 'Main Location',
        address: '123 Demo Street, Demo City, DC 12345',
      })
      .select()
      .single();

    if (locationError) {
      console.error('Location creation error:', locationError);
      throw locationError;
    }

    // Create 6 tables
    const tables = [];
    for (let i = 1; i <= 6; i++) {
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

    // Create demo session record
    const { error: sessionError } = await supabase
      .from('demo_sessions')
      .insert({
        restaurant_id: restaurant.id,
        demo_token: demoToken,
        user_agent: userAgent,
        ip_address: ip,
      });

    if (sessionError) {
      console.error('Demo session creation error:', sessionError);
      throw sessionError;
    }

    // Create sample menu data
    const { data: appetizersCategory } = await supabase
      .from('categories')
      .insert({
        restaurant_id: restaurant.id,
        name: 'Appetizers',
        sort_order: 1,
      })
      .select()
      .single();

    const { data: mainsCategory } = await supabase
      .from('categories')
      .insert({
        restaurant_id: restaurant.id,
        name: 'Main Courses',
        sort_order: 2,
      })
      .select()
      .single();

    const { data: beveragesCategory } = await supabase
      .from('categories')
      .insert({
        restaurant_id: restaurant.id,
        name: 'Beverages',
        sort_order: 3,
      })
      .select()
      .single();

    // Sample menu items
    const sampleItems = [
      {
        restaurant_id: restaurant.id,
        category_id: appetizersCategory.id,
        name: 'Caesar Salad',
        description: 'Fresh romaine lettuce with parmesan cheese and croutons',
        price_cents: 1299,
        is_available: true,
      },
      {
        restaurant_id: restaurant.id,
        category_id: appetizersCategory.id,
        name: 'Chicken Wings',
        description: 'Crispy wings with your choice of sauce',
        price_cents: 1599,
        is_available: true,
      },
      {
        restaurant_id: restaurant.id,
        category_id: mainsCategory.id,
        name: 'Grilled Salmon',
        description: 'Fresh Atlantic salmon with seasonal vegetables',
        price_cents: 2499,
        is_available: true,
      },
      {
        restaurant_id: restaurant.id,
        category_id: mainsCategory.id,
        name: 'Beef Burger',
        description: 'Juicy beef patty with lettuce, tomato, and fries',
        price_cents: 1899,
        is_available: true,
      },
      {
        restaurant_id: restaurant.id,
        category_id: beveragesCategory.id,
        name: 'Coca Cola',
        description: 'Classic cola drink',
        price_cents: 299,
        is_available: true,
      },
      {
        restaurant_id: restaurant.id,
        category_id: beveragesCategory.id,
        name: 'Fresh Orange Juice',
        description: 'Freshly squeezed orange juice',
        price_cents: 499,
        is_available: true,
      },
    ];

    const { error: itemsError } = await supabase
      .from('items')
      .insert(sampleItems);

    if (itemsError) {
      console.error('Sample items creation error:', itemsError);
      // Don't throw here, menu items are optional
    }

    console.log(`Demo created successfully: ${restaurant.id}`);

    return new Response(
      JSON.stringify({
        ok: true,
        data: {
          demo_token: demoToken,
          restaurant_id: restaurant.id,
          subdomain: restaurant.subdomain,
          expires_at: expiresAt.toISOString(),
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error creating demo:', { request_id, error: error.message });
    
    // Map error to taxonomy
    let mappedError = ERROR_TAXONOMY.DEMO.CREATE_FAILED;
    
    if (error.message.includes('permanently taken') || error.message.includes('temporarily taken') || error.message.includes('already taken')) {
      mappedError = ERROR_TAXONOMY.DEMO.SUBDOMAIN_TAKEN;
    } else if (error.message.includes('Too many demo requests') || error.message.includes('rate limit')) {
      mappedError = ERROR_TAXONOMY.DEMO.RATE_LIMITED;
    } else if (error.message.includes('invalid subdomain') || error.message.includes('validation')) {
      mappedError = ERROR_TAXONOMY.DEMO.SUBDOMAIN_INVALID;
    }

    return new Response(
      JSON.stringify({ 
        ok: false,
        error: mappedError,
        request_id,
        details: Deno.env.get('DENO_ENV') === 'development' ? { raw: error.message } : undefined
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  }
});