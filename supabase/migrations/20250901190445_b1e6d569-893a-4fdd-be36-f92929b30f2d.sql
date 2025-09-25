-- Create role enums
CREATE TYPE public.staff_role AS ENUM ('PLATFORM_ADMIN', 'OWNER', 'MANAGER', 'CASHIER', 'KITCHEN', 'WAITER');
CREATE TYPE public.payment_provider_kind AS ENUM ('MOCK', 'RAZORPAY', 'PAYSTACK', 'SQUARE', 'PAYPAL', 'CASH', 'MANUAL');
CREATE TYPE public.payment_provider_status AS ENUM ('PENDING', 'PROCESSING', 'PAID', 'FAILED', 'CANCELLED', 'REQUIRES_ACTION');

-- Update staff table to use new role enum
ALTER TABLE public.staff 
DROP CONSTRAINT IF EXISTS staff_role_check,
ALTER COLUMN role TYPE public.staff_role USING role::text::public.staff_role;

-- Create payment_providers table
CREATE TABLE public.payment_providers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind public.payment_provider_kind NOT NULL,
  is_active BOOLEAN DEFAULT false,
  config JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create webhook_events table
CREATE TABLE public.webhook_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_kind public.payment_provider_kind NOT NULL,
  external_event_id TEXT NOT NULL UNIQUE,
  payload JSONB NOT NULL,
  processed BOOLEAN DEFAULT false,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Update payments table with new columns
ALTER TABLE public.payments 
ADD COLUMN IF NOT EXISTS provider_kind public.payment_provider_kind,
ADD COLUMN IF NOT EXISTS provider_ref TEXT,
ADD COLUMN IF NOT EXISTS provider_status public.payment_provider_status,
ADD COLUMN IF NOT EXISTS receipt_url TEXT;

-- Update orders table with new columns
ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS waived_amount_cents INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS discount_reason TEXT;

-- Ensure guests column exists
ALTER TABLE public.orders 
ALTER COLUMN guests SET DEFAULT 1;

-- Create features table for feature flags
CREATE TABLE public.features (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key TEXT NOT NULL,
  value JSONB DEFAULT '{}',
  restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(key, restaurant_id)
);

-- Create audit_events table
CREATE TABLE public.audit_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  actor_type TEXT NOT NULL,
  actor_id UUID,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id UUID,
  data JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on new tables
ALTER TABLE public.payment_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.features ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;

-- RLS policies for payment_providers
CREATE POLICY "Staff can manage restaurant payment providers" 
ON public.payment_providers 
FOR ALL 
USING (restaurant_id = get_current_user_restaurant_id());

CREATE POLICY "Staff can view restaurant payment providers" 
ON public.payment_providers 
FOR SELECT 
USING (restaurant_id = get_current_user_restaurant_id());

-- RLS policies for features
CREATE POLICY "Staff can manage restaurant features" 
ON public.features 
FOR ALL 
USING (restaurant_id = get_current_user_restaurant_id());

CREATE POLICY "Staff can view restaurant features" 
ON public.features 
FOR SELECT 
USING (restaurant_id = get_current_user_restaurant_id());

-- Service role policies for webhook_events and audit_events
CREATE POLICY "Service role can manage webhook events" 
ON public.webhook_events 
FOR ALL 
USING (true);

CREATE POLICY "Service role can manage audit events" 
ON public.audit_events 
FOR ALL 
USING (true);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_orders_restaurant_status_placed 
ON public.orders(restaurant_id, status, placed_at DESC);

CREATE INDEX IF NOT EXISTS idx_payments_order_id 
ON public.payments(order_id);

CREATE INDEX IF NOT EXISTS idx_payments_status 
ON public.payments(status);

CREATE INDEX IF NOT EXISTS idx_webhook_events_external_id 
ON public.webhook_events(external_event_id);

-- Add update triggers
CREATE TRIGGER update_payment_providers_updated_at
BEFORE UPDATE ON public.payment_providers
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_features_updated_at
BEFORE UPDATE ON public.features
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to check if user has specific role
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.staff_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff
    WHERE auth_user_id = _user_id
      AND role = _role
      AND is_active = true
  );
$$;