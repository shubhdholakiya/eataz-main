import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { useDemoV2 } from '../hooks/useDemoV2';
import { supabase } from '@/integrations/supabase/client';
import { 
  Crown, 
  Loader2, 
  CheckCircle, 
  ArrowRight, 
  User, 
  Mail, 
  Building2,
  CreditCard,
  Shield,
  Zap,
  Users,
  BarChart3,
  Globe,
  Lock
} from 'lucide-react';

interface ConvertToRealModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ConvertToRealModal: React.FC<ConvertToRealModalProps> = ({
  open,
  onOpenChange,
}) => {
  const { user, loading: authLoading } = useAuth();
  const { demoToken, slug, restaurantName } = useDemoV2();
  const { toast } = useToast();
  
  const [step, setStep] = useState<'overview' | 'auth' | 'details' | 'billing' | 'converting' | 'success'>('overview');
  const [loading, setLoading] = useState(false);
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [planSelected, setPlanSelected] = useState('starter');

  // If user is already authenticated, skip auth step
  React.useEffect(() => {
    if (user && step === 'auth') {
      setStep('details');
      setOwnerEmail(user.email || '');
    }
  }, [user, step]);

  // Handle auto-conversion from URL parameter
  React.useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const shouldConvert = urlParams.get('convert') === 'true';
    
    if (shouldConvert && user && !loading) {
      // Remove the convert parameter from URL
      const newUrl = window.location.pathname + window.location.search.replace(/[?&]convert=true/, '');
      window.history.replaceState({}, '', newUrl);
      
      // Auto-open modal and start conversion
      onOpenChange(true);
      setOwnerEmail(user.email || '');
      setStep('details');
      
      // Auto-fill name if available
      if (user.user_metadata?.full_name) {
        setOwnerName(user.user_metadata.full_name);
      }
      
      toast({
        title: 'Ready to Convert!',
        description: 'Complete your restaurant details to go live.',
      });
    }
  }, [user, loading, onOpenChange, toast]);

  const handleSignIn = () => {
    // Store the demo conversion intent
    sessionStorage.setItem('convert_demo_intent', JSON.stringify({
      demo_token: demoToken,
      slug,
      restaurant_name: restaurantName
    }));
    
    // Redirect to login
    window.location.href = '/auth/login';
  };

  const handleConvert = async () => {
    if (!user) {
      setStep('auth');
      return;
    }

    if (!ownerName.trim()) {
      toast({
        title: 'Name Required',
        description: 'Please enter your name to continue.',
        variant: 'destructive',
      });
      return;
    }

    if (!demoToken) {
      toast({
        title: 'Demo Session Not Found',
        description: 'Please start a new demo session.',
        variant: 'destructive',
      });
      setStep('overview');
      return;
    }

    setStep('converting');
    setLoading(true);

    console.log('🚀 Starting conversion with:', {
      demoToken,
      ownerName,
      ownerEmail,
      planSelected,
      user: user.id
    });

    try {
      // Call convert to real Edge Function
      const { data, error } = await supabase.functions.invoke('demo-convert-to-real', {
        body: { 
          demo_token: demoToken,
          owner_name: ownerName,
          owner_email: ownerEmail,
          plan: planSelected
        }
      });

      console.log('📦 Conversion response:', { data, error });

      if (error) {
        console.error('❌ Supabase function error:', error);
        throw error;
      }

      if (!data || !data.ok) {
        console.error('❌ Conversion failed:', data);
        throw new Error(data?.error?.message || 'Conversion failed');
      }

      console.log('✅ Demo converted successfully:', data.data);
      
      // Clear demo data from localStorage (use correct keys)
      localStorage.removeItem('eataz:demo_jwt_v2');
      localStorage.removeItem('eataz:demo_restaurant_id_v2');
      localStorage.removeItem('eataz:demo_slug_v2');
      localStorage.removeItem('eataz:demo_expires_at_v2');
      localStorage.removeItem('eataz:demo_restaurant_name_v2');
      localStorage.removeItem('eataz:demo_sample_qrs_v2');
      
      setStep('success');
      
      toast({
        title: 'Conversion Successful!',
        description: `Welcome to your real restaurant: ${data.data.name}`,
      });
      
      // After 3 seconds, redirect to real dashboard
      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 3000);

    } catch (error: any) {
      console.error('❌ Conversion error:', error);
      
      toast({
        title: 'Conversion Failed',
        description: error.message || 'Failed to convert demo to real restaurant',
        variant: 'destructive',
      });
      
      setStep('details');
    } finally {
      setLoading(false);
    }
  };

  const renderOverview = () => (
    <div className="space-y-6">
      <div className="text-center space-y-3">
        <div className="mx-auto w-16 h-16 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center">
          <Crown className="w-8 h-8 text-white" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900">Convert to Real Restaurant</h2>
        <p className="text-gray-600">
          Transform your demo into a fully-featured restaurant management system
        </p>
      </div>

      <Card className="border-green-200 bg-green-50">
        <CardContent className="pt-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
              <Building2 className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <h3 className="font-semibold text-green-900">{restaurantName}</h3>
              <p className="text-sm text-green-700">Demo Restaurant • {slug}</p>
            </div>
          </div>
          <p className="text-sm text-green-800">
            All your demo data will be preserved and converted to a real restaurant
          </p>
        </CardContent>
      </Card>

      {/* Features */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <CheckCircle className="w-4 h-4 text-green-600" />
            <span>Keep all demo orders & menu</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <CheckCircle className="w-4 h-4 text-green-600" />
            <span>Staff management</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <CheckCircle className="w-4 h-4 text-green-600" />
            <span>Real payment processing</span>
          </div>
        </div>
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <CheckCircle className="w-4 h-4 text-green-600" />
            <span>Analytics & insights</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <CheckCircle className="w-4 h-4 text-green-600" />
            <span>Custom domain</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <CheckCircle className="w-4 h-4 text-green-600" />
            <span>24/7 support</span>
          </div>
        </div>
      </div>

      <div className="flex gap-3 pt-4">
        <Button onClick={() => onOpenChange(false)} variant="outline" className="flex-1">
          Not Now
        </Button>
        <Button 
          onClick={() => user ? setStep('details') : setStep('auth')} 
          className="flex-1 bg-green-600 hover:bg-green-700"
        >
          {user ? 'Continue' : 'Sign In to Continue'}
          <ArrowRight className="w-4 h-4 ml-2" />
        </Button>
      </div>
    </div>
  );

  const renderAuth = () => (
    <div className="space-y-6 text-center">
      <div className="space-y-3">
        <div className="mx-auto w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
          <Shield className="w-8 h-8 text-blue-600" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900">Sign In Required</h2>
        <p className="text-gray-600">
          Please sign in to convert your demo restaurant to a real restaurant
        </p>
      </div>

      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="pt-6">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Lock className="w-4 h-4 text-blue-600" />
            <span className="text-sm font-medium text-blue-900">Secure Authentication</span>
          </div>
          <p className="text-xs text-blue-700">
            Your demo data will be safely linked to your account
          </p>
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button onClick={() => setStep('overview')} variant="outline" className="flex-1">
          Back
        </Button>
        <Button onClick={handleSignIn} className="flex-1">
          Sign In
          <ArrowRight className="w-4 h-4 ml-2" />
        </Button>
      </div>
    </div>
  );

  const renderDetails = () => (
    <div className="space-y-6">
      <div className="space-y-3">
        <h2 className="text-2xl font-bold text-gray-900">Restaurant Details</h2>
        <p className="text-gray-600">
          Complete your restaurant setup
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="owner-name" className="flex items-center gap-2">
            <User className="w-4 h-4" />
            Owner Name
          </Label>
          <Input
            id="owner-name"
            placeholder="Enter your full name"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            className="border-gray-300"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="owner-email" className="flex items-center gap-2">
            <Mail className="w-4 h-4" />
            Email Address
          </Label>
          <Input
            id="owner-email"
            type="email"
            value={ownerEmail}
            onChange={(e) => setOwnerEmail(e.target.value)}
            disabled
            className="bg-gray-50 border-gray-300"
          />
          <p className="text-xs text-gray-500">Email from your account</p>
        </div>

        <Separator />

        <div className="space-y-3">
          <Label className="flex items-center gap-2">
            <CreditCard className="w-4 h-4" />
            Choose Your Plan
          </Label>
          
          <div className="grid gap-3">
            <Card 
              className={`cursor-pointer transition-all ${planSelected === 'starter' ? 'ring-2 ring-green-500 border-green-500' : 'border-gray-200'}`}
              onClick={() => setPlanSelected('starter')}
            >
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-lg">Starter Plan</CardTitle>
                    <p className="text-sm text-gray-600">Perfect for small restaurants</p>
                  </div>
                  <Badge variant="secondary">FREE 14 Days</Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <Zap className="w-3 h-3 text-green-600" />
                    <span>Up to 100 orders/month</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="w-3 h-3 text-green-600" />
                    <span>Up to 3 staff members</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-3 h-3 text-green-600" />
                    <span>Basic analytics</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <div className="flex gap-3 pt-4">
        <Button onClick={() => setStep('overview')} variant="outline" className="flex-1">
          Back
        </Button>
        <Button 
          onClick={handleConvert}
          disabled={!ownerName.trim() || loading}
          className="flex-1 bg-green-600 hover:bg-green-700"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Converting...
            </>
          ) : (
            <>
              Convert Restaurant
              <ArrowRight className="w-4 h-4 ml-2" />
            </>
          )}
        </Button>
      </div>
    </div>
  );

  const renderConverting = () => (
    <div className="space-y-6 text-center">
      <div className="space-y-3">
        <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-green-600 animate-spin" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900">Converting Your Restaurant</h2>
        <p className="text-gray-600">
          Please wait while we convert your demo to a real restaurant...
        </p>
      </div>

      <Card className="border-green-200 bg-green-50">
        <CardContent className="pt-6">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <span className="text-sm text-green-800">Migrating demo data</span>
            </div>
            <div className="flex items-center gap-3">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <span className="text-sm text-green-800">Setting up payment processing</span>
            </div>
            <div className="flex items-center gap-3">
              <Loader2 className="w-4 h-4 text-green-600 animate-spin" />
              <span className="text-sm text-green-800">Creating owner account</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <p className="text-xs text-gray-500">
        This usually takes less than a minute
      </p>
    </div>
  );

  const renderSuccess = () => (
    <div className="space-y-6 text-center">
      <div className="space-y-3">
        <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
          <CheckCircle className="w-8 h-8 text-green-600" />
        </div>
        <h2 className="text-2xl font-bold text-green-900">Welcome to Eataz!</h2>
        <p className="text-gray-600">
          Your restaurant has been successfully converted and is now live!
        </p>
      </div>

      <Card className="border-green-200 bg-green-50">
        <CardContent className="pt-6">
          <div className="space-y-2">
            <h3 className="font-semibold text-green-900">{restaurantName}</h3>
            <p className="text-sm text-green-700">Now live at {slug}.eataz.app</p>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3 text-sm text-gray-600">
        <p>✅ All demo data has been preserved</p>
        <p>✅ Owner account created</p>
        <p>✅ Payment processing enabled</p>
        <p>✅ 14-day free trial started</p>
      </div>

      <p className="text-xs text-gray-500">
        Redirecting to your dashboard in a few seconds...
      </p>
    </div>
  );

  const renderStep = () => {
    switch (step) {
      case 'overview':
        return renderOverview();
      case 'auth':
        return renderAuth();
      case 'details':
        return renderDetails();
      case 'converting':
        return renderConverting();
      case 'success':
        return renderSuccess();
      default:
        return renderOverview();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        {renderStep()}
      </DialogContent>
    </Dialog>
  );
};
