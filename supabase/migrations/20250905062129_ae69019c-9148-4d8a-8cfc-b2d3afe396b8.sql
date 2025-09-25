-- Enable pg_cron extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Enable pg_net extension for HTTP requests if not already enabled  
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule the demo-cleanup-cron function to run every hour
SELECT cron.schedule(
  'demo-cleanup-hourly',
  '0 * * * *', -- Every hour at minute 0
  $$
  SELECT
    net.http_post(
        url:='https://vkigavtsfdoehlwbovzi.supabase.co/functions/v1/demo-cleanup-cron',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZraWdhdnRzZmRvZWhsd2JvdnppIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTY3NDQyODMsImV4cCI6MjA3MjMyMDI4M30.gWMYPqp9AT7sfYEw8bPgylh1IRDvQlB3cKF_W4pvvGw"}'::jsonb,
        body:='{"scheduled": true}'::jsonb
    ) as request_id;
  $$
);

-- Clean up any existing orphaned demo restaurants that should have been cleaned up
-- This is a one-time cleanup for the current orphaned data
DELETE FROM public.restaurants 
WHERE is_demo = true 
AND demo_expires_at < now() 
AND id NOT IN (
  SELECT DISTINCT restaurant_id 
  FROM public.orders 
  WHERE restaurant_id IS NOT NULL
);

-- Show the scheduled cron jobs to verify it was created
SELECT * FROM cron.job;