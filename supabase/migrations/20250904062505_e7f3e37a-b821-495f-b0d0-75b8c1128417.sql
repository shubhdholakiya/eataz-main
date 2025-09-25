-- Add unique constraint on subdomain to prevent conflicts
-- This ensures no two restaurants can have the same subdomain
ALTER TABLE public.restaurants 
ADD CONSTRAINT restaurants_subdomain_unique UNIQUE (subdomain);

-- Create an index for better performance on demo expiration queries
CREATE INDEX idx_restaurants_demo_expires_at ON public.restaurants (demo_expires_at) WHERE is_demo = true;