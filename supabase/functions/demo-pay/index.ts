import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'
import { verify } from 'https://deno.land/x/djwt@v2.8/mod.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-demo-token',
}

interface DemoPayRequest {
  order_id: string;
  method: 'CARD_TEST' | 'CASH_MOCK';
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

async function processStripeTestPayment(orderId: string, amountCents: number): Promise<{
  provider_ref: string;
  checkout_url?: string;
  status: 'PAID' | 'UNPAID';
}> {
  // In a real implementation, this would create a Stripe test PaymentIntent
  // For demo purposes, we'll simulate the payment flow
  
  // Generate a fake Stripe PaymentIntent ID
  const provider_ref = `pi_demo_${Math.random().toString(36).substring(2, 15)}`;
  
  // Simulate payment processing delay
  await new Promise(resolve => setTimeout(resolve, 100));
  
  // For demo, we'll randomly succeed or create a checkout URL
  const shouldCreateCheckout = Math.random() > 0.5;
  
  if (shouldCreateCheckout) {
    // Simulate creating a Stripe checkout session
    const checkout_url = `https://checkout.stripe.com/demo/${provider_ref}`;
    return {
      provider_ref,
      checkout_url,
      status: 'UNPAID',
    };
  } else {
    // Simulate immediate payment success (for testing)
    return {
      provider_ref,
      status: 'PAID',
    };
  }
}

async function processCashMockPayment(): Promise<{
  provider_ref: string;
  status: 'PAID';
}> {
  // Cash payments are always immediately "paid" in demo
  const provider_ref = `cash_demo_${Math.random().toString(36).substring(2, 15)}`;
  
  return {
    provider_ref,
    status: 'PAID',
  };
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
    const body: DemoPayRequest = await req.json();
    console.log(`[${requestId}] Processing demo payment:`, body);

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
    if (!body.order_id || !body.method) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'VALIDATION_ERROR', message: 'order_id and method are required' }
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const validMethods = ['CARD_TEST', 'CASH_MOCK'];
    if (!validMethods.includes(body.method)) {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'VALIDATION_ERROR', message: 'Invalid payment method' }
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

    // Get order and verify ownership
    const { data: order, error: orderError } = await supabase
      .from('demo_orders')
      .select('id, order_code, total_cents, payment_status, demo_restaurant_id')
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

    // Check if already paid
    if (order.payment_status === 'PAID') {
      return new Response(
        JSON.stringify({ 
          ok: false, 
          error: { code: 'ALREADY_PAID', message: 'Order is already paid' }
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Process payment based on method
    let paymentResult;
    let provider: 'STRIPE_TEST' | 'CASH_MOCK';

    if (body.method === 'CARD_TEST') {
      paymentResult = await processStripeTestPayment(body.order_id, order.total_cents);
      provider = 'STRIPE_TEST';
    } else {
      paymentResult = await processCashMockPayment();
      provider = 'CASH_MOCK';
    }

    // Create payment record
    const { data: payment, error: paymentError } = await supabase
      .from('demo_payments')
      .insert({
        order_id: body.order_id,
        provider,
        provider_ref: paymentResult.provider_ref,
        amount_cents: order.total_cents,
        status: paymentResult.status,
        metadata_json: {
          method: body.method,
          checkout_url: paymentResult.checkout_url,
        },
      })
      .select('id, provider_ref, status')
      .single();

    if (paymentError) throw paymentError;

    // Update order payment status and method
    const { error: orderUpdateError } = await supabase
      .from('demo_orders')
      .update({
        payment_method: body.method,
        payment_status: paymentResult.status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', body.order_id);

    if (orderUpdateError) throw orderUpdateError;

    // Log payment event
    await supabase
      .from('demo_events')
      .insert({
        demo_restaurant_id: jwtPayload.demo_restaurant_id,
        event_type: 'demo_payment_processed',
        event_data: { 
          order_id: body.order_id,
          order_code: order.order_code,
          method: body.method,
          amount_cents: order.total_cents,
          status: paymentResult.status,
          provider_ref: paymentResult.provider_ref,
        },
        ip_address: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
      });

    console.log(`[${requestId}] Demo payment processed successfully:`, {
      order_id: body.order_id,
      order_code: order.order_code,
      method: body.method,
      status: paymentResult.status,
      provider_ref: paymentResult.provider_ref,
    });

    const responseData: any = {
      payment_id: payment.id,
      order_id: body.order_id,
      status: paymentResult.status,
      provider_ref: paymentResult.provider_ref,
      amount_cents: order.total_cents,
    };

    // Include checkout URL for card payments that need it
    if (paymentResult.checkout_url) {
      responseData.checkout_url = paymentResult.checkout_url;
    }

    return new Response(
      JSON.stringify({
        ok: true,
        data: responseData,
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );

  } catch (error: any) {
    console.error(`[${requestId}] Error processing demo payment:`, error);
    
    return new Response(
      JSON.stringify({
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to process payment. Please try again.',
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
