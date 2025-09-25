import { useState, useEffect, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useTenantStore } from '@/stores/tenantStore';
import { showApiError, invokeWithErrorHandling, ERROR_CONTEXTS } from '@/lib/error-handler';
import { ERROR_TAXONOMY } from '@/lib/errors';

interface DemoSession {
  demo_token: string;
  restaurant_id: string;
  expires_at: string;
  subdomain: string;
}

export const useDemo = () => {
  const [demoSession, setDemoSession] = useState<DemoSession | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const { setActiveTenant, clearTenant } = useTenantStore();

  // Check for existing demo session on mount
  useEffect(() => {
    const demoToken = localStorage.getItem('eataz:demo_token');
    const restaurantId = localStorage.getItem('eataz:restaurant_id');
    const subdomain = localStorage.getItem('eataz:subdomain');
    
    if (demoToken && restaurantId && subdomain) {
      // Validate demo session with backend
      validateDemoSession(demoToken);
    }
  }, []);

  const validateDemoSession = async (demoToken: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('demo-get-context', {
        body: { demo_token: demoToken }
      });

      if (error) throw error;

      if (data.ok) {
        const { restaurant_id, name, subdomain, expires_at } = data.data;
        const session: DemoSession = {
          demo_token: demoToken,
          restaurant_id,
          expires_at,
          subdomain
        };
        
        setDemoSession(session);
        setIsDemo(true);
        setTimeLeft(Math.floor((new Date(expires_at).getTime() - Date.now()) / 1000));
        
        // Set tenant context
        setActiveTenant(restaurant_id, subdomain, name, true);
      } else {
        // Invalid session, clean up
        clearDemoSession();
      }
    } catch (error) {
      console.error('Error validating demo session:', error);
      clearDemoSession();
    }
  };

  const clearDemoSession = () => {
    localStorage.removeItem('eataz:demo_token');
    localStorage.removeItem('eataz:restaurant_id');
    localStorage.removeItem('eataz:subdomain');
    setDemoSession(null);
    setIsDemo(false);
    setTimeLeft(0);
    clearTenant();
    
    // Clear any other stale keys that might cause loops
    localStorage.removeItem('needsOnboarding');
  };

  // Update time left every second when in demo
  useEffect(() => {
    if (!demoSession) return;

    const updateTimeLeft = () => {
      const expiresAt = new Date(demoSession.expires_at);
      const now = new Date();
      const diff = expiresAt.getTime() - now.getTime();
      
      if (diff <= 0) {
        clearDemoSession();
        toast({
          title: 'Demo Expired',
          description: 'Your demo session has expired.',
        });
        // Redirect to demo expired page
        window.location.href = '/demo-expired';
      } else {
        setTimeLeft(Math.floor(diff / 1000));
      }
    };

    updateTimeLeft();
    const interval = setInterval(updateTimeLeft, 1000);
    return () => clearInterval(interval);
  }, [demoSession, toast]);

  const startDemo = useCallback(async (name: string, subdomain: string) => {
    setIsLoading(true);
    try {
      const { data, error } = await invokeWithErrorHandling(
        supabase,
        'demo-create',
        { body: { name, subdomain } },
        'demo'
      );

      if (error) {
        showApiError(error, ERROR_CONTEXTS.demo);
        return { success: false, error: error.error.message };
      }

      if (data) {
        const { demo_token, restaurant_id, subdomain: createdSubdomain, expires_at } = data as {
          demo_token: string;
          restaurant_id: string;
          subdomain: string;
          expires_at: string;
        };
        
        const session: DemoSession = {
          demo_token,
          restaurant_id,
          expires_at,
          subdomain: createdSubdomain
        };

        setDemoSession(session);
        setIsDemo(true);
        
        // Store in localStorage
        localStorage.setItem('eataz:demo_token', demo_token);
        localStorage.setItem('eataz:restaurant_id', restaurant_id);
        localStorage.setItem('eataz:subdomain', createdSubdomain);
        
        setTimeLeft(Math.floor((new Date(expires_at).getTime() - Date.now()) / 1000));

        // Set tenant context
        setActiveTenant(restaurant_id, createdSubdomain, name, true);

        console.log('Demo created successfully:', { session });

        toast({
          title: "Demo Started!",
          description: `Your demo restaurant "${name}" is now active for 24 hours!`,
        });

        return { success: true, restaurant_id };
      }
      
      return { success: false, error: 'No data returned' };
    } catch (error: any) {
      console.error('Error starting demo:', error);
      showApiError(null, ERROR_CONTEXTS.demo);
      return { success: false, error: error.message };
    } finally {
      setIsLoading(false);
    }
  }, [toast, setActiveTenant]);

  const convertToReal = useCallback(async () => {
    if (!demoSession) return { success: false, error: 'No active demo session' };
    
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('demo-convert-to-real', {
        body: { demo_token: demoSession.demo_token }
      });

      if (error) throw error;

      if (data.ok) {
        // Clear demo state
        clearDemoSession();
        
        toast({
          title: "Your restaurant is live! 🎉",
          description: "Demo converted successfully. You can now invite staff and accept payments.",
        });

        return { success: true, restaurant_id: data.data.restaurant_id };
      } else if (data.error?.needs_auth) {
        return { success: false, needs_auth: true };
      } else {
        showApiError({ ok: false, error: ERROR_TAXONOMY.DEMO.CONVERT_FAILED, request_id: '' }, ERROR_TAXONOMY.DEMO.CONVERT_FAILED);
        return { success: false, error: 'Conversion failed' };
      }
    } catch (error: any) {
      console.error('Error converting demo:', error);
      showApiError(null, ERROR_TAXONOMY.DEMO.CONVERT_FAILED);
      return { success: false, error: error.message };
    } finally {
      setIsLoading(false);
    }
  }, [demoSession, toast]);

  const endDemo = useCallback(async () => {
    if (!demoSession) return;
    
    setIsLoading(true);
    try {
      // Call backend to clean up demo data
      const { data, error } = await supabase.functions.invoke('demo-end', {
        body: { demo_key: demoSession.demo_token }
      });

      if (error) {
        console.error('Backend cleanup failed:', error);
        toast({
          title: "Warning",
          description: "Demo ended locally but backend cleanup may have failed.",
          variant: "destructive",
        });
      } else if (data?.ok) {
        toast({
          title: "Demo Ended",
          description: "Your demo session and all data have been cleaned up.",
        });
      } else {
        console.error('Backend cleanup returned error:', data);
        toast({
          title: "Warning", 
          description: "Demo ended locally but backend cleanup may have failed.",
          variant: "destructive",
        });
      }

      // Always clear local state regardless of backend result
      clearDemoSession();

      // Redirect to home
      window.location.href = '/';
    } catch (error: any) {
      console.error('Error ending demo:', error);
      toast({
        title: "Error",
        description: "Failed to end demo properly. Clearing local data.",
        variant: "destructive",
      });

      // Clear local state even if there was an error
      clearDemoSession();
      window.location.href = '/';
    } finally {
      setIsLoading(false);
    }
  }, [demoSession, toast]);

  const formatTimeLeft = useCallback((seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}:${minutes.toString().padStart(2, '0')}`;
  }, []);

  return {
    isDemo,
    demoSession,
    timeLeft,
    timeLeftFormatted: formatTimeLeft(timeLeft),
    isLoading,
    startDemo,
    convertToReal,
    endDemo,
  };
};