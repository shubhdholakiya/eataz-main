import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface PaymentProvider {
  id: string
  restaurant_id: string
  name: string
  kind: 'MOCK' | 'RAZORPAY' | 'PAYSTACK' | 'SQUARE' | 'PAYPAL' | 'CASH' | 'MANUAL'
  is_active: boolean
  config: any
}

interface CreatePaymentRequest {
  order_id: string
  method: 'CARD' | 'CASH' | 'MANUAL'
  provider_kind?: 'MOCK' | 'RAZORPAY' | 'PAYSTACK' | 'SQUARE' | 'PAYPAL'
  return_url?: string
}

// Provider adapters
abstract class ProviderAdapter {
  abstract createCheckout(params: {
    amount_cents: number
    currency: string
    order_code: string
    return_url: string
  }): Promise<{ checkout_url?: string; provider_ref: string; client_secret?: string }>
}

class MockAdapter extends ProviderAdapter {
  async createCheckout(params: any) {
    const provider_ref = `mock_${Math.random().toString(36).substring(2, 15)}`
    return {
      checkout_url: `${params.return_url}?payment_status=success&ref=${provider_ref}`,
      provider_ref
    }
  }
}

class CashAdapter extends ProviderAdapter {
  async createCheckout(params: any) {
    return {
      provider_ref: `cash_${Date.now()}`,
      checkout_url: undefined
    }
  }
}

class ManualAdapter extends ProviderAdapter {
  async createCheckout(params: any) {
    const provider_ref = `manual_${Math.random().toString(36).substring(2, 15)}`
    return {
      checkout_url: '/payments/manual-instructions',
      provider_ref
    }
  }
}

const getProviderAdapter = (kind: string): ProviderAdapter => {
  switch (kind) {
    case 'MOCK':
      return new MockAdapter()
    case 'CASH':
      return new CashAdapter()
    case 'MANUAL':
      return new ManualAdapter()
    default:
      throw new Error(`Unsupported provider: ${kind}`)
  }
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { order_id, method, provider_kind, return_url }: CreatePaymentRequest = await req.json()

    console.log(`Creating payment for order ${order_id} with method ${method}`)

    // Get order details
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('*, restaurants(*)')
      .eq('id', order_id)
      .single()

    if (orderError || !order) {
      throw new Error('Order not found')
    }

    if (method === 'CASH') {
      // Create payment record as PAID for cash
      const { data: payment, error: paymentError } = await supabase
        .from('payments')
        .insert({
          order_id,
          method: 'CASH',
          amount_cents: order.total_cents,
          status: 'PAID',
          provider_kind: 'CASH',
          provider_ref: `cash_${Date.now()}`
        })
        .select()
        .single()

      if (paymentError) {
        throw new Error('Failed to create cash payment')
      }

      return new Response(
        JSON.stringify({ ok: true, data: { status: 'PAID', payment } }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // For card payments, get active provider
    const activeProviderKind = provider_kind || 'MOCK'
    
    const { data: provider } = await supabase
      .from('payment_providers')
      .select('*')
      .eq('restaurant_id', order.restaurant_id)
      .eq('kind', activeProviderKind)
      .eq('is_active', true)
      .single()

    if (!provider && activeProviderKind !== 'MOCK') {
      // Fall back to MOCK if no provider configured
      console.log(`No ${activeProviderKind} provider found, falling back to MOCK`)
    }

    const adapter = getProviderAdapter(activeProviderKind)
    const checkoutResult = await adapter.createCheckout({
      amount_cents: order.total_cents,
      currency: order.restaurants.currency || 'usd',
      order_code: order.code,
      return_url: return_url || '/'
    })

    // Create payment record
    const { data: payment, error: paymentError } = await supabase
      .from('payments')
      .insert({
        order_id,
        method: method === 'MANUAL' ? 'MANUAL' : 'CARD',
        amount_cents: order.total_cents,
        status: method === 'MANUAL' ? 'REQUIRES_ACTION' : 'PENDING',
        provider_kind: activeProviderKind,
        provider_ref: checkoutResult.provider_ref
      })
      .select()
      .single()

    if (paymentError) {
      throw new Error('Failed to create payment record')
    }

    return new Response(
      JSON.stringify({ 
        ok: true, 
        data: { 
          payment,
          checkout_url: checkoutResult.checkout_url,
          client_secret: checkoutResult.client_secret
        } 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error creating payment:', error)
    return new Response(
      JSON.stringify({ 
        ok: false, 
        error: { 
          code: 'PAYMENT_ERROR', 
          message: error.message 
        } 
      }),
      { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})