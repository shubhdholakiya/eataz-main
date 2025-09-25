import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useTenantStore } from '@/stores/tenantStore';
import { fetchOrders, updateOrderStatus, type OrderSummary, type OrderStatus } from '@/lib/api/orders';
import { ShoppingBag, Clock, DollarSign, CreditCard, Search, Filter, CheckCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const STATUS_OPTIONS: Array<OrderStatus | 'ALL'> = ['ALL', 'NEW', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'CANCELLED'];

const STATUS_BADGES: Record<OrderStatus, string> = {
  NEW: 'bg-warning text-warning-foreground',
  ACCEPTED: 'bg-primary/10 text-primary border border-primary/20',
  PREPARING: 'bg-primary text-primary-foreground',
  READY: 'bg-success text-success-foreground',
  SERVED: 'bg-muted text-muted-foreground',
  CANCELLED: 'bg-destructive text-destructive-foreground',
};

const ACTIVE_STATUSES: OrderStatus[] = ['NEW', 'ACCEPTED', 'PREPARING', 'READY'];

const currencyFormatter = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
});

function formatCurrency(cents?: number | null, currency = 'USD'): string {
  if (typeof cents !== 'number') {
    return currencyFormatter.format(0);
  }
  const formatter = currency === 'USD' ? currencyFormatter : new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
  });
  return formatter.format(cents / 100);
}

function isSameDay(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  const dateA = new Date(a);
  const dateB = new Date(b);
  return dateA.toDateString() === dateB.toDateString();
}

function formatRelativeTime(iso?: string | null): string {
  if (!iso) return 'Just now';
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) return 'Just now';
  const diffMs = Date.now() - timestamp;
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 60) return minutes <= 1 ? 'Just now' : `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

const OrdersPage = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { activeRestaurantId } = useTenantStore();

  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const ordersQuery = useQuery({
    queryKey: ['orders', 'list', { restaurantId: activeRestaurantId, status: statusFilter }],
    queryFn: ({ signal }) => fetchOrders({ status: statusFilter === 'ALL' ? undefined : statusFilter, sort: 'desc' }, signal),
    enabled: Boolean(activeRestaurantId),
    keepPreviousData: true,
    staleTime: 5_000,
  });

  const orders = ordersQuery.data?.orders ?? [];

  const metrics = useMemo(() => {
    const nowIso = new Date().toISOString();
    const todayOrders = orders.filter((order) => isSameDay(order.placedAt ?? order.createdAt, nowIso));
    const totalOrdersToday = todayOrders.length;
    const revenueToday = todayOrders.reduce((sum, order) => sum + (order.totalCents ?? 0), 0);
    const activeOrders = orders.filter((order) => ACTIVE_STATUSES.includes(order.status)).length;
    const avgOrder = totalOrdersToday ? Math.round(revenueToday / totalOrdersToday) : 0;
    return {
      totalOrdersToday,
      revenueToday,
      activeOrders,
      avgOrder,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (!searchTerm) {
      return orders;
    }
    const term = searchTerm.toLowerCase();
    return orders.filter((order) => {
      const code = (order.code || order.id).toLowerCase();
      const table = order.table?.toLowerCase?.() ?? '';
      const customer = order.customerName?.toLowerCase?.() ?? '';
      return code.includes(term) || table.includes(term) || customer.includes(term);
    });
  }, [orders, searchTerm]);

  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);

  const markServedMutation = useMutation({
    mutationFn: async (orderId: string) => updateOrderStatus(orderId, { status: 'SERVED' }),
    onSuccess: () => {
      toast({ title: 'Order updated', description: 'Order marked as served.' });
      queryClient.invalidateQueries({ queryKey: ['orders', 'list'] });
      queryClient.invalidateQueries({ queryKey: ['orders', 'recent'] });
      queryClient.invalidateQueries({ queryKey: ['kpis', 'today'] });
    },
    onError: (error: unknown) => {
      toast({
        title: 'Unable to update order',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
    onSettled: () => {
      setPendingOrderId(null);
    },
  });

  useEffect(() => {
    if (!activeRestaurantId) {
      return;
    }

    const channel = supabase
      .channel(`orders-list-${activeRestaurantId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `restaurant_id=eq.${activeRestaurantId}`,
      }, () => {
        console.debug('[OrdersPage] realtime update received');
        queryClient.invalidateQueries({ queryKey: ['orders', 'list'] });
        queryClient.invalidateQueries({ queryKey: ['kpis', 'today'] });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeRestaurantId, queryClient]);

  const handleMarkServed = (order: OrderSummary) => {
    if (order.status === 'SERVED') {
      return;
    }
    setPendingOrderId(order.id);
    markServedMutation.mutate(order.id);
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
              <ShoppingBag className="w-8 h-8 text-primary" />
              Orders
            </h1>
            <p className="text-muted-foreground">Manage and track all restaurant orders</p>
          </div>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card className="card-elevated">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Orders Today</CardTitle>
              <ShoppingBag className="w-4 h-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{metrics.totalOrdersToday}</div>
              <p className="text-xs text-muted-foreground">Since midnight</p>
            </CardContent>
          </Card>

          <Card className="card-elevated">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Revenue Today</CardTitle>
              <DollarSign className="w-4 h-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(metrics.revenueToday)}</div>
              <p className="text-xs text-muted-foreground">Completed orders</p>
            </CardContent>
          </Card>

          <Card className="card-elevated">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Active Orders</CardTitle>
              <Clock className="w-4 h-4 text-warning" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{metrics.activeOrders}</div>
              <p className="text-xs text-muted-foreground">Currently in progress</p>
            </CardContent>
          </Card>

          <Card className="card-elevated">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Avg Order Value</CardTitle>
              <CreditCard className="w-4 h-4 text-accent-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(metrics.avgOrder)}</div>
              <p className="text-xs text-muted-foreground">Per order today</p>
            </CardContent>
          </Card>
        </section>

        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              <Filter className="w-4 h-4 text-primary" />
              Filter Orders
            </CardTitle>
            <CardDescription>Search by code, table, or customer</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search orders or tables"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {STATUS_OPTIONS.map((status) => (
                <Button
                  key={status}
                  variant={statusFilter === status ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setStatusFilter(status)}
                >
                  {status.charAt(0) + status.slice(1).toLowerCase()}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-primary" />
              Order List
            </CardTitle>
            <CardDescription>Live updates from customers and staff</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[160px]">Order</TableHead>
                    <TableHead>Table</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOrders.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                        No orders match your filters.
                      </TableCell>
                    </TableRow>
                  )}

                  {filteredOrders.map((order) => {
                    const isServing = markServedMutation.isPending && pendingOrderId === order.id;
                    const canMarkServed = order.status === 'READY';

                    return (
                      <TableRow key={order.id} className="hover:bg-muted/50">
                        <TableCell>
                          <div className="font-medium">{order.code || order.id}</div>
                          <div className="text-xs text-muted-foreground">{formatRelativeTime(order.placedAt)}</div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm font-medium">{order.table || 'Counter'}</div>
                          {order.customerName && (
                            <div className="text-xs text-muted-foreground">{order.customerName}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            {order.items?.slice(0, 3).map((item, index) => (
                              <div key={index} className="flex justify-between text-sm">
                                <span>{item.quantity}x {item.name}</span>
                              </div>
                            ))}
                            {(order.items?.length ?? 0) > 3 && (
                              <div className="text-xs text-muted-foreground">
                                +{(order.items?.length ?? 0) - 3} more items
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={STATUS_BADGES[order.status] ?? 'bg-muted text-muted-foreground'}>
                            {order.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(order.totalCents)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!canMarkServed || isServing}
                            onClick={() => handleMarkServed(order)}
                          >
                            <CheckCircle className="w-4 h-4 mr-2" />
                            Mark as Served
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default OrdersPage;




