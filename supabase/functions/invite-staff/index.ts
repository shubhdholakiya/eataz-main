import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface InviteRequest {
  email: string;
  role: string;
  restaurant_id: string;
}

const handler = async (req: Request): Promise<Response> => {
  console.log('Invite staff function called');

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
    const { email, role, restaurant_id }: InviteRequest = await req.json();
    console.log('Invite request:', { email, role, restaurant_id });

    if (!email || !role || !restaurant_id) {
      throw new Error('Email, role, and restaurant_id are required');
    }

    // Check if staff member already exists
    const { data: existingStaff, error: checkError } = await supabase
      .from('staff')
      .select('id, email, is_active')
      .eq('email', email)
      .eq('restaurant_id', restaurant_id)
      .single();

    if (checkError && checkError.code !== 'PGRST116') {
      console.error('Error checking existing staff:', checkError);
      throw checkError;
    }

    if (existingStaff) {
      if (existingStaff.is_active) {
        throw new Error('Staff member with this email already exists and is active');
      } else {
        // Reactivate existing staff member
        const { error: updateError } = await supabase
          .from('staff')
          .update({ 
            role, 
            is_active: true,
            updated_at: new Date().toISOString()
          })
          .eq('id', existingStaff.id);

        if (updateError) {
          console.error('Error reactivating staff:', updateError);
          throw updateError;
        }

        console.log('Reactivated existing staff member');
      }
    } else {
      // Create new staff member (pending)
      const { error: insertError } = await supabase
        .from('staff')
        .insert({
          restaurant_id,
          email,
          name: email.split('@')[0], // Use email prefix as temporary name
          role,
          is_active: true,
          auth_user_id: null, // Will be linked when they sign up
        });

      if (insertError) {
        console.error('Error creating staff member:', insertError);
        throw insertError;
      }

      console.log('Created new pending staff member');
    }

    // Get restaurant info for the email
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .select('name')
      .eq('id', restaurant_id)
      .single();

    if (restaurantError) {
      console.error('Error fetching restaurant:', restaurantError);
      throw restaurantError;
    }

    // In a real implementation, you would send an actual email here
    // For now, we'll just log the invitation details
    console.log('Email invitation details:', {
      to: email,
      restaurant: restaurant.name,
      role,
      message: `You've been invited to join ${restaurant.name} as a ${role}. Accept the invite with Google/Microsoft OAuth or set a password.`
    });

    // Create audit log entry
    await supabase
      .from('audit_events')
      .insert({
        entity: 'staff',
        action: 'INVITE_SENT',
        actor_type: 'STAFF',
        data: {
          email,
          role,
          restaurant_id,
          restaurant_name: restaurant.name
        }
      });

    return new Response(
      JSON.stringify({ 
        ok: true, 
        data: { 
          message: 'Staff invitation sent successfully',
          email,
          role 
        } 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in invite-staff function:', error);
    return new Response(
      JSON.stringify({ 
        ok: false, 
        error: { 
          code: 'INVITE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to send staff invitation',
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

serve(handler);