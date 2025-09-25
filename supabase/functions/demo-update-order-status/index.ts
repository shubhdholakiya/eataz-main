import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'
import { verify } from 'https://deno.land/x/djwt@v2.8/mod.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-demo-token',
}

interface DemoUpdateOrderStatusRequest {
  order_id: string;
  new_status: 'NEW' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELED';
}

interface DemoJWTPayload {
  demo_restaurant_id: string;
  slug: string;
  exp: number;
  iat: number;
}

// Demo JWT secret key (same as other demo functions)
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

async function verifyDemoJWT(token: string): Promise<DemoJWTPayload | null> {
  try {
    const payload = await verify(token, DEMO_JWT_SECRET);
    return payload as DemoJWTPayload;
  } catch (error) {
    console.error('JWT verification failed:', error);
    return null;
  }
}

function validateStatusTransition(currentStatus: string, newStatus: string): boolean {
  const validTransitions: Record<string, string[]> = {
    'NEW': ['PREPARING', 'CANCELED'],
    'PREPARING': ['READY', 'CANCELED'],
    'READY': ['SERVED', 'PREPARING'], // Allow going back to preparing
    'SERVED': [], // Terminal state
    'CANCELED': [], // Terminal state
  };

  return validTransitions[currentStatus]?.includes(newStatus) || false;
}

function getStatusTimestampColumn(status: string): string | null {
  const statusColumns: Record<string, string> = {
    'PREPARING': 'prepared_at',
    'READY': 'ready_at', 
    'SERVED': 'served_at',
    'CANCELED': 'canceled_at',
  };

  return statusColumns[status] || null;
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
    const body: DemoUpdateOrderStatusRequest = await req.json();
    console.log(`[${requestId}] Updating demo order status:`, body);

    // Get and verify demo JWT
    const authHeader = req.headers.get('authorization');
    const demoToken = req.headers.get('x-demo-token');
    const token = authHeader?.replace('Bearer ', '') || demoToken;

    if (!token) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'UNAUTHORIZED', message: 'Demo token required' }
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const jwtPayload = await verifyDemoJWT(token);
    if (!jwtPayload) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'INVALID_TOKEN', message: 'Invalid demo token' }
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if demo has expired
    if (Date.now() / 1000 > jwtPayload.exp) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'DEMO_EXPIRED', message: 'Demo session has expired' }
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate request
    if (!body.order_id || !body.new_status) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'VALIDATION_ERROR', message: 'order_id and new_status are required' }
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const validStatuses = ['NEW', 'PREPARING', 'READY', 'SERVED', 'CANCELED'];
    if (!validStatuses.includes(body.new_status)) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'VALIDATION_ERROR', message: 'Invalid status value' }
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Initialize Supabase client
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // Get current order and verify ownership
    const { data: order, error: orderError } = await supabase
      .from('demo_orders')
      .select('id, order_code, status, demo_restaurant_id')
      .eq('id', body.order_id)
      .eq('demo_restaurant_id', jwtPayload.demo_restaurant_id)
      .single();

    if (orderError || !order) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'ORDER_NOT_FOUND', message: 'Order not found or access denied' }
        }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate status transition
    if (!validateStatusTransition(order.status, body.new_status)) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { 
            code: 'INVALID_TRANSITION', 
            message: `Cannot transition from ${order.status} to ${body.new_status}` 
          }
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Prepare update object
    const updateData: any = {
      status: body.new_status,
      updated_at: new Date().toISOString(),
    };

    // Set appropriate timestamp
    const timestampColumn = getStatusTimestampColumn(body.new_status);
    if (timestampColumn) {
      updateData[timestampColumn] = new Date().toISOString();
    }

    // Clear timestamp when going back to PREPARING from READY
    if (order.status === 'READY' && body.new_status === 'PREPARING') {
      updateData.ready_at = null;
    }

    // Update order status
    const { data: updatedOrder, error: updateError } = await supabase
      .from('demo_orders')
      .update(updateData)
      .eq('id', body.order_id)
      .select('id, order_code, status, updated_at')
      .single();

    if (updateError) throw updateError;

    // Log status update event
    await supabase
      .from('demo_events')
      .insert({
        demo_restaurant_id: jwtPayload.demo_restaurant_id,
        event_type: 'demo_order_status_updated',
        event_data: { 
          order_id: body.order_id,
          order_code: order.order_code,
          old_status: order.status,
          new_status: body.new_status,
        },
        ip_address: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
      });

    console.log(`[${requestId}] Demo order status updated successfully:`, {
      order_id: body.order_id,
      order_code: order.order_code,
      old_status: order.status,
      new_status: body.new_status,
    });

    return new Response(
      JSON.stringify({
        ok: true,
        data: {
          order_id: updatedOrder.id,
          order_code: updatedOrder.order_code,
          status: updatedOrder.status,
          updated_at: updatedOrder.updated_at,
        },
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );

  } catch (error: any) {
    console.error(`[${requestId}] Error updating demo order status:`, error);
    
    return new Response(
      JSON.stringify({
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to update order status. Please try again.',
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
