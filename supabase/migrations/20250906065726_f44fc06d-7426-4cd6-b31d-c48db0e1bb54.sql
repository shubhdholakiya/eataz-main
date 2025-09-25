-- Add sample categories and menu items for existing restaurants
-- This will help populate the menu with real data

-- Add sample categories for all existing active restaurants
INSERT INTO public.categories (restaurant_id, name, sort_order)
SELECT 
  r.id,
  unnest(ARRAY['Appetizers', 'Main Courses', 'Beverages', 'Desserts']),
  unnest(ARRAY[1, 2, 3, 4])
FROM public.restaurants r
WHERE r.is_active = true
ON CONFLICT (restaurant_id, name) DO NOTHING;

-- Add sample menu items
WITH restaurant_categories AS (
  SELECT 
    c.id as category_id,
    c.restaurant_id,
    c.name as category_name
  FROM public.categories c
  WHERE c.name IN ('Appetizers', 'Main Courses', 'Beverages', 'Desserts')
),
sample_items AS (
  SELECT 
    rc.category_id,
    rc.restaurant_id,
    item_data.name,
    item_data.description,
    item_data.price_cents,
    item_data.prep_minutes
  FROM restaurant_categories rc
  CROSS JOIN LATERAL (
    VALUES 
      -- Appetizers
      ('Garlic Bread', 'Fresh baked bread with garlic butter and herbs', 899, 10),
      ('Caesar Salad', 'Crisp romaine lettuce with parmesan, croutons, and caesar dressing', 1299, 8),
      ('Bruschetta', 'Toasted bread topped with fresh tomatoes, basil, and balsamic glaze', 1099, 12)
  ) AS item_data(name, description, price_cents, prep_minutes)
  WHERE rc.category_name = 'Appetizers'
  
  UNION ALL
  
  SELECT 
    rc.category_id,
    rc.restaurant_id,
    item_data.name,
    item_data.description,
    item_data.price_cents,
    item_data.prep_minutes
  FROM restaurant_categories rc
  CROSS JOIN LATERAL (
    VALUES 
      -- Main Courses
      ('Margherita Pizza', 'Fresh mozzarella, tomatoes, basil, and olive oil on wood-fired crust', 1899, 15),
      ('Grilled Salmon', 'Atlantic salmon with lemon herb seasoning and seasonal vegetables', 2499, 18),
      ('Chicken Alfredo', 'Creamy alfredo sauce with grilled chicken over fresh fettuccine', 2199, 20),
      ('Beef Burger', 'Angus beef patty with lettuce, tomato, cheese, and crispy fries', 1699, 15)
  ) AS item_data(name, description, price_cents, prep_minutes)
  WHERE rc.category_name = 'Main Courses'
  
  UNION ALL
  
  SELECT 
    rc.category_id,
    rc.restaurant_id,
    item_data.name,
    item_data.description,
    item_data.price_cents,
    item_data.prep_minutes
  FROM restaurant_categories rc
  CROSS JOIN LATERAL (
    VALUES 
      -- Beverages
      ('Fresh Coffee', 'House blend coffee, freshly brewed', 399, 3),
      ('Fresh Orange Juice', 'Freshly squeezed orange juice', 499, 2),
      ('Sparkling Water', 'Premium sparkling water with lemon', 299, 1)
  ) AS item_data(name, description, price_cents, prep_minutes)
  WHERE rc.category_name = 'Beverages'
  
  UNION ALL
  
  SELECT 
    rc.category_id,
    rc.restaurant_id,
    item_data.name,
    item_data.description,
    item_data.price_cents,
    item_data.prep_minutes
  FROM restaurant_categories rc
  CROSS JOIN LATERAL (
    VALUES 
      -- Desserts
      ('Chocolate Cake', 'Rich chocolate cake with vanilla ice cream', 899, 5),
      ('Tiramisu', 'Classic Italian dessert with espresso and mascarpone', 999, 3)
  ) AS item_data(name, description, price_cents, prep_minutes)
  WHERE rc.category_name = 'Desserts'
)
INSERT INTO public.items (
  restaurant_id, 
  category_id, 
  name, 
  description, 
  price_cents, 
  prep_minutes, 
  is_available
)
SELECT 
  restaurant_id,
  category_id,
  name,
  description,
  price_cents,
  prep_minutes,
  true
FROM sample_items
ON CONFLICT DO NOTHING;