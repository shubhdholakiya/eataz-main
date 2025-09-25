import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { TestTube, ChevronDown, Crown, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { supabase, createDemoAwareClient } from '@/integrations/supabase/client';

export const DemoBadge: React.FC = () => {
  const [isDemo, setIsDemo] = useState(false);
  const [timeLeftFormatted, setTimeLeftFormatted] = useState('');
  const [demoToken, setDemoToken] = useState<string | null>(null);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [showConvertModal, setShowConvertModal] = useState(false);
  
  const { user } = useAuth();
  const { toast } = useToast();

  // Update last seen timestamp in database with proper payload and headers
  const updateLastActivity = async (demoToken: string) => {
    const nowIso = new Date().toISOString();
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown';

    // Use demo-aware client so x-demo-token header is included
    const client = createDemoAwareClient(demoToken);

    try {
      const { error } = await client
        .from('demo_sessions')
        .update({ last_seen_at: nowIso, user_agent: ua }, { returning: 'minimal' })
        .eq('demo_token', demoToken);

      if (error) {
        // Fallback: upsert (insert) if row does not exist
        const restaurantId = localStorage.getItem('eataz:demo_restaurant_id_v2');
        const payload = {
          restaurant_id: restaurantId || '',
          demo_token: demoToken,
          last_seen_at: nowIso,
          user_agent: ua,
        } as const;

        await client
          .from('demo_sessions')
          .upsert(payload, { onConflict: 'demo_token', ignoreDuplicates: false, returning: 'minimal' });
      }
    } catch (err) {
      // Network or unexpected error – try one-shot UPSERT as best-effort
      try {
        const restaurantId = localStorage.getItem('eataz:demo_restaurant_id_v2');
        const payload = {
          restaurant_id: restaurantId || '',
          demo_token: demoToken,
          last_seen_at: nowIso,
          user_agent: ua,
        } as const;

        await client
          .from('demo_sessions')
          .upsert(payload, { onConflict: 'demo_token', ignoreDuplicates: false, returning: 'minimal' });
      } catch (fallbackErr) {
        if (import.meta.env.DEV) {
          console.warn('Failed to upsert demo keep-alive:', fallbackErr);
        }
      }
    }
  };

  // Check for demo session
  useEffect(() => {
    const checkDemoSession = () => {
      const jwt = localStorage.getItem('eataz:demo_jwt_v2');
      const expiresAt = localStorage.getItem('eataz:demo_expires_at_v2');
      
      if (jwt && expiresAt) {
        const expiryTime = new Date(expiresAt).getTime();
        const now = Date.now();
        const timeLeft = Math.max(0, Math.floor((expiryTime - now) / 1000));
        
        if (timeLeft > 0) {
          setIsDemo(true);
          setDemoToken(jwt);
          
          // Format time left with real-time precision: "23:59:45 left"
          const hours = Math.floor(timeLeft / 3600);
          const minutes = Math.floor((timeLeft % 3600) / 60);
          const seconds = timeLeft % 60;
          setTimeLeftFormatted(`${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')} left`);
          
          // Update last activity in database every minute
          if (Math.floor(timeLeft / 60) !== Math.floor((timeLeft + 10) / 60)) {
            updateLastActivity(jwt);
          }
          
        } else {
          setIsDemo(false);
        }
      } else {
        setIsDemo(false);
      }
    };

    checkDemoSession();
    
    // Update every second for real-time countdown
    const interval = setInterval(checkDemoSession, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleConvertToReal = () => {
    setShowConvertModal(true);
  };

  const handleEndDemo = async () => {
    // Clear localStorage
    localStorage.removeItem('eataz:demo_jwt_v2');
    localStorage.removeItem('eataz:demo_restaurant_id_v2');
    localStorage.removeItem('eataz:demo_slug_v2');
    localStorage.removeItem('eataz:demo_expires_at_v2');
    localStorage.removeItem('eataz:demo_restaurant_name_v2');
    localStorage.removeItem('eataz:demo_sample_qrs_v2');
    
    setIsDemo(false);
    setShowEndConfirm(false);
    
    toast({
      title: 'Demo Ended',
      description: 'Your demo session has been ended successfully.',
    });
    
    // Redirect to home
    window.location.href = '/';
  };

  if (!isDemo) {
    return null;
  }

  return (
    <>
      <div className="fixed top-20 right-4 z-50">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button 
              className="bg-primary/10 border-primary/20 text-primary hover:bg-primary/20"
              variant="outline"
            >
              <TestTube className="w-4 h-4 mr-2" />
              <Badge className="text-xs mr-2 border-primary/30">
                {timeLeftFormatted}
              </Badge>
              Demo Mode
              <ChevronDown className="w-4 h-4 ml-2" />
            </Button>
          </DropdownMenuTrigger>
          
          <DropdownMenuContent align="end" className="w-64 bg-white/95 backdrop-blur-sm border border-gray-200/80 shadow-xl">
            <div className="px-3 py-2 text-sm font-medium text-gray-900 bg-gradient-to-r from-blue-50 to-purple-50">
              🚀 Live Demo Session
            </div>
            <div className="px-3 py-2 text-xs text-gray-600 border-b border-gray-100">
              <div className="flex items-center justify-between">
                <span>⏱️ {timeLeftFormatted || 'Active'}</span>
                <span className="text-green-600 font-semibold">● LIVE</span>
              </div>
            </div>
            
            <DropdownMenuItem 
              onClick={() => {
                const slug = localStorage.getItem('eataz:demo_slug_v2');
                if (slug) {
                  window.location.href = `/r/${slug}/dashboard?mode=demo`;
                }
              }}
              className="flex items-center gap-3 px-3 py-2 text-blue-700 hover:bg-blue-50 cursor-pointer"
            >
              <TestTube className="w-4 h-4" />
              <span>Resume Demo Dashboard</span>
            </DropdownMenuItem>
            
            <DropdownMenuSeparator />
            
            <DropdownMenuItem 
              onClick={handleConvertToReal}
              className="flex items-center gap-3 px-3 py-2 text-green-700 hover:bg-green-50 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              <span>Convert to Real Restaurant</span>
            </DropdownMenuItem>
            
            <DropdownMenuSeparator />
            
            <DropdownMenuItem 
              onClick={() => setShowEndConfirm(true)}
              className="flex items-center gap-3 px-3 py-2 text-red-700 hover:bg-red-50 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>End Demo Now</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* End Demo Confirmation */}
      <AlertDialog open={showEndConfirm} onOpenChange={setShowEndConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>End Demo Session?</AlertDialogTitle>
            <AlertDialogDescription>
              This will end your demo session and clear all demo data. You can start a new demo anytime.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleEndDemo}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              End Demo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Convert to Real Modal */}
      <AlertDialog open={showConvertModal} onOpenChange={setShowConvertModal}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Convert to Real Restaurant</AlertDialogTitle>
            <AlertDialogDescription>
              {user 
                ? "Ready to convert your demo to a real restaurant? All your demo data will be preserved."
                : "Please sign in first to convert your demo to a real restaurant."
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (user) {
                  toast({
                    title: 'Conversion Started',
                    description: 'Converting your demo to a real restaurant...',
                  });
                } else {
                  sessionStorage.setItem('convert_demo_intent', JSON.stringify({
                    demo_token: demoToken,
                    timestamp: Date.now()
                  }));
                  window.location.href = '/auth/login';
                }
                setShowConvertModal(false);
              }}
              className="bg-green-600 text-white hover:bg-green-700"
            >
              {user ? 'Convert Now' : 'Sign In to Convert'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
