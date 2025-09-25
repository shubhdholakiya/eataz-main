-- Add sample categories and menu items for existing restaurants
-- This will help populate the menu with real data

-- First, check if categories already exist to avoid duplicates
INSERT INTO public.categories (restaurant_id, name, sort_order)
SELECT 
  r.id,
  'Appetizers',
  1
FROM public.restaurants r
WHERE r.is_active = true
  AND NOT EXISTS (
    SELECT 1 FROM public.categories c 
    WHERE c.restaurant_id = r.id AND c.name = 'Appetizers'
  );

INSERT INTO public.categories (restaurant_id, name, sort_order)
SELECT 
  r.id,
  'Main Courses',
  2
FROM public.restaurants r
WHERE r.is_active = true
  AND NOT EXISTS (
    SELECT 1 FROM public.categories c 
    WHERE c.restaurant_id = r.id AND c.name = 'Main Courses'
  );

INSERT INTO public.categories (restaurant_id, name, sort_order)
SELECT 
  r.id,
  'Beverages',
  3
FROM public.restaurants r
WHERE r.is_active = true
  AND NOT EXISTS (
    SELECT 1 FROM public.categories c 
    WHERE c.restaurant_id = r.id AND c.name = 'Beverages'
  );

INSERT INTO public.categories (restaurant_id, name, sort_order)
SELECT 
  r.id,
  'Desserts',
  4
FROM public.restaurants r
WHERE r.is_active = true
  AND NOT EXISTS (
    SELECT 1 FROM public.categories c 
    WHERE c.restaurant_id = r.id AND c.name = 'Desserts'
  );