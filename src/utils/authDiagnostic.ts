// Authentication Diagnostic Utility
// This script helps diagnose OAuth and Supabase authentication issues

import { supabase } from '@/integrations/supabase/client';

export interface AuthDiagnosticResult {
  supabaseConnection: boolean;
  authTablesExist: boolean;
  authUsersCount: number;
  currentUser: any;
  authSettings: any;
  errors: string[];
}

export const runAuthDiagnostic = async (): Promise<AuthDiagnosticResult> => {
  const result: AuthDiagnosticResult = {
    supabaseConnection: false,
    authTablesExist: false,
    authUsersCount: 0,
    currentUser: null,
    authSettings: null,
    errors: []
  };

  try {
    console.log('🔍 Starting Authentication Diagnostic...');

    // 1. Test Supabase Connection
    try {
      const { data, error } = await supabase.from('restaurants').select('count').limit(1);
      if (error) {
        result.errors.push(`Supabase connection error: ${error.message}`);
      } else {
        result.supabaseConnection = true;
        console.log('✅ Supabase connection successful');
      }
    } catch (error: any) {
      result.errors.push(`Supabase connection failed: ${error.message}`);
    }

    // 2. Check Auth Tables
    try {
      const { data: authUsers, error: authError } = await supabase
        .from('auth.users')
        .select('*')
        .limit(1);
      
      if (authError) {
        result.errors.push(`Auth users table error: ${authError.message}`);
      } else {
        result.authTablesExist = true;
        console.log('✅ Auth tables accessible');
      }
    } catch (error: any) {
      result.errors.push(`Auth tables check failed: ${error.message}`);
    }

    // 3. Count Auth Users
    try {
      const { count, error: countError } = await supabase
        .from('auth.users')
        .select('*', { count: 'exact', head: true });
      
      if (countError) {
        result.errors.push(`Auth users count error: ${countError.message}`);
      } else {
        result.authUsersCount = count || 0;
        console.log(`📊 Auth users count: ${result.authUsersCount}`);
      }
    } catch (error: any) {
      result.errors.push(`Auth users count failed: ${error.message}`);
    }

    // 4. Check Current User
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) {
        result.errors.push(`Current user error: ${userError.message}`);
      } else {
        result.currentUser = user;
        console.log(`👤 Current user: ${user ? user.email : 'Not logged in'}`);
      }
    } catch (error: any) {
      result.errors.push(`Current user check failed: ${error.message}`);
    }

    // 5. Check Auth Settings
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) {
        result.errors.push(`Session error: ${sessionError.message}`);
      } else {
        result.authSettings = {
          hasSession: !!session,
          sessionExpiry: session?.expires_at,
          userEmail: session?.user?.email,
          userConfirmed: session?.user?.email_confirmed_at
        };
        console.log(`🔐 Session status: ${session ? 'Active' : 'No session'}`);
      }
    } catch (error: any) {
      result.errors.push(`Session check failed: ${error.message}`);
    }

    // 6. Check Staff Table
    try {
      const { data: staff, error: staffError } = await supabase
        .from('staff')
        .select('*')
        .limit(5);
      
      if (staffError) {
        result.errors.push(`Staff table error: ${staffError.message}`);
      } else {
        console.log(`👥 Staff records: ${staff?.length || 0}`);
      }
    } catch (error: any) {
      result.errors.push(`Staff table check failed: ${error.message}`);
    }

    console.log('🔍 Authentication Diagnostic Complete');
    return result;

  } catch (error: any) {
    result.errors.push(`Diagnostic failed: ${error.message}`);
    console.error('❌ Authentication Diagnostic Failed:', error);
    return result;
  }
};

export const testEmailSignup = async (email: string, password: string) => {
  try {
    console.log('🧪 Testing email signup...');
    
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`
      }
    });

    if (error) {
      console.error('❌ Signup error:', error);
      return { success: false, error: error.message };
    }

    console.log('✅ Signup successful:', data);
    return { success: true, data };
  } catch (error: any) {
    console.error('❌ Signup test failed:', error);
    return { success: false, error: error.message };
  }
};

export const testOAuthSignin = async (provider: 'google' | 'azure') => {
  try {
    console.log(`🧪 Testing OAuth signin with ${provider}...`);
    
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`
      }
    });

    if (error) {
      console.error(`❌ OAuth ${provider} error:`, error);
      return { success: false, error: error.message };
    }

    console.log(`✅ OAuth ${provider} initiated:`, data);
    return { success: true, data };
  } catch (error: any) {
    console.error(`❌ OAuth ${provider} test failed:`, error);
    return { success: false, error: error.message };
  }
};

export const checkSupabaseProjectSettings = () => {
  const settings = {
    projectId: 'vkigavtsfdoehlwbovzi',
    supabaseUrl: 'https://vkigavtsfdoehlwbovzi.supabase.co',
    hasAnonKey: !!process.env.VITE_SUPABASE_ANON_KEY,
    hasServiceKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
    currentOrigin: window.location.origin,
    currentHost: window.location.host
  };

  console.log('⚙️ Supabase Project Settings:', settings);
  return settings;
};

