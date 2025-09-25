import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import {
  CreditCard,
  Clock,
  CheckCircle,
  AlertTriangle,
  Calendar,
  Shield
} from 'lucide-react';

interface BillingData {
  has_billing_account: boolean;
  billing_account: any;
  subscription: any;
  has_active_subscription: boolean;
}

export const BillingStatus = () => {
  const [billingData, setBillingData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (user) {
      fetchBillingStatus();
    }
  }, [user]);

  const fetchBillingStatus = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase.functions.invoke('manage-billing', {
        body: {
          action: 'get_billing_status',
          user_id: user.id
        }
      });

      if (error) throw error;
      setBillingData(data.data);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch billing status',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleStartTrial = async () => {
    if (!user) return;

    setActionLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('manage-billing', {
        body: {
          action: 'start_trial',
          user_id: user.id
        }
      });

      if (error) throw error;

      toast({
        title: 'Trial Started!',
        description: 'Your 14-day free trial has begun. Enjoy all premium features!',
      });

      fetchBillingStatus();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to start trial',
        variant: 'destructive'
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpgradePlan = async (plan: string) => {
    if (!user) return;

    setActionLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('manage-billing', {
        body: {
          action: 'upgrade_plan',
          user_id: user.id,
          plan
        }
      });

      if (error) throw error;

      toast({
        title: 'Plan Updated!',
        description: `Successfully upgraded to ${plan} plan`,
      });

      fetchBillingStatus();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to upgrade plan',
        variant: 'destructive'
      });
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = () => {
    if (!billingData?.has_billing_account) {
      return (
        <Badge variant="outline" className="bg-muted text-muted-foreground">
          <AlertTriangle className="w-3 h-3 mr-1" />
          No Plan
        </Badge>
      );
    }

    if (billingData.subscription?.status === 'trialing') {
      return (
        <Badge className="bg-primary/10 text-primary border-primary/20">
          <Clock className="w-3 h-3 mr-1" />
          Free Trial
        </Badge>
      );
    }

    if (billingData.has_active_subscription) {
      return (
        <Badge className="bg-success/10 text-success border-success/20">
          <CheckCircle className="w-3 h-3 mr-1" />
          Active
        </Badge>
      );
    }

    return (
      <Badge variant="destructive">
        <AlertTriangle className="w-3 h-3 mr-1" />
        Inactive
      </Badge>
    );
  };

  const getTrialDaysLeft = () => {
    if (!billingData?.subscription?.trial_end) return null;
    
    const trialEnd = new Date(billingData.subscription.trial_end);
    const now = new Date();
    const daysLeft = Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    return daysLeft > 0 ? daysLeft : 0;
  };

  if (loading) {
    return (
      <Card className="card-elevated">
        <CardContent className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-muted rounded w-1/4"></div>
            <div className="h-8 bg-muted rounded w-1/2"></div>
            <div className="h-4 bg-muted rounded w-3/4"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="card-elevated">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-primary" />
            <CardTitle>Billing & Subscription</CardTitle>
          </div>
          {getStatusBadge()}
        </div>
        <CardDescription>
          Manage your subscription and billing preferences
        </CardDescription>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {!billingData?.has_billing_account ? (
          <div className="text-center py-6">
            <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Start Your Free Trial</h3>
            <p className="text-muted-foreground mb-4">
              Get 14 days of premium features completely free. No credit card required.
            </p>
            <Button 
              onClick={handleStartTrial}
              disabled={actionLoading}
              size="lg"
              className="w-full max-w-xs"
            >
              {actionLoading ? 'Starting Trial...' : 'Start Free Trial'}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
              <div>
                <h4 className="font-medium">Current Plan</h4>
                <p className="text-sm text-muted-foreground">
                  {billingData.billing_account?.plan || 'Basic'} Plan
                </p>
              </div>
              <div className="text-right">
                {billingData.subscription?.status === 'trialing' && (
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium">
                      {getTrialDaysLeft()} days left
                    </span>
                  </div>
                )}
              </div>
            </div>

            {billingData.subscription?.status === 'trialing' && (
              <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                <h4 className="font-medium text-primary mb-2">Trial Active</h4>
                <p className="text-sm text-muted-foreground mb-3">
                  Your free trial expires in {getTrialDaysLeft()} days. 
                  Upgrade now to continue using premium features.
                </p>
                <div className="flex gap-2">
                  <Button 
                    onClick={() => handleUpgradePlan('pro')}
                    disabled={actionLoading}
                    size="sm"
                  >
                    Upgrade to Pro
                  </Button>
                  <Button 
                    onClick={() => handleUpgradePlan('basic')}
                    disabled={actionLoading}
                    variant="outline"
                    size="sm"
                  >
                    Continue with Basic
                  </Button>
                </div>
              </div>
            )}

            {!billingData.has_active_subscription && billingData.subscription?.status !== 'trialing' && (
              <div className="bg-warning/5 border border-warning/20 rounded-lg p-4">
                <h4 className="font-medium text-warning mb-2">Subscription Inactive</h4>
                <p className="text-sm text-muted-foreground mb-3">
                  Your subscription is currently inactive. Reactivate to access premium features.
                </p>
                <Button 
                  onClick={() => handleUpgradePlan('basic')}
                  disabled={actionLoading}
                  size="sm"
                >
                  Reactivate Subscription
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};