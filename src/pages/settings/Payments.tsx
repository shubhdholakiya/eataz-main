import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useRole } from '@/hooks/useRole';
import { useTenant } from '@/hooks/useTenant';
import { Loader2, CreditCard, CheckCircle2, XCircle, TestTube2 } from 'lucide-react';

type ProviderKind = 'MOCK' | 'CASH' | 'MANUAL' | 'RAZORPAY' | 'PAYSTACK' | 'SQUARE' | 'PAYPAL';

interface PaymentProvider {
  id: string;
  name: string;
  kind: ProviderKind;
  is_active: boolean;
  config: Record<string, any>;
}

export function PaymentSettings() {
  const [loading, setLoading] = useState(true);
  const [providers, setProviders] = useState<PaymentProvider[]>([]);
  const [activeProvider, setActiveProvider] = useState<ProviderKind>('MOCK');
  const [testingPayment, setTestingPayment] = useState(false);

  const { toast } = useToast();
  const { hasPermission } = useRole();
  const { restaurantData } = useTenant();

  useEffect(() => {
    if (!hasPermission('manage_settings')) {
      toast({
        title: 'Access Denied',
        description: 'You do not have permission to access payment settings.',
        variant: 'destructive',
      });
      return;
    }

    loadPaymentProviders();
  }, [hasPermission, restaurantData]);

  const loadPaymentProviders = async () => {
    if (!restaurantData?.restaurant_id) return;

    try {
      const { data, error } = await supabase
        .from('payment_providers')
        .select('*')
        .eq('restaurant_id', restaurantData.restaurant_id);

      if (error) throw error;

      setProviders((data || []).map(p => ({
        ...p,
        config: p.config as Record<string, any>
      })));
      
      // Find the active provider
      const active = data?.find(p => p.is_active);
      if (active) {
        setActiveProvider(active.kind as ProviderKind);
      }
    } catch (error) {
      console.error('Error loading payment providers:', error);
      toast({
        title: 'Error',
        description: 'Failed to load payment providers.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const updateActiveProvider = async (kind: ProviderKind) => {
    if (!restaurantData?.restaurant_id) return;

    try {
      // First, deactivate all providers
      await supabase
        .from('payment_providers')
        .update({ is_active: false })
        .eq('restaurant_id', restaurantData.restaurant_id);

      // Then, upsert the selected provider as active
      const { error } = await supabase
        .from('payment_providers')
        .upsert({
          restaurant_id: restaurantData.restaurant_id,
          name: getProviderName(kind),
          kind,
          is_active: true,
          config: getDefaultConfig(kind),
        }, {
          onConflict: 'restaurant_id,kind'
        });

      if (error) throw error;

      setActiveProvider(kind);
      await loadPaymentProviders();
      
      toast({
        title: 'Success',
        description: `${getProviderName(kind)} payment provider activated.`,
      });
    } catch (error) {
      console.error('Error updating payment provider:', error);
      toast({
        title: 'Error',
        description: 'Failed to update payment provider.',
        variant: 'destructive',
      });
    }
  };

  const testPayment = async () => {
    if (!restaurantData?.restaurant_id) return;

    try {
      setTestingPayment(true);

      const { data, error } = await supabase.functions.invoke('create-payment', {
        body: {
          order_id: 'test-order',
          method: 'CARD',
          provider_kind: 'MOCK',
          amount_cents: 100, // $1.00
          test: true,
        },
      });

      if (error) throw error;

      if (data.ok) {
        toast({
          title: 'Test Payment Successful',
          description: 'Mock payment provider is working correctly.',
        });
      } else {
        throw new Error(data.error?.message || 'Test payment failed');
      }
    } catch (error) {
      console.error('Error testing payment:', error);
      toast({
        title: 'Test Payment Failed',
        description: error instanceof Error ? error.message : 'Failed to process test payment.',
        variant: 'destructive',
      });
    } finally {
      setTestingPayment(false);
    }
  };

  const getProviderName = (kind: ProviderKind) => {
    switch (kind) {
      case 'MOCK': return 'Mock Provider';
      case 'CASH': return 'Cash Payments';
      case 'MANUAL': return 'Manual Payments';
      default: return 'Unknown';
    }
  };

  const getDefaultConfig = (kind: ProviderKind) => {
    switch (kind) {
      case 'MOCK': return { test_mode: true };
      case 'CASH': return {};
      case 'MANUAL': return {};
      default: return {};
    }
  };

  const getProviderDescription = (kind: ProviderKind) => {
    switch (kind) {
      case 'MOCK': return 'Testing payment provider for development';
      case 'CASH': return 'Accept cash payments at point of sale';
      case 'MANUAL': return 'Manually processed payments';
      default: return '';
    }
  };

  const getProviderIcon = (kind: ProviderKind, isActive: boolean) => {
    const iconClass = isActive ? 'text-success' : 'text-muted-foreground';
    
    switch (kind) {
      case 'MOCK': return <TestTube2 className={`w-5 h-5 ${iconClass}`} />;
      case 'CASH': return <CreditCard className={`w-5 h-5 ${iconClass}`} />;
      case 'MANUAL': return <CreditCard className={`w-5 h-5 ${iconClass}`} />;
      default: return <CreditCard className={`w-5 h-5 ${iconClass}`} />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!hasPermission('manage_settings')) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">You do not have permission to access this page.</p>
      </div>
    );
  }

  const availableProviders: ProviderKind[] = ['MOCK', 'CASH', 'MANUAL'];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Payment Settings</h1>
        <p className="text-muted-foreground">Configure your payment processing methods.</p>
      </div>

      <div className="grid gap-6">
        {/* Active Provider */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-primary" />
              Active Payment Provider
            </CardTitle>
            <CardDescription>Select which payment method to use for processing orders</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <Select 
                value={activeProvider} 
                onValueChange={(value: ProviderKind) => updateActiveProvider(value)}
              >
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select payment provider" />
                </SelectTrigger>
                <SelectContent>
                  {availableProviders.map((kind) => (
                    <SelectItem key={kind} value={kind}>
                      {getProviderName(kind)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Badge variant={activeProvider === 'MOCK' ? 'secondary' : 'default'}>
                Active
              </Badge>
            </div>
            
            {activeProvider === 'MOCK' && (
              <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
                <TestTube2 className="w-5 h-5 text-warning" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Test Mode</p>
                  <p className="text-xs text-muted-foreground">Mock provider is active for testing purposes</p>
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={testPayment}
                  disabled={testingPayment}
                >
                  {testingPayment ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Testing...
                    </>
                  ) : (
                    'Test Payment'
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Available Providers */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>Available Payment Methods</CardTitle>
            <CardDescription>Configure and manage your payment processing options</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              {availableProviders.map((kind) => {
                const isActive = activeProvider === kind;
                const provider = providers.find(p => p.kind === kind);
                
                return (
                  <div 
                    key={kind}
                    className={`p-4 border rounded-lg transition-colors ${
                      isActive ? 'border-success bg-success/5' : 'border-border'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {getProviderIcon(kind, isActive)}
                        <div>
                          <h3 className="font-medium">{getProviderName(kind)}</h3>
                          <p className="text-sm text-muted-foreground">{getProviderDescription(kind)}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        {isActive ? (
                          <Badge className="bg-success text-success-foreground">
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            Active
                          </Badge>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateActiveProvider(kind)}
                          >
                            Activate
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Provider Status */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>Provider Status</CardTitle>
            <CardDescription>Current status of your payment providers</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3">
              {providers.length > 0 ? (
                providers.map((provider) => (
                  <div key={provider.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center gap-3">
                      {getProviderIcon(provider.kind as ProviderKind, provider.is_active)}
                      <div>
                        <p className="font-medium">{provider.name}</p>
                        <p className="text-sm text-muted-foreground">{provider.kind}</p>
                      </div>
                    </div>
                    
                    <Badge variant={provider.is_active ? 'default' : 'secondary'}>
                      {provider.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                ))
              ) : (
                <p className="text-center text-muted-foreground py-4">
                  No payment providers configured yet.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default PaymentSettings;