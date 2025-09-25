# Authentication Troubleshooting Guide

## Issues Identified

Based on your report of:
1. **No email confirmation received after account creation**
2. **Cannot see login/signup tables in Supabase**

## Diagnostic Tools Created

I've created comprehensive diagnostic tools to help identify and fix these issues:

### 1. Auth Diagnostic Page
- **URL**: `http://localhost:8080/auth-diagnostic`
- **Purpose**: Comprehensive authentication system check
- **Features**:
  - Tests Supabase connection
  - Checks auth tables accessibility
  - Counts registered users
  - Tests current user session
  - Tests email signup flow
  - Tests OAuth flows
  - Shows project configuration

### 2. Auth Diagnostic Utility
- **File**: `src/utils/authDiagnostic.ts`
- **Purpose**: Programmatic authentication testing
- **Usage**: Can be imported and used in other components

## Common Issues & Solutions

### Issue 1: No Email Confirmation

**Possible Causes:**
1. **SMTP Not Configured**: Supabase needs SMTP settings to send emails
2. **Email Templates Not Set**: Default templates might be disabled
3. **Site URL Mismatch**: Redirect URLs don't match your domain
4. **Spam Folder**: Emails going to spam

**Solutions:**

#### A. Check Supabase Dashboard Settings
1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Navigate to **Authentication** → **Settings**
3. Check **Site URL**: Should be `http://localhost:8080` for development
4. Check **Redirect URLs**: Should include `http://localhost:8080/auth/callback`

#### B. Configure Email Templates
1. Go to **Authentication** → **Email Templates**
2. Enable **Confirm signup** template
3. Customize the template if needed
4. Ensure **Enable email confirmations** is turned ON

#### C. Configure SMTP (If using custom SMTP)
1. Go to **Authentication** → **Settings** → **SMTP Settings**
2. Configure your SMTP provider (Gmail, SendGrid, etc.)
3. Test the configuration

#### D. Check Email Settings
```sql
-- Run this in Supabase SQL Editor to check auth settings
SELECT * FROM auth.config;
```

### Issue 2: Missing Auth Tables

**Important**: The `auth.users` table is **NOT visible** in the main Supabase dashboard. This is normal behavior.

**How to Access Auth Tables:**

#### A. Using SQL Editor
1. Go to Supabase Dashboard → **SQL Editor**
2. Run this query:
```sql
SELECT * FROM auth.users;
```

#### B. Check if Users Exist
```sql
-- Count total users
SELECT COUNT(*) FROM auth.users;

-- List all users with their confirmation status
SELECT 
  id,
  email,
  email_confirmed_at,
  created_at,
  last_sign_in_at
FROM auth.users
ORDER BY created_at DESC;
```

#### C. Check User Confirmation Status
```sql
-- Find unconfirmed users
SELECT 
  email,
  email_confirmed_at,
  created_at
FROM auth.users 
WHERE email_confirmed_at IS NULL;
```

### Issue 3: OAuth Configuration

**Check OAuth Provider Settings:**

#### A. Google OAuth
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Navigate to **APIs & Services** → **Credentials**
3. Check **Authorized redirect URIs**:
   - `https://vkigavtsfdoehlwbovzi.supabase.co/auth/v1/callback`
   - `http://localhost:8080/auth/callback` (for development)

#### B. Supabase OAuth Settings
1. Go to Supabase Dashboard → **Authentication** → **Providers**
2. Enable **Google** provider
3. Add your Google Client ID and Secret
4. Check **Redirect URL** matches Google Console settings

## Testing Steps

### Step 1: Run Diagnostic
1. Navigate to `http://localhost:8080/auth-diagnostic`
2. Click **Run Diagnostic**
3. Review all results and errors

### Step 2: Test Email Signup
1. Use the diagnostic page to test email signup
2. Check your email (including spam folder)
3. If no email received, check SMTP configuration

### Step 3: Test OAuth
1. Use the diagnostic page to test Google OAuth
2. Check if redirect works properly
3. Verify user is created in auth.users table

### Step 4: Check Database
1. Use the **Check Auth Users Table** button
2. Or run SQL queries manually in Supabase SQL Editor

## Environment Variables Check

Ensure these environment variables are set:

```bash
# In your .env file
VITE_SUPABASE_URL=https://vkigavtsfdoehlwbovzi.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

## Quick Fixes

### Fix 1: Enable Email Confirmations
```sql
-- In Supabase SQL Editor
UPDATE auth.config 
SET enable_signup = true, 
    enable_email_confirmations = true;
```

### Fix 2: Reset User Confirmation
```sql
-- Resend confirmation for a specific user
SELECT auth.resend_confirmation('user_email@example.com');
```

### Fix 3: Check RLS Policies
```sql
-- Check if RLS is blocking access
SELECT * FROM pg_policies WHERE tablename = 'users';
```

## Next Steps

1. **Run the diagnostic**: Visit `/auth-diagnostic` and run all tests
2. **Check Supabase Dashboard**: Verify all settings are correct
3. **Test with a new email**: Try signing up with a different email address
4. **Check logs**: Look at Supabase logs for any errors
5. **Contact Support**: If issues persist, contact Supabase support

## Project Configuration

Your current Supabase project:
- **Project ID**: `vkigavtsfdoehlwbovzi`
- **URL**: `https://vkigavtsfdoehlwbovzi.supabase.co`
- **Status**: Active (based on configuration)

The diagnostic tools will help identify exactly what's wrong with your authentication setup.

