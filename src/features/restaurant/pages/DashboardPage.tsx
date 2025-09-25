import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useTenantStore } from '@/stores/tenantStore';
import { fetchOrders } from '@/lib/api/orders';
import { fetchSalesReport, fetchLowStock } from '@/lib/api/reports';
import { LayoutDashboard, ShoppingBag, ChefHat, CreditCard, Menu, Users, QrCode, MapPin, TrendingUp, Clock, DollarSign, Plus, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { tenantPath } from '@/lib/urls';

const CURRENCY_FORMATTER = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
});

const RELATIVE_TIME_THRESHOLD = {
  minute: 60,
  hour: 24,
};

const STATUS_TO_BADGE: Record<string, string> = {
  NEW: 'bg-primary/10 text-primary border border-primary/20',
  ACCEPTED: 'bg-primary/10 text-primary border border-primary/20',
  PREPARING: 'bg-amber-100 text-amber-800 border border-amber-200',
  READY: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
  SERVED: 'bg-muted text-muted-foreground',
  CANCELLED: 'bg-destructive/10 text-destructive border border-destructive/20',
};

const QUICK_ACTIONS = [
  {
    title: 'Orders',
    description: 'View and manage all orders',
    icon: ShoppingBag,
    path: '/orders',
    color: 'bg-primary/10 text-primary',
  },
  {
    title: 'Kitchen',
    description: 'Live kitchen order queue',
    icon: ChefHat,
    path: '/kitchen',
    color: 'bg-secondary/10 text-secondary',
  },
  {
    title: 'Menu',
    description: 'Manage your menu items',
    icon: Menu,
    path: '/menu',
    color: 'bg-accent/10 text-accent-foreground',
  },
  {
    title: 'QR Codes',
    description: 'Generate table QR codes',
    icon: QrCode,
    path: '/qr-codes',
    color: 'bg-warning/10 text-warning-foreground',
  },
  {
    title: 'Payments',
    description: 'View payment history',
    icon: CreditCard,
    path: '/payments',
    color: 'bg-success/10 text-success',
  },
  {
    title: 'Staff',
    description: 'Manage team members',
    icon: Users,
    path: '/settings/staff',
    color: 'bg-muted text-muted-foreground',
  },
] as const;

const RECENT_LIMIT = 6;

function formatCurrency(cents: number | undefined | null, currency = 'USD'): string {
  if (typeof cents !== 'number') {
    return CURRENCY_FORMATTER.format(0);
  }
  const formatter = currency === 'USD' ? CURRENCY_FORMATTER : new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  });
  return formatter.format(cents / 100);
}

function formatRelativeTime(iso?: string | null): string {
  if (!iso) {
    return 'Just now';
  }

  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) {
    return 'Just now';
  }

  const diffMs = Date.now() - timestamp;
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < RELATIVE_TIME_THRESHOLD.minute) {
    return minutes <= 1 ? 'Just now' : `${minutes} min ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < RELATIVE_TIME_THRESHOLD.hour) {
    return `${hours} hr${hours === 1 ? '' : 's'} ago`;
  }

  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

const DashboardPage = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const {
    activeRestaurantId,
    activeSubdomain,
    activeRestaurantName,
    slug,
  } = useTenantStore();

  const today = useMemo(() => new Date().toISOString().split('T')[0], []);

  const salesQuery = useQuery({
    queryKey: ['kpis', 'today', { restaurantId: activeRestaurantId, date: today }],
    queryFn: ({ signal }) => fetchSalesReport({ from: today, to: today }, signal),
    enabled: Boolean(activeRestaurantId),
    staleTime: 30_000,
  });

  const recentOrdersQuery = useQuery({
    queryKey: ['orders', 'recent', { restaurantId: activeRestaurantId }],
    queryFn: ({ signal }) => fetchOrders({ limit: RECENT_LIMIT, sort: 'desc' }, signal),
    enabled: Boolean(activeRestaurantId),
    staleTime: 10_000,
  });

  const lowStockQuery = useQuery({
    queryKey: ['inventory', 'low', { restaurantId: activeRestaurantId }],
    queryFn: async ({ signal }) => {
      try {
        return await fetchLowStock(signal);
      } catch (error) {
        console.warn('[Dashboard] low stock endpoint not available', error);
        return { items: [] };
      }
    },
    enabled: Boolean(activeRestaurantId),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!activeRestaurantId) {
      return;
    }

    const ordersChannel = supabase
      .channel(`dashboard-orders-${activeRestaurantId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `restaurant_id=eq.${activeRestaurantId}`,
      }, () => {
        console.debug('[Dashboard] order change received');
        queryClient.invalidateQueries({ queryKey: ['orders', 'recent'] });
        queryClient.invalidateQueries({ queryKey: ['kpis', 'today'] });
      })
      .subscribe();

    const inventoryChannel = supabase
      .channel(`dashboard-inventory-${activeRestaurantId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'inventory_items',
        filter: `restaurant_id=eq.${activeRestaurantId}`,
      }, () => {
        console.debug('[Dashboard] inventory change received');
        queryClient.invalidateQueries({ queryKey: ['inventory', 'low'] });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(ordersChannel);
      supabase.removeChannel(inventoryChannel);
    };
  }, [activeRestaurantId, queryClient]);

  const totalOrders = salesQuery.data?.summary.totalOrders ?? 0;
  const revenueCents = salesQuery.data?.summary.revenueCents ?? 0;
  const activeOrders = recentOrdersQuery.data?.orders?.filter((order) => ['NEW', 'ACCEPTED', 'PREPARING', 'READY'].includes(order.status)).length ?? 0;

  const lowStockItems = lowStockQuery.data?.items ?? [];
  const recentOrders = recentOrdersQuery.data?.orders ?? [];

  const restaurantTitle = activeRestaurantName || activeSubdomain || 'Your Restaurant';

  const tenantSlug = slug ?? activeSubdomain ?? undefined;

  const handleNavigate = (path: string) => {
    const destination = tenantPath(tenantSlug, path);
    navigate(destination);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
                <LayoutDashboard className="h-8 w-8 text-primary" />
                {restaurantTitle}
              </h1>
              <p className="text-gray-600">Today&apos;s performance snapshot</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                className="bg-gradient-to-r from-blue-500 to-purple-500 text-white border-0 hover:from-blue-600 hover:to-purple-600"
                onClick={() => handleNavigate('/sales/new')}
              >
                <Plus className="w-4 h-4 mr-2" />
                New Counter Order
              </Button>
            </div>
          </div>

          {lowStockItems.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-amber-100 p-2">
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-amber-900">Low stock alert</h2>
                  <p className="text-sm text-amber-800">
                    {lowStockItems.length === 1
                      ? `${lowStockItems[0].name} is below the reorder point.`
                      : `${lowStockItems.length} items are below the reorder point.`}
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={() => handleNavigate('/inventory')}>
                Review Inventory
              </Button>
            </div>
          )}
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="card-elevated">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Today&apos;s Orders</CardTitle>
              <ShoppingBag className="w-4 h-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalOrders}</div>
              <p className="text-xs text-muted-foreground">Updated live</p>
            </CardContent>
          </Card>

          <Card className="card-elevated">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Revenue</CardTitle>
              <DollarSign className="w-4 h-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(revenueCents)}</div>
              <p className="text-xs text-muted-foreground">Includes all payments</p>
            </CardContent>
          </Card>

          <Card className="card-elevated">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Active Orders</CardTitle>
              <ChefHat className="w-4 h-4 text-secondary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{activeOrders}</div>
              <p className="text-xs text-muted-foreground">Kitchen queue right now</p>
            </CardContent>
          </Card>

          <Card className="card-elevated">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Quick Links</CardTitle>
              <MapPin className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-xs text-muted-foreground">Jump to the most used pages</div>
            </CardContent>
          </Card>
        </section>

        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              Quick Actions
            </CardTitle>
            <CardDescription>Access the most important features of your restaurant</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {QUICK_ACTIONS.map((action) => (
                <Button
                  key={action.path}
                  variant="ghost"
                  className="h-auto p-4 flex flex-col items-center gap-2 hover:bg-accent/50"
                  onClick={() => handleNavigate(action.path)}
                >
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${action.color}`}>
                    <action.icon className="w-6 h-6" />
                  </div>
                  <div className="text-center">
                    <div className="font-medium text-sm">{action.title}</div>
                    <div className="text-xs text-muted-foreground">{action.description}</div>
                  </div>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="card-elevated">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-primary" />
                  Recent Orders
                </CardTitle>
                <CardDescription>Latest orders from your restaurant</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => handleNavigate('/orders')}>
                View All
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentOrders.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <ShoppingBag className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No orders yet</p>
                  </div>
                ) : (
                  recentOrders.map((order) => (
                    <div key={order.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-sm">{order.code || order.id}</span>
                          {order.table && (
                            <Badge variant="outline" className="text-xs">
                              {order.table}
                            </Badge>
                          )}
                          <Badge className={`text-xs ${STATUS_TO_BADGE[order.status] ?? 'bg-muted text-muted-foreground'}`}>
                            {order.status}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {order.items?.map((item) => `${item.quantity}x ${item.name}`).join(', ') || 'No items'}
                        </p>
                        <p className="text-xs text-muted-foreground">{formatRelativeTime(order.placedAt)}</p>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{formatCurrency(order.totalCents)}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="card-elevated">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-primary" />
                Quick Shortcuts
              </CardTitle>
              <CardDescription>Common tasks and shortcuts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button
                className="w-full justify-start"
                variant="default"
                size="lg"
                onClick={() => handleNavigate('/sales/new')}
              >
                <Plus className="w-5 h-5 mr-2" />
                New Counter Order
              </Button>

              <Button
                className="w-full justify-start"
                variant="secondary"
                size="lg"
                onClick={() => handleNavigate('/kitchen')}
              >
                <ChefHat className="w-5 h-5 mr-2" />
                Open Kitchen View
              </Button>

              <Button
                className="w-full justify-start"
                variant="outline"
                size="lg"
                onClick={() => handleNavigate('/qr-codes')}
              >
                <QrCode className="w-5 h-5 mr-2" />
                Generate QR Codes
              </Button>

              <Button
                className="w-full justify-start"
                variant="outline"
                size="lg"
                onClick={() => handleNavigate('/menu')}
              >
                <Menu className="w-5 h-5 mr-2" />
                Edit Menu
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;









