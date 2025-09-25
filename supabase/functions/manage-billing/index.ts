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
    const { action, user_id, plan } = await req.json();

    if (!action || !user_id) {
      throw new Error('action and user_id are required');
    }

    // Use service role key for billing operations
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    let result;

    switch (action) {
      case 'get_billing_status':
        // Get user's billing account and subscription status
        const { data: billingAccount, error: billingError } = await supabase
          .from('billing_accounts')
          .select(`
            *,
            subscriptions (*)
          `)
          .eq('user_id', user_id)
          .single();

        if (billingError && billingError.code !== 'PGRST116') {
          throw billingError;
        }

        result = {
          has_billing_account: !!billingAccount,
          billing_account: billingAccount,
          subscription: billingAccount?.subscriptions?.[0] || null,
          has_active_subscription: billingAccount?.subscriptions?.some(s => 
            s.status === 'active' || s.status === 'trialing'
          ) || false
        };
        break;

      case 'create_billing_account':
        // Create billing account without Stripe
        const { data: newAccount, error: createError } = await supabase
          .from('billing_accounts')
          .insert({
            user_id,
            status: 'active',
            plan: plan || 'basic'
          })
          .select()
          .single();

        if (createError) throw createError;

        result = { billing_account: newAccount };
        break;

      case 'start_trial':
        // Start a trial subscription
        const trialEnd = new Date();
        trialEnd.setDate(trialEnd.getDate() + 14); // 14 day trial

        // Get or create billing account
        let { data: account } = await supabase
          .from('billing_accounts')
          .select('*')
          .eq('user_id', user_id)
          .single();

        if (!account) {
          const { data: newBillingAccount, error: accountError } = await supabase
            .from('billing_accounts')
            .insert({
              user_id,
              status: 'trialing',
              plan: 'basic'
            })
            .select()
            .single();

          if (accountError) throw accountError;
          account = newBillingAccount;
        }

        // Create trial subscription
        const { data: subscription, error: subError } = await supabase
          .from('subscriptions')
          .insert({
            billing_account_id: account.id,
            status: 'trialing',
            trial_end: trialEnd.toISOString()
          })
          .select()
          .single();

        if (subError) throw subError;

        result = { subscription, trial_end: trialEnd.toISOString() };
        break;

      case 'upgrade_plan':
        if (!plan) throw new Error('plan is required for upgrade');

        // Update billing account plan
        const { data: updatedAccount, error: upgradeError } = await supabase
          .from('billing_accounts')
          .update({
            plan,
            status: 'active'
          })
          .eq('user_id', user_id)
          .select()
          .single();

        if (upgradeError) throw upgradeError;

        result = { billing_account: updatedAccount };
        break;

      case 'cancel_subscription':
        // Mark subscription as cancelled
        const { data: cancelledSub, error: cancelError } = await supabase
          .from('subscriptions')
          .update({
            status: 'cancelled',
            cancel_at_period_end: true
          })
          .eq('billing_account_id', 
            supabase.from('billing_accounts').select('id').eq('user_id', user_id).single()
          )
          .select()
          .single();

        if (cancelError) throw cancelError;

        result = { subscription: cancelledSub };
        break;

      default:
        throw new Error(`Invalid action: ${action}`);
    }

    console.log(`Billing action ${action} completed for user ${user_id}`);

    return new Response(
      JSON.stringify({
        success: true,
        data: result
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error managing billing:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});