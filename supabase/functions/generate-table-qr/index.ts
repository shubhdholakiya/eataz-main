import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface QRRequest {
  table_id?: string;
  all?: boolean;
  restaurant_id?: string;
}

const handler = async (req: Request): Promise<Response> => {
  console.log('Generate QR function called');

  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get request body
    const { table_id, all, restaurant_id }: QRRequest = await req.json();
    console.log('Request params:', { table_id, all, restaurant_id });

    if (all && restaurant_id) {
      // Get restaurant data first
      const { data: restaurant, error: restaurantError } = await supabase
        .from('restaurants')
        .select('id, subdomain, is_demo')
        .eq('id', restaurant_id)
        .single();

      if (restaurantError || !restaurant) {
        console.error('Error fetching restaurant:', restaurantError);
        throw new Error('Restaurant not found');
      }

      // Generate QR codes for all tables in the restaurant
      const { data: tables, error: tablesError } = await supabase
        .from('tables')
        .select(`
          id,
          table_number,
          qr_slug,
          location_id,
          locations!inner(restaurant_id)
        `)
        .eq('locations.restaurant_id', restaurant_id)
        .eq('is_active', true);

      if (tablesError) {
        console.error('Error fetching tables:', tablesError);
        throw tablesError;
      }

      console.log(`Found ${tables?.length || 0} tables for bulk generation`);

      const results = [];
      for (const table of tables || []) {
        const result = await generateQRForTable(supabase, table.id, table.table_number, table.qr_slug, restaurant.subdomain, restaurant.is_demo);
        if (result) {
          results.push(result);
        }
      }

      return new Response(
        JSON.stringify({ ok: true, data: results }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } else if (table_id) {
      // Generate QR code for a single table
      const { data: table, error: tableError } = await supabase
        .from('tables')
        .select(`
          id, 
          table_number, 
          qr_slug,
          locations!inner(
            restaurant_id,
            restaurants!inner(subdomain, is_demo)
          )
        `)
        .eq('id', table_id)
        .single();

      if (tableError || !table) {
        console.error('Error fetching table:', tableError);
        throw new Error('Table not found');
      }

      console.log(`Generating QR for table: ${table.table_number}`);

      const restaurant = table.locations.restaurants;
      const result = await generateQRForTable(supabase, table.id, table.table_number, table.qr_slug, restaurant.subdomain, restaurant.is_demo);
      
      return new Response(
        JSON.stringify({ ok: true, data: result }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } else {
      throw new Error('Either table_id or (all=true and restaurant_id) must be provided');
    }

  } catch (error) {
    console.error('Error in generate-table-qr function:', error);
    return new Response(
      JSON.stringify({ 
        ok: false, 
        error: { 
          code: 'GENERATION_ERROR',
          message: error instanceof Error ? error.message : 'Failed to generate QR code',
          request_id: crypto.randomUUID()
        } 
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
};

async function generateQRForTable(supabase: any, tableId: string, tableNumber: string, qrSlug: string, restaurantSubdomain: string, isDemo: boolean = false) {
  try {
    // Ensure QR slug exists
    let slug = qrSlug;
    if (!slug) {
      slug = `table-${tableNumber.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
      
      // Update table with generated slug
      const { error: updateError } = await supabase
        .from('tables')
        .update({ qr_slug: slug })
        .eq('id', tableId);

      if (updateError) {
        console.error('Error updating table slug:', updateError);
        throw updateError;
      }
    }

    // Generate QR code URL (pointing to the customer ordering page)
    // For demo restaurants, always use preview URL to ensure links work
    let qrUrl: string;
    if (isDemo) {
      qrUrl = `https://preview--eataz.lovable.app/r/${restaurantSubdomain}/table/${slug}`;
    } else {
      // For production restaurants, use preview URL for now (until custom domains are verified)
      // TODO: Switch to custom domain after verification: `https://${restaurantSubdomain}.eataz.com/r/${restaurantSubdomain}/table/${slug}`
      qrUrl = `https://preview--eataz.lovable.app/r/${restaurantSubdomain}/table/${slug}`;
    }
    
    console.log(`Generated QR URL: ${qrUrl}`);

    // For demo purposes, we'll create mock download URLs
    // In a real implementation, you would generate actual QR code images and upload to storage
    const pngUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrUrl)}`;
    const svgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&format=svg&data=${encodeURIComponent(qrUrl)}`;

    return {
      table_id: tableId,
      qr_url: qrUrl,
      png_url: pngUrl,
      svg_url: svgUrl,
    };
  } catch (error) {
    console.error(`Error generating QR for table ${tableId}:`, error);
    return null;
  }
}

serve(handler);