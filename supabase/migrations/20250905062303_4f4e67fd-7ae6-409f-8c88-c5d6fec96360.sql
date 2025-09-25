-- Fix security warning: Move extensions to a dedicated schema instead of public
CREATE SCHEMA IF NOT EXISTS extensions;

-- Move pg_cron to extensions schema (if it exists in public)
DROP EXTENSION IF EXISTS pg_cron CASCADE;
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;

-- Move pg_net to extensions schema (if it exists in public)  
DROP EXTENSION IF EXISTS pg_net CASCADE;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Recreate the cron job with the correct schema reference
SELECT extensions.cron.schedule(
  'demo-cleanup-hourly',
  '0 * * * *', -- Every hour at minute 0
  $$
  SELECT
    extensions.net.http_post(
        url:='https://vkigavtsfdoehlwbovzi.supabase.co/functions/v1/demo-cleanup-cron',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZraWdhdnRzZmRvZWhsd2JvdnppIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTY3NDQyODMsImV4cCI6MjA3MjMyMDI4M30.gWMYPqp9AT7sfYEw8bPgylh1IRDvQlB3cKF_W4pvvGw"}'::jsonb,
        body:='{"scheduled": true}'::jsonb
    ) as request_id;
  $$
);

-- Verify cron job exists
SELECT * FROM extensions.cron.job;