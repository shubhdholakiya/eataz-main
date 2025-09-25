-- Fix the cron syntax by using proper schema qualification
-- First, let's enable the extensions properly
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Now schedule the cleanup job using the proper syntax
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

-- Clean up any existing orphaned demo restaurants  
DELETE FROM public.restaurants 
WHERE is_demo = true 
AND demo_expires_at < now();

-- Verify the cron job was created
SELECT jobname, schedule, active FROM cron.job;