-- Add billing and subscription tables
CREATE TABLE public.billing_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  stripe_customer_id TEXT UNIQUE,
  plan TEXT,
  status TEXT,
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  billing_account_id UUID REFERENCES public.billing_accounts(id) ON DELETE CASCADE,
  stripe_subscription_id TEXT UNIQUE,
  status TEXT,
  trial_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.restaurant_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  subdomain TEXT UNIQUE,
  status TEXT CHECK (status IN ('HELD', 'CONFIRMED', 'EXPIRED')),
  held_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.demo_tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  demo_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  active_restaurant_id UUID
);

-- Enable RLS
ALTER TABLE public.billing_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demo_tenants ENABLE ROW LEVEL SECURITY;

-- RLS Policies for billing_accounts
CREATE POLICY "Users can view their own billing account" 
ON public.billing_accounts 
FOR SELECT 
USING (user_id = auth.uid());

CREATE POLICY "Users can update their own billing account" 
ON public.billing_accounts 
FOR UPDATE 
USING (user_id = auth.uid());

CREATE POLICY "Service role can manage billing accounts" 
ON public.billing_accounts 
FOR ALL 
USING (true);

-- RLS Policies for subscriptions
CREATE POLICY "Users can view their own subscriptions" 
ON public.subscriptions 
FOR SELECT 
USING (billing_account_id IN (
  SELECT id FROM public.billing_accounts WHERE user_id = auth.uid()
));

CREATE POLICY "Service role can manage subscriptions" 
ON public.subscriptions 
FOR ALL 
USING (true);

-- RLS Policies for restaurant_reservations
CREATE POLICY "Users can view their own reservations" 
ON public.restaurant_reservations 
FOR SELECT 
USING (user_id = auth.uid());

CREATE POLICY "Users can create their own reservations" 
ON public.restaurant_reservations 
FOR INSERT 
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own reservations" 
ON public.restaurant_reservations 
FOR UPDATE 
USING (user_id = auth.uid());

-- RLS Policies for demo_tenants (service role only)
CREATE POLICY "Service role can manage demo tenants" 
ON public.demo_tenants 
FOR ALL 
USING (true);

-- Add updated_at triggers
CREATE TRIGGER update_billing_accounts_updated_at
BEFORE UPDATE ON public.billing_accounts
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at
BEFORE UPDATE ON public.subscriptions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_restaurant_reservations_updated_at
BEFORE UPDATE ON public.restaurant_reservations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to check if user has active subscription
CREATE OR REPLACE FUNCTION public.has_active_subscription(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.billing_accounts ba
    JOIN public.subscriptions s ON ba.id = s.billing_account_id
    WHERE ba.user_id = p_user_id
      AND s.status IN ('active', 'trialing')
      AND (s.trial_end IS NULL OR s.trial_end > now())
  );
$$;

-- Function to expire reservations
CREATE OR REPLACE FUNCTION public.expire_reservations()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.restaurant_reservations 
  SET status = 'EXPIRED', updated_at = now()
  WHERE status = 'HELD' AND held_until < now();
$$;

-- Ensure demo restaurant exists with proper data
DO $$
DECLARE
  demo_restaurant_id UUID := '00000000-0000-0000-0000-000000000001';
  demo_location_id UUID;
  existing_restaurant UUID;
  i INTEGER;
BEGIN
  -- Check if demo restaurant already exists
  SELECT id INTO existing_restaurant FROM public.restaurants WHERE subdomain = 'demo';
  
  IF existing_restaurant IS NULL THEN
    -- Insert demo restaurant if it doesn't exist
    INSERT INTO public.restaurants (
      id, name, subdomain, timezone, currency, tax_rate_pct, service_charge_pct
    ) VALUES (
      demo_restaurant_id,
      'Demo Restaurant',
      'demo',
      'America/New_York',
      'usd',
      8.25,
      0
    );
  ELSE
    demo_restaurant_id := existing_restaurant;
  END IF;

  -- Check if demo location exists
  SELECT id INTO demo_location_id FROM public.locations WHERE restaurant_id = demo_restaurant_id;
  
  IF demo_location_id IS NULL THEN
    -- Insert demo location
    INSERT INTO public.locations (
      restaurant_id, name, address
    ) VALUES (
      demo_restaurant_id, 'Main Location', '123 Demo Street, Demo City, DC 12345'
    ) RETURNING id INTO demo_location_id;

    -- Insert demo tables
    FOR i IN 1..12 LOOP
      INSERT INTO public.tables (
        location_id, table_number, qr_slug
      ) VALUES (
        demo_location_id, i::text, 'demo-table-' || i::text
      );
    END LOOP;
  END IF;

  -- Ensure demo categories exist
  IF NOT EXISTS (SELECT 1 FROM public.categories WHERE restaurant_id = demo_restaurant_id) THEN
    INSERT INTO public.categories (
      restaurant_id, name, sort_order
    ) VALUES 
      (demo_restaurant_id, 'Appetizers', 1),
      (demo_restaurant_id, 'Main Courses', 2),
      (demo_restaurant_id, 'Desserts', 3),
      (demo_restaurant_id, 'Beverages', 4);
  END IF;

  -- Ensure demo items exist
  IF NOT EXISTS (SELECT 1 FROM public.items WHERE restaurant_id = demo_restaurant_id) THEN
    INSERT INTO public.items (
      restaurant_id, category_id, name, description, price_cents, prep_minutes
    ) VALUES 
      (demo_restaurant_id, (SELECT id FROM public.categories WHERE restaurant_id = demo_restaurant_id AND name = 'Appetizers' LIMIT 1), 'Caesar Salad', 'Fresh romaine lettuce with parmesan and croutons', 1299, 10),
      (demo_restaurant_id, (SELECT id FROM public.categories WHERE restaurant_id = demo_restaurant_id AND name = 'Appetizers' LIMIT 1), 'Buffalo Wings', 'Spicy chicken wings with blue cheese dip', 1599, 15),
      (demo_restaurant_id, (SELECT id FROM public.categories WHERE restaurant_id = demo_restaurant_id AND name = 'Main Courses' LIMIT 1), 'Grilled Salmon', 'Atlantic salmon with lemon herb butter', 2499, 20),
      (demo_restaurant_id, (SELECT id FROM public.categories WHERE restaurant_id = demo_restaurant_id AND name = 'Main Courses' LIMIT 1), 'Beef Burger', 'Angus beef with lettuce, tomato, and fries', 1899, 18),
      (demo_restaurant_id, (SELECT id FROM public.categories WHERE restaurant_id = demo_restaurant_id AND name = 'Desserts' LIMIT 1), 'Chocolate Cake', 'Rich chocolate cake with vanilla ice cream', 899, 5),
      (demo_restaurant_id, (SELECT id FROM public.categories WHERE restaurant_id = demo_restaurant_id AND name = 'Beverages' LIMIT 1), 'Fresh Orange Juice', 'Freshly squeezed orange juice', 499, 2);
  END IF;

  -- Ensure order counter exists for demo
  IF NOT EXISTS (SELECT 1 FROM public.order_counters WHERE restaurant_id = demo_restaurant_id) THEN
    INSERT INTO public.order_counters (restaurant_id, last_number) 
    VALUES (demo_restaurant_id, 0);
  END IF;

END $$;