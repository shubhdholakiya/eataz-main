-- Add conversion tracking columns to demo_restaurants table
ALTER TABLE public.demo_restaurants 
ADD COLUMN IF NOT EXISTS converted_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS converted_to_restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE SET NULL;

-- Add index for better performance
CREATE INDEX IF NOT EXISTS idx_demo_restaurants_converted 
ON public.demo_restaurants (converted_at, converted_to_restaurant_id);

-- Add index for demo token lookups
CREATE INDEX IF NOT EXISTS idx_demo_restaurants_demo_token 
ON public.demo_restaurants (demo_token) WHERE demo_token IS NOT NULL;
