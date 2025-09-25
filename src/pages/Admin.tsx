import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useRole } from '@/hooks/useRole';
import { 
  Loader2, 
  Shield, 
  Building, 
  CreditCard, 
  Users, 
  Activity,
  BarChart3,
  DollarSign,
  AlertTriangle,
  Power,
  Eye,
  Clock
} from 'lucide-react';

interface AdminStats {
  restaurants_total: number;
  restaurants_active: number;
  restaurants_demo: number;
  orders_today: number;
  payments_today: number;
  failures_24h: number;
}

interface Restaurant {
  id: string;
  name: string;
  subdomain: string;
  is_active: boolean;
  created_at: string;
  owner_email?: string;
  order_count?: number;
  last_active?: string;
}

interface Payment {
  id: string;
  amount_cents: number;
  status: string;
  method: string;
  provider_kind: string;
  created_at: string;
  order_id: string;
}

interface DemoSession {
  id: string;
  demo_key: string;
  expires_at: string;
  created_at: string;
  active_restaurant_id: string;
}

export default function Admin() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [demoSessions, setDemoSessions] = useState<DemoSession[]>([]);

  const { toast } = useToast();
  const { isPlatformAdmin } = useRole();

  useEffect(() => {
    if (!isPlatformAdmin) {
      toast({
        title: 'Access Denied',
        description: 'You do not have permission to access the admin panel.',
        variant: 'destructive',
      });
      return;
    }

    loadAdminData();
  }, [isPlatformAdmin]);

  const loadAdminData = async () => {
    try {
      // Load overview stats (mock data for now)
      setStats({
        restaurants_total: 125,
        restaurants_active: 108,
        restaurants_demo: 17,
        orders_today: 1247,
        payments_today: 89650, // cents
        failures_24h: 3,
      });

      // Load restaurants
      const { data: restaurantsData, error: restaurantsError } = await supabase
        .from('restaurants')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (restaurantsError) throw restaurantsError;
      setRestaurants(restaurantsData || []);

      // Load recent payments
      const { data: paymentsData, error: paymentsError } = await supabase
        .from('payments')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);

      if (paymentsError) throw paymentsError;
      setPayments(paymentsData || []);

      // Load demo sessions
      const { data: demoData, error: demoError } = await supabase
        .from('demo_tenants')
        .select('*')
        .order('created_at', { ascending: false });

      if (demoError) throw demoError;
      setDemoSessions(demoData || []);

    } catch (error) {
      console.error('Error loading admin data:', error);
      toast({
        title: 'Error',
        description: 'Failed to load admin data.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleRestaurantStatus = async (restaurantId: string, isActive: boolean) => {
    try {
      const { data, error } = await supabase.functions.invoke('toggle-restaurant-status', {
        body: { restaurant_id: restaurantId, is_active: !isActive },
      });

      if (error) throw error;

      if (data.ok) {
        await loadAdminData();
        toast({
          title: 'Success',
          description: `Restaurant ${!isActive ? 'activated' : 'suspended'} successfully.`,
        });
      } else {
        throw new Error(data.error?.message || 'Failed to toggle restaurant status');
      }
    } catch (error) {
      console.error('Error toggling restaurant status:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to update restaurant status.',
        variant: 'destructive',
      });
    }
  };

  const impersonateOwner = async (restaurantId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('impersonate-owner', {
        body: { restaurant_id: restaurantId },
      });

      if (error) throw error;

      if (data.ok) {
        // Store the impersonation token and redirect
        localStorage.setItem('impersonation_token', data.data.token);
        window.open(`/dashboard?token=${data.data.token}`, '_blank');
        
        toast({
          title: 'Impersonation Started',
          description: 'Opened owner dashboard in new tab.',
        });
      } else {
        throw new Error(data.error?.message || 'Failed to start impersonation');
      }
    } catch (error) {
      console.error('Error starting impersonation:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to impersonate owner.',
        variant: 'destructive',
      });
    }
  };

  const endDemoSession = async (demoKey: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('demo-end', {
        body: { demo_key: demoKey },
      });

      if (error) throw error;

      if (data.ok) {
        await loadAdminData();
        toast({
          title: 'Demo Ended',
          description: 'Demo session has been terminated.',
        });
      } else {
        throw new Error(data.error?.message || 'Failed to end demo session');
      }
    } catch (error) {
      console.error('Error ending demo session:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to end demo session.',
        variant: 'destructive',
      });
    }
  };

  const formatCurrency = (cents: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(cents / 100);
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 0) {
      return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    } else if (diffHours > 0) {
      return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    } else {
      return 'Just now';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isPlatformAdmin) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="w-96">
          <CardContent className="p-6 text-center">
            <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
            <p className="text-muted-foreground">
              You do not have permission to access the admin panel.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
              <Shield className="w-8 h-8 text-primary" />
              Admin Panel
            </h1>
            <p className="text-muted-foreground">Platform administration and monitoring</p>
          </div>
        </div>

        {/* Overview Stats */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <Card className="card-elevated">
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <Building className="w-4 h-4 text-primary" />
                  <div className="text-sm font-medium">Total Restaurants</div>
                </div>
                <div className="text-2xl font-bold mt-2">{stats.restaurants_total}</div>
              </CardContent>
            </Card>

            <Card className="card-elevated">
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-success" />
                  <div className="text-sm font-medium">Active</div>
                </div>
                <div className="text-2xl font-bold mt-2 text-success">{stats.restaurants_active}</div>
              </CardContent>
            </Card>

            <Card className="card-elevated">
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-warning" />
                  <div className="text-sm font-medium">Demo</div>
                </div>
                <div className="text-2xl font-bold mt-2 text-warning">{stats.restaurants_demo}</div>
              </CardContent>
            </Card>

            <Card className="card-elevated">
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-secondary" />
                  <div className="text-sm font-medium">Orders Today</div>
                </div>
                <div className="text-2xl font-bold mt-2">{stats.orders_today}</div>
              </CardContent>
            </Card>

            <Card className="card-elevated">
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-accent" />
                  <div className="text-sm font-medium">Revenue Today</div>
                </div>
                <div className="text-2xl font-bold mt-2">{formatCurrency(stats.payments_today)}</div>
              </CardContent>
            </Card>

            <Card className="card-elevated">
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-destructive" />
                  <div className="text-sm font-medium">Failures (24h)</div>
                </div>
                <div className="text-2xl font-bold mt-2 text-destructive">{stats.failures_24h}</div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Main Content Tabs */}
        <Tabs defaultValue="restaurants" className="space-y-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="restaurants">Restaurants</TabsTrigger>
            <TabsTrigger value="payments">Payments</TabsTrigger>
            <TabsTrigger value="demos">Demo Sessions</TabsTrigger>
            <TabsTrigger value="audit">Audit Log</TabsTrigger>
          </TabsList>

          {/* Restaurants Tab */}
          <TabsContent value="restaurants" className="space-y-4">
            <Card className="card-elevated">
              <CardHeader>
                <CardTitle>Restaurants</CardTitle>
                <CardDescription>Manage restaurant accounts and status</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {restaurants.map((restaurant) => (
                    <div 
                      key={restaurant.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-3 h-3 rounded-full ${
                          restaurant.is_active ? 'bg-success' : 'bg-muted-foreground'
                        }`} />
                        
                        <div>
                          <h3 className="font-medium">{restaurant.name}</h3>
                          <p className="text-sm text-muted-foreground">{restaurant.subdomain}</p>
                          <p className="text-xs text-muted-foreground">
                            Created {formatTimeAgo(restaurant.created_at)}
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <Badge variant={restaurant.is_active ? 'default' : 'secondary'}>
                          {restaurant.is_active ? 'Active' : 'Suspended'}
                        </Badge>
                        
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => impersonateOwner(restaurant.id)}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          Impersonate
                        </Button>
                        
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleRestaurantStatus(restaurant.id, restaurant.is_active)}
                        >
                          <Power className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Payments Tab */}
          <TabsContent value="payments" className="space-y-4">
            <Card className="card-elevated">
              <CardHeader>
                <CardTitle>Recent Payments</CardTitle>
                <CardDescription>Monitor payment processing across all restaurants</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {payments.map((payment) => (
                    <div 
                      key={payment.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <CreditCard className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{formatCurrency(payment.amount_cents)}</p>
                          <p className="text-sm text-muted-foreground">
                            {payment.method} • {payment.provider_kind}
                          </p>
                        </div>
                      </div>
                      
                      <div className="text-right">
                        <Badge variant={payment.status === 'PAID' ? 'default' : 'secondary'}>
                          {payment.status}
                        </Badge>
                        <p className="text-xs text-muted-foreground mt-1">
                          {formatTimeAgo(payment.created_at)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Demo Sessions Tab */}
          <TabsContent value="demos" className="space-y-4">
            <Card className="card-elevated">
              <CardHeader>
                <CardTitle>Active Demo Sessions</CardTitle>
                <CardDescription>Monitor and manage demo restaurant sessions</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {demoSessions.map((demo) => {
                    const isExpired = new Date(demo.expires_at) < new Date();
                    const timeLeft = !isExpired ? 
                      Math.max(0, Math.floor((new Date(demo.expires_at).getTime() - Date.now()) / (1000 * 60))) : 0;
                    
                    return (
                      <div 
                        key={demo.id}
                        className={`flex items-center justify-between p-3 border rounded-lg ${
                          isExpired ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Clock className="w-4 h-4 text-muted-foreground" />
                          <div>
                            <p className="font-medium">{demo.demo_key}</p>
                            <p className="text-sm text-muted-foreground">
                              {isExpired ? 'Expired' : `${timeLeft} minutes left`}
                            </p>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <Badge variant={isExpired ? 'secondary' : 'default'}>
                            {isExpired ? 'Expired' : 'Active'}
                          </Badge>
                          
                          {!isExpired && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => endDemoSession(demo.demo_key)}
                            >
                              End Now
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  
                  {demoSessions.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">
                      No active demo sessions
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Audit Log Tab */}
          <TabsContent value="audit" className="space-y-4">
            <Card className="card-elevated">
              <CardHeader>
                <CardTitle>Audit Log</CardTitle>
                <CardDescription>Recent administrative actions and events</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  Audit log functionality coming soon
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}