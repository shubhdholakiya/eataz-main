import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const VALID_TRANSITIONS = {
  'NEW': ['PREPARING', 'CANCELLED'],
  'PREPARING': ['READY', 'CANCELLED'],
  'READY': ['SERVED'],
  'SERVED': [],
  'CANCELLED': []
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { order_id, new_status, actor_id } = await req.json();
    const request_id = crypto.randomUUID();

    console.log(`[${request_id}] Transitioning order ${order_id} to ${new_status}`);

    if (!order_id || !new_status) {
      throw new Error('order_id and new_status are required');
    }

    // Use service role key for secure access
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // Get current order status
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, status, restaurant_id, code')
      .eq('id', order_id)
      .single();

    if (orderError || !order) {
      throw new Error('Order not found');
    }

    // Validate transition
    const validStatuses = VALID_TRANSITIONS[order.status as keyof typeof VALID_TRANSITIONS];
    if (!validStatuses.includes(new_status)) {
      throw new Error(`Invalid transition from ${order.status} to ${new_status}`);
    }

    // Update order status
    const { error: updateError } = await supabase
      .from('orders')
      .update({ 
        status: new_status,
        updated_at: new Date().toISOString()
      })
      .eq('id', order_id);

    if (updateError) {
      console.error(`[${request_id}] Order update error:`, updateError);
      throw new Error('Failed to update order status');
    }

    // Create audit event
    await supabase
      .from('audit_events')
      .insert({
        entity: 'order',
        entity_id: order_id,
        action: 'status_change',
        actor_type: actor_id ? 'staff' : 'system',
        actor_id: actor_id || null,
        data: { 
          from_status: order.status,
          to_status: new_status,
          request_id
        }
      });

    console.log(`[${request_id}] Order ${order.code} transitioned from ${order.status} to ${new_status}`);

    return new Response(
      JSON.stringify({ 
        ok: true, 
        data: { 
          order_id,
          old_status: order.status,
          new_status,
          updated_at: new Date().toISOString()
        },
        request_id 
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    const request_id = crypto.randomUUID();
    console.error(`[${request_id}] Error transitioning order:`, error);
    return new Response(
      JSON.stringify({ 
        ok: false, 
        error: { 
          code: 'ORDER_TRANSITION_ERROR', 
          message: error.message 
        },
        request_id
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});