-- Update get_current_user_restaurant_id function to handle demo tokens from headers
CREATE OR REPLACE FUNCTION public.get_current_user_restaurant_id()
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  -- First try to get restaurant_id from staff table (authenticated users)
  SELECT restaurant_id 
  FROM public.staff 
  WHERE auth_user_id = auth.uid() AND is_active = true
  
  UNION
  
  -- If no staff record, check for demo session using header token
  SELECT ds.restaurant_id
  FROM public.demo_sessions ds
  JOIN public.restaurants r ON ds.restaurant_id = r.id
  WHERE ds.demo_token = COALESCE(
    current_setting('request.headers', true)::json->>'x-demo-token',
    current_setting('request.jwt.claims', true)::json->>'demo_token',
    current_setting('demo.token', true)
  )
  AND r.is_demo = true
  AND r.demo_expires_at > now()
  
  LIMIT 1;
$function$;