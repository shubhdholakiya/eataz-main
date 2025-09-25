-- Add sample categories and menu items for existing restaurants
-- First check if categories exist, if not add them

-- Insert sample categories only if they don't exist for each restaurant
DO $$ 
DECLARE
    restaurant_rec RECORD;
    category_names text[] := ARRAY['Appetizers', 'Main Courses', 'Beverages', 'Desserts'];
    category_name text;
    sort_order_val int;
    category_id uuid;
BEGIN
    -- Loop through all active restaurants
    FOR restaurant_rec IN SELECT id FROM public.restaurants WHERE is_active = true LOOP
        -- Loop through category names
        FOR i IN 1..array_length(category_names, 1) LOOP
            category_name := category_names[i];
            sort_order_val := i;
            
            -- Check if category exists, if not insert it
            SELECT id INTO category_id 
            FROM public.categories 
            WHERE restaurant_id = restaurant_rec.id AND name = category_name;
            
            IF category_id IS NULL THEN
                INSERT INTO public.categories (restaurant_id, name, sort_order)
                VALUES (restaurant_rec.id, category_name, sort_order_val)
                RETURNING id INTO category_id;
            END IF;
            
            -- Add sample items for each category if they don't exist
            IF category_name = 'Appetizers' THEN
                -- Insert appetizer items if they don't exist
                INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
                SELECT restaurant_rec.id, category_id, 'Garlic Bread', 'Fresh baked bread with garlic butter and herbs', 899, 10, true
                WHERE NOT EXISTS (SELECT 1 FROM public.items WHERE restaurant_id = restaurant_rec.id AND name = 'Garlic Bread');
                
                INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
                SELECT restaurant_rec.id, category_id, 'Caesar Salad', 'Crisp romaine lettuce with parmesan, croutons, and caesar dressing', 1299, 8, true
                WHERE NOT EXISTS (SELECT 1 FROM public.items WHERE restaurant_id = restaurant_rec.id AND name = 'Caesar Salad');
                
                INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
                SELECT restaurant_rec.id, category_id, 'Bruschetta', 'Toasted bread topped with fresh tomatoes, basil, and balsamic glaze', 1099, 12, true
                WHERE NOT EXISTS (SELECT 1 FROM public.items WHERE restaurant_id = restaurant_rec.id AND name = 'Bruschetta');
                
            ELSIF category_name = 'Main Courses' THEN
                -- Insert main course items
                INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
                SELECT restaurant_rec.id, category_id, 'Margherita Pizza', 'Fresh mozzarella, tomatoes, basil, and olive oil on wood-fired crust', 1899, 15, true
                WHERE NOT EXISTS (SELECT 1 FROM public.items WHERE restaurant_id = restaurant_rec.id AND name = 'Margherita Pizza');
                
                INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
                SELECT restaurant_rec.id, category_id, 'Grilled Salmon', 'Atlantic salmon with lemon herb seasoning and seasonal vegetables', 2499, 18, true
                WHERE NOT EXISTS (SELECT 1 FROM public.items WHERE restaurant_id = restaurant_rec.id AND name = 'Grilled Salmon');
                
                INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
                SELECT restaurant_rec.id, category_id, 'Chicken Alfredo', 'Creamy alfredo sauce with grilled chicken over fresh fettuccine', 2199, 20, true
                WHERE NOT EXISTS (SELECT 1 FROM public.items WHERE restaurant_id = restaurant_rec.id AND name = 'Chicken Alfredo');
                
            ELSIF category_name = 'Beverages' THEN
                -- Insert beverage items
                INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
                SELECT restaurant_rec.id, category_id, 'Fresh Coffee', 'House blend coffee, freshly brewed', 399, 3, true
                WHERE NOT EXISTS (SELECT 1 FROM public.items WHERE restaurant_id = restaurant_rec.id AND name = 'Fresh Coffee');
                
                INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
                SELECT restaurant_rec.id, category_id, 'Fresh Orange Juice', 'Freshly squeezed orange juice', 499, 2, true
                WHERE NOT EXISTS (SELECT 1 FROM public.items WHERE restaurant_id = restaurant_rec.id AND name = 'Fresh Orange Juice');
                
            ELSIF category_name = 'Desserts' THEN
                -- Insert dessert items
                INSERT INTO public.items (restaurant_id, category_id, name, description, price_cents, prep_minutes, is_available)
                SELECT restaurant_rec.id, category_id, 'Chocolate Cake', 'Rich chocolate cake with vanilla ice cream', 899, 5, true
                WHERE NOT EXISTS (SELECT 1 FROM public.items WHERE restaurant_id = restaurant_rec.id AND name = 'Chocolate Cake');
                
            END IF;
        END LOOP;
    END LOOP;
END $$;