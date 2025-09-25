-- Add demo-related columns to restaurants table
ALTER TABLE public.restaurants 
ADD COLUMN is_demo boolean DEFAULT false NOT NULL,
ADD COLUMN demo_expires_at timestamptz,
ADD COLUMN demo_token text UNIQUE,
ADD COLUMN demo_origin_ip text,
ADD COLUMN converted_at timestamptz;

-- Create demo_sessions table for tracking anonymous sessions
CREATE TABLE public.demo_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  demo_token text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  last_seen_at timestamptz DEFAULT now() NOT NULL,
  user_agent text,
  ip_address text
);

-- Create index on demo_token for fast lookups
CREATE INDEX idx_demo_sessions_token ON public.demo_sessions(demo_token);
CREATE INDEX idx_restaurants_demo_token ON public.restaurants(demo_token);

-- Enable RLS on demo_sessions (service role only)
ALTER TABLE public.demo_sessions ENABLE ROW LEVEL SECURITY;

-- Service role can manage demo sessions
CREATE POLICY "Service role can manage demo sessions" 
ON public.demo_sessions 
FOR ALL 
USING (true);