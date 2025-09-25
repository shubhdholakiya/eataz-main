-- Add sample menu items for each category
-- Appetizers
INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
SELECT 
  c.restaurant_id,
  c.id,
  'Garlic Bread',
  'Fresh baked bread with garlic butter and herbs',
  899,
  10,
  true
FROM public.categories c
WHERE c.name = 'Appetizers'
  AND NOT EXISTS (
    SELECT 1 FROM public.items i 
    WHERE i.category_id = c.id AND i.name = 'Garlic Bread'
  );

INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
SELECT 
  c.restaurant_id,
  c.id,
  'Caesar Salad',
  'Crisp romaine lettuce with parmesan, croutons, and caesar dressing',
  1299,
  8,
  true
FROM public.categories c
WHERE c.name = 'Appetizers'
  AND NOT EXISTS (
    SELECT 1 FROM public.items i 
    WHERE i.category_id = c.id AND i.name = 'Caesar Salad'
  );

-- Main Courses
INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
SELECT 
  c.restaurant_id,
  c.id,
  'Margherita Pizza',
  'Fresh mozzarella, tomatoes, basil, and olive oil on wood-fired crust',
  1899,
  15,
  true
FROM public.categories c
WHERE c.name = 'Main Courses'
  AND NOT EXISTS (
    SELECT 1 FROM public.items i 
    WHERE i.category_id = c.id AND i.name = 'Margherita Pizza'
  );

INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
SELECT 
  c.restaurant_id,
  c.id,
  'Grilled Salmon',
  'Atlantic salmon with lemon herb seasoning and seasonal vegetables',
  2499,
  18,
  true
FROM public.categories c
WHERE c.name = 'Main Courses'
  AND NOT EXISTS (
    SELECT 1 FROM public.items i 
    WHERE i.category_id = c.id AND i.name = 'Grilled Salmon'
  );

-- Beverages
INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
SELECT 
  c.restaurant_id,
  c.id,
  'Fresh Coffee',
  'House blend coffee, freshly brewed',
  399,
  3,
  true
FROM public.categories c
WHERE c.name = 'Beverages'
  AND NOT EXISTS (
    SELECT 1 FROM public.items i 
    WHERE i.category_id = c.id AND i.name = 'Fresh Coffee'
  );