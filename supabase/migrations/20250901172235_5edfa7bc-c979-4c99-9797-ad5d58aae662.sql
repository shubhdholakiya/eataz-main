-- Create enums
CREATE TYPE public.app_role AS ENUM ('OWNER', 'MANAGER', 'CASHIER', 'KITCHEN');
CREATE TYPE public.order_source AS ENUM ('QR', 'COUNTER');
CREATE TYPE public.order_status AS ENUM ('NEW', 'PREPARING', 'READY', 'SERVED', 'CANCELLED');
CREATE TYPE public.payment_method AS ENUM ('CARD', 'CASH');
CREATE TYPE public.payment_status AS ENUM ('REQUIRES_ACTION', 'PAID', 'REFUNDED', 'FAILED');

-- Create restaurants table
CREATE TABLE public.restaurants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    subdomain TEXT UNIQUE NOT NULL,
    timezone TEXT DEFAULT 'UTC',
    currency TEXT DEFAULT 'usd',
    tax_rate_pct DECIMAL(5,2) DEFAULT 0,
    service_charge_pct DECIMAL(5,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create locations table
CREATE TABLE public.locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create tables table
CREATE TABLE public.tables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    location_id UUID NOT NULL REFERENCES public.locations(id) ON DELETE CASCADE,
    table_number TEXT NOT NULL,
    qr_slug TEXT UNIQUE NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create staff table
CREATE TABLE public.staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    auth_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    name TEXT NOT NULL,
    role public.app_role NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(restaurant_id, auth_user_id)
);

-- Create categories table
CREATE TABLE public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create items table
CREATE TABLE public.items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    price_cents INTEGER NOT NULL,
    is_available BOOLEAN DEFAULT true,
    prep_minutes INTEGER DEFAULT 0,
    image_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create modifier groups table
CREATE TABLE public.modifier_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    min_selections INTEGER DEFAULT 0,
    max_selections INTEGER DEFAULT 1,
    is_required BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create modifiers table
CREATE TABLE public.modifiers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.modifier_groups(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    price_delta_cents INTEGER DEFAULT 0,
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create order_counters table for sequential order codes
CREATE TABLE public.order_counters (
    restaurant_id UUID PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
    last_number INTEGER DEFAULT 0
);

-- Create orders table
CREATE TABLE public.orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
    table_id UUID REFERENCES public.tables(id) ON DELETE SET NULL,
    code TEXT NOT NULL,
    source public.order_source NOT NULL,
    status public.order_status DEFAULT 'NEW',
    guests INTEGER DEFAULT 1,
    notes TEXT,
    subtotal_cents INTEGER NOT NULL DEFAULT 0,
    tax_cents INTEGER NOT NULL DEFAULT 0,
    tip_cents INTEGER NOT NULL DEFAULT 0,
    service_charge_cents INTEGER NOT NULL DEFAULT 0,
    total_cents INTEGER NOT NULL DEFAULT 0,
    public_token TEXT UNIQUE NOT NULL DEFAULT gen_random_uuid()::text,
    placed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(restaurant_id, code)
);

-- Create order_items table
CREATE TABLE public.order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    item_id UUID REFERENCES public.items(id) ON DELETE SET NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    name_snapshot TEXT NOT NULL,
    price_snapshot_cents INTEGER NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create order_item_modifiers table
CREATE TABLE public.order_item_modifiers (
    order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
    modifier_id UUID REFERENCES public.modifiers(id) ON DELETE SET NULL,
    name_snapshot TEXT NOT NULL,
    price_delta_snapshot_cents INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (order_item_id, modifier_id)
);

-- Create payments table
CREATE TABLE public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    method public.payment_method NOT NULL,
    amount_cents INTEGER NOT NULL,
    status public.payment_status NOT NULL,
    stripe_payment_intent_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row Level Security on all tables
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modifier_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_modifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Create function to get current user's restaurant ID
CREATE OR REPLACE FUNCTION public.get_current_user_restaurant_id()
RETURNS UUID AS $$
    SELECT restaurant_id FROM public.staff WHERE auth_user_id = auth.uid() AND is_active = true;
$$ LANGUAGE SQL SECURITY DEFINER STABLE SET search_path = public;

-- Create function for updating updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create function for next order code
CREATE OR REPLACE FUNCTION public.next_order_code(p_restaurant_id UUID)
RETURNS TEXT AS $$
DECLARE
    next_num INTEGER;
BEGIN
    -- Lock the restaurant's order counter
    SELECT pg_advisory_xact_lock(hashtextextended(p_restaurant_id::text, 0));
    
    -- Insert or update the counter
    INSERT INTO public.order_counters (restaurant_id, last_number)
    VALUES (p_restaurant_id, 1)
    ON CONFLICT (restaurant_id)
    DO UPDATE SET last_number = public.order_counters.last_number + 1
    RETURNING last_number INTO next_num;
    
    -- Return formatted code
    RETURN 'ORD-' || LPAD(next_num::text, 6, '0');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create triggers for updated_at
CREATE TRIGGER update_restaurants_updated_at BEFORE UPDATE ON public.restaurants FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_locations_updated_at BEFORE UPDATE ON public.locations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_tables_updated_at BEFORE UPDATE ON public.tables FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_staff_updated_at BEFORE UPDATE ON public.staff FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_items_updated_at BEFORE UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_modifier_groups_updated_at BEFORE UPDATE ON public.modifier_groups FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_modifiers_updated_at BEFORE UPDATE ON public.modifiers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_order_items_updated_at BEFORE UPDATE ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- RLS Policies for restaurants
CREATE POLICY "Staff can view their restaurant" ON public.restaurants
FOR SELECT USING (id = public.get_current_user_restaurant_id());

CREATE POLICY "Staff can update their restaurant" ON public.restaurants
FOR UPDATE USING (id = public.get_current_user_restaurant_id());

-- RLS Policies for locations
CREATE POLICY "Staff can view restaurant locations" ON public.locations
FOR SELECT USING (restaurant_id = public.get_current_user_restaurant_id());

CREATE POLICY "Staff can manage restaurant locations" ON public.locations
FOR ALL USING (restaurant_id = public.get_current_user_restaurant_id());

-- RLS Policies for tables
CREATE POLICY "Staff can view restaurant tables" ON public.tables
FOR SELECT USING (
    location_id IN (
        SELECT id FROM public.locations WHERE restaurant_id = public.get_current_user_restaurant_id()
    )
);

CREATE POLICY "Staff can manage restaurant tables" ON public.tables
FOR ALL USING (
    location_id IN (
        SELECT id FROM public.locations WHERE restaurant_id = public.get_current_user_restaurant_id()
    )
);

-- RLS Policies for staff
CREATE POLICY "Staff can view restaurant staff" ON public.staff
FOR SELECT USING (restaurant_id = public.get_current_user_restaurant_id());

CREATE POLICY "Staff can manage restaurant staff" ON public.staff
FOR ALL USING (restaurant_id = public.get_current_user_restaurant_id());

-- RLS Policies for categories
CREATE POLICY "Staff can view restaurant categories" ON public.categories
FOR SELECT USING (restaurant_id = public.get_current_user_restaurant_id());

CREATE POLICY "Staff can manage restaurant categories" ON public.categories
FOR ALL USING (restaurant_id = public.get_current_user_restaurant_id());

-- RLS Policies for items
CREATE POLICY "Staff can view restaurant items" ON public.items
FOR SELECT USING (restaurant_id = public.get_current_user_restaurant_id());

CREATE POLICY "Staff can manage restaurant items" ON public.items
FOR ALL USING (restaurant_id = public.get_current_user_restaurant_id());

-- RLS Policies for modifier_groups
CREATE POLICY "Staff can view restaurant modifier groups" ON public.modifier_groups
FOR SELECT USING (restaurant_id = public.get_current_user_restaurant_id());

CREATE POLICY "Staff can manage restaurant modifier groups" ON public.modifier_groups
FOR ALL USING (restaurant_id = public.get_current_user_restaurant_id());

-- RLS Policies for modifiers
CREATE POLICY "Staff can view modifiers" ON public.modifiers
FOR SELECT USING (
    group_id IN (
        SELECT id FROM public.modifier_groups WHERE restaurant_id = public.get_current_user_restaurant_id()
    )
);

CREATE POLICY "Staff can manage modifiers" ON public.modifiers
FOR ALL USING (
    group_id IN (
        SELECT id FROM public.modifier_groups WHERE restaurant_id = public.get_current_user_restaurant_id()
    )
);

-- RLS Policies for order_counters
CREATE POLICY "Staff can view restaurant order counters" ON public.order_counters
FOR SELECT USING (restaurant_id = public.get_current_user_restaurant_id());

CREATE POLICY "Staff can manage restaurant order counters" ON public.order_counters
FOR ALL USING (restaurant_id = public.get_current_user_restaurant_id());

-- RLS Policies for orders
CREATE POLICY "Staff can view restaurant orders" ON public.orders
FOR SELECT USING (restaurant_id = public.get_current_user_restaurant_id());

CREATE POLICY "Staff can manage restaurant orders" ON public.orders
FOR ALL USING (restaurant_id = public.get_current_user_restaurant_id());

-- RLS Policies for order_items
CREATE POLICY "Staff can view order items" ON public.order_items
FOR SELECT USING (
    order_id IN (
        SELECT id FROM public.orders WHERE restaurant_id = public.get_current_user_restaurant_id()
    )
);

CREATE POLICY "Staff can manage order items" ON public.order_items
FOR ALL USING (
    order_id IN (
        SELECT id FROM public.orders WHERE restaurant_id = public.get_current_user_restaurant_id()
    )
);

-- RLS Policies for order_item_modifiers
CREATE POLICY "Staff can view order item modifiers" ON public.order_item_modifiers
FOR SELECT USING (
    order_item_id IN (
        SELECT oi.id FROM public.order_items oi
        JOIN public.orders o ON oi.order_id = o.id
        WHERE o.restaurant_id = public.get_current_user_restaurant_id()
    )
);

CREATE POLICY "Staff can manage order item modifiers" ON public.order_item_modifiers
FOR ALL USING (
    order_item_id IN (
        SELECT oi.id FROM public.order_items oi
        JOIN public.orders o ON oi.order_id = o.id
        WHERE o.restaurant_id = public.get_current_user_restaurant_id()
    )
);

-- RLS Policies for payments
CREATE POLICY "Staff can view restaurant payments" ON public.payments
FOR SELECT USING (
    order_id IN (
        SELECT id FROM public.orders WHERE restaurant_id = public.get_current_user_restaurant_id()
    )
);

CREATE POLICY "Staff can manage restaurant payments" ON public.payments
FOR ALL USING (
    order_id IN (
        SELECT id FROM public.orders WHERE restaurant_id = public.get_current_user_restaurant_id()
    )
);

-- Enable realtime for orders, order_items, and payments
ALTER TABLE public.orders REPLICA IDENTITY FULL;
ALTER TABLE public.order_items REPLICA IDENTITY FULL;
ALTER TABLE public.payments REPLICA IDENTITY FULL;

-- Add tables to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.order_items;
ALTER PUBLICATION supabase_realtime ADD TABLE public.payments;

-- Insert demo data
INSERT INTO public.restaurants (id, name, subdomain, timezone, currency, tax_rate_pct, service_charge_pct)
VALUES ('550e8400-e29b-41d4-a716-446655440000', 'Demo Restaurant', 'demo', 'America/New_York', 'usd', 8.25, 0);

INSERT INTO public.locations (id, restaurant_id, name, address)
VALUES ('550e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440000', 'Main Location', '123 Main St, City, State 12345');

-- Insert 12 tables
INSERT INTO public.tables (location_id, table_number, qr_slug) VALUES
('550e8400-e29b-41d4-a716-446655440001', '1', 'demo-table-1'),
('550e8400-e29b-41d4-a716-446655440001', '2', 'demo-table-2'),
('550e8400-e29b-41d4-a716-446655440001', '3', 'demo-table-3'),
('550e8400-e29b-41d4-a716-446655440001', '4', 'demo-table-4'),
('550e8400-e29b-41d4-a716-446655440001', '5', 'demo-table-5'),
('550e8400-e29b-41d4-a716-446655440001', '6', 'demo-table-6'),
('550e8400-e29b-41d4-a716-446655440001', '7', 'demo-table-7'),
('550e8400-e29b-41d4-a716-446655440001', '8', 'demo-table-8'),
('550e8400-e29b-41d4-a716-446655440001', '9', 'demo-table-9'),
('550e8400-e29b-41d4-a716-446655440001', '10', 'demo-table-10'),
('550e8400-e29b-41d4-a716-446655440001', '11', 'demo-table-11'),
('550e8400-e29b-41d4-a716-446655440001', '12', 'demo-table-12');

-- Insert demo categories and items
INSERT INTO public.categories (id, restaurant_id, name, sort_order) VALUES
('550e8400-e29b-41d4-a716-446655440010', '550e8400-e29b-41d4-a716-446655440000', 'Appetizers', 1),
('550e8400-e29b-41d4-a716-446655440011', '550e8400-e29b-41d4-a716-446655440000', 'Main Courses', 2),
('550e8400-e29b-41d4-a716-446655440012', '550e8400-e29b-41d4-a716-446655440000', 'Desserts', 3),
('550e8400-e29b-41d4-a716-446655440013', '550e8400-e29b-41d4-a716-446655440000', 'Beverages', 4);

INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes) VALUES
('550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440010', 'Buffalo Wings', 'Crispy chicken wings with spicy buffalo sauce', 1299, 15),
('550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440010', 'Mozzarella Sticks', 'Golden fried mozzarella with marinara sauce', 899, 10),
('550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440011', 'Classic Burger', 'Beef patty with lettuce, tomato, onion, and pickles', 1599, 20),
('550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440011', 'Chicken Caesar Salad', 'Grilled chicken with romaine, parmesan, and croutons', 1399, 12),
('550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440011', 'Fish and Chips', 'Beer battered fish with seasoned fries', 1799, 25),
('550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440012', 'Chocolate Cake', 'Rich chocolate layer cake with ganache', 699, 5),
('550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440013', 'Coca Cola', 'Classic soft drink', 299, 1),
('550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440013', 'Coffee', 'Freshly brewed coffee', 349, 3);

-- Initialize order counter
INSERT INTO public.order_counters (restaurant_id, last_number)
VALUES ('550e8400-e29b-41d4-a716-446655440000', 10);

-- Insert 10 demo orders with different statuses
INSERT INTO public.orders (id, restaurant_id, location_id, table_id, code, source, status, guests, subtotal_cents, tax_cents, total_cents, placed_at) VALUES
('650e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440001', (SELECT id FROM public.tables WHERE table_number = '1' LIMIT 1), 'ORD-000001', 'QR', 'NEW', 2, 2898, 238, 3136, now() - interval '5 minutes'),
('650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440001', (SELECT id FROM public.tables WHERE table_number = '3' LIMIT 1), 'ORD-000002', 'QR', 'PREPARING', 4, 4497, 370, 4867, now() - interval '15 minutes'),
('650e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440001', (SELECT id FROM public.tables WHERE table_number = '5' LIMIT 1), 'ORD-000003', 'COUNTER', 'READY', 1, 1599, 131, 1730, now() - interval '25 minutes'),
('650e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440001', (SELECT id FROM public.tables WHERE table_number = '7' LIMIT 1), 'ORD-000004', 'QR', 'SERVED', 3, 3597, 296, 3893, now() - interval '45 minutes'),
('650e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440001', NULL, 'ORD-000005', 'COUNTER', 'NEW', 1, 1048, 86, 1134, now() - interval '2 minutes'),
('650e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440001', (SELECT id FROM public.tables WHERE table_number = '9' LIMIT 1), 'ORD-000006', 'QR', 'PREPARING', 2, 2098, 172, 2270, now() - interval '12 minutes'),
('650e8400-e29b-41d4-a716-446655440006', '550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440001', (SELECT id FROM public.tables WHERE table_number = '2' LIMIT 1), 'ORD-000007', 'QR', 'READY', 2, 1698, 139, 1837, now() - interval '30 minutes'),
('650e8400-e29b-41d4-a716-446655440007', '550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440001', (SELECT id FROM public.tables WHERE table_number = '4' LIMIT 1), 'ORD-000008', 'QR', 'SERVED', 1, 1948, 160, 2108, now() - interval '1 hour'),
('650e8400-e29b-41d4-a716-446655440008', '550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440001', NULL, 'ORD-000009', 'COUNTER', 'NEW', 1, 648, 53, 701, now() - interval '1 minute'),
('650e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440000', '550e8400-e29b-41d4-a716-446655440001', (SELECT id FROM public.tables WHERE table_number = '6' LIMIT 1), 'ORD-000010', 'QR', 'PREPARING', 3, 2797, 230, 3027, now() - interval '8 minutes');

-- Insert order items for the demo orders
INSERT INTO public.order_items (order_id, item_id, quantity, name_snapshot, price_snapshot_cents) VALUES
-- Order 1
('650e8400-e29b-41d4-a716-446655440000', (SELECT id FROM public.items WHERE name = 'Buffalo Wings' LIMIT 1), 1, 'Buffalo Wings', 1299),
('650e8400-e29b-41d4-a716-446655440000', (SELECT id FROM public.items WHERE name = 'Classic Burger' LIMIT 1), 1, 'Classic Burger', 1599),
-- Order 2
('650e8400-e29b-41d4-a716-446655440001', (SELECT id FROM public.items WHERE name = 'Fish and Chips' LIMIT 1), 2, 'Fish and Chips', 1799),
('650e8400-e29b-41d4-a716-446655440001', (SELECT id FROM public.items WHERE name = 'Mozzarella Sticks' LIMIT 1), 1, 'Mozzarella Sticks', 899),
-- Order 3
('650e8400-e29b-41d4-a716-446655440002', (SELECT id FROM public.items WHERE name = 'Classic Burger' LIMIT 1), 1, 'Classic Burger', 1599),
-- Order 4
('650e8400-e29b-41d4-a716-446655440003', (SELECT id FROM public.items WHERE name = 'Chicken Caesar Salad' LIMIT 1), 2, 'Chicken Caesar Salad', 1399),
('650e8400-e29b-41d4-a716-446655440003', (SELECT id FROM public.items WHERE name = 'Chocolate Cake' LIMIT 1), 1, 'Chocolate Cake', 699),
('650e8400-e29b-41d4-a716-446655440003', (SELECT id FROM public.items WHERE name = 'Coffee' LIMIT 1), 1, 'Coffee', 349),
-- Order 5
('650e8400-e29b-41d4-a716-446655440004', (SELECT id FROM public.items WHERE name = 'Chocolate Cake' LIMIT 1), 1, 'Chocolate Cake', 699),
('650e8400-e29b-41d4-a716-446655440004', (SELECT id FROM public.items WHERE name = 'Coffee' LIMIT 1), 1, 'Coffee', 349),
-- Order 6
('650e8400-e29b-41d4-a716-446655440005', (SELECT id FROM public.items WHERE name = 'Fish and Chips' LIMIT 1), 1, 'Fish and Chips', 1799),
('650e8400-e29b-41d4-a716-446655440005', (SELECT id FROM public.items WHERE name = 'Coca Cola' LIMIT 1), 1, 'Coca Cola', 299),
-- Order 7
('650e8400-e29b-41d4-a716-446655440006', (SELECT id FROM public.items WHERE name = 'Chicken Caesar Salad' LIMIT 1), 1, 'Chicken Caesar Salad', 1399),
('650e8400-e29b-41d4-a716-446655440006', (SELECT id FROM public.items WHERE name = 'Coca Cola' LIMIT 1), 1, 'Coca Cola', 299),
-- Order 8
('650e8400-e29b-41d4-a716-446655440007', (SELECT id FROM public.items WHERE name = 'Classic Burger' LIMIT 1), 1, 'Classic Burger', 1599),
('650e8400-e29b-41d4-a716-446655440007', (SELECT id FROM public.items WHERE name = 'Coffee' LIMIT 1), 1, 'Coffee', 349),
-- Order 9
('650e8400-e29b-41d4-a716-446655440008', (SELECT id FROM public.items WHERE name = 'Chocolate Cake' LIMIT 1), 1, 'Chocolate Cake', 699),
-- Order 10
('650e8400-e29b-41d4-a716-446655440009', (SELECT id FROM public.items WHERE name = 'Buffalo Wings' LIMIT 1), 1, 'Buffalo Wings', 1299),
('650e8400-e29b-41d4-a716-446655440009', (SELECT id FROM public.items WHERE name = 'Classic Burger' LIMIT 1), 1, 'Classic Burger', 1599);

-- Insert demo payments
INSERT INTO public.payments (order_id, method, amount_cents, status) VALUES
('650e8400-e29b-41d4-a716-446655440000', 'CARD', 3136, 'PAID'),
('650e8400-e29b-41d4-a716-446655440001', 'CARD', 4867, 'PAID'),
('650e8400-e29b-41d4-a716-446655440002', 'CASH', 1730, 'PAID'),
('650e8400-e29b-41d4-a716-446655440003', 'CARD', 3893, 'PAID'),
('650e8400-e29b-41d4-a716-446655440004', 'CASH', 1134, 'PAID'),
('650e8400-e29b-41d4-a716-446655440005', 'CARD', 2270, 'PAID'),
('650e8400-e29b-41d4-a716-446655440006', 'CARD', 1837, 'PAID'),
('650e8400-e29b-41d4-a716-446655440007', 'CASH', 2108, 'PAID'),
('650e8400-e29b-41d4-a716-446655440008', 'CASH', 701, 'PAID'),
('650e8400-e29b-41d4-a716-446655440009', 'CARD', 3027, 'PAID');