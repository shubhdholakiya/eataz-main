import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Generate unique request ID for tracking
const generateRequestId = () => crypto.randomUUID();

serve(async (req) => {
  const requestId = generateRequestId();
  
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Handle both preview and live domain forms
    let subdomain: string;
    let qr_slug: string;
    
    const url = new URL(req.url);
    const host = req.headers.get('host') || '';
    
    // Check if it's a live domain request (subdomain.eataz.com)
    if (host.endsWith('.eataz.com') && !host.startsWith('preview--')) {
      subdomain = host.split('.')[0];
      const pathParts = url.pathname.split('/');
      if (pathParts[1] === 'table' && pathParts[2]) {
        qr_slug = pathParts[2];
      } else {
        throw new Error('Invalid live domain path format');
      }
    } else {
      // Preview form: /r/:subdomain/table/:qrSlug
      const body = await req.json();
      subdomain = body.subdomain;
      qr_slug = body.qr_slug;
    }

    if (!subdomain || !qr_slug) {
      throw new Error('subdomain and qr_slug are required');
    }

    if (!subdomain || !qr_slug) {
      throw new Error('subdomain and qr_slug are required');
    }

    console.log(`[${requestId}] Resolving table: subdomain=${subdomain}, qr_slug=${qr_slug}`);

    // Use service role key for secure access
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // First, find the restaurant by subdomain
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .select('id, name, subdomain, currency, tax_rate_pct, service_charge_pct, is_active')
      .eq('subdomain', subdomain)
      .eq('is_active', true)
      .single();

    if (restaurantError || !restaurant) {
      console.error(`[${requestId}] Restaurant not found:`, restaurantError);
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { 
            code: 'QR.RESTAURANT_UNKNOWN', 
            message: 'Restaurant not found or inactive',
            name: 'Restaurant Unknown'
          },
          request_id: requestId
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      );
    }

    // Demo expiration check
    if (restaurant.is_demo) {
      const now = new Date();
      const expiresAt = new Date(restaurant.demo_expires_at);
      if (now > expiresAt) {
        console.log(`[${requestId}] Demo expired: ${restaurant.demo_expires_at}`);
        return new Response(
          JSON.stringify({ 
            ok: false, 
            error: { 
              code: 'DEMO.EXPIRED', 
              message: 'This demo has ended',
              name: 'Demo Expired'
            },
            request_id: requestId
          }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200,
          }
        );
      }
    }

    // Domain verification check for live domains
    if (!restaurant.is_demo && host.endsWith('.eataz.com') && !restaurant.domain_verified) {
      console.log(`[${requestId}] Domain unverified for: ${subdomain}`);
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { 
            code: 'DOMAIN.UNVERIFIED', 
            message: 'Custom domain not yet verified',
            name: 'Domain Unverified'
          },
          request_id: requestId
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      );
    }

    console.log(`[${requestId}] Found restaurant: ${restaurant.name} (${restaurant.id})`);

    // Get table with location info
    const { data: table, error: tableError } = await supabase
      .from('tables')
      .select(`
        id,
        table_number,
        qr_slug,
        locations!inner(
          id,
          name
        )
      `)
      .eq('qr_slug', qr_slug)
      .eq('is_active', true)
      .single();

    if (tableError || !table) {
      console.error(`[${requestId}] Table not found:`, tableError);
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { 
            code: 'QR.TABLE_UNKNOWN', 
            message: 'Table QR code not valid',
            name: 'Table Unknown'
          },
          request_id: requestId
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      );
    }

    console.log(`[${requestId}] Found table: ${table.table_number} (${table.id})`);

    // Verify the table belongs to this restaurant's location
    const { data: locationCheck, error: locationError } = await supabase
      .from('locations')
      .select('restaurant_id')
      .eq('id', table.locations.id)
      .single();

    if (locationError || !locationCheck || locationCheck.restaurant_id !== restaurant.id) {
      console.error(`[${requestId}] Table location mismatch:`, locationError, locationCheck);
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { 
            code: 'QR.TABLE_UNKNOWN', 
            message: 'Table does not belong to this restaurant',
            name: 'Table Unknown'
          },
          request_id: requestId
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      );
    }

    // Get menu items with categories (only available items)
    const { data: categories, error: menuError } = await supabase
      .from('categories')
      .select(`
        id,
        name,
        sort_order,
        items!inner(
          id,
          name,
          description,
          price_cents,
          image_url,
          is_available,
          prep_minutes
        )
      `)
      .eq('restaurant_id', restaurant.id)
      .eq('items.is_available', true)
      .order('sort_order', { ascending: true });

    if (menuError) {
      console.error(`[${requestId}] Error fetching menu:`, menuError);
    }

    console.log(`[${requestId}] Found ${categories?.length || 0} categories with items`);

    // Get modifier groups for the restaurant
    const { data: modifierGroups, error: modifierError } = await supabase
      .from('modifier_groups')
      .select(`
        id,
        name,
        min_selections,
        max_selections,
        is_required,
        modifiers(
          id,
          name,
          price_delta_cents,
          is_default
        )
      `)
      .eq('restaurant_id', restaurant.id);

    if (modifierError) {
      console.error(`[${requestId}] Error fetching modifiers:`, modifierError);
    }

    // Format the response with safe public data
    const publicData = {
      table: {
        id: table.id,
        table_number: table.table_number,
        location_name: table.locations.name,
      },
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
        currency: restaurant.currency || 'usd',
        tax_rate_pct: restaurant.tax_rate_pct || 0,
        service_charge_pct: restaurant.service_charge_pct || 0,
      },
      menu: {
        categories: categories || [],
        modifier_groups: modifierGroups || [],
      },
    };

    console.log(`[${requestId}] Successfully resolved table data`);

    return new Response(
      JSON.stringify({ ok: true, data: publicData, request_id: requestId }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error(`[${requestId}] Error resolving table:`, error);
    return new Response(
      JSON.stringify({ 
        ok: false, 
        error: { 
          code: 'EDGE.5XX', 
          message: 'Server error occurred',
          name: 'Server Error'
        },
        request_id: requestId
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  }
});