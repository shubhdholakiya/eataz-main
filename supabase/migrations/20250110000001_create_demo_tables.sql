-- Demo Tables Migration
-- Creates separate demo tables for isolated demo functionality

-- Demo Restaurants
CREATE TABLE demo_restaurants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '24 hours'),
    time_zone TEXT DEFAULT 'UTC',
    currency TEXT DEFAULT 'usd',
    tax_rate_pct DECIMAL(5,2) DEFAULT 8.5,
    service_charge_pct DECIMAL(5,2) DEFAULT 0.0,
    branding_json JSONB DEFAULT '{}',
    settings_json JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true
);

-- Demo Locations  
CREATE TABLE demo_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    demo_restaurant_id UUID NOT NULL REFERENCES demo_restaurants(id) ON DELETE CASCADE,
    name TEXT NOT NULL DEFAULT 'Main Location',
    address TEXT,
    phone TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Demo Tables
CREATE TABLE demo_tables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    demo_restaurant_id UUID NOT NULL REFERENCES demo_restaurants(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES demo_locations(id) ON DELETE CASCADE,
    table_number TEXT NOT NULL,
    qr_slug TEXT NOT NULL UNIQUE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(demo_restaurant_id, table_number)
);

-- Demo Menu Categories
CREATE TABLE demo_menu_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    demo_restaurant_id UUID NOT NULL REFERENCES demo_restaurants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Demo Menu Items
CREATE TABLE demo_menu_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    demo_restaurant_id UUID NOT NULL REFERENCES demo_restaurants(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES demo_menu_categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
    image_url TEXT,
    is_available BOOLEAN DEFAULT true,
    prep_minutes INTEGER,
    modifiers_json JSONB DEFAULT '[]',
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Demo Orders
CREATE TYPE demo_order_status AS ENUM ('NEW', 'PREPARING', 'READY', 'SERVED', 'CANCELED');
CREATE TYPE demo_payment_method AS ENUM ('CARD_TEST', 'CASH_MOCK');
CREATE TYPE demo_payment_status AS ENUM ('UNPAID', 'PAID', 'REFUNDED');

CREATE TABLE demo_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    demo_restaurant_id UUID NOT NULL REFERENCES demo_restaurants(id) ON DELETE CASCADE,
    table_id UUID REFERENCES demo_tables(id) ON DELETE SET NULL,
    location_id UUID NOT NULL REFERENCES demo_locations(id) ON DELETE CASCADE,
    order_code TEXT NOT NULL UNIQUE,
    status demo_order_status DEFAULT 'NEW',
    guest_count INTEGER DEFAULT 1 CHECK (guest_count > 0),
    subtotal_cents INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_cents >= 0),
    tax_cents INTEGER NOT NULL DEFAULT 0 CHECK (tax_cents >= 0),
    service_charge_cents INTEGER NOT NULL DEFAULT 0 CHECK (service_charge_cents >= 0),
    tip_cents INTEGER NOT NULL DEFAULT 0 CHECK (tip_cents >= 0),
    total_cents INTEGER NOT NULL DEFAULT 0 CHECK (total_cents >= 0),
    notes TEXT,
    payment_method demo_payment_method,
    payment_status demo_payment_status DEFAULT 'UNPAID',
    public_tracking_code TEXT NOT NULL UNIQUE,
    source TEXT DEFAULT 'QR', -- QR, COUNTER, etc.
    placed_at TIMESTAMPTZ DEFAULT NOW(),
    prepared_at TIMESTAMPTZ,
    ready_at TIMESTAMPTZ,
    served_at TIMESTAMPTZ,
    canceled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Demo Order Items
CREATE TABLE demo_order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES demo_orders(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES demo_menu_items(id) ON DELETE RESTRICT,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    price_snapshot_cents INTEGER NOT NULL CHECK (price_snapshot_cents >= 0),
    name_snapshot TEXT NOT NULL,
    notes TEXT,
    modifiers_json JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Demo Payments
CREATE TYPE demo_payment_provider AS ENUM ('STRIPE_TEST', 'CASH_MOCK');

CREATE TABLE demo_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES demo_orders(id) ON DELETE CASCADE,
    provider demo_payment_provider NOT NULL,
    provider_ref TEXT, -- Stripe PaymentIntent ID, etc.
    amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
    status demo_payment_status DEFAULT 'UNPAID',
    metadata_json JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Demo Events (for audit/telemetry)
CREATE TABLE demo_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    demo_restaurant_id UUID NOT NULL REFERENCES demo_restaurants(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    event_data JSONB DEFAULT '{}',
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_demo_restaurants_slug ON demo_restaurants(slug);
CREATE INDEX idx_demo_restaurants_expires_at ON demo_restaurants(expires_at);
CREATE INDEX idx_demo_locations_restaurant ON demo_locations(demo_restaurant_id);
CREATE INDEX idx_demo_tables_restaurant ON demo_tables(demo_restaurant_id);
CREATE INDEX idx_demo_tables_qr_slug ON demo_tables(qr_slug);
CREATE INDEX idx_demo_menu_categories_restaurant ON demo_menu_categories(demo_restaurant_id);
CREATE INDEX idx_demo_menu_items_restaurant ON demo_menu_items(demo_restaurant_id);
CREATE INDEX idx_demo_menu_items_category ON demo_menu_items(category_id);
CREATE INDEX idx_demo_orders_restaurant ON demo_orders(demo_restaurant_id);
CREATE INDEX idx_demo_orders_status_created ON demo_orders(status, created_at);
CREATE INDEX idx_demo_orders_tracking_code ON demo_orders(public_tracking_code);
CREATE INDEX idx_demo_order_items_order ON demo_order_items(order_id);
CREATE INDEX idx_demo_payments_order ON demo_payments(order_id);
CREATE INDEX idx_demo_events_restaurant ON demo_events(demo_restaurant_id);

-- Functions for maintenance
CREATE OR REPLACE FUNCTION update_demo_order_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_demo_payment_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers
CREATE TRIGGER demo_orders_updated_at 
    BEFORE UPDATE ON demo_orders 
    FOR EACH ROW EXECUTE FUNCTION update_demo_order_updated_at();

CREATE TRIGGER demo_payments_updated_at 
    BEFORE UPDATE ON demo_payments 
    FOR EACH ROW EXECUTE FUNCTION update_demo_payment_updated_at();

-- Generate unique order codes
CREATE OR REPLACE FUNCTION generate_demo_order_code()
RETURNS TEXT AS $$
DECLARE
    code TEXT;
    exists BOOLEAN;
BEGIN
    LOOP
        -- Generate 4-digit random code
        code := 'D' || LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
        
        -- Check if it exists
        SELECT EXISTS(SELECT 1 FROM demo_orders WHERE order_code = code) INTO exists;
        
        -- Exit loop if unique
        IF NOT exists THEN
            EXIT;
        END IF;
    END LOOP;
    
    RETURN code;
END;
$$ LANGUAGE plpgsql;

-- Generate unique public tracking codes
CREATE OR REPLACE FUNCTION generate_demo_tracking_code()
RETURNS TEXT AS $$
DECLARE
    code TEXT;
    exists BOOLEAN;
BEGIN
    LOOP
        -- Generate 8-character random code
        code := ENCODE(gen_random_bytes(4), 'hex');
        
        -- Check if it exists
        SELECT EXISTS(SELECT 1 FROM demo_orders WHERE public_tracking_code = code) INTO exists;
        
        -- Exit loop if unique
        IF NOT exists THEN
            EXIT;
        END IF;
    END LOOP;
    
    RETURN code;
END;
$$ LANGUAGE plpgsql;

-- Set default values for order codes and tracking codes
ALTER TABLE demo_orders 
    ALTER COLUMN order_code SET DEFAULT generate_demo_order_code(),
    ALTER COLUMN public_tracking_code SET DEFAULT generate_demo_tracking_code();

-- RLS Policies
ALTER TABLE demo_restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_events ENABLE ROW LEVEL SECURITY;

-- RLS Policies for demo access via JWT
-- These will be refined when we implement the JWT system

-- Allow access based on demo_restaurant_id from JWT context
CREATE POLICY "Demo restaurant access" ON demo_restaurants
    FOR ALL USING (
        id::text = current_setting('request.demo_restaurant_id', true)
        OR current_setting('request.jwt.role', true) = 'service_role'
    );

CREATE POLICY "Demo locations access" ON demo_locations
    FOR ALL USING (
        demo_restaurant_id::text = current_setting('request.demo_restaurant_id', true)
        OR current_setting('request.jwt.role', true) = 'service_role'
    );

CREATE POLICY "Demo tables access" ON demo_tables
    FOR ALL USING (
        demo_restaurant_id::text = current_setting('request.demo_restaurant_id', true)
        OR current_setting('request.jwt.role', true) = 'service_role'
    );

CREATE POLICY "Demo menu categories access" ON demo_menu_categories
    FOR ALL USING (
        demo_restaurant_id::text = current_setting('request.demo_restaurant_id', true)
        OR current_setting('request.jwt.role', true) = 'service_role'
    );

CREATE POLICY "Demo menu items access" ON demo_menu_items
    FOR ALL USING (
        demo_restaurant_id::text = current_setting('request.demo_restaurant_id', true)
        OR current_setting('request.jwt.role', true) = 'service_role'
    );

CREATE POLICY "Demo orders access" ON demo_orders
    FOR ALL USING (
        demo_restaurant_id::text = current_setting('request.demo_restaurant_id', true)
        OR current_setting('request.jwt.role', true) = 'service_role'
    );

CREATE POLICY "Demo order items access" ON demo_order_items
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM demo_orders 
            WHERE demo_orders.id = demo_order_items.order_id 
            AND demo_orders.demo_restaurant_id::text = current_setting('request.demo_restaurant_id', true)
        )
        OR current_setting('request.jwt.role', true) = 'service_role'
    );

CREATE POLICY "Demo payments access" ON demo_payments
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM demo_orders 
            WHERE demo_orders.id = demo_payments.order_id 
            AND demo_orders.demo_restaurant_id::text = current_setting('request.demo_restaurant_id', true)
        )
        OR current_setting('request.jwt.role', true) = 'service_role'
    );

CREATE POLICY "Demo events access" ON demo_events
    FOR ALL USING (
        demo_restaurant_id::text = current_setting('request.demo_restaurant_id', true)
        OR current_setting('request.jwt.role', true) = 'service_role'
    );

-- Public read access for order tracking
CREATE POLICY "Public demo order tracking" ON demo_orders
    FOR SELECT USING (
        public_tracking_code = current_setting('request.public_tracking_code', true)
    );

CREATE POLICY "Public demo order items tracking" ON demo_order_items
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM demo_orders 
            WHERE demo_orders.id = demo_order_items.order_id 
            AND demo_orders.public_tracking_code = current_setting('request.public_tracking_code', true)
        )
    );

-- Comments for documentation
COMMENT ON TABLE demo_restaurants IS 'Temporary demo restaurant instances with 24h expiration';
COMMENT ON TABLE demo_orders IS 'Demo orders with test payments and mock fulfillment';
COMMENT ON COLUMN demo_orders.order_code IS 'Short display code for kitchen (e.g., D1234)';
COMMENT ON COLUMN demo_orders.public_tracking_code IS 'Public code for customer order tracking';
