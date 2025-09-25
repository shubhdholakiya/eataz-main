import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useTenantStore } from '@/stores/tenantStore';
import {
  fetchKitchenOrders,
  updateKitchenOrderStatus,
  type KitchenOrder,
  type OrderStatus,
} from '@/lib/api/orders';
import { ChefHat, Clock, CheckCircle, UtensilsCrossed, ArrowRight, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface KitchenColumnConfig {
  status: OrderStatus;
  title: string;
  accent: string;
  description: string;
  actionLabel?: string;
  nextStatus?: OrderStatus;
}

const COLUMNS: KitchenColumnConfig[] = [
  {
    status: 'NEW',
    title: 'New',
    accent: 'border-blue-200 bg-blue-50',
    description: 'Awaiting acceptance',
    actionLabel: 'Accept Order',
    nextStatus: 'ACCEPTED',
  },
  {
    status: 'ACCEPTED',
    title: 'Accepted',
    accent: 'border-indigo-200 bg-indigo-50',
    description: 'Ready to start prep',
    actionLabel: 'Start Prep',
    nextStatus: 'PREPARING',
  },
  {
    status: 'PREPARING',
    title: 'Preparing',
    accent: 'border-amber-200 bg-amber-50',
    description: 'Actively being prepared',
    actionLabel: 'Mark Ready',
    nextStatus: 'READY',
  },
  {
    status: 'READY',
    title: 'Ready',
    accent: 'border-emerald-200 bg-emerald-50',
    description: 'Awaiting pickup or serve',
    actionLabel: 'Serve Order',
    nextStatus: 'SERVED',
  },
];

function formatRelativeTime(iso?: string): string {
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

const KitchenPage = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { activeRestaurantId } = useTenantStore();
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);

  const kitchenQuery = useQuery({
    queryKey: ['kds', 'orders', { restaurantId: activeRestaurantId }],
    queryFn: ({ signal }) => fetchKitchenOrders({ status: 'ALL' }, signal),
    enabled: Boolean(activeRestaurantId),
    refetchInterval: 20_000,
  });

  const orders = kitchenQuery.data?.orders ?? [];

  const groupedOrders = useMemo(() => {
    return COLUMNS.reduce<Record<OrderStatus, KitchenOrder[]>>((acc, column) => {
      acc[column.status] = orders.filter((order) => order.status === column.status);
      return acc;
    }, {
      NEW: [],
      ACCEPTED: [],
      PREPARING: [],
      READY: [],
      SERVED: [],
      CANCELLED: [],
    });
  }, [orders]);

  const transitionMutation = useMutation({
    mutationFn: async ({ orderId, status }: { orderId: string; status: OrderStatus }) => {
      await updateKitchenOrderStatus(orderId, { status });
    },
    onSuccess: () => {
      toast({ title: 'Kitchen updated', description: 'Order status changed.' });
      queryClient.invalidateQueries({ queryKey: ['kds', 'orders'] });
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
      .channel(`kitchen-orders-${activeRestaurantId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `restaurant_id=eq.${activeRestaurantId}`,
      }, () => {
        console.debug('[KitchenPage] realtime update received');
        queryClient.invalidateQueries({ queryKey: ['kds', 'orders'] });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeRestaurantId, queryClient]);

  const handleTransition = (orderId: string, status: OrderStatus | undefined) => {
    if (!status) return;
    setPendingOrderId(orderId);
    transitionMutation.mutate({ orderId, status });
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
              <ChefHat className="w-8 h-8 text-primary" />
              Kitchen Display
            </h1>
            <p className="text-muted-foreground">Track and advance orders through the kitchen</p>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {COLUMNS.map((column) => (
            <Card key={column.status} className={`card-elevated h-full flex flex-col ${column.accent}`}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <UtensilsCrossed className="w-5 h-5 text-foreground" />
                    {column.title}
                  </CardTitle>
                  <Badge variant="outline">{groupedOrders[column.status].length}</Badge>
                </div>
                <CardDescription>{column.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 p-0">
                <ScrollArea className="h-[480px]">
                  <div className="space-y-4 p-4">
                    {groupedOrders[column.status].length === 0 && (
                      <div className="text-sm text-muted-foreground text-center py-6">
                        No orders in this stage.
                      </div>
                    )}

                    {groupedOrders[column.status].map((order) => {
                      const isPending = pendingOrderId === order.id && transitionMutation.isPending;

                      return (
                        <div key={order.id} className="rounded-xl border border-border bg-background shadow-sm p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-semibold text-sm">{order.code || order.id}</div>
                              <div className="text-xs text-muted-foreground">{formatRelativeTime(order.placedAt)}</div>
                            </div>
                            <Badge variant="outline">{order.table || 'Counter'}</Badge>
                          </div>

                          <div className="space-y-2">
                            {order.items.map((item) => (
                              <div key={item.id || item.name} className="flex items-start justify-between text-sm">
                                <div>
                                  <span className="font-medium">{item.quantity}x</span> {item.name}
                                  {item.notes && (
                                    <div className="text-xs text-muted-foreground">{item.notes}</div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {formatRelativeTime(order.placedAt)}
                            </div>
                          </div>

                          {column.actionLabel && column.nextStatus && (
                            <Button
                              variant="secondary"
                              size="sm"
                              className="w-full"
                              disabled={isPending}
                              onClick={() => handleTransition(order.id, column.nextStatus)}
                            >
                              {isPending ? (
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              ) : (
                                <ArrowRight className="w-4 h-4 mr-2" />
                              )}
                              {column.actionLabel}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-primary" />
              Completed Today
            </CardTitle>
            <CardDescription>Orders marked as served today</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <CheckCircle className="w-5 h-5 text-success" />
              {orders.filter((order) => order.status === 'SERVED').length} served
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default KitchenPage;
