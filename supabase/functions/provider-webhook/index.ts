import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface WebhookResult {
  payment_ref: string
  status: 'PAID' | 'FAILED' | 'CANCELLED'
  receipt_url?: string
}

abstract class ProviderWebhookHandler {
  abstract parseWebhook(req: Request): Promise<WebhookResult>
}

class MockWebhookHandler extends ProviderWebhookHandler {
  async parseWebhook(req: Request): Promise<WebhookResult> {
    const body = await req.json()
    return {
      payment_ref: body.payment_ref,
      status: body.status || 'PAID',
      receipt_url: body.receipt_url
    }
  }
}

const getWebhookHandler = (providerKind: string): ProviderWebhookHandler => {
  switch (providerKind) {
    case 'MOCK':
      return new MockWebhookHandler()
    default:
      throw new Error(`Unsupported provider webhook: ${providerKind}`)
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

    // Detect provider from headers or path
    const providerKind = req.headers.get('x-provider-kind') || 'MOCK'
    const externalEventId = req.headers.get('x-event-id') || `evt_${Date.now()}`

    console.log(`Processing webhook for provider ${providerKind}`)

    // Check if we've already processed this event
    const { data: existingEvent } = await supabase
      .from('webhook_events')
      .select('*')
      .eq('external_event_id', externalEventId)
      .single()

    if (existingEvent?.processed) {
      console.log(`Event ${externalEventId} already processed`)
      return new Response(
        JSON.stringify({ ok: true, message: 'Event already processed' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Store webhook event
    const payload = await req.json()
    await supabase
      .from('webhook_events')
      .upsert({
        external_event_id: externalEventId,
        provider_kind: providerKind,
        payload,
        processed: false
      })

    // Parse webhook
    const handler = getWebhookHandler(providerKind)
    const webhookResult = await handler.parseWebhook(new Request(req.url, {
      method: req.method,
      headers: req.headers,
      body: JSON.stringify(payload)
    }))

    // Update payment status
    const { data: payment, error: paymentError } = await supabase
      .from('payments')
      .update({
        provider_status: webhookResult.status,
        status: webhookResult.status,
        receipt_url: webhookResult.receipt_url,
        updated_at: new Date().toISOString()
      })
      .eq('provider_ref', webhookResult.payment_ref)
      .select()
      .single()

    if (paymentError) {
      console.error('Failed to update payment:', paymentError)
      throw new Error('Failed to update payment status')
    }

    // Mark webhook as processed
    await supabase
      .from('webhook_events')
      .update({
        processed: true,
        processed_at: new Date().toISOString()
      })
      .eq('external_event_id', externalEventId)

    console.log(`Payment ${payment.id} updated to status ${webhookResult.status}`)

    return new Response(
      JSON.stringify({ ok: true, data: { payment } }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error processing webhook:', error)
    return new Response(
      JSON.stringify({ 
        ok: false, 
        error: { 
          code: 'WEBHOOK_ERROR', 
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