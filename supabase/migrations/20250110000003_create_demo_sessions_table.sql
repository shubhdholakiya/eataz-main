-- Create demo_sessions table for real 24-hour demo tracking
CREATE TABLE IF NOT EXISTS public.demo_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  demo_token TEXT UNIQUE NOT NULL,
  restaurant_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_active BOOLEAN DEFAULT true,
  last_activity_at TIMESTAMPTZ DEFAULT now()
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_demo_sessions_token ON public.demo_sessions (demo_token);
CREATE INDEX IF NOT EXISTS idx_demo_sessions_expires_at ON public.demo_sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_demo_sessions_active ON public.demo_sessions (is_active, expires_at);

-- Enable RLS
ALTER TABLE public.demo_sessions ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Anyone can read/write demo sessions (since they're temporary and not sensitive)
CREATE POLICY "Anyone can manage demo sessions" 
ON public.demo_sessions 
FOR ALL 
USING (true);

-- Function to clean up expired demo sessions (for cron job)
CREATE OR REPLACE FUNCTION public.cleanup_expired_demo_sessions()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  -- Delete expired sessions
  DELETE FROM public.demo_sessions 
  WHERE expires_at < now() OR (created_at < now() - INTERVAL '25 hours');
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  
  -- Log the cleanup
  RAISE NOTICE 'Cleaned up % expired demo sessions', deleted_count;
  
  RETURN deleted_count;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.cleanup_expired_demo_sessions() TO postgres, service_role;
