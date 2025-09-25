import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Store, Users } from 'lucide-react';

const Onboarding = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'choice' | 'create' | 'join'>('choice');
  const [formData, setFormData] = useState({
    restaurantName: '',
    subdomain: '',
    inviteCode: ''
  });

  const handleCreateRestaurant = async () => {
    if (!user || !formData.restaurantName || !formData.subdomain) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('bootstrap-restaurant', {
        body: {
          restaurant_name: formData.restaurantName,
          subdomain: formData.subdomain,
          owner_email: user.email,
          owner_name: user.user_metadata?.full_name || user.email,
          owner_user_id: user.id
        }
      });

      if (error) throw error;

      toast({
        title: "Restaurant created successfully!",
        description: "Welcome to your new restaurant management system."
      });

      // Force a complete page reload to refresh all auth state
      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 1000);
    } catch (error: any) {
      console.error('Error creating restaurant:', error);
      
      let errorMessage = error.message || "Failed to create restaurant. Please try again.";
      
      // Handle specific error cases
      if (error.message?.includes('already belongs to a restaurant')) {
        errorMessage = "You already have a restaurant. Redirecting to dashboard...";
        setTimeout(() => {
          window.location.href = '/dashboard';
        }, 2000);
      } else if (error.message?.includes('already taken')) {
        errorMessage = "This subdomain is already taken. Please choose a different one.";
      }
      
      toast({
        title: "Error creating restaurant",
        description: errorMessage,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRestaurant = async () => {
    toast({
      title: "Join functionality coming soon",
      description: "Please contact your restaurant owner to add you to the team.",
      variant: "destructive"
    });
  };

  if (step === 'choice') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-primary/5 to-secondary/5">
        <div className="max-w-md w-full space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">Welcome!</h1>
            <p className="text-muted-foreground">Let's get you started with your restaurant management system.</p>
          </div>
          
          <div className="grid gap-4">
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setStep('create')}>
              <CardHeader className="text-center">
                <Store className="w-12 h-12 mx-auto text-primary" />
                <CardTitle>Create New Restaurant</CardTitle>
                <CardDescription>
                  Set up a new restaurant and become the owner
                </CardDescription>
              </CardHeader>
            </Card>
            
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setStep('join')}>
              <CardHeader className="text-center">
                <Users className="w-12 h-12 mx-auto text-primary" />
                <CardTitle>Join Existing Restaurant</CardTitle>
                <CardDescription>
                  Join a restaurant team with an invite code
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'create') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-primary/5 to-secondary/5">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>Create Your Restaurant</CardTitle>
            <CardDescription>
              Enter your restaurant details to get started
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="restaurantName">Restaurant Name</Label>
              <Input
                id="restaurantName"
                value={formData.restaurantName}
                onChange={(e) => setFormData({ ...formData, restaurantName: e.target.value })}
                placeholder="My Restaurant"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="subdomain">Subdomain</Label>
              <Input
                id="subdomain"
                value={formData.subdomain}
                onChange={(e) => setFormData({ ...formData, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
                placeholder="myrestaurant"
              />
              <p className="text-xs text-muted-foreground">
                This will be your unique URL: {formData.subdomain}.lovable.app
              </p>
            </div>
            
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep('choice')} className="flex-1">
                Back
              </Button>
              <Button 
                onClick={handleCreateRestaurant} 
                disabled={loading || !formData.restaurantName || !formData.subdomain}
                className="flex-1"
              >
                {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Create Restaurant
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-primary/5 to-secondary/5">
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle>Join Restaurant</CardTitle>
          <CardDescription>
            Enter your invite code to join a restaurant team
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="inviteCode">Invite Code</Label>
            <Input
              id="inviteCode"
              value={formData.inviteCode}
              onChange={(e) => setFormData({ ...formData, inviteCode: e.target.value })}
              placeholder="Enter invite code"
            />
          </div>
          
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep('choice')} className="flex-1">
              Back
            </Button>
            <Button 
              onClick={handleJoinRestaurant} 
              disabled={loading || !formData.inviteCode}
              className="flex-1"
            >
              {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Join Restaurant
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Onboarding;