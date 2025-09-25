import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'
import { create, verify } from 'https://deno.land/x/djwt@v2.8/mod.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface CreateDemoRequest {
  name: string;
  desired_slug: string;
  location_name?: string;
}

interface DemoJWTPayload {
  demo_restaurant_id: string;
  slug: string;
  exp: number;
  iat: number;
}

// Demo JWT secret key (in production, use a proper secret)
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

async function generateDemoJWT(demo_restaurant_id: string, slug: string): Promise<string> {
  const payload: DemoJWTPayload = {
    demo_restaurant_id,
    slug,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60), // 24 hours
  };
  
  return await create({ alg: "HS256", typ: "JWT" }, payload, DEMO_JWT_SECRET);
}

function normalizeSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 30);
}

function generateFallbackSlug(): string {
  const random = Math.floor(Math.random() * 100000).toString().padStart(5, '0');
  return `demo-${random}`;
}

async function createSampleMenu(supabase: any, demo_restaurant_id: string) {
  // Create sample categories
  const categories = [
    { name: 'Appetizers', description: 'Start your meal right', sort_order: 1 },
    { name: 'Main Courses', description: 'Hearty dishes', sort_order: 2 },
    { name: 'Desserts', description: 'Sweet endings', sort_order: 3 },
    { name: 'Beverages', description: 'Refreshing drinks', sort_order: 4 },
  ];

  const { data: createdCategories, error: categoryError } = await supabase
    .from('demo_menu_categories')
    .insert(
      categories.map(cat => ({
        demo_restaurant_id,
        ...cat,
      }))
    )
    .select('id, name');

  if (categoryError) throw categoryError;

  // Create sample menu items
  const menuItems = [
    // Appetizers
    {
      category_name: 'Appetizers',
      name: 'Crispy Calamari',
      description: 'Fresh squid rings with marinara sauce',
      price_cents: 1299,
      prep_minutes: 8,
    },
    {
      category_name: 'Appetizers', 
      name: 'Buffalo Wings',
      description: '6 wings with your choice of sauce',
      price_cents: 999,
      prep_minutes: 12,
    },
    // Main Courses
    {
      category_name: 'Main Courses',
      name: 'Classic Burger',
      description: 'Beef patty with lettuce, tomato, and fries',
      price_cents: 1599,
      prep_minutes: 15,
    },
    {
      category_name: 'Main Courses',
      name: 'Grilled Salmon',
      description: 'Atlantic salmon with seasonal vegetables',
      price_cents: 2299,
      prep_minutes: 18,
    },
    {
      category_name: 'Main Courses',
      name: 'Margherita Pizza',
      description: 'Fresh mozzarella, basil, and tomato sauce',
      price_cents: 1799,
      prep_minutes: 12,
    },
    // Desserts
    {
      category_name: 'Desserts',
      name: 'Chocolate Cake',
      description: 'Rich chocolate cake with vanilla ice cream',
      price_cents: 799,
      prep_minutes: 3,
    },
    {
      category_name: 'Desserts',
      name: 'Tiramisu',
      description: 'Classic Italian dessert',
      price_cents: 899,
      prep_minutes: 2,
    },
    // Beverages
    {
      category_name: 'Beverages',
      name: 'Craft Beer',
      description: 'Local IPA on tap',
      price_cents: 599,
      prep_minutes: 1,
    },
    {
      category_name: 'Beverages',
      name: 'Fresh Lemonade',
      description: 'House-made with fresh lemons',
      price_cents: 399,
      prep_minutes: 2,
    },
    {
      category_name: 'Beverages',
      name: 'Coffee',
      description: 'Freshly brewed premium blend',
      price_cents: 299,
      prep_minutes: 3,
    },
  ];

  // Map category names to IDs
  const categoryMap = Object.fromEntries(
    createdCategories.map((cat: any) => [cat.name, cat.id])
  );

  const itemsToInsert = menuItems.map((item, index) => ({
    demo_restaurant_id,
    category_id: categoryMap[item.category_name],
    name: item.name,
    description: item.description,
    price_cents: item.price_cents,
    prep_minutes: item.prep_minutes,
    is_available: true,
    sort_order: index,
  }));

  const { error: itemsError } = await supabase
    .from('demo_menu_items')
    .insert(itemsToInsert);

  if (itemsError) throw itemsError;
}

async function checkRateLimit(supabase: any, clientIP: string): Promise<boolean> {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  
  const { count, error } = await supabase
    .from('demo_events')
    .select('*', { count: 'exact' })
    .eq('event_type', 'demo_restaurant_created')
    .eq('ip_address', clientIP)
    .gte('created_at', oneHourAgo);

  if (error) {
    console.error('Rate limit check error:', error);
    return true; // Allow on error to not block legitimate users
  }

  return (count || 0) < 3; // Max 3 demos per IP per hour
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
    const body: CreateDemoRequest = await req.json();
    console.log(`[${requestId}] Creating demo restaurant:`, body);

    if (!body.name?.trim()) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'VALIDATION_ERROR', message: 'Restaurant name is required' }
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get client IP for rate limiting
    const clientIP = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';

    // Initialize Supabase client
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // Check rate limit
    const rateLimitOk = await checkRateLimit(supabase, clientIP);
    if (!rateLimitOk) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { 
            code: 'RATE_LIMIT_EXCEEDED', 
            message: 'Too many demo restaurants created. Please try again later.' 
          }
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Normalize and validate slug
    let slug = normalizeSlug(body.desired_slug || body.name);
    if (!slug) {
      slug = generateFallbackSlug();
    }

    // Ensure slug uniqueness
    let finalSlug = slug;
    let counter = 1;
    while (true) {
      const { data: existing } = await supabase
        .from('demo_restaurants')
        .select('id')
        .eq('slug', finalSlug)
        .single();

      if (!existing) break;

      finalSlug = `${slug}-${counter}`;
      counter++;
      
      if (counter > 100) {
        finalSlug = generateFallbackSlug();
        break;
      }
    }

    // Create demo restaurant
    const { data: restaurant, error: restaurantError } = await supabase
      .from('demo_restaurants')
      .insert({
        slug: finalSlug,
        name: body.name.trim(),
        currency: 'usd',
        tax_rate_pct: 8.5,
        service_charge_pct: 0.0,
      })
      .select('id, slug, name')
      .single();

    if (restaurantError) throw restaurantError;

    // Create default location
    const { data: location, error: locationError } = await supabase
      .from('demo_locations')
      .insert({
        demo_restaurant_id: restaurant.id,
        name: body.location_name || 'Main Location',
        address: '123 Demo Street, Demo City, DC 12345',
      })
      .select('id')
      .single();

    if (locationError) throw locationError;

    // Create demo tables (8 tables)
    const tables: Array<{
      demo_restaurant_id: string;
      location_id: string;
      table_number: string;
      qr_slug: string;
    }> = [];
    
    for (let i = 1; i <= 8; i++) {
      tables.push({
        demo_restaurant_id: restaurant.id,
        location_id: location.id,
        table_number: i.toString(),
        qr_slug: `${finalSlug}-table-${i}`,
      });
    }

    const { data: createdTables, error: tablesError } = await supabase
      .from('demo_tables')
      .insert(tables)
      .select('id, table_number, qr_slug');

    if (tablesError) throw tablesError;

    // Create sample menu
    await createSampleMenu(supabase, restaurant.id);

    // Generate demo JWT
    const demo_jwt = await generateDemoJWT(restaurant.id, finalSlug);

    // Log demo creation event
    try {
      await supabase
        .from('demo_events')
        .insert({
          demo_restaurant_id: restaurant.id,
          event_type: 'demo_restaurant_created',
          event_data: { name: body.name, slug: finalSlug },
          ip_address: clientIP,
          user_agent: req.headers.get('user-agent'),
        });
    } catch (eventError) {
      console.warn('Failed to log demo creation event:', eventError);
      // Don't fail the entire request if event logging fails
    }

    // Generate QR codes data (frontend will generate actual images)
    const sample_qrs = createdTables.map((table: any) => ({
      table_id: table.id,
      table_number: table.table_number,
      qr_slug: table.qr_slug,
      url: `${req.headers.get('origin') || 'http://localhost:8080'}/r/${finalSlug}/table/${table.qr_slug}?mode=demo`,
    }));

    const dashboardUrl = `${req.headers.get('origin') || 'http://localhost:8080'}/r/${finalSlug}/dashboard?mode=demo`;

    console.log(`[${requestId}] Demo restaurant created successfully:`, {
      restaurant_id: restaurant.id,
      slug: finalSlug,
      tables_count: createdTables.length,
    });

    return new Response(
      JSON.stringify({
        ok: true,
        data: {
          demo_restaurant_id: restaurant.id,
          slug: finalSlug,
          name: restaurant.name,
          demo_jwt,
          dashboard_url: dashboardUrl,
          sample_qrs,
          expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        },
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );

  } catch (error: any) {
    console.error(`[${requestId}] Error creating demo restaurant:`, error);
    
    return new Response(
      JSON.stringify({
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to create demo restaurant. Please try again.',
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